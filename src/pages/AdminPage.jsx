import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Lock,
  LogOut,
  Search,
  Trash2,
  X,
  AlertCircle,
  Check,
  RefreshCw,
} from 'lucide-react';
import { EVENT_CATEGORIES } from '../data/events';
import { HOUSES, HOUSE_MAP } from '../data/houses';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  deleteParticipantAdmin,
  fetchAdminData,
  getAdminSession,
  signInAdmin,
  signOutAdmin,
  toggleEventOpen,
  updateParticipantHouseAdmin,
} from '../lib/store';

function downloadCsv(filename, headers, rows) {
  const esc = (val) => {
    const s = String(val ?? '');
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function HouseBadge({ houseId }) {
  const h = houseId ? HOUSE_MAP[houseId] : null;
  if (!h) {
    return <span className="text-[#90867a]">Unassigned</span>;
  }
  return (
    <span className="inline-flex items-center gap-2 text-[#efe9de]">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: h.accent }} />
      {h.name}
    </span>
  );
}

export default function AdminPage() {
  const [session, setSession] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  // Login form
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Dashboard data
  const [events, setEvents] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');

  // Chart toggle, tabs & filters
  const [chartMode, setChartMode] = useState('house'); // house | category
  const [activeTab, setActiveTab] = useState('participants'); // participants | events | controls
  const [search, setSearch] = useState('');
  const [houseFilter, setHouseFilter] = useState('all'); // all | astra | eclipse | phantom | orion | unassigned
  const [batchFilter, setBatchFilter] = useState('all');
  const [divisionFilter, setDivisionFilter] = useState('all');
  const [selectedEventId, setSelectedEventId] = useState('movie-spoof');
  const [eventHouseFilter, setEventHouseFilter] = useState('all');
  const [drawerParticipant, setDrawerParticipant] = useState(null);
  const [updatingHouse, setUpdatingHouse] = useState(false);

  useEffect(() => {
    getAdminSession().then((sess) => {
      setSession(sess);
      setCheckingAuth(false);
    });
  }, []);

  const loadData = async () => {
    setLoadingData(true);
    setDataError('');
    try {
      const data = await fetchAdminData();
      setEvents(data.events);
      setParticipants(data.participants);
      setRegistrations(data.registrations);
      if (data.events.length > 0 && !data.events.some((e) => e.id === selectedEventId)) {
        setSelectedEventId(data.events[0].id);
      }
    } catch (err) {
      setDataError(err.message || 'Could not load dashboard data.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (session) {
      loadData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    if (!drawerParticipant) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerParticipant]);

  const handleSignIn = async (e) => {
    e.preventDefault();
    setAuthError('');
    setSigningIn(true);
    try {
      const sess = await signInAdmin(email.trim(), password);
      setSession(sess);
      setPassword('');
    } catch (err) {
      setAuthError(err.message || 'Sign in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await signOutAdmin();
    setSession(null);
    setDrawerParticipant(null);
  };

  const eventsMap = useMemo(
    () => Object.fromEntries(events.map((e) => [e.id, e])),
    [events]
  );

  const participantsMap = useMemo(
    () => Object.fromEntries(participants.map((p) => [p.id, p])),
    [participants]
  );

  const regsByParticipant = useMemo(() => {
    const map = {};
    for (const r of registrations) {
      if (!map[r.participant_id]) map[r.participant_id] = [];
      map[r.participant_id].push(r);
    }
    return map;
  }, [registrations]);

  const regsByEvent = useMemo(() => {
    const map = {};
    for (const r of registrations) {
      if (!map[r.event_id]) map[r.event_id] = [];
      map[r.event_id].push(r);
    }
    return map;
  }, [registrations]);

  // KPI calculations
  const todayStr = new Date().toISOString().slice(0, 10);
  const todaySignups = participants.filter((p) => String(p.created_at || '').slice(0, 10) === todayStr).length;

  const eventCounts = useMemo(() => {
    return events
      .map((ev) => ({
        event: ev,
        count: (regsByEvent[ev.id] || []).length,
      }))
      .sort((a, b) => b.count - a.count);
  }, [events, regsByEvent]);

  const topEvent = eventCounts[0];

  const houseStats = useMemo(() => {
    const list = HOUSES.map((h) => {
      const partCount = participants.filter((p) => p.house === h.id).length;
      const regCount = registrations.filter(
        (r) => participantsMap[r.participant_id]?.house === h.id
      ).length;
      return { ...h, participants: partCount, registrations: regCount };
    });
    const unassignedParts = participants.filter((p) => !p.house).length;
    if (unassignedParts > 0) {
      const unassignedRegs = registrations.filter(
        (r) => participantsMap[r.participant_id] && !participantsMap[r.participant_id].house
      ).length;
      list.push({
        id: 'unassigned',
        name: 'Unassigned',
        crest: null,
        accent: '#6f675e',
        participants: unassignedParts,
        registrations: unassignedRegs,
      });
    }
    return list;
  }, [participants, registrations, participantsMap]);

  const maxHouseRegs = Math.max(1, ...houseStats.map((h) => h.registrations));

  const categoryStats = useMemo(() => {
    const cats = EVENT_CATEGORIES.filter((c) => c !== 'All');
    return cats.map((cat) => {
      const catEventIds = new Set(events.filter((e) => e.category === cat).map((e) => e.id));
      const count = registrations.filter((r) => catEventIds.has(r.event_id)).length;
      return { name: cat, count, eventsTotal: catEventIds.size };
    });
  }, [events, registrations]);

  const maxCatRegs = Math.max(1, ...categoryStats.map((c) => c.count));

  const batchOptions = useMemo(() => {
    const set = new Set(participants.map((p) => p.batch_year).filter(Boolean));
    return ['all', ...Array.from(set)];
  }, [participants]);

  const matchesHouseFilter = (houseVal, filterVal) => {
    if (filterVal === 'all') return true;
    if (filterVal === 'unassigned') return !houseVal;
    return houseVal === filterVal;
  };

  const filteredParticipants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (!matchesHouseFilter(p.house, houseFilter)) return false;
      if (batchFilter !== 'all' && p.batch_year !== batchFilter) return false;
      if (divisionFilter !== 'all' && (p.gender || '') !== divisionFilter) return false;
      if (!q) return true;
      return (
        p.full_name.toLowerCase().includes(q) ||
        p.roll_number.toLowerCase().includes(q) ||
        (p.reg_code || '').toLowerCase().includes(q) ||
        (p.email || '').toLowerCase().includes(q)
      );
    });
  }, [participants, search, houseFilter, batchFilter, divisionFilter]);

  const selectedEventRegs = useMemo(() => {
    return (regsByEvent[selectedEventId] || [])
      .map((r) => ({ ...r, participant: participantsMap[r.participant_id] }))
      .filter((r) => r.participant && matchesHouseFilter(r.participant.house, eventHouseFilter))
      .sort((a, b) => (a.participant.house || 'zzz').localeCompare(b.participant.house || 'zzz'));
  }, [regsByEvent, selectedEventId, participantsMap, eventHouseFilter]);

  const handleExportAll = () => {
    const headers = [
      'Pass Code',
      'Full Name',
      'Roll Number',
      'House',
      'Batch / Year',
      'Division',
      'Phone',
      'Email',
      'Events Count',
      'Registered Events',
      'Submitted At',
    ];
    const rows = filteredParticipants.map((p) => {
      const pRegs = regsByParticipant[p.id] || [];
      return [
        p.reg_code,
        p.full_name,
        p.roll_number,
        p.house ? HOUSE_MAP[p.house]?.name || p.house : 'Unassigned',
        p.batch_year,
        p.gender || '',
        p.phone,
        p.email,
        pRegs.length,
        pRegs.map((r) => eventsMap[r.event_id]?.name || r.event_id).join('; '),
        p.created_at ? new Date(p.created_at).toLocaleString() : '',
      ];
    });
    downloadCsv('aventura27-participants.csv', headers, rows);
  };

  const handleExportEvent = () => {
    const ev = eventsMap[selectedEventId];
    const headers = [
      'Event',
      'House',
      'Full Name',
      'Roll Number',
      'Batch / Year',
      'Division',
      'Phone',
      'Email',
      'Team Name',
      'Teammates',
    ];
    const rows = selectedEventRegs.map((r) => [
      ev?.name || selectedEventId,
      r.participant.house ? HOUSE_MAP[r.participant.house]?.name || r.participant.house : 'Unassigned',
      r.participant.full_name,
      r.participant.roll_number,
      r.participant.batch_year,
      r.participant.gender || '',
      r.participant.phone,
      r.participant.email,
      r.team_name || '',
      r.teammates || '',
    ]);
    downloadCsv(`aventura27-${selectedEventId}.csv`, headers, rows);
  };

  const handleToggleEvent = async (ev) => {
    const nextOpen = !ev.is_open;
    try {
      await toggleEventOpen(ev.id, nextOpen);
      setEvents((prev) => prev.map((item) => (item.id === ev.id ? { ...item, is_open: nextOpen } : item)));
    } catch (err) {
      setDataError(err.message || 'Could not update event status.');
    }
  };

  const handleHouseUpdate = async (participant, nextHouse) => {
    setUpdatingHouse(true);
    setDataError('');
    try {
      const value = nextHouse || null;
      await updateParticipantHouseAdmin(participant.id, value);
      setParticipants((prev) =>
        prev.map((p) => (p.id === participant.id ? { ...p, house: value } : p))
      );
      setDrawerParticipant((prev) => (prev ? { ...prev, house: value } : prev));
    } catch (err) {
      setDataError(err.message || 'Could not update house assignment.');
    } finally {
      setUpdatingHouse(false);
    }
  };

  const handleDeleteParticipant = async (participant) => {
    if (!window.confirm(`Remove ${participant.full_name} (${participant.roll_number}) and all their registrations?`)) {
      return;
    }
    try {
      await deleteParticipantAdmin(participant.id);
      setDrawerParticipant(null);
      await loadData();
    } catch (err) {
      setDataError(err.message || 'Could not delete participant.');
    }
  };

  if (checkingAuth) {
    return (
      <main className="mx-auto flex min-h-[70vh] max-w-[1280px] items-center justify-center px-4">
        <p className="text-[14px] text-[#90867a]">Checking session...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="mx-auto flex min-h-[75vh] max-w-[440px] items-center px-4 py-12">
        <div className="w-full rounded-[16px] border hairline bg-[#141111] p-6 sm:p-8 animate-stage-enter">
          <div className="flex h-10 w-10 items-center justify-center rounded-[10px] border hairline bg-[#1a1615] text-[#cfa049]">
            <Lock size={18} strokeWidth={1.5} />
          </div>
          <h1 className="mt-5 font-display text-[34px] font-medium leading-tight text-[#efe9de]">
            Admin dashboard
          </h1>
          <p className="mt-2 text-[14px] text-[#b4aa9d]">
            {isSupabaseConfigured
              ? 'Sign in with your Supabase admin account to view participant lists and export sheets.'
              : import.meta.env.DEV
                ? 'Running in local development preview mode because Supabase keys are not set in .env yet.'
                : 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your hosting environment variables and redeploy.'}
          </p>

          <form onSubmit={handleSignIn} className="mt-6 space-y-4">
            {isSupabaseConfigured && (
              <div>
                <label htmlFor="admin-email" className="mb-1.5 block text-[13px] font-medium text-[#efe9de]">
                  Admin email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@college.edu"
                  className="h-11 w-full rounded-[8px] border hairline bg-[#1a1615] px-3.5 text-[14px] text-[#efe9de] placeholder:text-[#90867a]/70 focus:border-[#cfa049]"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-password" className="mb-1.5 block text-[13px] font-medium text-[#efe9de]">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="h-11 w-full rounded-[8px] border hairline bg-[#1a1615] px-3.5 text-[14px] text-[#efe9de] placeholder:text-[#90867a]/70 focus:border-[#cfa049]"
              />
            </div>

            {authError && (
              <div className="flex items-start gap-2 rounded-[8px] border border-[#e5484d]/35 bg-[#e5484d]/10 px-3 py-2.5 text-[13px] text-[#efe9de]">
                <AlertCircle size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#e5484d]" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="h-11 w-full rounded-[8px] bg-[#cfa049] text-[14px] font-medium text-[#141111] transition-colors hover:bg-[#dfb564] disabled:opacity-60"
            >
              {signingIn ? 'Signing in...' : 'Open dashboard'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b hairline pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-[12px] text-[#cfa049]">
            {isSupabaseConfigured ? 'Connected to Supabase' : 'Local preview mode'}
          </p>
          <h1 className="mt-1 font-display text-[36px] font-medium leading-tight text-[#efe9de]">
            Aventura 27 registrations
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loadingData}
            className="inline-flex h-9 items-center gap-2 rounded-[8px] border hairline bg-[#1a1615] px-3 text-[13px] text-[#efe9de] transition-colors hover:bg-[#241f1e]"
          >
            <RefreshCw size={14} strokeWidth={1.5} className={loadingData ? 'animate-spin' : ''} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={activeTab === 'events' ? handleExportEvent : handleExportAll}
            className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-[#cfa049] px-3.5 text-[13px] font-medium text-[#141111] transition-colors hover:bg-[#dfb564]"
          >
            <Download size={14} strokeWidth={1.75} />
            <span>{activeTab === 'events' ? 'Export event CSV' : 'Export CSV'}</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex h-9 items-center gap-2 rounded-[8px] border hairline bg-[#1a1615] px-3 text-[13px] text-[#b4aa9d] transition-colors hover:text-[#efe9de]"
          >
            <LogOut size={14} strokeWidth={1.5} />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {dataError && (
        <div className="mt-5 flex items-center gap-2 rounded-[8px] border border-[#e5484d]/35 bg-[#e5484d]/10 px-4 py-3 text-[13px] text-[#efe9de]">
          <AlertCircle size={15} strokeWidth={1.5} className="text-[#e5484d]" />
          <span>{dataError}</span>
        </div>
      )}

      {/* KPI Cards */}
      <section className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-[12px] border hairline bg-[#141111] p-5">
          <p className="text-[13px] text-[#90867a]">Unique participants</p>
          <p className="mt-2 font-mono text-[30px] font-medium leading-none tabular-nums text-[#efe9de]">
            {participants.length}
          </p>
        </div>
        <div className="rounded-[12px] border hairline bg-[#141111] p-5">
          <p className="text-[13px] text-[#90867a]">Total event entries</p>
          <p className="mt-2 font-mono text-[30px] font-medium leading-none tabular-nums text-[#efe9de]">
            {registrations.length}
          </p>
        </div>
        <div className="rounded-[12px] border hairline bg-[#141111] p-5">
          <p className="text-[13px] text-[#90867a]">Today signups</p>
          <p className="mt-2 font-mono text-[30px] font-medium leading-none tabular-nums text-[#cfa049]">
            {todaySignups}
          </p>
        </div>
        <div className="rounded-[12px] border hairline bg-[#141111] p-5">
          <p className="text-[13px] text-[#90867a]">Top event</p>
          <p className="mt-2 truncate text-[18px] font-medium leading-tight text-[#efe9de]">
            {topEvent && topEvent.count > 0 ? topEvent.event.name : 'No entries yet'}
          </p>
          {topEvent && topEvent.count > 0 && (
            <p className="mt-1 font-mono text-[12px] tabular-nums text-[#90867a]">
              {topEvent.count} registered
            </p>
          )}
        </div>
      </section>

      {/* House / Category breakdown + Most active events */}
      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-[12px] border hairline bg-[#141111] p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-[15px] font-medium text-[#efe9de]">
              {chartMode === 'house' ? 'Entries by house' : 'Entries by category'}
            </h2>
            <div className="flex items-center gap-1 rounded-[8px] border hairline bg-[#1a1615] p-1">
              <button
                type="button"
                onClick={() => setChartMode('house')}
                className={`h-7 rounded-[6px] px-2.5 text-[12px] transition-colors ${
                  chartMode === 'house'
                    ? 'bg-[#2c2624] font-medium text-[#efe9de]'
                    : 'text-[#90867a] hover:text-[#efe9de]'
                }`}
              >
                House
              </button>
              <button
                type="button"
                onClick={() => setChartMode('category')}
                className={`h-7 rounded-[6px] px-2.5 text-[12px] transition-colors ${
                  chartMode === 'category'
                    ? 'bg-[#2c2624] font-medium text-[#efe9de]'
                    : 'text-[#90867a] hover:text-[#efe9de]'
                }`}
              >
                Category
              </button>
            </div>
          </div>

          {chartMode === 'house' ? (
            <div className="mt-6 space-y-4">
              {houseStats.map((h) => {
                const pct = Math.round((h.registrations / maxHouseRegs) * 100);
                return (
                  <div key={h.id} className="grid grid-cols-[120px_1fr_80px] items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setHouseFilter(h.id);
                        setActiveTab('participants');
                      }}
                      className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-80"
                    >
                      {h.crest ? (
                        <img
                          src={h.crest}
                          alt={h.name}
                          className="h-7 w-7 rounded-full border hairline object-cover"
                        />
                      ) : (
                        <span className="h-7 w-7 rounded-full border hairline bg-[#241f1e]" />
                      )}
                      <span className="truncate text-[14px] text-[#efe9de]">{h.name}</span>
                    </button>
                    <div className="h-2.5 overflow-hidden rounded-[4px] bg-[#241f1e]">
                      <div
                        className="h-full rounded-[4px] transition-[width] duration-300 ease-stage"
                        style={{
                          width: `${h.registrations === 0 ? 0 : Math.max(4, pct)}%`,
                          backgroundColor: h.accent,
                        }}
                      />
                    </div>
                    <div className="text-right font-mono text-[12px] tabular-nums text-[#b4aa9d]">
                      {h.registrations} <span className="text-[#90867a]">({h.participants})</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 space-y-3.5">
              {categoryStats.map((cat) => {
                const pct = Math.round((cat.count / maxCatRegs) * 100);
                return (
                  <div key={cat.name} className="grid grid-cols-[155px_1fr_44px] items-center gap-3">
                    <span className="truncate text-[13px] text-[#efe9de]">{cat.name}</span>
                    <div className="h-2 overflow-hidden rounded-[4px] bg-[#241f1e]">
                      <div
                        className="h-full rounded-[4px] bg-[#cfa049] transition-[width] duration-300 ease-stage"
                        style={{
                          width: `${cat.count === 0 ? 0 : Math.max(4, pct)}%`,
                        }}
                      />
                    </div>
                    <span className="text-right font-mono text-[12px] tabular-nums text-[#b4aa9d]">
                      {cat.count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-[12px] border hairline bg-[#141111] p-6">
          <h2 className="text-[15px] font-medium text-[#efe9de]">Most active events</h2>
          <div className="mt-4 divide-y hairline">
            {eventCounts.slice(0, 7).map(({ event, count }) => (
              <div key={event.id} className="flex items-center justify-between py-2.5 text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedEventId(event.id);
                    setActiveTab('events');
                  }}
                  className="truncate text-left text-[#b4aa9d] transition-colors hover:text-[#efe9de]"
                >
                  {event.name}
                </button>
                <span className="ml-3 font-mono tabular-nums text-[#efe9de]">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* View switcher */}
      <div className="mt-8 flex flex-wrap gap-2 border-b hairline pb-4">
        {[
          { id: 'participants', label: 'By participant' },
          { id: 'events', label: 'By event' },
          { id: 'controls', label: 'Event controls' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`h-9 rounded-[8px] border px-4 text-[13px] transition-colors ${
              activeTab === tab.id
                ? 'border-[#cfa049]/65 bg-[#241f1e] text-[#efe9de] font-medium'
                : 'hairline bg-[#141111] text-[#b4aa9d] hover:text-[#efe9de]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: By Participant */}
      {activeTab === 'participants' && (
        <section className="mt-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:w-80">
              <Search
                size={15}
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#90867a]"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, roll number, or pass code"
                className="h-9 w-full rounded-[8px] border hairline bg-[#1a1615] pl-9 pr-3 text-[13px] text-[#efe9de] placeholder:text-[#90867a] focus:border-[#cfa049]"
              />
            </div>

            <div className="flex flex-wrap gap-2 sm:shrink-0 sm:flex-nowrap">
              <select
                value={houseFilter}
                onChange={(e) => setHouseFilter(e.target.value)}
                aria-label="Filter by house"
                className="h-9 rounded-[8px] border hairline bg-[#1a1615] px-3 text-[13px] text-[#efe9de] focus:border-[#cfa049]"
              >
                <option value="all">All houses</option>
                {HOUSES.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
                <option value="unassigned">Unassigned</option>
              </select>

              <select
                value={batchFilter}
                onChange={(e) => setBatchFilter(e.target.value)}
                aria-label="Filter by batch"
                className="h-9 rounded-[8px] border hairline bg-[#1a1615] px-3 text-[13px] text-[#efe9de] focus:border-[#cfa049]"
              >
                {batchOptions.map((b) => (
                  <option key={b} value={b}>
                    {b === 'all' ? 'All batches' : b}
                  </option>
                ))}
              </select>

              <select
                value={divisionFilter}
                onChange={(e) => setDivisionFilter(e.target.value)}
                aria-label="Filter by division"
                className="h-9 rounded-[8px] border hairline bg-[#1a1615] px-3 text-[13px] text-[#efe9de] focus:border-[#cfa049]"
              >
                <option value="all">All divisions</option>
                <option value="Boys">Boys</option>
                <option value="Girls">Girls</option>
              </select>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-[12px] border hairline bg-[#141111]">
            <table className="w-full min-w-[820px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b hairline text-[12px] font-medium text-[#90867a]">
                  <th className="px-4 py-3">Participant</th>
                  <th className="px-4 py-3">Roll no</th>
                  <th className="px-4 py-3">House</th>
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Division</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Events</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline">
                {filteredParticipants.map((p) => {
                  const pRegs = regsByParticipant[p.id] || [];
                  return (
                    <tr
                      key={p.id}
                      onClick={() => setDrawerParticipant(p)}
                      className="cursor-pointer transition-colors hover:bg-[#1a1615]"
                    >
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#efe9de]">{p.full_name}</p>
                        <p className="font-mono text-[11px] text-[#90867a]">{p.reg_code}</p>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[#efe9de]">
                        {p.roll_number}
                      </td>
                      <td className="px-4 py-3">
                        <HouseBadge houseId={p.house} />
                      </td>
                      <td className="px-4 py-3 text-[#b4aa9d]">{p.batch_year}</td>
                      <td className="px-4 py-3 text-[#b4aa9d]">{p.gender || '—'}</td>
                      <td className="px-4 py-3 font-mono tabular-nums text-[#b4aa9d]">{p.phone}</td>
                      <td className="px-4 py-3">
                        <div className="flex max-w-[300px] flex-wrap gap-1.5">
                          {pRegs.slice(0, 3).map((r) => (
                            <span
                              key={r.id}
                              className="rounded-[5px] border hairline bg-[#1a1615] px-2 py-0.5 text-[12px] text-[#b4aa9d]"
                            >
                              {eventsMap[r.event_id]?.name || r.event_id}
                            </span>
                          ))}
                          {pRegs.length > 3 && (
                            <span className="font-mono text-[12px] tabular-nums text-[#90867a]">
                              +{pRegs.length - 3}
                            </span>
                          )}
                          {pRegs.length === 0 && (
                            <span className="text-[12px] text-[#90867a]">Withdrawn</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {filteredParticipants.length === 0 && (
              <div className="p-10 text-center text-[14px] text-[#90867a]">
                No participants match the current filters.
              </div>
            )}
          </div>
        </section>
      )}

      {/* Tab 2: By Event */}
      {activeTab === 'events' && (
        <section className="mt-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              <select
                value={selectedEventId}
                onChange={(e) => setSelectedEventId(e.target.value)}
                aria-label="Select event"
                className="h-10 w-full rounded-[8px] border hairline bg-[#1a1615] px-3 text-[14px] text-[#efe9de] focus:border-[#cfa049] sm:w-80"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name} ({(regsByEvent[ev.id] || []).length})
                  </option>
                ))}
              </select>

              <select
                value={eventHouseFilter}
                onChange={(e) => setEventHouseFilter(e.target.value)}
                aria-label="Filter event registrants by house"
                className="h-10 rounded-[8px] border hairline bg-[#1a1615] px-3 text-[13px] text-[#efe9de] focus:border-[#cfa049]"
              >
                <option value="all">All houses</option>
                {HOUSES.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
                <option value="unassigned">Unassigned</option>
              </select>
            </div>

            <div className="font-mono text-[12px] tabular-nums text-[#90867a]">
              {selectedEventRegs.length} shown · {eventsMap[selectedEventId]?.team_size_label} ·{' '}
              {eventsMap[selectedEventId]?.slots_per_house_label}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-[12px] border hairline bg-[#141111]">
            <table className="w-full min-w-[760px] border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b hairline text-[12px] font-medium text-[#90867a]">
                  <th className="px-4 py-3">House</th>
                  <th className="px-4 py-3">Participant</th>
                  <th className="px-4 py-3">Roll no</th>
                  <th className="px-4 py-3">Batch</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Team name</th>
                  <th className="px-4 py-3">Teammates</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline">
                {selectedEventRegs.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setDrawerParticipant(r.participant)}
                    className="cursor-pointer transition-colors hover:bg-[#1a1615]"
                  >
                    <td className="px-4 py-3">
                      <HouseBadge houseId={r.participant.house} />
                    </td>
                    <td className="px-4 py-3 font-medium text-[#efe9de]">
                      {r.participant.full_name}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#efe9de]">
                      {r.participant.roll_number}
                    </td>
                    <td className="px-4 py-3 text-[#b4aa9d]">{r.participant.batch_year}</td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#b4aa9d]">
                      {r.participant.phone}
                    </td>
                    <td className="px-4 py-3 text-[#b4aa9d]">{r.team_name || '—'}</td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-[#b4aa9d]">
                      {r.teammates || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {selectedEventRegs.length === 0 && (
              <div className="p-10 text-center text-[14px] text-[#90867a]">
                No registrations match the current filters for this event.
              </div>
            )}
          </div>
        </section>
      )}

      {/* Tab 3: Event Controls */}
      {activeTab === 'controls' && (
        <section className="mt-5 overflow-x-auto rounded-[12px] border hairline bg-[#141111]">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b hairline text-[12px] font-medium text-[#90867a]">
                <th className="px-4 py-3">Event</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Format</th>
                <th className="px-4 py-3">Entries</th>
                <th className="px-4 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y hairline">
              {events.map((ev) => {
                const count = (regsByEvent[ev.id] || []).length;
                return (
                  <tr key={ev.id} className="hover:bg-[#1a1615]">
                    <td className="px-4 py-3 font-medium text-[#efe9de]">{ev.name}</td>
                    <td className="px-4 py-3 text-[#b4aa9d]">{ev.category}</td>
                    <td className="px-4 py-3 font-mono text-[12px] tabular-nums text-[#90867a]">
                      {ev.team_size_label} · {ev.slots_per_house_label}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-[#efe9de]">{count}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleEvent(ev)}
                        className={`inline-flex h-8 items-center gap-1.5 rounded-[6px] border px-3 text-[12px] font-medium transition-colors ${
                          ev.is_open
                            ? 'border-[#4cc38a]/35 bg-[#4cc38a]/10 text-[#4cc38a] hover:bg-[#4cc38a]/20'
                            : 'border-[#e5484d]/35 bg-[#e5484d]/10 text-[#e5484d] hover:bg-[#e5484d]/20'
                        }`}
                      >
                        {ev.is_open ? <Check size={13} strokeWidth={2} /> : <Lock size={12} strokeWidth={1.75} />}
                        <span>{ev.is_open ? 'Open' : 'Closed'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}

      {/* Participant Slide-Over Drawer */}
      {drawerParticipant && (
        <div
          className="fixed inset-0 z-50 flex justify-end overflow-hidden bg-black/70 backdrop-blur-xs"
          onClick={() => setDrawerParticipant(null)}
        >
          <div
            className="h-full w-full max-w-[440px] overflow-y-auto overscroll-contain border-l hairline-strong bg-[#141111] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                {drawerParticipant.house && HOUSE_MAP[drawerParticipant.house] && (
                  <img
                    src={HOUSE_MAP[drawerParticipant.house].crest}
                    alt={drawerParticipant.house}
                    className="h-12 w-12 rounded-full border hairline object-cover"
                  />
                )}
                <div>
                  <p className="font-mono text-[12px] text-[#cfa049]">{drawerParticipant.reg_code}</p>
                  <h3 className="mt-0.5 text-[20px] font-medium text-[#efe9de]">
                    {drawerParticipant.full_name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerParticipant(null)}
                aria-label="Close drawer"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border hairline bg-[#1a1615] text-[#b4aa9d] hover:text-[#efe9de]"
              >
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>

            <div className="mt-6 space-y-2.5 rounded-[12px] border hairline bg-[#1a1615] p-4 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[#90867a]">House</span>
                <select
                  value={drawerParticipant.house || ''}
                  disabled={updatingHouse}
                  onChange={(e) => handleHouseUpdate(drawerParticipant, e.target.value)}
                  aria-label="Assign house"
                  className="h-8 rounded-[6px] border hairline bg-[#141111] px-2.5 text-[13px] text-[#efe9de] focus:border-[#cfa049] disabled:opacity-60"
                >
                  <option value="">Unassigned</option>
                  {HOUSES.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-between">
                <span className="text-[#90867a]">Roll number</span>
                <span className="font-mono tabular-nums text-[#efe9de]">
                  {drawerParticipant.roll_number}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#90867a]">Batch</span>
                <span className="text-[#efe9de]">{drawerParticipant.batch_year}</span>
              </div>
              {drawerParticipant.gender && (
                <div className="flex justify-between">
                  <span className="text-[#90867a]">Division</span>
                  <span className="text-[#efe9de]">{drawerParticipant.gender}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#90867a]">Phone</span>
                <span className="font-mono tabular-nums text-[#efe9de]">{drawerParticipant.phone}</span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-[#90867a]">Email</span>
                <span className="truncate text-[#efe9de]">{drawerParticipant.email}</span>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-[13px] font-medium text-[#efe9de]">
                Registered events ({(regsByParticipant[drawerParticipant.id] || []).length})
              </p>
              <div className="mt-3 space-y-2.5">
                {(regsByParticipant[drawerParticipant.id] || []).map((reg) => (
                  <div key={reg.id} className="rounded-[10px] border hairline bg-[#1a1615] p-3.5">
                    <p className="text-[14px] font-medium text-[#efe9de]">
                      {eventsMap[reg.event_id]?.name || reg.event_id}
                    </p>
                    <p className="text-[12px] text-[#90867a]">
                      {eventsMap[reg.event_id]?.category}
                    </p>
                    {reg.team_name && (
                      <p className="mt-1.5 text-[12px] text-[#b4aa9d]">Team: {reg.team_name}</p>
                    )}
                    {reg.teammates && (
                      <p className="mt-1 text-[12px] text-[#b4aa9d]">Members: {reg.teammates}</p>
                    )}
                  </div>
                ))}
                {(regsByParticipant[drawerParticipant.id] || []).length === 0 && (
                  <p className="text-[13px] text-[#90867a]">No active events.</p>
                )}
              </div>
            </div>

            <div className="mt-8 border-t hairline pt-5">
              <button
                type="button"
                onClick={() => handleDeleteParticipant(drawerParticipant)}
                className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-[8px] border border-[#e5484d]/35 bg-[#e5484d]/10 text-[13px] font-medium text-[#e5484d] transition-colors hover:bg-[#e5484d]/20"
              >
                <Trash2 size={14} strokeWidth={1.5} />
                <span>Remove participant</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
