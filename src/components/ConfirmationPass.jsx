import { useState } from 'react';
import { Check, Copy, Printer, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { HOUSE_MAP } from '../data/houses';
import { OrnamentalDivider } from './OrnamentalMark';

export default function ConfirmationPass({ record, eventsMap, onReset }) {
  const [copied, setCopied] = useState(false);
  const { participant, events } = record;
  const house = participant.house ? HOUSE_MAP[participant.house] : null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(participant.reg_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="mx-auto max-w-[680px] animate-stage-enter py-10">
      <div className="mb-6 text-center">
        <p className="text-[13px] text-[#cfa049]">Registration recorded</p>
        <h2 className="mt-2 font-display text-[40px] font-medium leading-tight text-[#efe9de]">
          Your pass is ready
        </h2>
        <p className="mt-2 text-[14px] text-[#b4aa9d]">
          Save your pass code or print this ticket. You can add or withdraw events anytime using your roll number and the last 4 digits of your phone number.
        </p>
      </div>

      <div className="print-pass relative overflow-hidden rounded-[16px] border brass-hairline bg-[#1a1615]">
        <div className="flex flex-col justify-between gap-4 border-b hairline p-6 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            {house && (
              <img
                src={house.crest}
                alt={house.name}
                className="h-14 w-14 rounded-full border hairline object-cover"
              />
            )}
            <div>
              <p className="text-[12px] text-[#90867a]">Aventura 27 participant pass</p>
              <h3 className="mt-0.5 text-[22px] font-medium text-[#efe9de]">{participant.full_name}</h3>
              <p className="mt-0.5 font-mono text-[13px] tabular-nums text-[#b4aa9d]">
                {participant.roll_number}
                {house ? ` · ${house.name}` : ''}
                {' · '}
                {participant.batch_year}
                {participant.gender ? ` · ${participant.gender}` : ''}
              </p>
            </div>
          </div>

          <div className="sm:text-right">
            <p className="text-[12px] text-[#90867a]">Pass code</p>
            <button
              type="button"
              onClick={handleCopy}
              className="mt-1 inline-flex items-center gap-2 rounded-[8px] border hairline bg-[#241f1e] px-3 py-1.5 font-mono text-[14px] font-medium tabular-nums text-[#cfa049] transition-colors hover:bg-[#2c2624]"
            >
              <span>{participant.reg_code}</span>
              {copied ? <Check size={14} strokeWidth={2} /> : <Copy size={14} strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="flex items-center justify-between">
            <p className="text-[13px] font-medium text-[#efe9de]">Registered events</p>
            <span className="font-mono text-[12px] tabular-nums text-[#90867a]">
              {events.length} selected
            </span>
          </div>

          <div className="mt-3 divide-y hairline rounded-[10px] border hairline bg-[#141111]">
            {events.map((reg) => {
              const ev = eventsMap[reg.event_id];
              return (
                <div key={reg.event_id} className="flex flex-col justify-between gap-2 px-4 py-3 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-[14px] font-medium text-[#efe9de]">{ev?.name || reg.event_id}</p>
                    <p className="text-[12px] text-[#90867a]">
                      {ev?.category}
                      {reg.team_name ? ` · Team: ${reg.team_name}` : ''}
                    </p>
                    {reg.teammates && (
                      <p className="mt-1 text-[12px] text-[#b4aa9d]">Members: {reg.teammates}</p>
                    )}
                  </div>
                  <span className="font-mono text-[12px] tabular-nums text-[#90867a] shrink-0">
                    {ev?.team_size_label}
                  </span>
                </div>
              );
            })}
          </div>

          <OrnamentalDivider className="my-6" />

          <div className="grid grid-cols-1 gap-3 text-[13px] sm:grid-cols-2">
            <div>
              <span className="text-[#90867a]">Phone: </span>
              <span className="font-mono tabular-nums text-[#efe9de]">{participant.phone}</span>
            </div>
            <div>
              <span className="text-[#90867a]">Email: </span>
              <span className="text-[#efe9de]">{participant.email}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="no-print mt-6 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center gap-2 rounded-[8px] border hairline bg-[#1a1615] px-4 text-[14px] text-[#efe9de] transition-colors hover:bg-[#241f1e]"
        >
          <Printer size={16} strokeWidth={1.5} />
          <span>Print or save pass</span>
        </button>
        <Link
          to="/manage"
          className="inline-flex h-10 items-center gap-2 rounded-[8px] bg-[#cfa049] px-4 text-[14px] font-medium text-[#141111] transition-colors hover:bg-[#dfb564]"
        >
          <span>Manage entry later</span>
          <ArrowRight size={16} strokeWidth={1.5} />
        </Link>
        {onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex h-10 items-center px-3 text-[14px] text-[#b4aa9d] transition-colors hover:text-[#efe9de]"
          >
            Register another student
          </button>
        )}
      </div>
    </div>
  );
}
