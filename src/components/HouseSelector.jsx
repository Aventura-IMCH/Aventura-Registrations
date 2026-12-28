import { Check } from 'lucide-react';
import { HOUSES } from '../data/houses';

export default function HouseSelector({ value, onChange, error }) {
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {HOUSES.map((house) => {
          const selected = value === house.id;
          return (
            <button
              key={house.id}
              type="button"
              onClick={() => onChange(house.id)}
              aria-pressed={selected}
              className={`group relative flex flex-col items-center rounded-[12px] border p-4 text-center transition-[border-color,background-color,transform] duration-150 ease-stage active:scale-[0.98] ${
                selected
                  ? 'border-[#cfa049]/65 bg-[#241f1e]'
                  : 'hairline bg-[#1a1615] hover:border-[#efe9de]/20 hover:bg-[#201b1a]'
              }`}
            >
              {selected && (
                <span
                  className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-[#cfa049] text-[#141111]"
                  aria-hidden="true"
                >
                  <Check size={12} strokeWidth={2.5} />
                </span>
              )}
              <div
                className={`mb-3 h-20 w-20 overflow-hidden rounded-full border transition-colors duration-150 ease-stage sm:h-24 sm:w-24 ${
                  selected ? 'border-[#cfa049]/70' : 'hairline'
                }`}
              >
                <img
                  src={house.crest}
                  alt={`${house.name} house emblem`}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
              <span className="text-[15px] font-medium text-[#efe9de]">{house.name}</span>
              <span className="mt-1 flex items-center gap-1.5 text-[12px] text-[#90867a]">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: house.accent }}
                />
                {house.subtle}
              </span>
            </button>
          );
        })}
      </div>
      {error && <p className="mt-2 text-[13px] text-[#e5484d]">{error}</p>}
    </div>
  );
}
