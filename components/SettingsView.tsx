"use client";
// M07 Cài đặt: unit, lookup sources, export, import (UC-11..UC-14).
import { useEffect, useId, useRef, useState } from "react";
import { msg } from "@/lib/messages";
import type { ImportResult as Result, LookupStatusResponse, SettingsResponse, Unit } from "@/lib/types";
import { formatInt } from "@/lib/rules/format";
import { api, jsonInit } from "./api";
import { useApp } from "./AppContext";
import { ImportResult } from "./ImportResult";
import { Spinner } from "./Spinner";

function Section({ title, children, testId }: { title: string; children: React.ReactNode; testId: string }) {
  const id = useId();
  return (
    <section className="fl-card" aria-labelledby={id} data-testid={testId}>
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

export function SettingsView() {
  const { unit, setUnit, bump, toast } = useApp();
  const [status, setStatus] = useState<LookupStatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [unitError, setUnitError] = useState<string | null>(null);
  const [savingUnit, setSavingUnit] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let live = true;
    void api<LookupStatusResponse>("/api/lookup/status").then((r) => {
      if (!live) return;
      if (r.ok) setStatus(r.data);
      else setStatusError(r.message);
    });
    return () => {
      live = false;
    };
  }, []);

  const changeUnit = async (u: Unit) => {
    if (u === unit) return;
    const before = unit;
    setUnit(u); // optimistic; reverted on error
    setSavingUnit(true);
    setUnitError(null);
    const r = await api<SettingsResponse>("/api/settings", jsonInit("PUT", { unit: u }));
    setSavingUnit(false);
    if (r.ok) {
      setUnit(r.data.unit);
      bump();
    } else {
      setUnit(before);
      setUnitError(r.message);
    }
  };

  const doImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || importing) return;
    setImporting(true);
    setImportError(null);
    setResult(null);
    const body = new FormData();
    body.append("file", file);
    const r = await api<Result>("/api/import", { method: "POST", body });
    setImporting(false);
    if (r.ok) {
      setResult(r.data);
      bump();
      if (r.data.added > 0) toast(
          msg("I-IMPORT", {
            added: formatInt(r.data.added),
            skipped: formatInt(r.data.skipped),
            errors: formatInt(r.data.errors.length),
          }),
        );
    } else {
      setImportError(r.message);
    }
  };

  const units: { value: Unit; label: string }[] = [
    { value: "km", label: "Kilômét (km)" },
    { value: "mi", label: "Dặm (mi)" },
  ];

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-4 px-4 py-5 md:px-6" data-testid="settings-page">
      <h1 className="fl-title">Cài đặt</h1>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section title="Đơn vị quãng đường" testId="settings-unit">
          <fieldset disabled={savingUnit}>
            <legend className="sr-only">Đơn vị quãng đường</legend>
            <div className="flex flex-wrap gap-4">
              {units.map((u) => (
                <label key={u.value} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="unit"
                    value={u.value}
                    checked={unit === u.value}
                    onChange={() => void changeUnit(u.value)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  {u.label}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="mt-2 text-xs text-muted">Chỉ đổi cách hiển thị. Dữ liệu vẫn lưu bằng km.</p>
          {unitError && (
            <p role="alert" className="mt-2 text-danger">
              {unitError}
            </p>
          )}
        </Section>

        <Section title="Nguồn tra cứu" testId="settings-lookup">
          {status ? (
            <ul className="flex flex-col gap-2">
              <li data-testid="status-adsbdb">
                <span className="mr-2 inline-block h-2 w-2 rounded-full bg-success" aria-hidden="true" />
                adsbdb: sẵn sàng
              </li>
              <li data-testid="status-aerodatabox">
                <span
                  className={`mr-2 inline-block h-2 w-2 rounded-full ${status.aerodatabox === "configured" ? "bg-success" : "bg-muted"}`}
                  aria-hidden="true"
                />
                {status.aerodatabox === "configured" ? "AeroDataBox: đã có key" : "AeroDataBox: chưa có key"}
                {status.aerodatabox !== "configured" && (
                  <p className="mt-1 ml-4 text-sm text-muted" data-testid="key-missing">
                    {msg("I-KEY-MISSING")}
                  </p>
                )}
              </li>
            </ul>
          ) : statusError ? (
            <p role="alert" className="text-danger" data-testid="status-error">
              {statusError}
            </p>
          ) : (
            <p className="inline-flex items-center gap-2 text-muted">
              <Spinner /> Đang kiểm tra...
            </p>
          )}
        </Section>

        <Section title="Xuất dữ liệu" testId="settings-export">
          <p className="text-muted">Tải toàn bộ chuyến bay về máy để sao lưu hoặc mở bằng Excel.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a className="fl-btn" href="/api/export?format=json" download>
              Xuất JSON
            </a>
            <a className="fl-btn" href="/api/export?format=csv" download>
              Xuất CSV
            </a>
          </div>
        </Section>

        <Section title="Nhập dữ liệu" testId="settings-import">
          <form onSubmit={doImport}>
            <label htmlFor="fl-import-file" className="mb-1 block text-xs font-medium text-muted">
              Chọn file .json hoặc .csv
            </label>
            <input
              ref={fileRef}
              id="fl-import-file"
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="fl-input file:mr-3 file:rounded-[6px] file:border-0 file:bg-surface file:px-3 file:py-1 file:text-text"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                setResult(null);
                setImportError(null);
              }}
            />
            <p className="mt-1 text-xs text-muted">Dòng trùng được bỏ qua. Tối đa 5 MB và 10.000 dòng.</p>
            <button type="submit" className="fl-btn fl-btn-primary mt-3" disabled={!file || importing}>
              {importing ? (
                <>
                  <Spinner /> Đang nhập...
                </>
              ) : (
                "Nhập file"
              )}
            </button>
          </form>
          {importError && (
            <p role="alert" className="mt-3 text-danger" data-testid="import-error-message">
              {importError}
            </p>
          )}
          {result && <ImportResult result={result} />}
        </Section>
      </div>
    </div>
  );
}
