"use client";
// Global client state: display unit, "today" from the server clock, the add/edit drawer
// (global, does not change the URL) and a data version bumped after every write so pages refetch.
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { FlightView, Unit } from "@/lib/types";
import { FlightDrawer } from "./FlightDrawer";
import { Toast, type ToastItem } from "./Toast";

type DrawerState = { mode: "add" } | { mode: "edit"; flight: FlightView };

interface AppCtx {
  unit: Unit;
  setUnit: (u: Unit) => void;
  today: string;
  version: number;
  bump: () => void;
  openAdd: () => void;
  openEdit: (f: FlightView) => void;
  closeDrawer: () => void;
  toast: (text: string, kind?: ToastItem["kind"]) => void;
}

const Ctx = createContext<AppCtx | null>(null);

export function useApp(): AppCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
}

export function AppProvider({ children, unit: initialUnit, today }: { children: ReactNode; unit: Unit; today: string }) {
  const [unit, setUnit] = useState<Unit>(initialUnit);
  const [version, setVersion] = useState(0);
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [drawerKey, setDrawerKey] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const opener = useRef<HTMLElement | null>(null);
  const toastId = useRef(0);

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const open = useCallback((d: DrawerState) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setDrawerKey((k) => k + 1);
    setDrawer(d);
  }, []);
  const openAdd = useCallback(() => open({ mode: "add" }), [open]);
  const openEdit = useCallback((f: FlightView) => open({ mode: "edit", flight: f }), [open]);
  const closeDrawer = useCallback(() => {
    setDrawer(null);
    const el = opener.current;
    opener.current = null;
    if (el && el.isConnected) setTimeout(() => el.focus(), 0);
  }, []);

  const toast = useCallback((text: string, kind: ToastItem["kind"] = "success") => {
    const id = ++toastId.current;
    setToasts((t) => [...t, { id, text, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3000);
  }, []);

  const value = useMemo(
    () => ({ unit, setUnit, today, version, bump, openAdd, openEdit, closeDrawer, toast }),
    [unit, today, version, bump, openAdd, openEdit, closeDrawer, toast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {drawer && (
        <FlightDrawer
          key={drawerKey}
          mode={drawer.mode}
          flight={drawer.mode === "edit" ? drawer.flight : null}
          onClose={closeDrawer}
        />
      )}
      <Toast items={toasts} />
    </Ctx.Provider>
  );
}
