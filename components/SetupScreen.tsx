"use client";
// M00: shown on every page while settings.setup_version is missing (SR-F-05).
import { msg } from "@/lib/messages";

const COMMANDS = ["npm install", "npm run setup", "npm run dev"];

export function SetupScreen() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-5 py-10" data-testid="setup-screen">
      <div className="fl-card">
        <p className="fl-label">Flight Log</p>
        <h1 className="fl-title mt-1">Chưa cài đặt dữ liệu</h1>
        <p className="mt-3 text-muted">{msg("E-SETUP")}</p>
        <p className="mt-4">Mở terminal trong thư mục của app và chạy lần lượt:</p>
        <ol className="mt-3 flex flex-col gap-2">
          {COMMANDS.map((c, i) => (
            <li key={c} className="flex items-center gap-3">
              <span className="fl-label w-5 text-right">{i + 1}.</span>
              <code className="fl-code flex-1 rounded-[8px] border bg-surface-2 px-3 py-2">{c}</code>
            </li>
          ))}
        </ol>
        <button type="button" className="fl-btn fl-btn-primary mt-6" onClick={() => window.location.reload()}>
          Kiểm tra lại
        </button>
      </div>
    </main>
  );
}
