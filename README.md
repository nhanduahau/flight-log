# Flight Log

Sổ ghi chuyến bay chạy trên máy của mình. Nhập số hiệu và ngày bay, app tra loại máy bay, giờ bay và tuyến từ
AeroDataBox (nếu có key) hoặc adsbdb (không cần key). App vẽ mọi tuyến đã bay lên bản đồ, đếm số lần bay theo loại
máy bay, hãng, sân bay, tuyến, năm, và quy tổng quãng đường ra số vòng trái đất và phần đường lên mặt trăng.

Đặc tả đầy đủ: [docs/SRS.md](docs/SRS.md). Kiến trúc và hợp đồng giữa các module: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Cần có

- Node.js 22 trở lên (`node -v`).
- Mạng lúc chạy `npm run setup` (tải danh sách sân bay khoảng 13 MB).

## Chạy lần đầu

```bash
npm install
npm run setup        # tạo data/flightlog.db, nạp ~5.400 sân bay và 60 loại máy bay
npm run dev          # mở http://localhost:3000
```

Muốn có dữ liệu mẫu để xem thử: `npm run seed:demo` (8 chuyến F1 đến F8 của SRS §5.1).

### Bật AeroDataBox (tuỳ chọn)

1. Đăng ký AeroDataBox trên RapidAPI, lấy key.
2. Chép `.env.example` thành `.env.local`, điền `AERODATABOX_API_KEY=...`.
3. Chạy lại `npm run dev`. Trang Cài đặt sẽ ghi "AeroDataBox: đã có key".

Không có key, app vẫn tra được tuyến qua adsbdb nhưng không có giờ bay và loại máy bay theo ngày.
Key chỉ nằm ở server: không vào code trình duyệt, không vào log, không vào response.

## Lệnh

| Lệnh | Việc |
| --- | --- |
| `npm run setup` | Tạo bảng, nạp sân bay và loại máy bay. Chạy lại bao nhiêu lần cũng được, không xoá chuyến bay. |
| `npm run dev` | Chạy app ở chế độ phát triển, `http://localhost:3000` |
| `npm run build` rồi `npm start` | Bản production |
| `npm test` | Unit và integration test (Vitest) |
| `npm test -- --coverage` | Kèm coverage; `lib/rules` phải đạt từ 80% |
| `npm run test:e2e` | Kiểm thử qua trình duyệt (Playwright, cần Chrome) |
| `npm run lint`, `npm run typecheck` | ESLint, TypeScript |
| `npm run seed:demo` | Nạp 8 chuyến mẫu |
| `npm run seed:bench -- --count 2000` | Nạp chuyến ngẫu nhiên có seed cố định để đo hiệu năng |

## Biến môi trường

Xem `.env.example`. Hay dùng nhất:

- `AERODATABOX_API_KEY`: key AeroDataBox, tuỳ chọn.
- `DB_PATH`: đường dẫn file SQLite, mặc định `data/flightlog.db`.
- `AIRPORTS_CSV_URL`: nguồn sân bay khác cho setup (URL hoặc đường dẫn file).
- `HOST`: mặc định `127.0.0.1`.

## Cảnh báo khi mở ra mạng nội bộ

App không có đăng nhập. Mặc định server chỉ nghe `127.0.0.1`, nên chỉ máy này mở được. Nếu chạy
`HOST=0.0.0.0 npm run dev` để mở trên điện thoại, **bất kỳ ai cùng mạng Wi-Fi đều xem, sửa và xoá được dữ liệu**.
Chỉ làm vậy trên mạng nhà mình.

## Sao lưu

- Chép file `data/flightlog.db` là có bản sao đầy đủ.
- Hoặc vào Cài đặt, bấm Xuất JSON. Nhập lại file đó vào cơ sở dữ liệu trống cho ra cùng số chuyến và số tổng.

## Bản đồ

App có sẵn bản đồ thế giới offline (Natural Earth 1:50m, public domain, qua gói `world-atlas`), nên mất mạng vẫn thấy lục địa, biên giới, chấm sân bay và đường bay. Khi có mạng, ảnh nền CARTO Dark Matter hiện đè lên cho chi tiết hơn.

## Dữ liệu rời khỏi máy

Chỉ có: số hiệu và ngày bay gửi tới AeroDataBox hoặc adsbdb khi bấm Tra cứu, và khung bản đồ đang xem gửi tới CARTO
để lấy ảnh nền.

## Cấu trúc thư mục

```text
app/            trang (Tổng quan, Chuyến bay, Thống kê, Cài đặt) và app/api (route handlers)
components/     component giao diện
lib/rules/      mọi quy tắc nghiệp vụ BR-01..BR-15 và thuật toán §4.7 (có unit test)
lib/lookup/     tra cứu: AeroDataBox, adsbdb, cache
lib/services/   chuyến bay, sân bay, thống kê, nhập xuất, cài đặt
lib/db/         schema Drizzle, kết nối SQLite; drizzle/ chứa migration
lib/setup/      nạp sân bay (OurAirports), loại máy bay, dữ liệu mẫu
scripts/        setup, seed-demo, seed-bench
tests/          unit, integration, e2e, fixtures (tra cứu giả lập, file nhập thử)
```

## Vấn đề đã biết

- `tz-lookup` gán HAN vào `Asia/Bangkok` thay vì `Asia/Ho_Chi_Minh`. Hai múi cùng UTC+7, không đổi giờ mùa hè,
  nên thời gian bay vẫn đúng; chỉ chữ ghi múi giờ khác.
- Hàm đổi dữ liệu AeroDataBox và adsbdb viết theo dạng response đã biết. Trước khi dùng thật, tra một chuyến có thật
  trong 7 ngày gần nhất (một lần có key, một lần không key) để chắc dạng dữ liệu không đổi (SRS §5.4).
