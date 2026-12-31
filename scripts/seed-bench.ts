// npm run seed:bench [-- --count N]: N random flights (default 2000) with a fixed seed (SR-NF-03).
import { closeDb, dbPath } from "../lib/db/client";
import { msg } from "../lib/messages";
import { seedBench } from "../lib/services/seed-service";
import { isSetup } from "../lib/services/settings-service";

function parseCount(argv: string[]): number {
  const i = argv.findIndex((a) => a === "--count" || a.startsWith("--count="));
  if (i < 0) return 2000;
  const raw = argv[i].includes("=") ? argv[i].split("=")[1] : argv[i + 1];
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1) {
    console.error("--count phải là số nguyên dương.");
    process.exit(1);
  }
  return n;
}

function main() {
  const count = parseCount(process.argv.slice(2));
  console.log(`Cơ sở dữ liệu: ${dbPath()}`);
  if (!isSetup()) {
    console.error(msg("E-SETUP"));
    closeDb();
    process.exit(1);
  }
  try {
    const t0 = Date.now();
    const n = seedBench(count);
    console.log(`Đã thêm ${n} chuyến ngẫu nhiên trong ${Date.now() - t0} ms.`);
    closeDb();
    process.exit(0);
  } catch (e) {
    console.error(`Lỗi không mong muốn: ${(e as Error).message}`);
    closeDb();
    process.exit(1);
  }
}

main();
