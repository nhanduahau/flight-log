"use client";
// Generic ARIA 1.2 combobox with a debounced remote search (BR-11). Used by
// AirportCombobox and AircraftCombobox.
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { DEBOUNCE_MS } from "@/lib/rules/constants";

export interface ComboboxProps<T> {
  id?: string;
  label: string;
  text: string;
  onTextChange: (text: string) => void;
  onSelect: (item: T) => void;
  onBlur?: () => void;
  search: (q: string, signal: AbortSignal) => Promise<T[]>;
  itemKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  invalid?: boolean;
  required?: boolean;
  describedBy?: string;
  placeholder?: string;
  disabled?: boolean;
  inputClassName?: string;
  testId?: string;
  autoCapitalize?: boolean;
}

export function Combobox<T>(p: ComboboxProps<T>) {
  const autoId = useId();
  const id = p.id ?? autoId;
  const listId = `${id}-list`;
  const [items, setItems] = useState<T[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [query, setQuery] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLUListElement>(null);
  const { search } = p;

  useEffect(() => {
    if (query === null) return;
    const q = query.trim();
    if (q.length < 1) return;
    const ac = new AbortController();
    const t = setTimeout(() => {
      search(q, ac.signal)
        .then((r) => {
          if (ac.signal.aborted) return;
          setItems(r);
          setActive(r.length ? 0 : -1);
          setOpen(true);
        })
        .catch(() => {});
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(t);
      ac.abort();
    };
  }, [query, search]);

  const close = () => {
    setOpen(false);
    setQuery(null);
    setItems([]);
    setActive(-1);
  };

  const choose = (item: T) => {
    p.onSelect(item);
    close();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setQuery(p.text.split(" · ")[0]);
        return;
      }
      if (!items.length) return;
      const next = (active + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      setActive(next);
      popup.current?.children[next]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      if (query !== null) e.preventDefault();
      if (open && active >= 0 && items[active]) {
        choose(items[active]);
      }
    } else if (e.key === "Escape") {
      if (query !== null) {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    }
  };

  const showList = open && !p.disabled;

  return (
    <div
      ref={wrap}
      className="relative"
      data-testid={p.testId}
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node | null)) {
          close();
          p.onBlur?.();
        }
      }}
    >
      <input
        id={id}
        type="text"
        role="combobox"
        aria-label={p.label}
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
        aria-invalid={p.invalid || undefined}
        aria-required={p.required}
        aria-describedby={p.describedBy}
        autoComplete="off"
        spellCheck={false}
        placeholder={p.placeholder}
        disabled={p.disabled}
        className={`fl-input pr-8 ${p.inputClassName ?? ""}`}
        value={p.text}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          p.onTextChange(e.target.value);
          // Retire the previous suggestions immediately, including during the debounce.
          close();
          if (e.target.value.trim()) setQuery(e.target.value);
        }}
        onKeyDown={onKeyDown}
      />
      <svg
        aria-hidden="true"
        viewBox="0 0 20 20"
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      >
        <circle cx="8.5" cy="8.5" r="5.7" />
        <path d="m13 13 4.5 4.5" strokeLinecap="round" />
      </svg>
      <ul
        ref={popup}
        id={listId}
        role="listbox"
        aria-label={`Gợi ý ${p.label}`}
        hidden={!showList}
        className="absolute left-0 z-50 mt-1.5 max-h-60 w-full overflow-auto overscroll-contain rounded-xl border border-slate-600 bg-surface p-1 shadow-xl shadow-black/40"
      >
        {showList && items.length === 0 && (
          <li className="px-3 py-2 text-muted" role="presentation">
            Không có kết quả
          </li>
        )}
        {showList &&
          items.map((it, i) => (
            <li
              key={p.itemKey(it)}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              data-value={p.itemKey(it)}
              className={`cursor-pointer rounded-lg px-2.5 py-2.5 ${i === active ? "bg-info/12" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(it)}
            >
              {p.renderItem(it)}
            </li>
          ))}
      </ul>
    </div>
  );
}
