// npm run seed:demo: inserts F1..F8 of SRS §5.1 (Bảng 30). Idempotent: flights already present are skipped.
import { closeDb, dbPath } from "../lib/db/client";
import { msg } from "../lib/messages";
import { seedDemoFlights } from "../lib/services/seed-service";
import { isSetup } from "../lib/services/settings-service";

function main() {
  console.log(`Cơ sở dữ liệu: ${dbPath()}`);
  if (!isSetup()) {
    console.error(msg("E-SETUP"));
    closeDb();
    process.exit(1);
  }
  try {
    const r = seedDemoFlights();
    console.log(`Đã thêm ${r.added} chuyến mẫu. Bỏ qua ${r.skipped} chuyến đã có.`);
    closeDb();
    process.exit(0);
  } catch (e) {
    console.error(`Lỗi không mong muốn: ${(e as Error).message}`);
    closeDb();
    process.exit(1);
  }
}

main();
