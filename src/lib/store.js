import { DEFAULT_EVENTS } from '../data/events';
import { isSupabaseConfigured, supabase } from './supabase';

// Local preview keys (used seamlessly until Supabase env vars are added)
const LS_EVENTS = 'av27_events_v2';
const LS_PARTICIPANTS = 'av27_participants_v1';
const LS_REGISTRATIONS = 'av27_registrations_v1';
const LS_ADMIN_SESSION = 'av27_demo_admin_session';

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore quota errors
  }
}

function genCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return `AV27-${out}`;
}

function last4(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-4);
}

function seedLocalEvents() {
  const existing = readLS(LS_EVENTS, null);
  if (!existing || existing.length === 0) {
    writeLS(LS_EVENTS, DEFAULT_EVENTS);
    return DEFAULT_EVENTS;
  }
  return existing;
}

export async function fetchEvents() {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .order('sort_order', { ascending: true });
    if (!error && data && data.length > 0) {
      return data.map((row) => {
        const fallback = DEFAULT_EVENTS.find((d) => d.id === row.id);
        return {
          ...row,
          rules: Array.isArray(row.rules) && row.rules.length > 0 ? row.rules : fallback?.rules || [],
        };
      });
    }
    return DEFAULT_EVENTS;
  }
  return seedLocalEvents();
}

export async function registerParticipant({
  full_name,
  roll_number,
  house,
  batch_year,
  gender,
  phone,
  email,
  events,
}) {
  const cleanRoll = roll_number.trim().toUpperCase();

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('register_participant', {
      p_full_name: full_name.trim(),
      p_roll_number: cleanRoll,
      p_house: house,
      p_batch_year: batch_year,
      p_gender: gender || null,
      p_phone: phone.trim(),
      p_email: email.trim(),
      p_events: events,
    });
    if (error) {
      throw new Error(error.message.replace(/^DUPLICATE_ROLL:\s*/i, '').replace(/^EVENT_CLOSED:\s*/i, ''));
    }
    return data;
  }

  // Local fallback
  const participants = readLS(LS_PARTICIPANTS, []);
  const registrations = readLS(LS_REGISTRATIONS, []);
  const allEvents = seedLocalEvents();

  if (participants.some((p) => p.roll_number.toUpperCase() === cleanRoll)) {
    throw new Error(
      `Roll number ${cleanRoll} is already registered. Open Manage Entry to add or withdraw events.`
    );
  }

  for (const item of events) {
    const ev = allEvents.find((e) => e.id === item.event_id);
    if (ev && !ev.is_open) {
      throw new Error(`Registration is currently closed for ${ev.name}.`);
    }
  }

  const now = new Date().toISOString();
  const participant = {
    id: crypto.randomUUID(),
    reg_code: genCode(),
    full_name: full_name.trim(),
    roll_number: cleanRoll,
    house,
    batch_year,
    gender: gender || null,
    phone: phone.trim(),
    email: email.trim(),
    created_at: now,
    updated_at: now,
  };

  const newRegs = events.map((item) => ({
    id: crypto.randomUUID(),
    participant_id: participant.id,
    event_id: item.event_id,
    team_name: item.team_name?.trim() || null,
    teammates: item.teammates?.trim() || null,
    notes: item.notes?.trim() || null,
    created_at: now,
  }));

  writeLS(LS_PARTICIPANTS, [participant, ...participants]);
  writeLS(LS_REGISTRATIONS, [...newRegs, ...registrations]);

  return { participant, events: newRegs };
}

export async function lookupRegistration(rollNumber, phoneLast4) {
  const cleanRoll = rollNumber.trim().toUpperCase();
  const cleanLast4 = last4(phoneLast4);

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('lookup_registration', {
      p_roll_number: cleanRoll,
      p_phone_last4: cleanLast4,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  const participants = readLS(LS_PARTICIPANTS, []);
  const registrations = readLS(LS_REGISTRATIONS, []);
  const participant = participants.find(
    (p) => p.roll_number.toUpperCase() === cleanRoll && last4(p.phone) === cleanLast4
  );
  if (!participant) return null;
  return {
    participant,
    events: registrations.filter((r) => r.participant_id === participant.id),
  };
}

export async function syncParticipantEvents(rollNumber, phoneLast4, events) {
  const cleanRoll = rollNumber.trim().toUpperCase();
  const cleanLast4 = last4(phoneLast4);

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.rpc('sync_participant_events', {
      p_roll_number: cleanRoll,
      p_phone_last4: cleanLast4,
      p_events: events,
    });
    if (error) {
      throw new Error(error.message.replace(/^NOT_FOUND:\s*/i, '').replace(/^EVENT_CLOSED:\s*/i, ''));
    }
    return data;
  }

  const participants = readLS(LS_PARTICIPANTS, []);
  const registrations = readLS(LS_REGISTRATIONS, []);
  const allEvents = seedLocalEvents();
  const participant = participants.find(
    (p) => p.roll_number.toUpperCase() === cleanRoll && last4(p.phone) === cleanLast4
  );
  if (!participant) {
    throw new Error('Could not verify roll number and last 4 digits of phone number.');
  }

  const existingForUser = registrations.filter((r) => r.participant_id === participant.id);
  const existingIds = new Set(existingForUser.map((r) => r.event_id));
  const now = new Date().toISOString();

  for (const item of events) {
    if (!existingIds.has(item.event_id)) {
      const ev = allEvents.find((e) => e.id === item.event_id);
      if (ev && !ev.is_open) {
        throw new Error(`Registration is closed for ${ev.name}.`);
      }
    }
  }

  const others = registrations.filter((r) => r.participant_id !== participant.id);
  const updatedForUser = events.map((item) => {
    const prev = existingForUser.find((r) => r.event_id === item.event_id);
    return {
      id: prev?.id || crypto.randomUUID(),
      participant_id: participant.id,
      event_id: item.event_id,
      team_name: item.team_name?.trim() || null,
      teammates: item.teammates?.trim() || null,
      notes: item.notes?.trim() || null,
      created_at: prev?.created_at || now,
    };
  });

  writeLS(LS_REGISTRATIONS, [...updatedForUser, ...others]);
  const updatedParticipants = participants.map((p) =>
    p.id === participant.id ? { ...p, updated_at: now } : p
  );
  writeLS(LS_PARTICIPANTS, updatedParticipants);

  return {
    participant: { ...participant, updated_at: now },
    events: updatedForUser,
  };
}

// ---------- Admin Auth & Operations ----------

const allowLocalPreview = !isSupabaseConfigured && import.meta.env.DEV;

export async function getAdminSession() {
  if (isSupabaseConfigured && supabase) {
    const { data } = await supabase.auth.getSession();
    return data?.session || null;
  }
  if (!allowLocalPreview) return null;
  return sessionStorage.getItem(LS_ADMIN_SESSION) === 'active'
    ? { user: { email: 'admin@preview.local' }, demo: true }
    : null;
}

export async function signInAdmin(email, password) {
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw new Error(error.message);
    return data.session;
  }
  if (!allowLocalPreview) {
    throw new Error(
      'Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your Netlify environment variables and redeploy.'
    );
  }
  // Local dev preview fallback only (disabled in production builds)
  if (!password || password.length < 4) {
    throw new Error('Enter the local preview password.');
  }
  if (password !== 'aventura27') {
    throw new Error('Incorrect local preview password.');
  }
  sessionStorage.setItem(LS_ADMIN_SESSION, 'active');
  return { user: { email: email || 'admin@preview.local' }, demo: true };
}

export async function signOutAdmin() {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut();
    return;
  }
  sessionStorage.removeItem(LS_ADMIN_SESSION);
}

export async function fetchAdminData() {
  if (isSupabaseConfigured && supabase) {
    const [eventsRes, partsRes, regsRes] = await Promise.all([
      supabase.from('events').select('*').order('sort_order', { ascending: true }),
      supabase.from('participants').select('*').order('created_at', { ascending: false }),
      supabase.from('registrations').select('*').order('created_at', { ascending: false }),
    ]);

    if (eventsRes.error) throw new Error(eventsRes.error.message);
    if (partsRes.error) throw new Error(partsRes.error.message);
    if (regsRes.error) throw new Error(regsRes.error.message);

    const events = (eventsRes.data || []).map((row) => {
      const fallback = DEFAULT_EVENTS.find((d) => d.id === row.id);
      return {
        ...row,
        rules: Array.isArray(row.rules) && row.rules.length > 0 ? row.rules : fallback?.rules || [],
      };
    });

    return {
      events,
      participants: partsRes.data || [],
      registrations: regsRes.data || [],
    };
  }

  return {
    events: seedLocalEvents(),
    participants: readLS(LS_PARTICIPANTS, []),
    registrations: readLS(LS_REGISTRATIONS, []),
  };
}

export async function toggleEventOpen(eventId, isOpen) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('events').update({ is_open: isOpen }).eq('id', eventId);
    if (error) throw new Error(error.message);
    return;
  }
  const events = seedLocalEvents().map((e) => (e.id === eventId ? { ...e, is_open: isOpen } : e));
  writeLS(LS_EVENTS, events);
}

export async function updateParticipantHouseAdmin(participantId, house) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase
      .from('participants')
      .update({ house: house || null })
      .eq('id', participantId);
    if (error) throw new Error(error.message);
    return;
  }
  const participants = readLS(LS_PARTICIPANTS, []).map((p) =>
    p.id === participantId ? { ...p, house: house || null } : p
  );
  writeLS(LS_PARTICIPANTS, participants);
}

export async function deleteParticipantAdmin(participantId) {
  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.from('participants').delete().eq('id', participantId);
    if (error) throw new Error(error.message);
    return;
  }
  const participants = readLS(LS_PARTICIPANTS, []).filter((p) => p.id !== participantId);
  const registrations = readLS(LS_REGISTRATIONS, []).filter((r) => r.participant_id !== participantId);
  writeLS(LS_PARTICIPANTS, participants);
  writeLS(LS_REGISTRATIONS, registrations);
}
