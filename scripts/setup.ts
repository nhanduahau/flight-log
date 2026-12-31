// npm run setup (SR-F-01..04, §4.4). Exit 0 on success, 1 on error.
import { runSetup, SetupError } from "../lib/setup/run";
import { closeDb, dbPath } from "../lib/db/client";
import { formatInt } from "../lib/rules/format";

async function main() {
  console.log(`Cơ sở dữ liệu: ${dbPath()}`);
  try {
    const r = await runSetup({ log: (l) => console.log(l) });
    console.log(
      `Đã nạp ${formatInt(r.airports)} sân bay, ${formatInt(r.aircraftTypes)} loại máy bay. Chạy npm run dev để mở app.`,
    );
    closeDb();
    process.exit(0);
  } catch (e) {
    const m = e instanceof SetupError ? e.message : `Lỗi không mong muốn: ${(e as Error).message}`;
    console.error(m);
    closeDb();
    process.exit(1);
  }
}

void main();
