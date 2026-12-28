import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Check, AlertCircle, ArrowLeft, LogOut } from 'lucide-react';
import { EVENT_CATEGORIES, DEFAULT_EVENTS } from '../data/events';
import { HOUSE_MAP } from '../data/houses';
import { fetchEvents, lookupRegistration, syncParticipantEvents } from '../lib/store';
import EventCard from '../components/EventCard';
import EventRulesModal from '../components/EventRulesModal';

const PAGE_SIZE = 6;

export default function ManagePage() {
  const [events, setEvents] = useState(DEFAULT_EVENTS);
  const [rollInput, setRollInput] = useState('');
  const [last4Input, setLast4Input] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [loading, setLoading] = useState(false);

  const [participant, setParticipant] = useState(null);
  const [selectedMap, setSelectedMap] = useState({});
  const [initialIds, setInitialIds] = useState(new Set());

  const [activeCategory, setActiveCategory] = useState('All');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [rulesEvent, setRulesEvent] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    fetchEvents().then(setEvents);
  }, []);

  const eventsMap = useMemo(
    () => Object.fromEntries(events.map((e) => [e.id, e])),
    [events]
  );

  const filteredEvents = useMemo(() => {
    if (activeCategory === 'All') return events;
    return events.filter((e) => e.category === activeCategory);
  }, [events, activeCategory]);

  const isFiltered = activeCategory !== 'All';
  const displayedEvents = isFiltered ? filteredEvents : filteredEvents.slice(0, visibleCount);
  const hasMore = !isFiltered && visibleCount < filteredEvents.length;
  const canCollapse = !isFiltered && visibleCount > PAGE_SIZE && filteredEvents.length > PAGE_SIZE;

  const handleLookup = async (e) => {
    e.preventDefault();
    setLookupError('');
    setSaveMessage('');
    if (!rollInput.trim() || last4Input.replace(/\D/g, '').length !== 4) {
      setLookupError('Enter your roll number and the last 4 digits of your registered phone number.');
      return;
    }

    setLoading(true);
    try {
      const res = await lookupRegistration(rollInput, last4Input);
      if (!res || !res.participant) {
        setLookupError('No matching entry found. Check your roll number and last 4 phone digits.');
        return;
      }
      setParticipant(res.participant);
      const map = {};
      const ids = new Set();
      for (const reg of res.events || []) {
        map[reg.event_id] = {
          team_name: reg.team_name || '',
          teammates: reg.teammates || '',
          notes: reg.notes || '',
        };
        ids.add(reg.event_id);
      }
      setSelectedMap(map);
      setInitialIds(ids);
    } catch (err) {
      setLookupError(err.message || 'Lookup failed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const toggleEvent = (ev) => {
    setSaveMessage('');
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[ev.id]) {
        delete next[ev.id];
      } else {
        next[ev.id] = { team_name: '', teammates: '', notes: '' };
      }
      return next;
    });
  };

  const handleSave = async () => {
    setSaveError('');
    setSaveMessage('');
    setSaving(true);
    try {
      const payload = Object.keys(selectedMap).map((eventId) => ({
        event_id: eventId,
        team_name: selectedMap[eventId]?.team_name || '',
        teammates: selectedMap[eventId]?.teammates || '',
        notes: selectedMap[eventId]?.notes || '',
      }));
      const res = await syncParticipantEvents(participant.roll_number, last4Input, payload);
      setParticipant(res.participant);
      const nextIds = new Set((res.events || []).map((r) => r.event_id));
      setInitialIds(nextIds);
      setSaveMessage('Your event list has been updated.');
    } catch (err) {
      setSaveError(err.message || 'Could not update your registration.');
    } finally {
      setSaving(false);
    }
  };

  const currentIds = Object.keys(selectedMap);
  const addedCount = currentIds.filter((id) => !initialIds.has(id)).length;
  const removedCount = [...initialIds].filter((id) => !selectedMap[id]).length;
  const house = participant?.house ? HOUSE_MAP[participant.house] : null;

  return (
    <main className="mx-auto min-h-[75vh] max-w-[1160px] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] text-[#90867a] transition-colors hover:text-[#efe9de]"
        >
          <ArrowLeft size={14} strokeWidth={1.5} />
          <span>Back to registration</span>
        </Link>
        <h1 className="mt-4 font-display text-[36px] font-medium leading-tight text-[#efe9de] sm:text-[44px]">
          Manage your entry
        </h1>
        <p className="mt-2 max-w-[560px] text-[15px] text-[#b4aa9d]">
          Add new events or withdraw from events you registered for earlier using your roll number and the last 4 digits of your phone number.
        </p>
      </div>

      {!participant ? (
        <form
          onSubmit={handleLookup}
          className="max-w-[460px] rounded-[16px] border hairline bg-[#141111] p-6 sm:p-8"
        >
          <div>
            <label htmlFor="manage-roll" className="mb-2 block text-[13px] font-medium text-[#efe9de]">
              Roll number
            </label>
            <input
              id="manage-roll"
              type="text"
              value={rollInput}
              onChange={(e) => setRollInput(e.target.value.toUpperCase())}
              placeholder="e.g. MBBS24042"
              className="h-11 w-full rounded-[8px] border hairline bg-[#1a1615] px-3.5 font-mono text-[14px] text-[#efe9de] placeholder:font-sans placeholder:text-[#90867a]/70 focus:border-[#cfa049]"
            />
          </div>

          <div className="mt-4">
            <label htmlFor="manage-last4" className="mb-2 block text-[13px] font-medium text-[#efe9de]">
              Last 4 digits of phone number
            </label>
            <input
              id="manage-last4"
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={last4Input}
              onChange={(e) => setLast4Input(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="4 digits"
              className="h-11 w-full rounded-[8px] border hairline bg-[#1a1615] px-3.5 font-mono text-[14px] tracking-[0.18em] text-[#efe9de] placeholder:font-sans placeholder:tracking-normal placeholder:text-[#90867a]/70 focus:border-[#cfa049]"
            />
          </div>

          {lookupError && (
            <div className="mt-4 flex items-start gap-2 rounded-[8px] border border-[#e5484d]/35 bg-[#e5484d]/10 px-3 py-2.5 text-[13px] text-[#efe9de]">
              <AlertCircle size={15} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#e5484d]" />
              <span>{lookupError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-6 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[8px] bg-[#cfa049] text-[14px] font-medium text-[#141111] transition-colors hover:bg-[#dfb564] disabled:opacity-60"
          >
            <Search size={16} strokeWidth={1.75} />
            <span>{loading ? 'Looking up entry...' : 'Find my registration'}</span>
          </button>
        </form>
      ) : (
        <div className="space-y-6 animate-stage-enter">
          {/* Participant header card */}
          <div className="flex flex-col justify-between gap-4 rounded-[16px] border hairline bg-[#141111] p-6 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              {house && (
                <img
                  src={house.crest}
                  alt={house.name}
                  className="h-14 w-14 rounded-full border hairline object-cover"
                />
              )}
              <div>
                <p className="text-[12px] text-[#cfa049]">Pass {participant.reg_code}</p>
                <h2 className="text-[20px] font-medium text-[#efe9de]">{participant.full_name}</h2>
                <p className="font-mono text-[13px] tabular-nums text-[#90867a]">
                  {participant.roll_number}
                  {house ? ` · ${house.name}` : ''}
                  {' · '}
                  {participant.batch_year}
                  {participant.gender ? ` · ${participant.gender}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setParticipant(null);
                setSelectedMap({});
                setSaveMessage('');
                setSaveError('');
              }}
              className="inline-flex h-9 items-center gap-2 self-start rounded-[8px] border hairline bg-[#1a1615] px-3.5 text-[13px] text-[#b4aa9d] transition-colors hover:text-[#efe9de] sm:self-auto"
            >
              <LogOut size={14} strokeWidth={1.5} />
              <span>Switch student</span>
            </button>
          </div>

          {/* Event selection grid */}
          <section className="rounded-[16px] border hairline bg-[#141111] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h3 className="font-display text-[28px] font-medium text-[#efe9de]">
                  Add or withdraw events
                </h3>
                <p className="mt-1 text-[13px] text-[#90867a]">
                  Checked events stay in your entry. Uncheck an event to withdraw, then save changes below.
                </p>
              </div>
              <div className="font-mono text-[12px] tabular-nums text-[#b4aa9d]">
                {currentIds.length} active
                {addedCount > 0 ? ` · +${addedCount} added` : ''}
                {removedCount > 0 ? ` · -${removedCount} removed` : ''}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {EVENT_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat);
                    if (cat === 'All') setVisibleCount(PAGE_SIZE);
                  }}
                  className={`h-8 rounded-[8px] border px-3 text-[13px] transition-colors ${
                    activeCategory === cat
                      ? 'border-[#cfa049]/65 bg-[#241f1e] text-[#efe9de] font-medium'
                      : 'hairline bg-[#1a1615] text-[#b4aa9d] hover:text-[#efe9de]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {displayedEvents.map((ev) => (
                <EventCard
                  key={ev.id}
                  event={ev}
                  selected={Boolean(selectedMap[ev.id])}
                  onToggle={toggleEvent}
                  onOpenRules={setRulesEvent}
                />
              ))}
            </div>

            {(hasMore || canCollapse) && (
              <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t hairline pt-5 sm:flex-row">
                <p className="font-mono text-[12px] tabular-nums text-[#90867a]">
                  Showing {displayedEvents.length} of {filteredEvents.length} events
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {hasMore && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleCount((prev) => Math.min(prev + PAGE_SIZE, filteredEvents.length))
                        }
                        className="h-9 rounded-[8px] border hairline-strong bg-[#1a1615] px-4 text-[13px] font-medium text-[#efe9de] transition-colors hover:border-[#cfa049]/55 hover:bg-[#241f1e]"
                      >
                        Show more events ({Math.min(PAGE_SIZE, filteredEvents.length - displayedEvents.length)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisibleCount(filteredEvents.length)}
                        className="h-9 px-2 text-[13px] text-[#b4aa9d] transition-colors hover:text-[#cfa049]"
                      >
                        Show all
                      </button>
                    </>
                  )}
                  {canCollapse && (
                    <button
                      type="button"
                      onClick={() => setVisibleCount(PAGE_SIZE)}
                      className="h-9 px-2 text-[13px] text-[#90867a] transition-colors hover:text-[#efe9de]"
                    >
                      Show fewer
                    </button>
                  )}
                </div>
              </div>
            )}

            {saveMessage && (
              <div className="mt-6 flex items-center gap-2 rounded-[8px] border border-[#4cc38a]/35 bg-[#4cc38a]/10 px-4 py-3 text-[13px] text-[#efe9de]">
                <Check size={16} strokeWidth={2} className="text-[#4cc38a]" />
                <span>{saveMessage}</span>
              </div>
            )}

            {saveError && (
              <div className="mt-6 flex items-center gap-2 rounded-[8px] border border-[#e5484d]/35 bg-[#e5484d]/10 px-4 py-3 text-[13px] text-[#efe9de]">
                <AlertCircle size={16} strokeWidth={1.5} className="text-[#e5484d]" />
                <span>{saveError}</span>
              </div>
            )}

            <div className="mt-6 flex flex-col justify-between gap-3 border-t hairline pt-6 sm:flex-row sm:items-center">
              <p className="text-[13px] text-[#90867a]">
                {currentIds.length === 0
                  ? 'Saving with zero events selected withdraws you from all events.'
                  : `Selected: ${currentIds.map((id) => eventsMap[id]?.name || id).join(', ')}`}
              </p>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex h-10 shrink-0 items-center justify-center rounded-[8px] bg-[#cfa049] px-5 text-[14px] font-medium text-[#141111] transition-colors hover:bg-[#dfb564] disabled:opacity-60"
              >
                {saving ? 'Saving changes...' : 'Save changes'}
              </button>
            </div>
          </section>
        </div>
      )}

      <EventRulesModal
        event={rulesEvent}
        selected={rulesEvent ? Boolean(selectedMap[rulesEvent.id]) : false}
        onToggle={toggleEvent}
        onClose={() => setRulesEvent(null)}
      />
    </main>
  );
}
