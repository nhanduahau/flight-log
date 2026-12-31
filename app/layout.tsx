import type { Metadata, Viewport } from "next";
import { Suspense, type ReactNode } from "react";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { isSetup, getSettings } from "@/lib/services/settings-service";
import { todayLocal } from "@/lib/clock";
import type { Unit } from "@/lib/types";
import { AppProvider } from "@/components/AppContext";
import { NavBar } from "@/components/NavBar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Flight Log",
  description: "Nhật ký chuyến bay cá nhân, chạy trên máy của bạn.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B1220",
};

function safeSetup(): boolean {
  try {
    return isSetup();
  } catch {
    return false;
  }
}

function safeUnit(): Unit {
  try {
    return getSettings().unit;
  } catch {
    return "km";
  }
}

export default function RootLayout({ children }: { children: ReactNode }) {
  if (!safeSetup()) {
    return (
      <html lang="vi">
        <body>{children}</body>
      </html>
    );
  }
  return (
    <html lang="vi">
      <body>
        <a
          href="#main"
          className="sr-only z-[3000] rounded-[8px] bg-accent px-3 py-2 text-bg focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
        >
          Bỏ qua tới nội dung
        </a>
        <AppProvider unit={safeUnit()} today={todayLocal()}>
          <Suspense fallback={<div className="h-14 border-b" />}>
            <NavBar />
          </Suspense>
          <main id="main" className="pb-10">
            {children}
          </main>
        </AppProvider>
      </body>
    </html>
  );
}
