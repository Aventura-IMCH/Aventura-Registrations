import { useEffect } from 'react';
import { X } from 'lucide-react';
import { DiamondPip } from './OrnamentalMark';

export default function EventRulesModal({ event, onClose, selected, onToggle }) {
  useEffect(() => {
    if (!event) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [event, onClose]);

  if (!event) return null;

  const closed = event.is_open === false;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rules-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-[16px] border hairline-strong bg-[#1a1615] animate-stage-enter"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b hairline p-5 pb-4 sm:p-6 sm:pb-4">
          <div className="min-w-0">
            <p className="text-[12px] text-[#cfa049]">{event.category}</p>
            <h3
              id="rules-modal-title"
              className="mt-1 font-display text-[28px] font-medium leading-tight text-[#efe9de] sm:text-[32px]"
            >
              {event.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rules"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] border hairline bg-[#241f1e] text-[#b4aa9d] transition-colors hover:text-[#efe9de]"
          >
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-5 sm:p-6">
          <div className="grid grid-cols-2 gap-3 rounded-[10px] border hairline bg-[#141111] p-4">
            <div>
              <p className="text-[12px] text-[#90867a]">Team size</p>
              <p className="mt-1 font-mono text-[13px] tabular-nums text-[#efe9de]">
                {event.team_size_label}
              </p>
            </div>
            <div>
              <p className="text-[12px] text-[#90867a]">Slot rule</p>
              <p className="mt-1 font-mono text-[13px] tabular-nums text-[#efe9de]">
                {event.slots_per_house_label}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <p className="text-[13px] font-medium text-[#efe9de]">Rules and notes</p>
            <ul className="mt-3 space-y-2.5">
              {(event.rules && event.rules.length > 0 ? event.rules : [event.summary]).map((rule, idx) => (
                <li key={idx} className="flex items-start gap-3 text-[14px] leading-relaxed text-[#b4aa9d]">
                  <DiamondPip className="mt-2 text-[#cfa049]/80" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-3 border-t hairline bg-[#1a1615] p-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-[8px] border hairline bg-[#241f1e] px-4 text-[14px] text-[#efe9de] transition-colors hover:bg-[#2c2624]"
          >
            Close
          </button>
          {onToggle && (!closed || selected) && (
            <button
              type="button"
              onClick={() => {
                onToggle(event);
                onClose();
              }}
              className={`h-9 rounded-[8px] px-4 text-[14px] font-medium transition-colors ${
                selected
                  ? 'border hairline-strong bg-[#2c2624] text-[#efe9de] hover:bg-[#352e2c]'
                  : 'bg-[#cfa049] text-[#141111] hover:bg-[#dfb564]'
              }`}
            >
              {selected ? 'Remove from entry' : 'Select event'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
