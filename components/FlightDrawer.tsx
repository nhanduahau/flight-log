"use client";
// FlightDrawer (M04 + M05): add by lookup (2 steps, Bảng 18) or edit (straight to step 2).
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { msg, type FieldErrorCode } from "@/lib/messages";
import type {
  Airport,
  FieldErrors,
  FlightInput,
  FlightView,
  LookupLeg,
  LookupResponse,
  LookupSource,
  SeatClass,
} from "@/lib/types";
import { normalizeFlightNumber } from "@/lib/rules/flight-number";
import { distanceKm } from "@/lib/rules/geo";
import { composeLocal, computeDuration, splitLocal, type DurationResult } from "@/lib/rules/duration";
import { formatDate, formatDistance, formatDurationLong } from "@/lib/rules/format";
import { isValidIsoDate, validateFlightInput } from "@/lib/rules/validate";
import { MIN_DATE } from "@/lib/rules/constants";
import { api, jsonInit, qs, resolveAirport, utcOffsetLabel } from "./api";
import { useApp } from "./AppContext";
import { AirportCombobox } from "./AirportCombobox";
import { AircraftCombobox } from "./AircraftCombobox";
import { ConfirmDialog } from "./ConfirmDialog";
import { LegPicker } from "./LegPicker";
import { Spinner } from "./Spinner";
import { useFocusTrap } from "./useFocusTrap";

/** The 13 fields of Bảng 12 (error / autofill keys). */
type FieldKey =
  | "flight_number"
  | "airline_name"
  | "date"
  | "origin_iata"
  | "dest_iata"
  | "dep_time"
  | "arr_time"
  | "duration_min"
  | "aircraft_icao_type"
  | "registration"
  | "seat"
  | "seat_class"
  | "note";

const LENGTH: Partial<Record<FieldKey, number>> = { airline_name: 80, registration: 10, note: 500 };

interface FormState {
  flight_number: string;
  airline_name: string;
  airline_iata: string | null;
  airline_icao: string | null;
  date: string;
  origin: string;
  originAirport: Airport | null;
  dest: string;
  destAirport: Airport | null;
  dep_time: string;
  arr_time: string;
  arr_day_offset: number;
  dur_h: string;
  dur_m: string;
  duration_manual: boolean;
  aircraft: string;
  aircraft_name: string | null;
  registration: string;
  seat: string;
  seat_class: SeatClass | "";
  note: string;
  lookup_source: LookupSource;
}

type Banner = { tone: "info" | "warn"; text: string } | null;

function emptyForm(fn: string, date: string): FormState {
  const p = fn.trim() ? normalizeFlightNumberSafe(fn) : null;
  return {
    flight_number: p ?? fn.trim().toUpperCase(),
    airline_name: "",
    airline_iata: null,
    airline_icao: null,
    date,
    origin: "",
    originAirport: null,
    dest: "",
    destAirport: null,
    dep_time: "",
    arr_time: "",
    arr_day_offset: 0,
    dur_h: "",
    dur_m: "",
    duration_manual: false,
    aircraft: "",
    aircraft_name: null,
    registration: "",
    seat: "",
    seat_class: "",
    note: "",
    lookup_source: "manual",
  };
}

function normalizeFlightNumberSafe(s: string): string | null {
  try {
    return normalizeFlightNumber(s)?.normalized ?? null;
  } catch {
    return null;
  }
}

function formFromLeg(leg: LookupLeg, date: string, provider: LookupSource): FormState {
  return {
    ...emptyForm(leg.flight_number, date),
    flight_number: leg.flight_number,
    airline_name: leg.airline_name ?? "",
    airline_iata: leg.airline_iata,
    airline_icao: leg.airline_icao,
    origin: leg.origin?.iata ?? "",
    dest: leg.dest?.iata ?? "",
    dep_time: leg.dep_time ?? "",
    arr_time: leg.arr_time ?? "",
    arr_day_offset: leg.arr_day_offset ?? 0,
    aircraft: leg.aircraft_icao_type ?? "",
    aircraft_name: leg.aircraft_name,
    registration: leg.registration ?? "",
    lookup_source: provider,
  };
}

// Refresh only empty fields. Keep existing times paired with their date offsets,
// and never combine an aircraft registration with a conflicting model.
function supplement(current: FormState, found: FormState, keys: Set<FieldKey>): FormState {
  const next = { ...current };
  const keep = (field: FieldKey, value: string) => {
    if (value.trim()) keys.delete(field);
    return !!value.trim();
  };
  keys.delete("flight_number");
  if (!keep("airline_name", current.airline_name)) {
    next.airline_name = found.airline_name;
    next.airline_iata = found.airline_iata ?? current.airline_iata;
    next.airline_icao = found.airline_icao ?? current.airline_icao;
  }
  if (!keep("origin_iata", current.origin)) next.origin = found.origin;
  if (!keep("dest_iata", current.dest)) next.dest = found.dest;
  if (!keep("dep_time", current.dep_time)) next.dep_time = found.dep_time;
  if (!keep("arr_time", current.arr_time)) {
    next.arr_time = found.arr_time;
    next.arr_day_offset = found.arr_day_offset;
  }
  if (
    (current.aircraft && found.aircraft && current.aircraft !== found.aircraft) ||
    (current.registration && found.registration && current.registration !== found.registration)
  ) {
    keys.delete("aircraft_icao_type");
    keys.delete("registration");
  } else {
    if (!keep("aircraft_icao_type", current.aircraft || current.aircraft_name || "")) {
      next.aircraft = found.aircraft;
      next.aircraft_name = found.aircraft_name;
    }
    if (!keep("registration", current.registration)) next.registration = found.registration;
  }
  if (keys.size && (found.lookup_source !== "adsbdb" || current.lookup_source === "manual")) {
    next.lookup_source = found.lookup_source;
  }
  return next;
}

function formFromFlight(f: FlightView): FormState {
  let t = { dep_time: null as string | null, arr_time: null as string | null, arr_day_offset: 0 };
  try {
    t = splitLocal(f.date, f.dep_local, f.arr_local);
  } catch {
    t = {
      dep_time: f.dep_local ? f.dep_local.slice(11, 16) : null,
      arr_time: f.arr_local ? f.arr_local.slice(11, 16) : null,
      arr_day_offset: 0,
    };
  }
  const manual = f.duration_source === "manual";
  return {
    flight_number: f.flight_number ?? "",
    airline_name: f.airline_name ?? "",
    airline_iata: f.airline_iata,
    airline_icao: f.airline_icao,
    date: f.date,
    origin: f.origin_iata,
    originAirport: null,
    dest: f.dest_iata,
    destAirport: null,
    dep_time: t.dep_time ?? "",
    arr_time: t.arr_time ?? "",
    arr_day_offset: t.arr_day_offset ?? 0,
    dur_h: manual ? String(Math.floor(f.duration_min / 60)) : "",
    dur_m: manual ? String(f.duration_min % 60).padStart(2, "0") : "",
    duration_manual: manual,
    aircraft: f.aircraft_icao_type ?? "",
    aircraft_name: f.aircraft_name,
    registration: f.registration ?? "",
    seat: f.seat ?? "",
    seat_class: f.seat_class ?? "",
    note: f.note ?? "",
    lookup_source: f.lookup_source,
  };
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "600" / "0600" / "6:00" -> "06:00"; anything else unchanged. */
function tidyTime(v: string): string {
  const s = v.trim();
  const m = /^(\d{1,2})(?:[:.h]?(\d{2}))?$/.exec(s);
  if (!m) return v;
  const h = Number(m[1]);
  const mi = m[2] === undefined ? 0 : Number(m[2]);
  if (h > 23 || mi > 59) return v;
  return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
}

function toMinutes(h: string, m: string): number | null {
  if (h.trim() === "" && m.trim() === "") return null;
  const hh = h.trim() === "" ? 0 : Number(h);
  const mm = m.trim() === "" ? 0 : Number(m);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return NaN;
  return Math.round(hh * 60 + mm);
}

function mapFieldErrors(
  fields: FieldErrors | Record<string, FieldErrorCode>,
): Partial<Record<FieldKey, FieldErrorCode>> {
  const out: Partial<Record<FieldKey, FieldErrorCode>> = {};
  for (const [k, v] of Object.entries(fields)) {
    if (!v) continue;
    const key = (
      k === "dep_local"
        ? "dep_time"
        : k === "arr_local" || k === "arr_day_offset"
          ? "arr_time"
          : k === "aircraft_name"
            ? "aircraft_icao_type"
            : k === "airline_iata" || k === "airline_icao"
              ? "airline_name"
              : k
    ) as FieldKey;
    if (!out[key]) out[key] = v as FieldErrorCode;
  }
  return out;
}

export function FlightDrawer({
  mode,
  flight,
  onClose,
}: {
  mode: "add" | "edit";
  flight: FlightView | null;
  onClose: () => void;
}) {
  const { today, unit, bump, toast } = useApp();
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const isEdit = mode === "edit" && flight !== null;

  const [step, setStep] = useState<"lookup" | "legs" | "form">(isEdit ? "form" : "lookup");
  // step 1
  const [fn1, setFn1] = useState("");
  const [date1, setDate1] = useState("");
  const [err1, setErr1] = useState<{ fn?: string; date?: string; form?: string }>({});
  const [looking, setLooking] = useState(false);
  const [legs, setLegs] = useState<LookupLeg[]>([]);
  const [provider, setProvider] = useState<LookupResponse["provider"]>(null);
  const [fromForm, setFromForm] = useState(false);
  // step 2
  const [form, setForm] = useState<FormState>(() => (isEdit ? formFromFlight(flight) : emptyForm("", "")));
  const [filled, setFilled] = useState<Set<FieldKey>>(new Set());
  const [banner, setBanner] = useState<Banner>(null);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, FieldErrorCode>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<null | "dup" | "delete">(null);
  const [deleting, setDeleting] = useState(false);

  const fnRef = useRef<HTMLInputElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const legsRef = useRef<HTMLDivElement>(null);

  useFocusTrap(panel, dialog === null, onClose);

  // Keep focus inside the drawer when controls get disabled (Đang tra / Đang lưu).
  const holdFocus = () => panel.current?.focus();
  const focusFirstInvalid = () =>
    setTimeout(() => {
      const el = panel.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      (el ?? panel.current)?.focus();
    }, 0);

  // Focus management on step change.
  useEffect(() => {
    const t = setTimeout(() => {
      if (step === "lookup") fnRef.current?.focus();
      else if (step === "form") firstFieldRef.current?.focus();
      else legsRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    }, 0);
    return () => clearTimeout(t);
  }, [step]);

  // Resolve full airport rows (tz, lat/lon) for codes set from lookup or edit (not while typing).
  const resolveInto = useCallback((which: "origin" | "dest", code: string) => {
    if (!code) return;
    void resolveAirport(code).then((a) => {
      if (!a) return;
      setForm((f) =>
        which === "origin"
          ? f.origin === code && !f.originAirport
            ? { ...f, originAirport: a }
            : f
          : f.dest === code && !f.destAirport
            ? { ...f, destAirport: a }
            : f,
      );
    });
  }, []);
  useEffect(() => {
    if (isEdit) {
      resolveInto("origin", flight.origin_iata);
      resolveInto("dest", flight.dest_iata);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = <K extends keyof FormState>(k: K, v: FormState[K], field?: FieldKey) => {
    const identityChanged =
      field === "date" ||
      (field === "flight_number" &&
        normalizeFlightNumberSafe(String(v)) !== normalizeFlightNumberSafe(form.flight_number));
    const routeChanged = (field === "origin_iata" || field === "dest_iata") && v !== form[k] && filled.has(field);
    if (identityChanged || routeChanged) {
      // A changed number, date or leg invalidates the previously fetched times
      // and equipment. Keep fields that the user already corrected.
      setForm((f) => ({
        ...f,
        [k]: v,
        lookup_source: "manual",
        ...(identityChanged && { airline_iata: null, airline_icao: null }),
        ...(identityChanged && filled.has("airline_name") && { airline_name: "" }),
        ...(identityChanged && filled.has("origin_iata") && { origin: "", originAirport: null }),
        ...(identityChanged && filled.has("dest_iata") && { dest: "", destAirport: null }),
        ...(filled.has("dep_time") && { dep_time: "" }),
        ...(filled.has("arr_time") && { arr_time: "", arr_day_offset: 0 }),
        ...(filled.has("registration") && { registration: "" }),
        ...(filled.has("aircraft_icao_type") && { aircraft: "", aircraft_name: null }),
      }));
      setFilled(
        identityChanged
          ? new Set()
          : new Set(
              [...filled].filter(
                (x) => x === "flight_number" || x === "airline_name" || x === "origin_iata" || x === "dest_iata",
              ),
            ),
      );
      setBanner(
        routeChanged ? { tone: "warn", text: "Bạn đã đổi sân bay. Hãy kiểm tra lại giờ bay và loại máy bay." } : null,
      );
    } else {
      setForm((f) => ({ ...f, [k]: v }));
    }
    if (field) {
      setFilled((s) => {
        if (!s.has(field)) return s;
        const n = new Set(s);
        n.delete(field);
        return n;
      });
      setErrors((e) => (e[field] ? { ...e, [field]: undefined } : e));
    }
  };

  const onAirport = (which: "origin" | "dest", code: string, airport: Airport | null, user: boolean) => {
    // A delayed blur resolution must never replace a more recent selection.
    setForm((f) => (!user && f[which] !== code ? f : { ...f, [which]: code, [`${which}Airport`]: airport }));
    if (user) set(which, code, which === "origin" ? "origin_iata" : "dest_iata");
  };

  // ---------- live preview (same lib/rules functions as the server) ----------
  const manualMin = form.duration_manual ? toMinutes(form.dur_h, form.dur_m) : null;
  const preview = useMemo((): { km: number; dur: DurationResult } | null => {
    const o = form.originAirport;
    const d = form.destAirport;
    if (!o || !d || o.iata !== form.origin || d.iata !== form.dest || o.iata === d.iata) return null;
    try {
      const km = distanceKm(o, d);
      const okDate = /^\d{4}-\d{2}-\d{2}$/.test(form.date);
      const dep = okDate && TIME_RE.test(form.dep_time) ? composeLocal(form.date, form.dep_time) : null;
      const arr =
        okDate && TIME_RE.test(form.arr_time) ? composeLocal(form.date, form.arr_time, form.arr_day_offset) : null;
      const dur = computeDuration({
        duration_min: manualMin !== null && Number.isFinite(manualMin) ? manualMin : null,
        duration_manual: form.duration_manual,
        dep_local: dep,
        arr_local: arr,
        origin_tz: o.tz,
        dest_tz: d.tz,
        distance_km: km,
      });
      return { km, dur };
    } catch {
      return null;
    }
  }, [
    form.originAirport,
    form.destAirport,
    form.origin,
    form.dest,
    form.date,
    form.dep_time,
    form.arr_time,
    form.arr_day_offset,
    form.duration_manual,
    manualMin,
  ]);

  // Duration inputs: typed values when manual, otherwise filled from the times (BR-07 step 2).
  let shownH = form.dur_h;
  let shownM = form.dur_m;
  if (!form.duration_manual) {
    let auto: number | null = null;
    if (preview && preview.dur.ok && preview.dur.source === "times") auto = preview.dur.minutes;
    else if (!preview && isEdit && flight.duration_source === "times" && form.dep_time && form.arr_time)
      auto = flight.duration_min;
    shownH = auto === null ? "" : String(Math.floor(auto / 60));
    shownM = auto === null ? "" : String(auto % 60).padStart(2, "0");
  }

  const onDuration = (which: "h" | "m", v: string) => {
    const h = which === "h" ? v : shownH;
    const m = which === "m" ? v : shownM;
    const manual = !(h.trim() === "" && m.trim() === "");
    setForm((f) => ({ ...f, dur_h: h, dur_m: m, duration_manual: manual }));
    setErrors((e) => (e.duration_min || e.arr_time ? { ...e, duration_min: undefined } : e));
  };

  let summary: string | null = null;
  if (preview) {
    const km = formatDistance(preview.km, unit);
    if (preview.dur.ok) {
      summary =
        preview.dur.source === "estimated"
          ? `${km} · ${formatDurationLong(preview.dur.minutes, true)} (ước lượng từ quãng đường)`
          : `${km} · bay ${formatDurationLong(preview.dur.minutes)}`;
    } else {
      summary = km;
    }
  }

  // ---------- step 1: lookup ----------
  const goManual = () => {
    setForm(emptyForm(fn1, date1));
    setFilled(new Set());
    setBanner(null);
    setErrors({});
    setFormError(null);
    setStep("form");
  };

  const applyLeg = (leg: LookupLeg, prov: LookupResponse["provider"], refresh: boolean) => {
    const found = formFromLeg(leg, refresh ? form.date : date1, prov ?? "manual");
    if (
      refresh &&
      ((form.origin && found.origin && found.origin !== form.origin) ||
        (form.dest && found.dest && found.dest !== form.dest))
    ) {
      setBanner({
        tone: "warn",
        text: `Tuyến ${found.origin || "?"} → ${found.dest || "?"} khác với sân bay bạn đã nhập. Đã giữ nguyên thông tin.`,
      });
      setStep("form");
      return;
    }
    const keys = new Set<FieldKey>();
    for (const f of leg.filled_fields) {
      const k = (f === "arr_day_offset" ? "arr_time" : f === "aircraft_name" ? "aircraft_icao_type" : f) as FieldKey;
      keys.add(k);
    }
    if (leg.aircraft_name) keys.add("aircraft_icao_type");
    const next = refresh ? supplement(form, found, keys) : found;
    setForm(next);
    resolveInto("origin", next.origin);
    resolveInto("dest", next.dest);
    setFilled(refresh ? new Set([...filled, ...keys]) : keys);
    if (refresh && !keys.size) {
      setBanner({ tone: "warn", text: "Không có thông tin mới để điền. Đã giữ nguyên các ô bạn nhập." });
    } else if (prov === "adsbdb") {
      setBanner({ tone: "warn", text: msg("I-ADSBDB") });
    } else {
      setBanner({ tone: "info", text: msg("I-FOUND", { provider: prov === "ticket" ? "vé máy bay" : "AeroDataBox" }) });
    }
    setErrors({});
    setFormError(null);
    setStep("form");
  };

  const doLookup = async () => {
    if (looking) return;
    const refresh = step === "form";
    const date = refresh ? form.date : date1;
    const fnTrim = (refresh ? form.flight_number : fn1).trim();
    const error = (fn?: FieldErrorCode, day?: FieldErrorCode, message?: string) => {
      if (refresh) {
        setErrors({ flight_number: fn, date: day });
        setFormError(message ?? null);
      } else {
        setErr1({ fn: fn && msg(fn), date: day && msg(day), form: message });
      }
      focusFirstInvalid();
    };
    const fnError = !fnTrim ? "E-REQUIRED" : !normalizeFlightNumberSafe(fnTrim) ? "E-FN" : undefined;
    const dayError = !date
      ? "E-REQUIRED"
      : !isValidIsoDate(date) || date < MIN_DATE
        ? "E-DATE"
        : date > today
          ? "E-FUTURE"
          : undefined;
    if (fnError || dayError) return error(fnError, dayError);
    setErr1({});
    setErrors({});
    setFormError(null);
    holdFocus();
    setLooking(true);
    setFromForm(refresh);
    const r = await api<LookupResponse>(`/api/lookup${qs({ flightNumber: fnTrim, date })}`);
    setLooking(false);
    if (!r.ok) {
      if (r.code === "E-FN" || r.fields?.flight_number) {
        error("E-FN");
      } else if (r.fields?.date) {
        error(undefined, r.fields.date);
      } else {
        error(undefined, undefined, r.message);
      }
      return;
    }
    const res = r.data;
    setProvider(res.provider);
    if (res.status === "found" && res.results.length && (res.results.length > 1 || res.provider === "adsbdb")) {
      setLegs(res.results);
      setStep("legs");
      return;
    }
    if (res.status === "found" && res.results.length === 1) {
      applyLeg(res.results[0], res.provider, refresh);
      return;
    }
    if (!refresh) goManual();
    setBanner({ tone: "warn", text: res.status === "unavailable" ? msg("I-UNAVAILABLE") : msg("I-NOTFOUND") });
  };

  // ---------- step 2: save ----------
  const buildInput = (): FlightInput => {
    const min = toMinutes(form.dur_h, form.dur_m);
    return {
      flight_number: form.flight_number.trim() || null,
      airline_name: form.airline_name.trim() || null,
      airline_iata: form.airline_iata,
      airline_icao: form.airline_icao,
      date: form.date,
      origin_iata: form.origin,
      dest_iata: form.dest,
      dep_time: form.dep_time.trim() || null,
      arr_time: form.arr_time.trim() || null,
      arr_day_offset: form.arr_time.trim() ? form.arr_day_offset : 0,
      duration_min: form.duration_manual ? min : null,
      duration_manual: form.duration_manual,
      aircraft_icao_type: form.aircraft.trim() || null,
      aircraft_name: form.aircraft_name,
      registration: form.registration.trim() || null,
      seat: form.seat.trim() || null,
      seat_class: form.seat_class || null,
      note: form.note.trim() ? form.note : null,
      lookup_source: form.lookup_source,
    };
  };

  const send = async (allowDuplicate: boolean) => {
    const input = buildInput();
    holdFocus();
    setSaving(true);
    setFormError(null);
    const url = isEdit
      ? `/api/flights/${encodeURIComponent(flight.id)}`
      : `/api/flights${allowDuplicate ? "?allowDuplicate=true" : ""}`;
    const r = await api<FlightView>(url, jsonInit(isEdit ? "PUT" : "POST", input));
    setSaving(false);
    if (r.ok) {
      toast(msg(isEdit ? "I-UPDATED" : "I-SAVED", { origin: r.data.origin_iata, dest: r.data.dest_iata }));
      bump();
      onClose();
      return;
    }
    if (r.code === "E-DUP") {
      setDialog("dup");
      return;
    }
    if (r.fields && Object.keys(r.fields).length) {
      setErrors(mapFieldErrors(r.fields));
      setFormError(msg("E-VALID"));
      focusFirstInvalid();
      return;
    }
    setFormError(r.message);
  };

  const onSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const input = buildInput();
    let fieldErrs: Partial<Record<FieldKey, FieldErrorCode>> = {};
    try {
      const v = validateFlightInput(input, { today, airportExists: () => true });
      if (!v.ok) fieldErrs = mapFieldErrors(v.fields);
    } catch {
      // rules not available: the server validates anyway
    }
    if (
      form.duration_manual &&
      (manualMin === null || !Number.isFinite(manualMin) || manualMin < 1 || manualMin > 1440)
    ) {
      fieldErrs.duration_min ??= "E-DURATION";
    }
    if (preview && !preview.dur.ok) {
      const k: FieldKey = preview.dur.field === "arr_time" ? "arr_time" : "duration_min";
      fieldErrs[k] ??= "E-DURATION";
    }
    if (Object.keys(fieldErrs).length) {
      setErrors(fieldErrs);
      setFormError(msg("E-VALID"));
      focusFirstInvalid();
      return;
    }
    await send(false);
  };

  const onDelete = async () => {
    if (!isEdit) return;
    holdFocus();
    setDeleting(true);
    const r = await api<void>(`/api/flights/${encodeURIComponent(flight.id)}`, { method: "DELETE" });
    setDeleting(false);
    setDialog(null);
    if (r.ok) {
      toast(msg("I-DELETED", { origin: flight.origin_iata, dest: flight.dest_iata }));
      bump();
      onClose();
    } else {
      setFormError(r.message);
    }
  };

  const errText = (k: FieldKey): string | undefined => {
    const c = errors[k];
    if (!c) return undefined;
    return c === "E-LENGTH" ? msg("E-LENGTH", { n: LENGTH[k] ?? 0 }) : msg(c);
  };

  const dupText = msg("E-DUP", {
    flight_number: form.flight_number || "",
    date: safeDate(form.date),
  });
  const deleteText = isEdit
    ? msg("D-DELETE", {
        flight_number: flight.flight_number ?? "",
        origin: flight.origin_iata,
        dest: flight.dest_iata,
        date: safeDate(flight.date),
      }).replace(/\s{2,}/g, " ")
    : "";

  const depHint = form.originAirport
    ? `giờ ${form.originAirport.iata}, ${utcOffsetLabel(form.originAirport.tz, form.date)}`
    : "giờ nơi đi";
  const arrivalDate = composeLocal(form.date, "00:00", form.arr_day_offset)?.slice(0, 10);
  const arrHint = form.destAirport
    ? `giờ ${form.destAirport.iata}, ${utcOffsetLabel(form.destAirport.tz, arrivalDate)}`
    : "giờ nơi đến";

  const field = (k: FieldKey) => ({
    id: `fl-${k}`,
    invalid: !!errors[k],
    describedBy: errors[k] ? `fl-${k}-err` : undefined,
    dot: filled.has(k),
    error: errText(k),
  });

  return (
    <>
      <div
        className="fixed inset-0 z-[1400] bg-slate-950/65 backdrop-blur-xs max-md:hidden"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="flight-drawer"
        data-step={step}
        tabIndex={-1}
        className="fixed inset-0 z-[1500] flex animate-fl-slide flex-col bg-surface shadow-2xl md:inset-y-0 md:right-0 md:left-auto md:w-[548px] md:border-l"
      >
        <header className="flex items-center gap-3 border-b px-5 py-4 sm:px-7">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent"
          >
            <Plane />
          </span>
          <div className="flex-1">
            <h2 id={titleId} className="fl-title">
              {isEdit ? "Sửa chuyến bay" : "Thêm chuyến bay"}
            </h2>
            {!isEdit && (
              <p className="mt-0.5 text-xs text-slate-400">
                {step === "lookup"
                  ? "Bước 1/2 · Tra cứu"
                  : step === "legs"
                    ? "Bước 1/2 · Chọn chặng"
                    : "Bước 2/2 · Kiểm tra và lưu"}
              </p>
            )}
          </div>
          <button
            type="button"
            className="grid size-10 place-items-center rounded-full text-slate-400 hover:bg-surface-2 hover:text-text"
            aria-label="Đóng"
            onClick={onClose}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              className="size-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            >
              <path d="m5 5 10 10M15 5 5 15" />
            </svg>
          </button>
        </header>

        {step === "lookup" && (
          <form
            className="flex flex-1 flex-col overflow-y-auto overscroll-contain px-5 py-7 sm:px-7"
            onSubmit={(e) => {
              e.preventDefault();
              void doLookup();
            }}
            noValidate
          >
            <h3 className="text-xl font-semibold tracking-tight">Tìm chuyến bay</h3>
            <p className="mt-1.5 mb-6 leading-relaxed text-slate-400">
              Dùng số hiệu và ngày khởi hành trên vé để tìm chặng bay, giờ bay và loại máy bay.
            </p>
            <fieldset disabled={looking} className="flex flex-col gap-5">
              <FieldBox id="fl-lookup-fn" label="Số hiệu" error={err1.fn}>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 rotate-45 text-muted">
                    <Plane />
                  </span>
                  <input
                    ref={fnRef}
                    id="fl-lookup-fn"
                    className="fl-input h-13 pl-13 font-mono text-base font-medium tracking-wide uppercase"
                    placeholder="VN253, UA292…"
                    aria-required="true"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={fn1}
                    aria-invalid={!!err1.fn || undefined}
                    aria-describedby={err1.fn ? "fl-lookup-fn-err" : undefined}
                    onChange={(e) => {
                      setFn1(e.target.value);
                      if (err1.fn) setErr1((x) => ({ ...x, fn: undefined }));
                    }}
                  />
                </div>
              </FieldBox>
              <FieldBox id="fl-lookup-date" label="Ngày bay" error={err1.date}>
                <input
                  id="fl-lookup-date"
                  type="date"
                  aria-required="true"
                  className="fl-input h-13 px-4 text-base tabular-nums"
                  min={MIN_DATE}
                  max={today}
                  value={date1}
                  aria-invalid={!!err1.date || undefined}
                  aria-describedby={err1.date ? "fl-lookup-date-err" : undefined}
                  onChange={(e) => {
                    setDate1(e.target.value);
                    if (err1.date) setErr1((x) => ({ ...x, date: undefined }));
                  }}
                />
                {!err1.date && (
                  <p className="mt-2 text-[13px] text-slate-400">
                    {date1 && isValidIsoDate(date1)
                      ? dateInVietnamese(date1)
                      : "Chọn ngày theo giờ địa phương tại sân bay đi."}
                  </p>
                )}
              </FieldBox>
            </fieldset>
            {err1.form && (
              <p role="alert" className="mt-3 text-danger">
                {err1.form}
              </p>
            )}
            <div className="mt-7 flex flex-col gap-3">
              <button
                type="submit"
                className="fl-btn fl-btn-primary h-12 gap-2 rounded-xl text-[15px] font-semibold"
                disabled={looking}
              >
                {looking ? (
                  <>
                    <Spinner /> Đang tra...
                  </>
                ) : (
                  <>
                    <SearchIcon /> Tra cứu
                  </>
                )}
              </button>
              <button
                type="button"
                className="fl-btn h-12 rounded-xl border-slate-600 bg-transparent"
                onClick={goManual}
                disabled={looking}
              >
                Bỏ qua, nhập tay
              </button>
            </div>
          </form>
        )}

        {step === "legs" && (
          <div ref={legsRef} className="flex-1 overflow-y-auto px-5 py-6 sm:px-7">
            <h3 className="mb-2 text-lg font-semibold">
              {fromForm ? form.flight_number : normalizeFlightNumberSafe(fn1)} ·{" "}
              {safeDate(fromForm ? form.date : date1)}
            </h3>
            <LegPicker legs={legs} unverified={provider === "adsbdb"} onPick={(l) => applyLeg(l, provider, fromForm)} />
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" className="fl-btn h-11" onClick={() => setStep(fromForm ? "form" : "lookup")}>
                Quay lại
              </button>
              {!fromForm && (
                <button type="button" className="fl-btn h-11" onClick={goManual}>
                  Bỏ qua, nhập tay
                </button>
              )}
            </div>
          </div>
        )}

        {step === "form" && (
          <form className="flex min-h-0 flex-1 flex-col" onSubmit={onSave} noValidate>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">
              {banner && (
                <div
                  role="status"
                  className={`mb-5 rounded-xl border px-3.5 py-3 text-[13px] ${banner.tone === "info" ? "border-info/25 bg-info/5 text-sky-100" : "border-accent/30 bg-accent/5 text-amber-100"}`}
                >
                  <p data-testid="lookup-banner">{banner.text}</p>
                  {filled.has("aircraft_icao_type") && form.aircraft_name && (
                    <p className="mt-1 font-semibold">
                      {form.aircraft_name}
                      {form.registration ? ` · ${form.registration}` : ""}
                    </p>
                  )}
                </div>
              )}
              <fieldset
                disabled={saving || deleting || looking}
                className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4"
              >
                <Section title="Hành trình" first />
                <Field {...field("flight_number")} label="Số hiệu" k="flight_number">
                  <input
                    ref={firstFieldRef}
                    id="fl-flight_number"
                    className="fl-input fl-code uppercase"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="VN253"
                    value={form.flight_number}
                    aria-invalid={!!errors.flight_number || undefined}
                    aria-describedby={errors.flight_number ? "fl-flight_number-err" : undefined}
                    onChange={(e) => set("flight_number", e.target.value.toUpperCase(), "flight_number")}
                    onBlur={(e) => {
                      const n = normalizeFlightNumberSafe(e.target.value);
                      if (n && n !== form.flight_number) set("flight_number", n);
                    }}
                  />
                </Field>
                <Field {...field("airline_name")} label="Hãng bay" k="airline_name">
                  <input
                    id="fl-airline_name"
                    className="fl-input"
                    placeholder="Tên hãng bay"
                    autoComplete="off"
                    value={form.airline_name}
                    aria-invalid={!!errors.airline_name || undefined}
                    aria-describedby={errors.airline_name ? "fl-airline_name-err" : undefined}
                    onChange={(e) => set("airline_name", e.target.value, "airline_name")}
                  />
                </Field>
                <Field
                  {...field("date")}
                  label="Ngày bay"
                  k="date"
                  hint={isValidIsoDate(form.date) ? dateInVietnamese(form.date) : undefined}
                >
                  <input
                    id="fl-date"
                    type="date"
                    className="fl-input"
                    min={MIN_DATE}
                    max={today}
                    value={form.date}
                    aria-invalid={!!errors.date || undefined}
                    aria-required="true"
                    aria-describedby={
                      errors.date ? "fl-date-err" : isValidIsoDate(form.date) ? "fl-date-hint" : undefined
                    }
                    onChange={(e) => set("date", e.target.value, "date")}
                  />
                </Field>
                <div className="col-span-2 min-[440px]:col-span-1 min-[440px]:pt-[25px]">
                  <button
                    type="button"
                    className="fl-btn min-h-10 w-full rounded-[10px] border-info/30 bg-info/8 text-info"
                    onClick={doLookup}
                    title="Tra cứu theo số hiệu và ngày bay, giữ các ô đã nhập"
                  >
                    {looking ? (
                      <>
                        <Spinner /> Đang tra...
                      </>
                    ) : (
                      <>
                        <SearchIcon /> Điền ô trống
                      </>
                    )}
                  </button>
                </div>
                <Field {...field("origin_iata")} label="Từ" k="origin_iata" labelFor="fl-origin_iata">
                  <AirportCombobox
                    id="fl-origin_iata"
                    label="Từ"
                    code={form.origin}
                    airport={form.originAirport}
                    invalid={!!errors.origin_iata}
                    describedBy={errors.origin_iata ? "fl-origin_iata-err" : undefined}
                    onChange={(code, a, user) => onAirport("origin", code, a, user)}
                  />
                </Field>
                <Field {...field("dest_iata")} label="Đến" k="dest_iata" labelFor="fl-dest_iata">
                  <AirportCombobox
                    id="fl-dest_iata"
                    label="Đến"
                    code={form.dest}
                    airport={form.destAirport}
                    invalid={!!errors.dest_iata}
                    describedBy={errors.dest_iata ? "fl-dest_iata-err" : undefined}
                    onChange={(code, a, user) => onAirport("dest", code, a, user)}
                  />
                </Field>
                <Section title="Giờ địa phương" />
                <Field {...field("dep_time")} label="Cất cánh" k="dep_time" hint={depHint}>
                  <input
                    id="fl-dep_time"
                    className="fl-input fl-code"
                    inputMode="numeric"
                    placeholder="HH:mm"
                    autoComplete="off"
                    value={form.dep_time}
                    aria-invalid={!!errors.dep_time || undefined}
                    aria-describedby={errors.dep_time ? "fl-dep_time-err" : "fl-dep_time-hint"}
                    onChange={(e) => set("dep_time", e.target.value, "dep_time")}
                    onBlur={(e) => {
                      const t = tidyTime(e.target.value);
                      if (t !== e.target.value) set("dep_time", t);
                    }}
                  />
                </Field>
                <Field {...field("arr_time")} label="Hạ cánh" k="arr_time" hint={arrHint}>
                  <div className="flex gap-2">
                    <input
                      id="fl-arr_time"
                      className="fl-input fl-code"
                      inputMode="numeric"
                      placeholder="HH:mm"
                      autoComplete="off"
                      value={form.arr_time}
                      aria-invalid={!!errors.arr_time || undefined}
                      aria-describedby={errors.arr_time ? "fl-arr_time-err" : "fl-arr_time-hint"}
                      onChange={(e) => set("arr_time", e.target.value, "arr_time")}
                      onBlur={(e) => {
                        const t = tidyTime(e.target.value);
                        if (t !== e.target.value) set("arr_time", t);
                      }}
                    />
                  </div>
                </Field>
                <div className="col-span-2 min-w-0 min-[440px]:col-span-1">
                  <span className="mb-1.5 block text-[13px] font-medium text-slate-300">Ngày hạ cánh</span>
                  <select
                    aria-label="Ngày hạ cánh"
                    className="fl-input"
                    value={String(form.arr_day_offset)}
                    onChange={(e) => set("arr_day_offset", Number(e.target.value), "arr_time")}
                  >
                    <option value="0">cùng ngày</option>
                    <option value="1">hôm sau</option>
                    <option value="2">2 ngày sau</option>
                    <option value="-1">hôm trước</option>
                  </select>
                </div>
                <div className="col-span-2 min-w-0 min-[440px]:col-span-1" data-field="duration_min">
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <span id="fl-duration-label" className="text-[13px] font-medium text-slate-300">
                      Thời gian bay
                    </span>
                    {form.duration_manual && (
                      <button
                        type="button"
                        className="ml-auto text-xs text-info hover:underline"
                        onClick={() => {
                          setForm((f) => ({ ...f, dur_h: "", dur_m: "", duration_manual: false }));
                          setErrors((e) => ({ ...e, duration_min: undefined }));
                        }}
                      >
                        Tự tính
                      </button>
                    )}
                  </div>
                  <div role="group" aria-labelledby="fl-duration-label" className="flex items-center gap-2">
                    <input
                      id="fl-duration_h"
                      aria-label="Thời gian bay (giờ)"
                      className="fl-input max-w-20 text-right tabular-nums"
                      placeholder="0"
                      inputMode="numeric"
                      autoComplete="off"
                      value={shownH}
                      aria-invalid={!!errors.duration_min || undefined}
                      aria-describedby={errors.duration_min ? "fl-duration_min-err" : undefined}
                      onChange={(e) => onDuration("h", e.target.value.replace(/[^\d]/g, ""))}
                    />
                    <span className="text-muted">giờ</span>
                    <input
                      id="fl-duration_m"
                      aria-label="Thời gian bay (phút)"
                      className="fl-input max-w-20 text-right tabular-nums"
                      placeholder="00"
                      inputMode="numeric"
                      autoComplete="off"
                      value={shownM}
                      aria-invalid={!!errors.duration_min || undefined}
                      aria-describedby={errors.duration_min ? "fl-duration_min-err" : undefined}
                      onChange={(e) => onDuration("m", e.target.value.replace(/[^\d]/g, ""))}
                    />
                    <span className="text-muted">phút</span>
                  </div>
                  {errText("duration_min") && (
                    <p id="fl-duration_min-err" className="mt-1 text-xs text-danger" data-error-for="duration_min">
                      {errText("duration_min")}
                    </p>
                  )}
                </div>
                <Section title="Máy bay và chỗ ngồi" />
                <Field
                  {...field("aircraft_icao_type")}
                  label="Loại máy bay"
                  k="aircraft_icao_type"
                  labelFor="fl-aircraft_icao_type"
                  hint={form.aircraft_name || (!form.aircraft && banner ? "Chưa có dữ liệu loại máy bay." : undefined)}
                >
                  <AircraftCombobox
                    id="fl-aircraft_icao_type"
                    label="Loại máy bay"
                    value={form.aircraft}
                    name={form.aircraft_name}
                    invalid={!!errors.aircraft_icao_type}
                    describedBy={
                      errors.aircraft_icao_type
                        ? "fl-aircraft_icao_type-err"
                        : form.aircraft_name
                          ? "fl-aircraft_icao_type-hint"
                          : undefined
                    }
                    onChange={(code, name) => {
                      setForm((f) => ({ ...f, aircraft_name: name }));
                      set("aircraft", code, "aircraft_icao_type");
                    }}
                  />
                </Field>
                <Field {...field("registration")} label="Số đăng ký" k="registration">
                  <input
                    id="fl-registration"
                    className="fl-input fl-code uppercase"
                    placeholder="VN-A899"
                    autoComplete="off"
                    spellCheck={false}
                    value={form.registration}
                    aria-invalid={!!errors.registration || undefined}
                    aria-describedby={errors.registration ? "fl-registration-err" : undefined}
                    onChange={(e) => set("registration", e.target.value.toUpperCase(), "registration")}
                  />
                </Field>
                <Field {...field("seat")} label="Ghế" k="seat">
                  <input
                    id="fl-seat"
                    className="fl-input fl-code uppercase"
                    autoComplete="off"
                    placeholder="23A"
                    value={form.seat}
                    aria-invalid={!!errors.seat || undefined}
                    aria-describedby={errors.seat ? "fl-seat-err" : undefined}
                    onChange={(e) => set("seat", e.target.value.toUpperCase(), "seat")}
                  />
                </Field>
                <Field {...field("seat_class")} label="Hạng ghế" k="seat_class">
                  <select
                    id="fl-seat_class"
                    className="fl-input"
                    value={form.seat_class}
                    aria-invalid={!!errors.seat_class || undefined}
                    onChange={(e) => set("seat_class", e.target.value as SeatClass | "", "seat_class")}
                  >
                    <option value="">Chưa chọn</option>
                    <option value="economy">Phổ thông</option>
                    <option value="premium_economy">Phổ thông đặc biệt</option>
                    <option value="business">Thương gia</option>
                    <option value="first">Hạng nhất</option>
                  </select>
                </Field>
                <Field {...field("note")} label="Ghi chú" k="note" wide>
                  <textarea
                    id="fl-note"
                    className="fl-input min-h-20"
                    placeholder="Ghi lại kỷ niệm trên chuyến bay…"
                    rows={3}
                    value={form.note}
                    aria-invalid={!!errors.note || undefined}
                    aria-describedby={errors.note ? "fl-note-err" : undefined}
                    onChange={(e) => set("note", e.target.value, "note")}
                  />
                </Field>
              </fieldset>

              {isEdit && (
                <div className="mt-6 border-t pt-4">
                  <button
                    type="button"
                    className="fl-btn fl-btn-danger"
                    onClick={() => setDialog("delete")}
                    disabled={saving || deleting || looking}
                  >
                    Xoá chuyến bay
                  </button>
                </div>
              )}
            </div>

            <footer className="border-t bg-surface px-5 py-4 sm:px-7">
              <p
                data-testid="form-summary"
                aria-live="polite"
                className="mb-3 text-[13px] font-medium text-accent tabular-nums empty:hidden"
              >
                {summary}
              </p>
              {formError && (
                <p role="alert" data-testid="form-error" className="mb-2 text-sm text-danger">
                  {formError}
                </p>
              )}
              <div className="flex gap-3">
                {!isEdit && (
                  <button
                    type="button"
                    className="fl-btn h-11 flex-1 rounded-xl"
                    onClick={() => {
                      setFn1(form.flight_number);
                      setDate1(form.date);
                      setStep("lookup");
                    }}
                    disabled={saving || looking}
                  >
                    Quay lại
                  </button>
                )}
                <button
                  type="submit"
                  className="fl-btn fl-btn-primary h-11 flex-[1.5] rounded-xl font-semibold"
                  disabled={saving || deleting || looking}
                >
                  {saving ? (
                    <>
                      <Spinner /> Đang lưu...
                    </>
                  ) : (
                    "Lưu"
                  )}
                </button>
              </div>
            </footer>
          </form>
        )}
      </div>

      {dialog === "dup" && (
        <ConfirmDialog
          testId="dup-dialog"
          title="Chuyến bay có thể bị trùng"
          text={dupText}
          confirmLabel="Vẫn lưu"
          cancelLabel="Huỷ"
          busy={saving}
          returnFocus={() => panel.current}
          onCancel={() => setDialog(null)}
          onConfirm={async () => {
            setDialog(null);
            await send(true);
          }}
        />
      )}
      {dialog === "delete" && (
        <ConfirmDialog
          testId="delete-dialog"
          title="Xoá chuyến bay"
          text={deleteText}
          confirmLabel="Xoá"
          cancelLabel="Huỷ"
          danger
          busy={deleting}
          returnFocus={() => panel.current}
          onCancel={() => setDialog(null)}
          onConfirm={onDelete}
        />
      )}
    </>
  );
}

function safeDate(d: string): string {
  try {
    return formatDate(d);
  } catch {
    return d;
  }
}

function dateInVietnamese(date: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

function Plane() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor">
      <path d="M10.3 8.1 2 13.5v2.3l8.3-2.6.5 5.5-2.5 2v1.6l3.7-1 3.7 1v-1.6l-2.5-2 .5-5.5 8.3 2.6v-2.3l-8.3-5.4V4c0-1.7-.8-3.2-1.7-3.2s-1.7 1.5-1.7 3.2z" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.9">
      <circle cx="8.5" cy="8.5" r="5.8" />
      <path d="m13 13 4.5 4.5" strokeLinecap="round" />
    </svg>
  );
}

function Section({ title, first }: { title: string; first?: boolean }) {
  return (
    <h3 className={`col-span-2 flex items-center gap-3 text-sm font-semibold ${first ? "" : "mt-2"}`}>
      {title} <span aria-hidden="true" className="h-px flex-1 bg-border" />
    </h3>
  );
}

function AutofillDot({ k }: { k: string }) {
  return (
    <span
      role="img"
      aria-label={msg("I-AUTOFILL")}
      title={msg("I-AUTOFILL")}
      data-autofill={k}
      className="fl-autofill inline-block h-2 w-2 rounded-full bg-info"
    />
  );
}

function Field({
  id,
  k,
  label,
  labelFor,
  dot,
  error,
  hint,
  wide,
  children,
}: {
  id: string;
  k: FieldKey;
  label: string;
  labelFor?: string;
  invalid?: boolean;
  describedBy?: string;
  dot?: boolean;
  error?: string;
  hint?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? "col-span-2 min-w-0" : "col-span-2 min-w-0 min-[440px]:col-span-1"} data-field={k}>
      <div className="mb-1.5 flex items-center gap-1.5">
        <label htmlFor={labelFor ?? id} className="text-[13px] font-medium text-slate-300">
          {label}
        </label>
        {(k === "date" || k === "origin_iata" || k === "dest_iata") && (
          <span className="text-xs text-accent" aria-hidden="true">
            *
          </span>
        )}
        {dot && <AutofillDot k={k} />}
      </div>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-400">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-xs text-danger" data-error-for={k}>
          {error}
        </p>
      )}
    </div>
  );
}

function FieldBox({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-slate-300">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-err`} className="mt-1 text-xs text-danger" data-error-for={id}>
          {error}
        </p>
      )}
    </div>
  );
}
