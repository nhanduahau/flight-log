"use client";
// M03 Chuyến bay: search (debounced), year, aircraft and route filters, sortable table,
// PAGE_SIZE per batch with infinite scroll + "Tải thêm" (SR-F-25..28).
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { msg } from "@/lib/messages";
import type { FlightListResponse, FlightSort, FlightView, StatsResponse } from "@/lib/types";
import { DEBOUNCE_MS, PAGE_SIZE } from "@/lib/rules/constants";
import { formatInt } from "@/lib/rules/format";
import { api, qs } from "./api";
import { useApp } from "./AppContext";
import { FlightTable, type SortState } from "./FlightTable";
import { Spinner } from "./Spinner";
import { YearFilter } from "./YearFilter";

const DEFAULT_ORDER: Record<FlightSort, "asc" | "desc"> = {
  date: "desc",
  flight_number: "asc",
  distance: "desc",
  duration: "desc",
};

export function FlightsView() {
  const { unit, version, openEdit, openAdd } = useApp();
  const params = useSearchParams();
  const router = useRouter();

  const rawRoute = params.get("route");
  const route = rawRoute && /^[A-Za-z]{3}-[A-Za-z]{3}$/.test(rawRoute) ? rawRoute.toUpperCase() : null;
  const routeCodes = route ? route.split("-").sort() : null;

  const [year, setYear] = useState<string | null>(() => {
    const y = params.get("year");
    return y && /^\d{4}$/.test(y) ? y : null;
  });
  const [aircraft, setAircraft] = useState<string>(() => params.get("aircraft") ?? "");
  const [text, setText] = useState(() => params.get("q") ?? "");
  const [q, setQ] = useState(text.trim());
  const [sort, setSort] = useState<SortState>({ sort: "date", order: "desc" });

  const [items, setItems] = useState<FlightView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [options, setOptions] = useState<{ years: string[]; aircraft: string[] }>({ years: [], aircraft: [] });
  const reqId = useRef(0);
  const sentinel = useRef<HTMLDivElement>(null);

  // Debounce the search box (BR-11).
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text]);

  // Filter options: years with flights and aircraft types used.
  useEffect(() => {
    let live = true;
    void api<StatsResponse>("/api/stats").then((r) => {
      if (!live || !r.ok) return;
      setOptions({
        years: r.data.years,
        aircraft: r.data.by_aircraft.map((a) => a.icao_type).filter((x): x is string => !!x).sort(),
      });
    });
    return () => {
      live = false;
    };
  }, [version]);

  const query = useCallback(
    (c: string | null) =>
      `/api/flights${qs({
        year,
        q,
        aircraft: aircraft || null,
        route,
        sort: sort.sort,
        order: sort.order,
        limit: PAGE_SIZE,
        cursor: c,
      })}`,
    [year, q, aircraft, route, sort],
  );

  // First page whenever a filter changes or data was written.
  useEffect(() => {
    const id = ++reqId.current;
    let live = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    void api<FlightListResponse>(query(null)).then((r) => {
      if (!live || id !== reqId.current) return;
      setLoading(false);
      if (r.ok) {
        setItems(r.data.items);
        setCursor(r.data.next_cursor);
        setTotal(r.data.total);
        setError(null);
      } else {
        setError(r.message);
      }
    });
    return () => {
      live = false;
    };
  }, [query, version]);

  const loadMore = useCallback(() => {
    if (!cursor || loading) return;
    const id = ++reqId.current;
    setLoading(true);
    void api<FlightListResponse>(query(cursor)).then((r) => {
      if (id !== reqId.current) return;
      setLoading(false);
      if (r.ok) {
        setItems((prev) => {
          const seen = new Set(prev.map((f) => f.id));
          return [...prev, ...r.data.items.filter((f) => !seen.has(f.id))];
        });
        setCursor(r.data.next_cursor);
        setTotal(r.data.total);
      } else setError(r.message);
    });
  }, [cursor, loading, query]);

  // Load the next batch when the end of the list scrolls into view.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore();
      },
      { rootMargin: "0px 0px 120px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, loadMore]);

  const onSort = (s: FlightSort) =>
    setSort((cur) =>
      cur.sort === s ? { sort: s, order: cur.order === "asc" ? "desc" : "asc" } : { sort: s, order: DEFAULT_ORDER[s] },
    );

  const clearRoute = () => {
    const p = new URLSearchParams(params.toString());
    p.delete("route");
    const s = p.toString();
    router.push(s ? `/flights?${s}` : "/flights", { scroll: false });
  };

  const filtered = !!(q || year || aircraft || route);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-5 md:px-6" data-testid="flights-page">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="fl-title">Chuyến bay</h1>
        <span className="text-muted" data-testid="flight-count" aria-live="polite">
          {total === null ? "" : `${formatInt(total)} chuyến`}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <label htmlFor="fl-search" className="sr-only">
            Tìm chuyến bay
          </label>
          <input
            id="fl-search"
            type="search"
            className="fl-input"
            placeholder="Tìm số hiệu, sân bay, thành phố, hãng, loại máy bay"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        <YearFilter years={options.years} value={year} onChange={setYear} />
        <div className="flex items-center gap-2">
          <label htmlFor="fl-aircraft-filter" className="fl-label">
            Loại máy bay
          </label>
          <select
            id="fl-aircraft-filter"
            className="fl-input w-auto min-w-24"
            value={aircraft}
            onChange={(e) => setAircraft(e.target.value)}
          >
            <option value="">Tất cả</option>
            {options.aircraft.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
            {aircraft && !options.aircraft.includes(aircraft) && <option value={aircraft}>{aircraft}</option>}
          </select>
        </div>
        <div className="flex items-center gap-2 md:hidden">
          <label htmlFor="fl-sort" className="fl-label">
            Sắp xếp
          </label>
          <select
            id="fl-sort"
            className="fl-input w-auto"
            value={`${sort.sort}:${sort.order}`}
            onChange={(e) => {
              const [s, o] = e.target.value.split(":") as [FlightSort, "asc" | "desc"];
              setSort({ sort: s, order: o });
            }}
          >
            <option value="date:desc">Ngày mới nhất</option>
            <option value="date:asc">Ngày cũ nhất</option>
            <option value="flight_number:asc">Số hiệu A-Z</option>
            <option value="distance:desc">Xa nhất</option>
            <option value="distance:asc">Gần nhất</option>
            <option value="duration:desc">Lâu nhất</option>
            <option value="duration:asc">Nhanh nhất</option>
          </select>
        </div>
      </div>

      {routeCodes && (
        <div className="mt-3">
          <button
            type="button"
            onClick={clearRoute}
            data-testid="route-chip"
            aria-label={`Bỏ lọc tuyến ${routeCodes[0]} ⇄ ${routeCodes[1]}`}
            className="inline-flex items-center gap-2 rounded-full border border-accent/70 bg-surface-2 px-3 py-1 text-sm"
          >
            <span>
              Tuyến <span className="fl-code">{routeCodes[0]} ⇄ {routeCodes[1]}</span>
            </span>{" "}
            <span aria-hidden="true">✕</span>
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-[8px] border border-danger p-3 text-danger">
          {error}
        </p>
      )}

      <div className="mt-4 md:fl-card md:p-0">
        {items.length > 0 && <FlightTable items={items} unit={unit} sort={sort} onSort={onSort} onOpen={openEdit} />}
        {!loading && total === 0 && (
          <div className="p-6 text-center" data-testid="flights-empty">
            <p className="text-muted">{filtered ? msg("N-NOMATCH") : msg("N-EMPTY")}</p>
            {!filtered && (
              <button type="button" className="fl-btn fl-btn-primary mt-3" onClick={openAdd}>
                + Thêm chuyến bay
              </button>
            )}
          </div>
        )}
      </div>

      <div ref={sentinel} className="h-px" aria-hidden="true" />
      <div className="mt-4 flex justify-center">
        {loading && (
          <span className="inline-flex items-center gap-2 text-muted" role="status">
            <Spinner /> Đang tải...
          </span>
        )}
        {!loading && cursor && (
          <button type="button" className="fl-btn" onClick={loadMore} data-testid="load-more">
            Tải thêm
          </button>
        )}
      </div>
    </div>
  );
}
