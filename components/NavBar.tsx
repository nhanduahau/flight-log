"use client";
// M01: logo, 4 pages, "+ Thêm chuyến bay" always visible; ☰ menu below 768 px (§2.3.1).
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useApp } from "./AppContext";

const LINKS = [
  { href: "/", label: "Tổng quan", keepYear: true },
  { href: "/flights", label: "Chuyến bay", keepYear: false },
  { href: "/stats", label: "Thống kê", keepYear: true },
  { href: "/settings", label: "Cài đặt", keepYear: false },
];

export function NavBar() {
  const pathname = usePathname();
  const params = useSearchParams();
  const { openAdd } = useApp();
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMenu(false);
  }

  // ?year= is shared by Tổng quan and Thống kê (SR-F-41).
  const year = pathname === "/" || pathname === "/stats" ? params.get("year") : null;
  const hrefFor = (l: (typeof LINKS)[number]) =>
    l.keepYear && year ? `${l.href}?year=${encodeURIComponent(year)}` : l.href;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menu]);

  return (
    <header className="sticky top-0 z-[1000] border-b bg-bg/95 backdrop-blur">
      <nav aria-label="Điều hướng chính" className="mx-auto flex h-14 max-w-[1280px] items-center gap-3 px-4 md:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-semibold" aria-label="Flight Log, về Tổng quan">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 text-accent" fill="currentColor">
            <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" />
          </svg>
          <span>Flight Log</span>
        </Link>
        <ul className="ml-4 hidden items-center gap-1 md:flex" data-testid="nav-links">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={hrefFor(l)}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={`rounded-[8px] px-3 py-1.5 ${isActive(l.href) ? "bg-surface-2 text-text" : "text-muted hover:text-text"}`}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="fl-btn fl-btn-primary px-3" onClick={openAdd} data-testid="add-flight">
            + Thêm chuyến bay
          </button>
          <button
            type="button"
            className="fl-btn px-2.5 md:hidden"
            aria-label="Menu"
            aria-expanded={menu}
            aria-controls="fl-mobile-menu"
            data-testid="menu-toggle"
            onClick={() => setMenu((m) => !m)}
          >
            <span aria-hidden="true">☰</span>
          </button>
        </div>
      </nav>
      <div
        id="fl-mobile-menu"
        ref={menuRef}
        hidden={!menu}
        className="border-t bg-surface md:hidden"
        data-testid="mobile-menu"
      >
        <ul className="flex flex-col p-2">
          {LINKS.map((l) => (
            <li key={l.href}>
              <Link
                href={hrefFor(l)}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={`block rounded-[8px] px-3 py-2.5 ${isActive(l.href) ? "bg-surface-2" : ""}`}
                onClick={() => setMenu(false)}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </header>
  );
}
