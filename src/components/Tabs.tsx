








































































































































































































































































































import React from 'react';

export interface TabDef<K extends string = string> {
  key: K;
  label: string;
}

export default function Tabs<K extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: TabDef<K>[];
  active: K;
  onChange: (k: K) => void;
}) {
  return (
    <div className="rounded-2xl border bg-white/75 p-1.5 shadow-sm backdrop-blur -mx-4 px-4 sm:mx-0 sm:px-1.5" style={{ borderColor: 'var(--linea)' }}>
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label="Secciones del tablero">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            aria-pressed={active === t.key}
            className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-semibold transition duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--dorado-oscuro)] ${
              active === t.key
                ? 'bg-[var(--granate)] text-white shadow-sm'
                : 'text-[var(--texto-sec)] hover:bg-[var(--crema)] hover:text-[var(--ink)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}
