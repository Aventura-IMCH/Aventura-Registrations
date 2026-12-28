import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, Search, X, AlertCircle } from 'lucide-react';
import { EVENT_CATEGORIES, DEFAULT_EVENTS } from '../data/events';
import { BATCH_YEARS } from '../data/houses';
import { fetchEvents, registerParticipant } from '../lib/store';
import HouseSelector from '../components/HouseSelector';
import EventCard from '../components/EventCard';
import EventRulesModal from '../components/EventRulesModal';
import ConfirmationPass from '../components/ConfirmationPass';
import { OrnamentalDivider } from '../components/OrnamentalMark';

const PAGE_SIZE = 6;

const MAJOR_SPORTS_IDS = new Set([
  'cricket',
  'volleyball',
  'throwball',
  'basketball',
  'kho-kho',
  'badminton',
]);

export default function RegisterPage() {
  const formRef = useRef(null);
  const reviewRef = useRef(null);

  const [events, setEvents] = useState(DEFAULT_EVENTS);
  const [activeCategory, setActiveCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [rulesEvent, setRulesEvent] = useState(null);

  // Participant details
  const [house, setHouse] = useState('');
  const [fullName, setFullName] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [batchYear, setBatchYear] = useState('');
  const [gender, setGender] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');

  // Selected events: { [eventId]: { team_name, teammates, notes } }
  const [selectedMap, setSelectedMap] = useState({});

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(null);

  useEffect(() => {
    let active = true;
    fetchEvents().then((list) => {
      if (active) setEvents(list);
    });
    return () => {
      active = false;
    };
  }, []);

  const eventsMap = useMemo(
    () => Object.fromEntries(events.map((e) => [e.id, e])),
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((ev) => {
      const catMatch = activeCategory === 'All' || ev.category === activeCategory;
      const searchMatch =
        !q ||
        ev.name.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        (ev.summary || '').toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
  }, [events, activeCategory, query]);

  const isFiltered = activeCategory !== 'All' || query.trim().length > 0;
  const displayedEvents = isFiltered ? filteredEvents : filteredEvents.slice(0, visibleCount);
  const hasMore = !isFiltered && visibleCount < filteredEvents.length;
  const canCollapse = !isFiltered && visibleCount > PAGE_SIZE && filteredEvents.length > PAGE_SIZE;

  const selectedIds = Object.keys(selectedMap);
  const majorSportsCount = selectedIds.filter((id) => MAJOR_SPORTS_IDS.has(id)).length;

  const toggleEvent = (ev) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (next[ev.id]) {
        delete next[ev.id];
      } else {
        next[ev.id] = { team_name: '', teammates: '', notes: '' };
      }
      return next;
    });
    setErrors((prev) => ({ ...prev, events: undefined }));
  };

  const updateTeamField = (eventId, field, value) => {
    setSelectedMap((prev) => ({
      ...prev,
      [eventId]: { ...prev[eventId], [field]: value },
    }));
  };

  const validate = () => {
    const next = {};
    if (!house) next.house = 'Select your house before submitting';
    if (!fullName.trim()) next.fullName = 'Enter your full name';
    if (!rollNumber.trim()) next.rollNumber = 'Enter your roll number';
    if (!batchYear) next.batchYear = 'Select your year or batch';
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) next.phone = 'Enter a valid 10-digit phone number';
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      next.email = 'Enter a valid email address';
    }
    if (selectedIds.length === 0) {
      next.events = 'Select at least one event to register';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate()) {
      const firstErr = document.querySelector('[data-field-error="true"]');
      if (firstErr) {
        firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setSubmitting(true);
    try {
      const payloadEvents = selectedIds.map((eventId) => ({
        event_id: eventId,
        team_name: selectedMap[eventId]?.team_name || '',
        teammates: selectedMap[eventId]?.teammates || '',
        notes: selectedMap[eventId]?.notes || '',
      }));

      const result = await registerParticipant({
        full_name: fullName,
        roll_number: rollNumber,
        house,
        batch_year: batchYear,
        gender,
        phone,
        email,
        events: payloadEvents,
      });

      setConfirmed(result);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setSubmitError(err.message || 'Could not complete registration. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setConfirmed(null);
    setHouse('');
    setFullName('');
    setRollNumber('');
    setBatchYear('');
    setGender('');
    setPhone('');
    setEmail('');
    setSelectedMap({});
    setErrors({});
    setSubmitError('');
  };

  if (confirmed) {
    return (
      <main className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <ConfirmationPass record={confirmed} eventsMap={eventsMap} onReset={resetForm} />
      </main>
    );
  }

  return (
    <main className="pb-24">
      {/* Hero Scene */}
      <section className="relative overflow-hidden border-b hairline bg-[#0f0c0c]">
        <div
          className="pointer-events-none absolute inset-0 bg-cover bg-right bg-no-repeat opacity-90 sm:opacity-100"
          style={{ backgroundImage: "url('/assets/hero-stage.webp')" }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0f0c0c] via-[#0f0c0c]/88 to-[#0f0c0c]/20 sm:via-[#0f0c0c]/65"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0f0c0c] to-transparent"
          aria-hidden="true"
        />

        <div className="relative mx-auto flex min-h-[540px] max-w-[1280px] items-center px-4 py-20 sm:min-h-[600px] sm:px-6 lg:px-8">
          <div className="max-w-[580px] animate-stage-enter">
            <img
              src="/assets/aventura-logo.webp"
              alt="Aventura 27"
              className="h-20 w-auto object-contain sm:h-28"
            />
            <h1 className="mt-6 font-display text-[40px] font-medium leading-[1.06] tracking-[-0.02em] text-[#efe9de] sm:text-[56px]">
              Claim your stage and house events
            </h1>
            <p className="mt-4 max-w-[460px] text-[15px] leading-relaxed text-[#b4aa9d] sm:text-[17px]">
              Pick your house, select every cultural, creative, literary, online, or sports event you are entering, and receive your pass in one step. Free entry across all events.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[#cfa049] px-5 text-[14px] font-medium text-[#141111] transition-colors duration-150 ease-stage hover:bg-[#dfb564] active:scale-[0.98]"
              >
                <span>Begin registration</span>
                <ArrowDown size={16} strokeWidth={1.75} />
              </button>
              <Link
                to="/manage"
                className="inline-flex h-11 items-center gap-1.5 px-2 text-[14px] text-[#efe9de] transition-colors duration-150 ease-stage hover:text-[#cfa049]"
              >
                <span>Add or withdraw events</span>
                <ArrowRight size={15} strokeWidth={1.5} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Registration Form */}
      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="mx-auto max-w-[1160px] px-4 pt-14 sm:px-6 lg:px-8"
      >
        {/* Step 1: House & Personal Details */}
        <section className="rounded-[16px] border hairline bg-[#141111] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[12px] text-[#cfa049]">Step 01</p>
              <h2 className="mt-1 font-display text-[32px] font-medium leading-tight text-[#efe9de]">
                House and participant details
              </h2>
            </div>
            <p className="text-[13px] text-[#90867a]">All entries are free</p>
          </div>

          <div className="mt-6" data-field-error={Boolean(errors.house)}>
            <label className="mb-3 block text-[13px] font-medium text-[#efe9de]">
              Choose your house
            </label>
            <HouseSelector
              value={house}
              onChange={(val) => {
                setHouse(val);
                setErrors((prev) => ({ ...prev, house: undefined }));
              }}
              error={errors.house}
            />
          </div>

          <OrnamentalDivider className="my-8" />

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div data-field-error={Boolean(errors.fullName)}>
              <label htmlFor="full-name" className="mb-2 block text-[13px] font-medium text-[#efe9de]">
                Full name
              </label>
              <input
                id="full-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setErrors((prev) => ({ ...prev, fullName: undefined }));
                }}
                placeholder="e.g. Ananya Krishnan"
                className="h-11 w-full rounded-[8px] border hairline bg-[#1a1615] px-3.5 text-[14px] text-[#efe9de] placeholder:text-[#90867a]/70 transition-colors focus:border-[#cfa049]"
              />
              {errors.fullName && <p className="mt-1.5 text-[12px] text-[#e5484d]">{errors.fullName}</p>}
            </div>

            <div data-field-error={Boolean(errors.rollNumber)}>
              <label htmlFor="roll-number" className="mb-2 block text-[13px] font-medium text-[#efe9de]">
                Roll number
              </label>
              <input
                id="roll-number"
                type="text"
                value={rollNumber}
                onChange={(e) => {
                  setRollNumber(e.target.value.toUpperCase());
                  setErrors((prev) => ({ ...prev, rollNumber: undefined }));
                }}
                placeholder="e.g. MBBS24042"
                className="h-11 w-full rounded-[8px] border hairline bg-[#1a1615] px-3.5 font-mono text-[14px] text-[#efe9de] placeholder:font-sans placeholder:text-[#90867a]/70 transition-colors focus:border-[#cfa049]"
              />
              {errors.rollNumber && <p className="mt-1.5 text-[12px] text-[#e5484d]">{errors.rollNumber}</p>}
            </div>

            <div data-field-error={Boolean(errors.phone)}>
              <label htmlFor="phone" className="mb-2 block text-[13px] font-medium text-[#efe9de]">
                Phone number
              </label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="10-digit WhatsApp number"
                className="h-11 w-full rounded-[8px] border hairline bg-[#1a1615] px-3.5 font-mono text-[14px] text-[#efe9de] placeholder:font-sans placeholder:text-[#90867a]/70 transition-colors focus:border-[#cfa049]"
              />
              {errors.phone ? (
                <p className="mt-1.5 text-[12px] text-[#e5484d]">{errors.phone}</p>
              ) : (
                <p className="mt-1.5 text-[12px] text-[#90867a]">
                  Last 4 digits verify you when adding or withdrawing events later
                </p>
              )}
            </div>

            <div data-field-error={Boolean(errors.email)}>
              <label htmlFor="email" className="mb-2 block text-[13px] font-medium text-[#efe9de]">
                Email address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="name@college.edu"
                className="h-11 w-full rounded-[8px] border hairline bg-[#1a1615] px-3.5 text-[14px] text-[#efe9de] placeholder:text-[#90867a]/70 transition-colors focus:border-[#cfa049]"
              />
              {errors.email && <p className="mt-1.5 text-[12px] text-[#e5484d]">{errors.email}</p>}
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
            <div className="sm:col-span-2" data-field-error={Boolean(errors.batchYear)}>
              <label className="mb-2 block text-[13px] font-medium text-[#efe9de]">Year or batch</label>
              <div className="flex flex-wrap gap-2">
                {BATCH_YEARS.map((yr) => {
                  const active = batchYear === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        setBatchYear(yr);
                        setErrors((prev) => ({ ...prev, batchYear: undefined }));
                      }}
                      className={`h-9 rounded-[8px] border px-3.5 text-[13px] transition-colors duration-150 ease-stage ${
                        active
                          ? 'border-[#cfa049]/65 bg-[#241f1e] text-[#efe9de] font-medium'
                          : 'hairline bg-[#1a1615] text-[#b4aa9d] hover:text-[#efe9de]'
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
              {errors.batchYear && <p className="mt-1.5 text-[12px] text-[#e5484d]">{errors.batchYear}</p>}
            </div>

            <div>
              <label className="mb-2 block text-[13px] font-medium text-[#efe9de]">
                Division <span className="font-normal text-[#90867a]">(for sports)</span>
              </label>
              <div className="flex gap-2">
                {['Boys', 'Girls'].map((opt) => {
                  const active = gender === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setGender(active ? '' : opt)}
                      className={`h-9 flex-1 rounded-[8px] border text-[13px] transition-colors duration-150 ease-stage ${
                        active
                          ? 'border-[#cfa049]/65 bg-[#241f1e] text-[#efe9de] font-medium'
                          : 'hairline bg-[#1a1615] text-[#b4aa9d] hover:text-[#efe9de]'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Step 2: Visual Event Selector */}
        <section
          className="mt-8 rounded-[16px] border hairline bg-[#141111] p-6 sm:p-8"
          data-field-error={Boolean(errors.events)}
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[12px] text-[#cfa049]">Step 02</p>
              <h2 className="mt-1 font-display text-[32px] font-medium leading-tight text-[#efe9de]">
                Select your events
              </h2>
              <p className="mt-1 text-[14px] text-[#b4aa9d]">
                Choose as many events as you wish across categories. Tap Rules on any card for slot limits and format details.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                size={16}
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#90867a]"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events"
                className="h-10 w-full rounded-[8px] border hairline bg-[#1a1615] pl-9 pr-3 text-[14px] text-[#efe9de] placeholder:text-[#90867a] focus:border-[#cfa049]"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {EVENT_CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              const count =
                cat === 'All' ? events.length : events.filter((e) => e.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat);
                    if (cat === 'All') setVisibleCount(PAGE_SIZE);
                  }}
                  className={`inline-flex h-9 items-center gap-2 rounded-[8px] border px-3 text-[13px] transition-colors duration-150 ease-stage ${
                    active
                      ? 'border-[#cfa049]/65 bg-[#241f1e] text-[#efe9de] font-medium'
                      : 'hairline bg-[#1a1615] text-[#b4aa9d] hover:text-[#efe9de]'
                  }`}
                >
                  <span>{cat}</span>
                  <span className="font-mono text-[11px] tabular-nums text-[#90867a]">{count}</span>
                </button>
              );
            })}
          </div>

          {majorSportsCount > 2 && (
            <div className="mt-4 flex items-start gap-2.5 rounded-[10px] border border-[#cfa049]/35 bg-[#cfa049]/10 px-4 py-3 text-[13px] text-[#efe9de]">
              <AlertCircle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#cfa049]" />
              <span>
                Note from the sports rules: one person may participate in only two major games. You have selected{' '}
                <span className="font-mono tabular-nums">{majorSportsCount}</span> major games — you can still submit now and adjust later with your event coordinator.
              </span>
            </div>
          )}

          {errors.events && (
            <p className="mt-4 text-[13px] text-[#e5484d]">{errors.events}</p>
          )}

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

          {filteredEvents.length === 0 && (
            <div className="mt-6 rounded-[12px] border hairline bg-[#1a1615] p-10 text-center">
              <p className="text-[14px] text-[#b4aa9d]">No events matched your search.</p>
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('All');
                  setQuery('');
                }}
                className="mt-3 text-[13px] text-[#cfa049] hover:underline"
              >
                Show all events
              </button>
            </div>
          )}
        </section>

        {/* Step 3: Review & Submit */}
        <section
          ref={reviewRef}
          className="mt-8 rounded-[16px] border hairline bg-[#141111] p-6 sm:p-8"
        >
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono text-[12px] text-[#cfa049]">Step 03</p>
              <h2 className="mt-1 font-display text-[32px] font-medium leading-tight text-[#efe9de]">
                Review and submit
              </h2>
            </div>
            <span className="font-mono text-[13px] tabular-nums text-[#90867a]">
              {selectedIds.length} event{selectedIds.length === 1 ? '' : 's'} selected
            </span>
          </div>

          {selectedIds.length === 0 ? (
            <div className="mt-6 rounded-[12px] border border-dashed hairline-strong bg-[#1a1615]/60 p-8 text-center">
              <p className="text-[14px] text-[#b4aa9d]">
                Select one or more events above to review your entry and add optional team details.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-3">
              {selectedIds.map((eventId) => {
                const ev = eventsMap[eventId];
                if (!ev) return null;
                const isGroup = ev.participation_type !== 'Solo';
                return (
                  <div
                    key={eventId}
                    className="rounded-[12px] border hairline bg-[#1a1615] p-4 sm:p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[15px] font-medium text-[#efe9de]">{ev.name}</p>
                        <p className="mt-0.5 font-mono text-[12px] tabular-nums text-[#90867a]">
                          {ev.category} · {ev.team_size_label} · {ev.slots_per_house_label}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleEvent(ev)}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[#90867a] transition-colors hover:bg-[#2c2624] hover:text-[#efe9de]"
                        aria-label={`Remove ${ev.name}`}
                      >
                        <X size={15} strokeWidth={1.5} />
                      </button>
                    </div>

                    {isGroup && (
                      <div className="mt-4 grid grid-cols-1 gap-3 border-t hairline pt-4 sm:grid-cols-2">
                        <div>
                          <label className="mb-1.5 block text-[12px] text-[#90867a]">
                            Team name <span className="text-[#90867a]/70">(optional)</span>
                          </label>
                          <input
                            type="text"
                            value={selectedMap[eventId]?.team_name || ''}
                            onChange={(e) => updateTeamField(eventId, 'team_name', e.target.value)}
                            placeholder="e.g. Team Alpha"
                            className="h-9 w-full rounded-[8px] border hairline bg-[#141111] px-3 text-[13px] text-[#efe9de] placeholder:text-[#90867a]/60 focus:border-[#cfa049]"
                          />
                        </div>
                        <div>
                          <label className="mb-1.5 block text-[12px] text-[#90867a]">
                            Teammates <span className="text-[#90867a]/70">(optional, names or roll numbers)</span>
                          </label>
                          <input
                            type="text"
                            value={selectedMap[eventId]?.teammates || ''}
                            onChange={(e) => updateTeamField(eventId, 'teammates', e.target.value)}
                            placeholder="Comma-separated list"
                            className="h-9 w-full rounded-[8px] border hairline bg-[#141111] px-3 text-[13px] text-[#efe9de] placeholder:text-[#90867a]/60 focus:border-[#cfa049]"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {submitError && (
            <div className="mt-5 flex items-start gap-2.5 rounded-[10px] border border-[#e5484d]/40 bg-[#e5484d]/10 px-4 py-3 text-[13px] text-[#efe9de]">
              <AlertCircle size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-[#e5484d]" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="mt-6 flex flex-col items-stretch justify-between gap-4 border-t hairline pt-6 sm:flex-row sm:items-center">
            <p className="text-[13px] text-[#90867a]">
              Changed your mind later? You can add or withdraw events anytime under Manage entry.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-11 items-center justify-center rounded-[8px] bg-[#cfa049] px-6 text-[14px] font-medium text-[#141111] transition-colors duration-150 ease-stage hover:bg-[#dfb564] active:scale-[0.98] disabled:opacity-60"
            >
              {submitting ? 'Submitting entry...' : 'Submit registration'}
            </button>
          </div>
        </section>
      </form>

      {/* Sticky summary bar when events are chosen */}
      {selectedIds.length > 0 && (
        <div className="no-print fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
          <div className="flex w-full max-w-[600px] items-center justify-between gap-4 rounded-[12px] border brass-hairline bg-[#1a1615]/95 px-4 py-3 backdrop-blur-md">
            <div className="min-w-0">
              <p className="font-mono text-[13px] font-medium tabular-nums text-[#efe9de]">
                {selectedIds.length} event{selectedIds.length === 1 ? '' : 's'} selected
              </p>
              <p className="truncate text-[12px] text-[#90867a]">
                {selectedIds
                  .map((id) => eventsMap[id]?.name || id)
                  .slice(0, 3)
                  .join(', ')}
                {selectedIds.length > 3 ? ` +${selectedIds.length - 3} more` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => reviewRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[8px] bg-[#cfa049] px-4 text-[13px] font-medium text-[#141111] transition-colors hover:bg-[#dfb564]"
            >
              <span>Review</span>
              <ArrowRight size={14} strokeWidth={1.75} />
            </button>
          </div>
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
