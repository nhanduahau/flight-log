// npm run test:trace
// Traceability check: every test case ID in SRS §5.3 and every business rule BR-01..BR-15
// must be referenced by at least one automated test (unit, integration or e2e),
// unless it is listed in MANUAL below (SRS §5.4 says these are checked by hand).
// Exit 1 when something automatable is not covered.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SRS = fs.readFileSync(path.join(ROOT, "docs/SRS.md"), "utf8");

// SRS §5.4 Bảng 40: SR-NF-01, 07, 09, 10, 16 are checked by hand; SR-NF-02/04 need tests/perf on target hardware.
const MANUAL: Record<string, string> = {
  "SR-NF-01.1": "3 hệ điều hành và 4 trình duyệt: kiểm tay",
  "SR-NF-02.1": "đo hiệu năng bằng tests/perf/perf.ts trên máy 4 nhân, 8 GB",
  "SR-NF-04.1": "đo hiệu năng 10.000 chuyến bằng tests/perf/perf.ts",
  "SR-NF-05.1": "theo dõi request mạng bằng DevTools: kiểm tay",
  "SR-NF-06.1": "git check-ignore .env.local: kiểm bằng scripts/verify.sh",
  "SR-NF-07.1": "cần máy thứ hai cùng mạng: kiểm tay",
  "SR-NF-13.1": "chính là npm run build, lint, test trong scripts/verify.sh",
  "SR-NF-16.1": "bấm giờ npm run setup trên mạng 10 Mbps: kiểm tay",
  "SR-NF-12.1": "ngưỡng coverage 80% của lib/rules trong vitest.config.ts, chạy ở npm run verify",
};

function walk(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(test|spec)\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

const level = (f: string) =>
  f.includes(`${path.sep}e2e${path.sep}`) ? "e2e" : f.includes(`${path.sep}integration${path.sep}`) ? "integration" : "unit";

const files = walk(path.join(ROOT, "tests")).map((f) => ({ f, level: level(f), text: fs.readFileSync(f, "utf8") }));

// Test IDs from the §5.3 tables (first column), in SRS order.
const sec = SRS.slice(SRS.indexOf("### 5.3 Test case"), SRS.indexOf("### 5.4"));
const ids = [...new Set([...sec.matchAll(/^\| (SR-(?:F|NF)-\d{2}\.\d+) \|/gm)].map((m) => m[1]))];
const rules = Array.from({ length: 15 }, (_, i) => `BR-${String(i + 1).padStart(2, "0")}`);

function where(id: string): string[] {
  // Match the exact id, not a prefix (SR-F-01.1 must not match SR-F-01.10).
  const re = new RegExp(`${id.replace(/[.]/g, "\\.")}(?![0-9])`);
  return [...new Set(files.filter((x) => re.test(x.text)).map((x) => x.level))].sort();
}

let missing = 0;
const rows: string[] = [];
for (const id of [...ids, ...rules]) {
  const lv = where(id);
  let status: string;
  if (lv.length) status = lv.join("+");
  else if (MANUAL[id]) status = `TAY (${MANUAL[id]})`;
  else {
    status = "THIẾU";
    missing++;
  }
  rows.push(`${id.padEnd(11)} ${status}`);
}

console.log(rows.join("\n"));
const auto = ids.length + rules.length - Object.keys(MANUAL).length;
console.log(
  `\n${ids.length} test case trong SRS §5.3, ${rules.length} quy tắc BR. ` +
    `Tự động: ${auto - missing}/${auto}. Kiểm tay: ${Object.keys(MANUAL).length}. Thiếu: ${missing}.`,
);
process.exit(missing ? 1 : 0);
