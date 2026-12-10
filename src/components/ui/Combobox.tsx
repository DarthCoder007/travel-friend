'use client';

import { useId, useState } from 'react';

export interface ComboOption {
  id: string;
  label: string;
  /** Small grey text after the label (country, region…). */
  sub?: string;
  /** Right-aligned mono text (airport code, neighbourhood count…). */
  code?: string;
}

type Props = {
  label: string;
  value: string | null;
  /** The currently selected option (to show when not typing). */
  selected?: ComboOption;
  onChange: (id: string) => void;
  /** Options for the typed text; an empty string asks for the default list. */
  search: (text: string) => ComboOption[];
  placeholder?: string;
  defaultListTitle?: string;
  emptyText?: string;
};

/** Accessible autocomplete (ARIA combobox + listbox, keyboard support). */
export function Combobox({
  label,
  value,
  selected,
  onChange,
  search,
  placeholder,
  defaultListTitle = 'Popüler',
  emptyText = 'Eşleşme yok.',
}: Props) {
  const id = useId();
  const listId = `${id}-list`;
  const [draft, setDraft] = useState<string | null>(null); // text while typing
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const results = search(draft ?? '');
  const optionId = (o: ComboOption) => `${id}-${o.id}`;

  const choose = (optionValue: string) => {
    onChange(optionValue);
    setDraft(null);
    setOpen(false);
  };

  return (
    <div className="relative">
      <label htmlFor={id} className="mb-1.5 block text-xs font-medium text-ocean-900/60">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && results[active] ? optionId(results[active]) : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={draft ?? (value ? (selected?.label ?? '') : '')}
          onFocus={(e) => {
            e.currentTarget.select();
            setActive(0);
            setOpen(true);
          }}
          onChange={(e) => {
            setDraft(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onBlur={() => {
            setDraft(null);
            setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActive((i) => Math.min(i + 1, results.length - 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActive((i) => Math.max(i - 1, 0));
            } else if (e.key === 'Enter' && open && results[active]) {
              e.preventDefault();
              choose(results[active].id);
            } else if (e.key === 'Escape') {
              setDraft(null);
              setOpen(false);
            }
          }}
          className="min-h-12 w-full rounded-2xl border border-ocean-100 bg-ocean-50/60 pr-20 pl-4 text-sm font-medium text-ocean-950 outline-none transition placeholder:font-normal placeholder:text-ocean-900/40 focus:border-ocean-400 focus:bg-white focus:ring-4 focus:ring-ocean-100"
        />
        {selected?.code && value && draft == null && (
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center font-mono text-xs text-ocean-900/40">
            {selected.code}
          </span>
        )}
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute z-30 mt-1 max-h-80 w-full min-w-64 overflow-auto rounded-2xl bg-white p-1 shadow-xl ring-1 ring-ocean-100">
          {!draft && (
            <li role="presentation" className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-ocean-900/40 uppercase">
              {defaultListTitle}
            </li>
          )}
          {results.map((o, i) => (
            <li
              key={o.id}
              id={optionId(o)}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(o.id)}
              className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm ${
                i === active ? 'bg-ocean-50 text-ocean-800' : 'text-ocean-950'
              }`}>
              <span>
                <span className="font-medium">{o.label}</span>
                {o.sub && <span className="ml-1.5 text-xs text-ocean-900/50">{o.sub}</span>}
              </span>
              {o.code && <span className="font-mono text-xs text-ocean-900/50">{o.code}</span>}
            </li>
          ))}
          {results.length === 0 && (
            <li role="presentation" className="px-3 py-3 text-sm text-ocean-900/50">
              {emptyText}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
