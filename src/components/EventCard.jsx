import { Check, Info, Lock } from 'lucide-react';

export default function EventCard({ event, selected, onToggle, onOpenRules }) {
  const closed = event.is_open === false;

  return (
    <div
      className={`group relative flex h-full flex-col rounded-[12px] border p-5 transition-[border-color,background-color] duration-150 ease-stage ${
        closed
          ? 'hairline bg-[#141111] opacity-65'
          : selected
            ? 'border-[#cfa049]/65 bg-[#241f1e]'
            : 'hairline bg-[#1a1615] hover:border-[#efe9de]/20 hover:bg-[#1f1a19]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          disabled={closed && !selected}
          onClick={() => onToggle(event)}
          className="flex flex-1 flex-col items-start text-left disabled:cursor-not-allowed"
          aria-pressed={selected}
        >
          <div className="flex items-center gap-2">
            <span className="text-[15px] font-medium leading-snug text-[#efe9de]">{event.name}</span>
          </div>
          <span className="mt-1 text-[12px] text-[#90867a]">{event.category}</span>
        </button>

        <button
          type="button"
          disabled={closed && !selected}
          onClick={() => onToggle(event)}
          aria-label={selected ? `Remove ${event.name}` : `Select ${event.name}`}
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border transition-colors duration-150 ease-stage active:scale-[0.96] disabled:cursor-not-allowed ${
            selected
              ? 'border-[#cfa049] bg-[#cfa049] text-[#141111]'
              : closed
                ? 'hairline bg-[#141111] text-[#90867a]'
                : 'hairline-strong bg-[#141111] text-transparent group-hover:border-[#cfa049]/50'
          }`}
        >
          {closed && !selected ? (
            <Lock size={12} strokeWidth={1.75} className="text-[#90867a]" />
          ) : (
            <Check size={14} strokeWidth={2.5} />
          )}
        </button>
      </div>

      <p className="mt-3 flex-1 text-[13px] leading-relaxed text-[#b4aa9d]">{event.summary}</p>

      <div className="mt-4 flex items-center justify-between gap-2 border-t hairline pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[12px] tabular-nums text-[#90867a]">
          <span>{event.team_size_label}</span>
          <span className="text-[#efe9de]/20" aria-hidden="true">
            /
          </span>
          <span>{closed ? 'Closed' : event.slots_per_house_label}</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenRules(event);
          }}
          className="inline-flex h-7 items-center gap-1 rounded-[6px] px-2 text-[12px] text-[#b4aa9d] transition-colors duration-150 ease-stage hover:bg-[#2c2624] hover:text-[#efe9de]"
        >
          <Info size={14} strokeWidth={1.5} />
          <span>Rules</span>
        </button>
      </div>
    </div>
  );
}
