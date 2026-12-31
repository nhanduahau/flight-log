# Flight Log - Đặc tả yêu cầu phần mềm (SRS) v1.0

16 thg 11, 2026 · @Nhi

Phiên bản 1.0, ngày 16/11/2026. Người chuẩn bị: Nhi.

## Lịch sử phiên bản

| Phiên bản | Ngày | Mô tả |
| --- | --- | --- |
| 0.1 | 2026-11-16 | Bản tóm tắt để build nhanh: phạm vi, stack, nguồn dữ liệu, data model, luồng nhập, công thức, UI, API, edge case, 20 acceptance criteria. |
| 1.0 | 2026-11-16 | Viết lại theo cấu trúc IEEE 830-1998. Tách yêu cầu người dùng (UR) và hệ thống (SR), gom quy tắc dùng chung vào Business Rules (BR-01 đến BR-15). Thêm kiến trúc, triển khai, công nghệ, bảo mật, thiết kế từng chức năng, mô hình dữ liệu, mô hình trạng thái, thuật toán, API, giao diện, danh mục thông báo, kiểm thử đầy đủ, kế hoạch dự án, 14 use case và 15 hình vẽ draw.io. |

*Bảng 1. Lịch sử phiên bản*

## 1. Yêu cầu

### 1.1 Giới thiệu

#### 1.1.1 Mục đích

Tài liệu này đặc tả yêu cầu cho Flight Log, một web app cá nhân chạy trên máy của người dùng để lưu lại những chuyến bay họ đã bay, vẽ chúng lên bản đồ và tính số liệu. Tài liệu theo cấu trúc IEEE 830-1998. Người đọc là người build app (người hoặc AI code), người kiểm thử, và chủ dự án.

Tài liệu đủ để build mà không cần hỏi thêm: mọi quy tắc có một ID, mọi màn hình có wireframe, mọi thông báo có câu chữ cố định, và mọi yêu cầu hệ thống có ít nhất một test case.

#### 1.1.2 Phạm vi

Flight Log có một client là giao diện web trong trình duyệt, và một server Node.js chạy cùng máy. Người dùng nhập số hiệu chuyến bay và ngày bay. App tra public API để điền sẵn hãng, sân bay đi và đến, giờ bay, loại máy bay và số đăng ký. Người dùng xem lại, sửa, rồi lưu. Khi tra không ra, người dùng nhập tay.

Từ các chuyến đã lưu, app:

- Vẽ sân bay và đường bay lên bản đồ thế giới.
- Đếm số lần bay theo loại máy bay, hãng, sân bay và tuyến.
- Cộng tổng thời gian bay và tổng quãng đường.
- Quy đổi tổng quãng đường ra số vòng quanh trái đất và phần đường từ trái đất lên mặt trăng.
- Lọc toàn bộ bản đồ và số liệu theo năm.
- Xuất và nhập dữ liệu dạng JSON và CSV.

App dành cho một người, không có đăng nhập. Dữ liệu nằm trong một file SQLite trên máy. Giao diện bằng tiếng Việt.

Không thuộc phạm vi bản 1.0: nhiều người dùng, đăng nhập, đồng bộ cloud, theo dõi chuyến đang bay, đọc vé từ email hay ảnh boarding pass, app mobile native, chuyến có nhiều chặng trong một bản ghi.

Nguyên tắc nền: tra cứu chỉ để điền sẵn. Mọi chức năng vẫn dùng được khi không có API key, khi mất mạng, hoặc khi nguồn tra cứu không có chuyến đó.

#### 1.1.3 Thuật ngữ, từ viết tắt

Thuật ngữ và từ viết tắt được giải thích ở Phụ lục A.

#### 1.1.4 Tài liệu tham khảo

- &#91;1\] IEEE 830-1998, IEEE Recommended Practice for Software Requirements Specifications.
- &#91;2\] [OurAirports open data](https://ourairports.com/data/): file `airports.csv` gồm mã IATA, ICAO, tên, thành phố, quốc gia, toạ độ. Công bố public domain, cập nhật hằng ngày. File tải về ngày 16/11/2026 có 5.458 sân bay thỏa BR-08.
- &#91;3\] [adsbdb](https://adsbdb.com) và [mã nguồn adsbdb](https://github.com/mrjackwills/adsbdb): API public, không cần key, tra tuyến bay theo callsign, hãng theo mã, máy bay theo số đăng ký. Dữ liệu tuyến bay không được sao chép sang cơ sở dữ liệu khác để phát hành lại.
- &#91;4\] [AeroDataBox trên RapidAPI](https://rapidapi.com/aedbx-aedbx/api/aerodatabox): tra chuyến bay theo số hiệu và ngày, cần key. Gói free giới hạn số unit mỗi tháng; xem con số hiện tại lúc đăng ký.
- &#91;5\] [Tài liệu AirTrail về AeroDataBox](https://airtrail.pages.dev/docs/integrations/aerodatabox): một app cùng loại dùng adsbdb mặc định và AeroDataBox khi có key, gọi qua server để trình duyệt không thấy key.
- &#91;6\] CARTO basemaps (Dark Matter) và dữ liệu OpenStreetMap: ảnh nền bản đồ, phải ghi attribution.
- &#91;7\] IANA Time Zone Database: tên múi giờ dạng `Asia/Ho_Chi_Minh`.
- &#91;8\] ICAO Doc 8643, Aircraft Type Designators: mã loại máy bay 4 ký tự như `A321`, `B789`.

#### 1.1.5 Bố cục tài liệu

Mục 1.2 mô tả tổng quát sản phẩm. Mục 2.1 là yêu cầu người dùng, mục 2.2 là yêu cầu hệ thống và quy tắc nghiệp vụ (§2.2.3). Mục 2.3 đến 2.6 là giao diện ngoài, hiệu năng, ràng buộc và chất lượng. Chương 3 là kiến trúc, triển khai, công nghệ và bảo mật. Chương 4 thiết kế từng chức năng, mô hình dữ liệu, trạng thái, thuật toán, API, màn hình và thông báo. Chương 5 là kiểm thử, chương 6 là kế hoạch dự án, chương 7 là kết luận. Phụ lục A đến E gồm thuật ngữ, truy vết, hằng số, use case và prompt gửi kèm cho AI code.

### 1.2 Mô tả tổng quát

#### 1.2.1 Góc nhìn sản phẩm

Flight Log là sản phẩm độc lập, không thay thế hệ thống nào. Server Next.js phục vụ cả trang web lẫn API nội bộ và đọc ghi một file SQLite. Danh sách sân bay được nạp một lần từ OurAirports khi cài đặt, nên tìm sân bay và tính khoảng cách không cần mạng. Chỉ có 3 việc cần mạng: tra chuyến bay (AeroDataBox, adsbdb), tải ảnh nền bản đồ (CARTO), và tải file sân bay lúc setup.

#### 1.2.2 Chức năng sản phẩm

Bảng 2 và Hình 15 tóm tắt các use case. Mô tả đầy đủ nằm ở Phụ lục D. Mọi use case thuộc bản 1.0.

| Use case | Tên | Tác nhân |
| --- | --- | --- |
| UC-01 | Cài đặt và khởi chạy lần đầu | Người dùng, OurAirports |
| UC-02 | Thêm chuyến bay bằng tra cứu | Người dùng, AeroDataBox, adsbdb |
| UC-03 | Thêm chuyến bay thủ công | Người dùng |
| UC-04 | Sửa chuyến bay | Người dùng |
| UC-05 | Xoá chuyến bay | Người dùng |
| UC-06 | Xem và tìm danh sách chuyến bay | Người dùng |
| UC-07 | Xem bản đồ chuyến bay | Người dùng |
| UC-08 | Xem số liệu tổng quan và so sánh | Người dùng |
| UC-09 | Xem thống kê chi tiết | Người dùng |
| UC-10 | Lọc theo năm | Người dùng |
| UC-11 | Xuất dữ liệu | Người dùng |
| UC-12 | Nhập dữ liệu | Người dùng |
| UC-13 | Đổi đơn vị quãng đường | Người dùng |
| UC-14 | Xem trạng thái nguồn tra cứu | Người dùng |

*Bảng 2. Use case*

#### 1.2.3 Đặc điểm người dùng

- **Người dùng:** một người hay đi máy bay, muốn giữ lại lịch sử bay của mình. Biết mở terminal và chạy 3 lệnh npm theo hướng dẫn. Không cần biết lập trình để dùng app.
- Người dùng thường còn giữ số hiệu và ngày bay trong email đặt vé, nhưng hay quên loại máy bay và giờ hạ cánh. Vì vậy tra cứu đi từ số hiệu và ngày.

#### 1.2.4 Ràng buộc

- App chạy local trên Node.js, không có server riêng, không có chi phí bắt buộc.
- Chỉ dùng nguồn dữ liệu miễn phí hoặc có gói free. AeroDataBox là tuỳ chọn.
- Dữ liệu tra cứu chỉ dùng cho chuyến của chính người dùng, không gom hàng loạt, không công bố lại (\[3\]).
- Quãng đường là khoảng cách great circle giữa hai sân bay, không phải đường bay thực tế. App ghi rõ điều này dưới số tổng.

#### 1.2.5 Giả định và phụ thuộc

- Máy có Node.js bản LTS hiện tại và có mạng khi chạy `npm install` và `npm run setup`.
- File `airports.csv` của OurAirports giữ các cột `ident`, `type`, `name`, `latitude_deg`, `longitude_deg`, `iso_country`, `municipality`, `scheduled_service`, `iata_code`. Nếu đổi tên cột, setup báo lỗi rõ (SR-F-02).
- adsbdb và AeroDataBox có thể đổi format hoặc ngừng dịch vụ. Mỗi nguồn nằm sau một provider riêng để thay được mà không sửa phần khác (§3.3).
- AeroDataBox ít có dữ liệu cho chuyến quá cũ. adsbdb chỉ biết tuyến hiện tại của một callsign, không biết tuyến theo ngày. Vì vậy người dùng luôn phải xem lại kết quả trước khi lưu.
- Múi giờ của sân bay được suy từ toạ độ bằng thư viện `tz-lookup`. Sai số ở vùng biên giới là chấp nhận được.

## 2. Yêu cầu cụ thể

### 2.1 Yêu cầu người dùng

Các yêu cầu này mô tả việc người dùng làm được và chất lượng họ cảm nhận được. Cách hệ thống làm nằm ở §2.2.

#### 2.1.1 Yêu cầu chức năng người dùng

| ID | Yêu cầu |
| --- | --- |
| UR-F-01 | Người dùng thêm được một chuyến bay bằng cách nhập số hiệu và ngày bay, xem thông tin app tự điền, sửa nếu cần, rồi lưu. |
| UR-F-02 | Người dùng nhập tay được toàn bộ thông tin chuyến bay khi tra cứu không ra, khi lỗi, hoặc khi chọn bỏ qua tra cứu. |
| UR-F-03 | Người dùng tìm được sân bay theo mã IATA, mã ICAO, tên sân bay hoặc thành phố. |
| UR-F-04 | Người dùng chọn được loại máy bay từ danh sách gợi ý hoặc gõ một mã không có trong danh sách. |
| UR-F-05 | Người dùng sửa và xoá được một chuyến bay đã lưu. |
| UR-F-06 | Người dùng xem được danh sách mọi chuyến bay, tìm, lọc và sắp xếp danh sách. |
| UR-F-07 | Người dùng xem được bản đồ thế giới có mọi sân bay đã qua và mọi tuyến đã bay. |
| UR-F-08 | Người dùng xem được tổng số chuyến, tổng quãng đường, tổng thời gian bay, số sân bay và số quốc gia. |
| UR-F-09 | Người dùng xem được số lần bay theo từng loại máy bay, theo hãng, theo sân bay, theo tuyến, theo năm, và các kỷ lục. |
| UR-F-10 | Người dùng xem được tổng quãng đường quy ra số vòng quanh trái đất và phần đường từ trái đất lên mặt trăng. |
| UR-F-11 | Người dùng lọc được bản đồ và mọi số liệu theo một năm. |
| UR-F-12 | Người dùng xuất được dữ liệu ra file JSON hoặc CSV và nhập lại được từ file đó. |
| UR-F-13 | Người dùng đổi được đơn vị hiển thị quãng đường giữa km và mile. |
| UR-F-14 | Người dùng biết được nguồn tra cứu nào đang dùng được và cách bật nguồn còn thiếu. |

*Bảng 3. Yêu cầu chức năng người dùng*

#### 2.1.2 Yêu cầu phi chức năng người dùng

| ID | Yêu cầu |
| --- | --- |
| UR-NF-01 | App có 4 trang: Tổng quan, Chuyến bay, Thống kê, Cài đặt. Nút "+ Thêm chuyến bay" luôn hiện trên thanh điều hướng. |
| UR-NF-02 | Mọi thao tác cần chờ có dấu hiệu đang xử lý và kết thúc bằng kết quả hoặc một lỗi rõ ràng. Dữ liệu đã nhập trong form không bao giờ bị mất do lỗi. |
| UR-NF-03 | App dùng được trên màn hình máy tính và trên điện thoại rộng 375 px. |
| UR-NF-04 | Dữ liệu chuyến bay chỉ nằm trên máy người dùng. |
| UR-NF-05 | Mọi số ước lượng (thời gian bay khi không có giờ) được đánh dấu rõ là ước lượng. |
| UR-NF-06 | Mọi thao tác làm được bằng bàn phím, và màu sắc không phải cách duy nhất để truyền thông tin. |

*Bảng 4. Yêu cầu phi chức năng người dùng*

### 2.2 Yêu cầu hệ thống

Mỗi dòng nêu một hành vi. Quy tắc dùng chung được định nghĩa một lần ở §2.2.3 và tham chiếu bằng ID.

#### 2.2.1 Yêu cầu chức năng hệ thống

| ID | Yêu cầu |
| --- | --- |
| SR-F-01 | Lệnh `npm run setup` phải tạo file `data/flightlog.db` và mọi bảng còn thiếu. Lệnh này không bao giờ xoá bảng hay xoá dòng trong `flights`. |
| SR-F-02 | Setup phải tải `airports.csv` của OurAirports, kiểm tra đủ cột cần dùng, lọc theo BR-08, và điền múi giờ IANA cho từng sân bay từ toạ độ. |
| SR-F-03 | Setup phải nạp danh sách loại máy bay ở Phụ lục C vào `aircraft_types`. |
| SR-F-04 | Chạy setup nhiều lần không tạo dòng trùng: sân bay ghi theo `iata`, loại máy bay ghi theo `icao_type`. Nếu nạp sân bay lỗi giữa chừng, bảng `airports` giữ nguyên như trước lần chạy. |
| SR-F-05 | Khi `settings.setup_version` chưa có, mọi trang phải hiện màn hình hướng dẫn setup (M00) và mọi API phải trả lỗi E-SETUP. |
| SR-F-06 | Hệ thống phải chuẩn hoá số hiệu chuyến bay theo BR-02. Số hiệu không hợp lệ trả E-FN và không gọi nguồn nào. |
| SR-F-07 | Tra cứu phải gọi các nguồn theo thứ tự của BR-04 và dừng ở nguồn đầu tiên có kết quả. |
| SR-F-08 | Hệ thống phải lưu và đọc kết quả tra cứu trong `lookup_cache` theo BR-05. Khi cache còn hạn, không gọi mạng. |
| SR-F-09 | Mỗi lần gọi nguồn bên ngoài có timeout 8 giây. Timeout, lỗi HTTP, hoặc JSON sai được coi là nguồn đó không có kết quả và được ghi log mức warn. |
| SR-F-10 | Tra cứu phải trả `status` là `found`, `not_found` hoặc `unavailable`. `unavailable` khi không nguồn nào có kết quả và ít nhất một nguồn lỗi mạng, timeout, 429 hoặc 5xx. |
| SR-F-11 | Khi nguồn trả nhiều chặng cho cùng số hiệu và ngày, hệ thống trả tối đa 5 chặng, sắp theo giờ đi, để người dùng chọn một. |
| SR-F-12 | Hệ thống phải đổi kết quả của mọi nguồn về một dạng chung (§4.8), đối chiếu sân bay với bảng `airports`, và để `null` cho field nguồn không có hoặc sân bay không có trong bảng. |
| SR-F-13 | Bước 2 của form phải đánh dấu mọi ô được điền từ tra cứu và hiện tên nguồn. Dấu đó mất khi người dùng sửa ô. |
| SR-F-14 | `AERODATABOX_API_KEY` chỉ được đọc ở server. Key không xuất hiện trong code gửi xuống trình duyệt, trong response, hay trong log. |
| SR-F-15 | Server phải kiểm tra mỗi chuyến bay theo BR-01 khi tạo, sửa và nhập file, và trả lỗi theo từng field. |
| SR-F-16 | Server phải tính `distance_km` theo BR-06 mỗi khi tạo hoặc sửa, và bỏ qua giá trị client gửi lên. |
| SR-F-17 | Server phải tính `duration_min` và `duration_source` theo BR-07. |
| SR-F-18 | Khi tạo một chuyến có `flight_number` và `date` trùng một chuyến đã có, server trả E-DUP và chỉ lưu khi request có `allowDuplicate=true`. |
| SR-F-19 | Server phải ghi `lookup_source` là nguồn đã điền sẵn form (`aerodatabox` hoặc `adsbdb`), hoặc `manual` khi không dùng tra cứu. |
| SR-F-20 | Server ghi `created_at` khi tạo và `updated_at` mỗi khi ghi, theo BR-15. |
| SR-F-21 | Sửa một chuyến phải tính lại `distance_km`, `duration_min`, `duration_source` và giữ nguyên `created_at`. |
| SR-F-22 | Xoá một chuyến phải hỏi xác nhận ở giao diện, rồi xoá hẳn dòng đó. Xoá một `id` không có trả E-NOTFOUND. |
| SR-F-23 | Tìm sân bay phải theo thứ tự xếp hạng của BR-09 và trả tối đa 8 kết quả. |
| SR-F-24 | Gợi ý loại máy bay phải tìm theo mã hoặc tên trong `aircraft_types`, tối đa 8 kết quả. Mã không có trong danh sách vẫn được lưu nếu đúng BR-01. |
| SR-F-25 | Danh sách chuyến bay mặc định sắp theo `date` giảm dần, rồi `dep_local` giảm dần, và cho đổi sắp xếp theo ngày, số hiệu, quãng đường, thời gian. |
| SR-F-26 | Tìm trong danh sách phải khớp số hiệu, mã IATA sân bay, thành phố, tên hãng, mã loại máy bay, không phân biệt hoa thường và dấu. |
| SR-F-27 | Danh sách phải lọc được theo năm, loại máy bay và tuyến (cặp sân bay không phân biệt chiều). Các bộ lọc dùng chung được với nhau và với ô tìm. |
| SR-F-28 | Danh sách tải theo từng đợt theo BR-11. |
| SR-F-29 | Bản đồ vẽ mỗi sân bay trong `by_airport` thành một chấm có kích thước theo BR-10. Di chuột lên chấm hiện mã, tên, thành phố và số lần. |
| SR-F-30 | Bản đồ vẽ mỗi tuyến trong `by_route` thành một đường cong great circle theo §4.7.4, độ dày theo BR-10. Di chuột lên đường hiện tuyến, số lần và quãng đường. |
| SR-F-31 | Bấm vào một đường bay mở trang Chuyến bay đã lọc theo tuyến đó (`/flights?route=HAN-SGN`). |
| SR-F-32 | Bản đồ tự zoom vừa khít mọi sân bay đang hiện, lề 40 px. Khi không có sân bay, bản đồ hiện cả thế giới ở zoom 2. |
| SR-F-33 | Bản đồ dùng nền CARTO Dark Matter và luôn hiện attribution "© OpenStreetMap contributors © CARTO". |
| SR-F-34 | Hệ thống phải tính tổng số chuyến, tổng `distance_km`, tổng `duration_min`, số sân bay khác nhau, số quốc gia khác nhau, số hãng khác nhau. |
| SR-F-35 | Hệ thống phải tính số vòng quanh trái đất và tỉ lệ đường lên mặt trăng từ tổng quãng đường, dùng hằng số của BR-12. |
| SR-F-36 | Thống kê theo loại máy bay phải có số lần và tổng km mỗi loại, sắp theo số lần giảm dần, rồi km giảm dần, rồi mã tăng dần. Chuyến không có loại gom vào "Chưa rõ" ở cuối. Có chế độ gộp theo `family`. |
| SR-F-37 | Thống kê theo hãng phải có số lần và tổng km, cùng cách sắp và cùng dòng "Chưa rõ" như SR-F-36. |
| SR-F-38 | Thống kê phải có 10 sân bay ghé nhiều nhất và 10 tuyến bay nhiều nhất; tuyến gộp hai chiều. |
| SR-F-39 | Thống kê theo năm phải có số chuyến và tổng km mỗi năm có chuyến, sắp theo năm tăng dần. |
| SR-F-40 | Thống kê phải có chuyến dài nhất, ngắn nhất, km trung bình, thời gian trung bình, và số chuyến có thời gian ước lượng. |
| SR-F-41 | Bộ lọc năm áp dụng cho bản đồ và mọi số ở SR-F-34 đến SR-F-40, được ghi lên URL dạng `?year=2025`, và chỉ liệt kê các năm có chuyến cùng lựa chọn "Tất cả". |
| SR-F-42 | Mọi con số trên giao diện phải theo định dạng của BR-13. |
| SR-F-43 | Xuất JSON phải chứa mọi field của mọi chuyến bay, bọc trong `{ version, exported_at, flights }`, tên file `flightlog-YYYYMMDD.json`. |
| SR-F-44 | Xuất CSV phải có dòng tiêu đề là tên field, mã hoá UTF-8 có BOM, đóng ngoặc theo RFC 4180, tên file `flightlog-YYYYMMDD.csv`. |
| SR-F-45 | Nhập file phải nhận JSON và CSV cùng dạng xuất, kiểm tra từng dòng theo BR-01, bỏ qua dòng trùng theo BR-14, tính lại km và thời gian, và báo số dòng đã thêm, bị bỏ qua, bị lỗi kèm số dòng. |
| SR-F-46 | Nhập file ghi mọi dòng hợp lệ trong một transaction; ghi lỗi thì không dòng nào được lưu. File tối đa 5 MB và 10.000 dòng. |
| SR-F-47 | Đơn vị hiển thị (`km` hoặc `mi`) được lưu ở `settings.unit`, chỉ đổi cách hiển thị, không đổi dữ liệu lưu. |
| SR-F-48 | Trang Cài đặt phải hiện trạng thái hai nguồn tra cứu: adsbdb luôn "sẵn sàng", AeroDataBox "đã có key" hoặc "chưa có key" kèm cách thêm key. |

*Bảng 5. Yêu cầu chức năng hệ thống*

#### 2.2.2 Yêu cầu phi chức năng hệ thống

| ID | Yêu cầu |
| --- | --- |
| SR-NF-01 | App chạy trên Node.js LTS từ bản 22 trở lên, trên macOS, Windows và Linux. Giao diện chạy trên bản hiện tại và bản trước đó của Chrome, Edge, Firefox, Safari. |
| SR-NF-02 | Ở phân vị 95: `GET /api/stats` xong trong 300 ms; tìm sân bay trong 150 ms; mỗi đợt danh sách trong 200 ms; trang Tổng quan hiện số và bản đồ trong 2 giây; tra cứu trúng cache trong 200 ms. Tra cứu không trúng cache luôn kết thúc trong 20 giây. |
| SR-NF-03 | SR-NF-02 được đo với 2.000 chuyến bay (`npm run seed:bench`), đủ 5.458 sân bay, bản build production (`npm run build && npm start`), máy có từ 4 nhân CPU và 8 GB RAM, 50 lần đo mỗi thao tác. |
| SR-NF-04 | App chứa được 10.000 chuyến bay. Ở mức này danh sách và tìm sân bay vẫn đạt SR-NF-02, còn `GET /api/stats` xong trong 1 giây. |
| SR-NF-05 | Dữ liệu chuyến bay chỉ nằm trong `data/flightlog.db`. Thông tin duy nhất rời khỏi máy là số hiệu và ngày bay gửi tới nguồn tra cứu, và khung bản đồ đang xem gửi tới CARTO. |
| SR-NF-06 | API key nằm trong `.env.local`, file này nằm trong `.gitignore`. Key không bao giờ được ghi log hay gửi xuống trình duyệt. |
| SR-NF-07 | Server mặc định chỉ nghe `127.0.0.1`. Chỉ khi đặt `HOST=0.0.0.0` mới mở ra mạng nội bộ, và README cảnh báo rằng app không có đăng nhập. |
| SR-NF-08 | Mọi API kiểm tra đầu vào bằng schema Zod, dùng truy vấn có tham số, từ chối body lớn hơn 6 MB. Khi xuất CSV, ô bắt đầu bằng `=`, `+`, `-`, `@` được thêm dấu `'` đứng trước để không chạy công thức khi mở bằng Excel. |
| SR-NF-09 | Từ 375 px trở lên không có thanh cuộn ngang. Dưới 768 px, form chiếm cả màn hình và bảng chuyển thành danh sách thẻ. |
| SR-NF-10 | Mọi nút và ô nhập có nhãn cho trình đọc màn hình, có viền focus nhìn thấy, dùng được bằng bàn phím. Chữ đạt độ tương phản 4,5:1. Phím Esc đóng form. Chuyển động tắt khi hệ điều hành bật giảm chuyển động. Mỗi biểu đồ có bảng số tương đương. |
| SR-NF-11 | Mọi chữ trên giao diện bằng tiếng Việt, số định dạng theo `vi-VN`. Tên sân bay, tên hãng và tên thành phố hiển thị nguyên như nguồn. |
| SR-NF-12 | BR-01 đến BR-15 nằm trong một module `lib/rules`, có unit test và đạt ít nhất 80% line coverage. |
| SR-NF-13 | `npm run build`, `npm run lint` và `npm test` chạy không lỗi. TypeScript bật `strict`. |
| SR-NF-14 | Server ghi log ra console: mỗi lần gọi nguồn ngoài ghi nguồn, mã HTTP và thời gian; không ghi key, không ghi toàn bộ payload. |
| SR-NF-15 | Chép file `.db` là một bản sao lưu đầy đủ. Xuất JSON rồi nhập vào cơ sở dữ liệu trống cho ra cùng số chuyến và cùng mọi số tổng. |
| SR-NF-16 | `npm run setup` xong trong 2 phút với mạng từ 10 Mbps. |

*Bảng 6. Yêu cầu phi chức năng hệ thống*

#### 2.2.3 Quy tắc nghiệp vụ

Quy tắc nghiệp vụ là ràng buộc dùng chung, được yêu cầu và use case tham chiếu. Mỗi quy tắc chỉ được định nghĩa ở đây.

| ID | Quy tắc |
| --- | --- |
| BR-01 | Chuyến bay hợp lệ: `date` bắt buộc, dạng YYYY-MM-DD, từ 1950-01-01 đến hôm nay theo giờ máy. `origin_iata` và `dest_iata` bắt buộc, có trong `airports`, và khác nhau. `flight_number` tuỳ chọn, nếu có phải đúng BR-02. `dep_local` và `arr_local` tuỳ chọn, giờ dạng HH:mm; ngày hạ cánh lệch ngày cất cánh từ -1 đến +2. `duration_min` từ 1 đến 1.440. `aircraft_icao_type` tuỳ chọn, 2 đến 4 ký tự A-Z, 0-9. `registration` tối đa 10 ký tự. `seat` dạng 1 đến 2 chữ số và một chữ A-K, ví dụ 23A. `seat_class` là `economy`, `premium_economy`, `business` hoặc `first`. `airline_name` tối đa 80 ký tự. `note` tối đa 500 ký tự. |
| BR-02 | Chuẩn hoá số hiệu: viết hoa, bỏ khoảng trắng và gạch nối. Kết quả phải khớp `^([A-Z0-9]{2}\|[A-Z]{3})([0-9]{1,4})([A-Z]?)$`. Mã hãng 2 ký tự phải có ít nhất một chữ cái và là mã IATA; mã 3 chữ cái là mã ICAO. Số 0 đứng đầu phần số bị bỏ: `vn 0253`, `VN-253`, `VN253` đều thành `VN253`. |
| BR-03 | Đổi mã hãng cho adsbdb: mã IATA được đổi sang ICAO bằng `GET /v0/airline/{IATA}`. Nếu có nhiều hãng, thử lần lượt tối đa 3 mã ICAO theo thứ tự nguồn trả. Callsign = mã ICAO + phần số + hậu tố, ví dụ `HVN253`. |
| BR-04 | Thứ tự nguồn: (1) `lookup_cache` còn hạn; (2) AeroDataBox nếu có `AERODATABOX_API_KEY`; (3) adsbdb. Dừng ở nguồn đầu tiên có kết quả. |
| BR-05 | Cache tra cứu: khoá là `nguồn:SỐHIỆU:NGÀY`, ví dụ `aerodatabox:VN253:2026-03-14`. Kết quả `found` không hết hạn. Kết quả `not_found` dùng khoá `all:SỐHIỆU:NGÀY` và hết hạn sau 24 giờ. Kết quả `unavailable` không được lưu. |
| BR-06 | Quãng đường là khoảng cách great circle giữa toạ độ hai sân bay theo công thức haversine (§4.7.3), bán kính trong BR-12, làm tròn 0,1 km khi lưu. |
| BR-07 | Thời gian bay, theo thứ tự ưu tiên: (1) người dùng tự nhập giờ và phút: dùng số đó, nguồn `manual`; (2) có đủ `dep_local` và `arr_local`: đổi từng giờ sang UTC theo múi giờ sân bay tương ứng rồi lấy hiệu, nguồn `times`; (3) còn lại: `round(distance_km / 800 × 60 + 30)`, nguồn `estimated`. Kết quả phải đúng BR-01. |
| BR-08 | Sân bay được nạp khi: `iata_code` đúng 3 chữ cái, `type` khác `closed`, và `type` là `large_airport` hoặc `medium_airport` hoặc `scheduled_service` là `yes`. Hai dòng trùng mã IATA thì giữ dòng có `type` lớn hơn (large, rồi medium, rồi small), rồi dòng có `scheduled_service = yes`. |
| BR-09 | Xếp hạng tìm sân bay: chuẩn hoá từ khoá (bỏ khoảng trắng hai đầu, chữ thường, bỏ dấu). Hạng 1: `iata` bằng từ khoá. Hạng 2: `icao` bằng từ khoá. Hạng 3: `iata` bắt đầu bằng từ khoá. Hạng 4: `city` bắt đầu bằng từ khoá. Hạng 5: `name` hoặc `city` chứa từ khoá. Cùng hạng thì `size` large trước medium trước small, rồi `name` A-Z. |
| BR-10 | Kích thước trên bản đồ: bán kính chấm = 4 + 6 × (lượt ghé − nhỏ nhất) / (lớn nhất − nhỏ nhất) px, bằng 7 px khi mọi sân bay bằng nhau. Độ dày đường = 1 + 3 × (số lần − nhỏ nhất) / (lớn nhất − nhỏ nhất) px, bằng 2 px khi mọi tuyến bằng nhau. Đường màu `#F5B841`, độ mờ 0,7; chấm màu `#4CC9F0`. |
| BR-11 | Danh sách tải 50 dòng mỗi đợt, đợt sau tải khi cuộn tới cuối hoặc bấm "Tải thêm". Ô tìm và ô gợi ý chờ 250 ms sau lần gõ cuối mới gửi request, từ 1 ký tự trở lên. |
| BR-12 | Hằng số: bán kính trái đất 6.371,0088 km; chu vi xích đạo 40.075 km; khoảng cách trung bình trái đất tới mặt trăng 384.400 km; 1 mile = 1,609344 km. |
| BR-13 | Định dạng: số theo `vi-VN` (dấu chấm nghìn, dấu phẩy thập phân). Quãng đường làm tròn đơn vị, ví dụ `26.192 km`. Thời gian một chuyến: `2 giờ 05 phút`, trong bảng viết gọn `2g05`, số ước lượng có `~` đứng trước. Tổng thời gian: `N ngày H giờ M phút`, bỏ phần bằng 0 trừ khi tất cả bằng 0 (`0 phút`), dòng phụ ghi tổng giờ `35 giờ 3 phút`. Số vòng trái đất 2 chữ số thập phân `0,65 vòng`. Tỉ lệ mặt trăng dưới 1 ghi phần trăm 1 chữ số thập phân `6,8%`, từ 1 trở lên ghi `1,24 lần`. Ngày `dd/MM/yyyy`, giờ `HH:mm`. |
| BR-14 | Chuyến trùng khi nhập file: có `flight_number` thì trùng khi cùng `flight_number`, `date`, `origin_iata`, `dest_iata`; không có `flight_number` thì trùng khi cùng `date`, `origin_iata`, `dest_iata`, `dep_local` (hai giá trị rỗng coi là bằng nhau). So với dữ liệu đã có và với các dòng phía trước trong cùng file. |
| BR-15 | Thời gian: `date` và `dep_local` theo giờ địa phương nơi đi; `arr_local` theo giờ địa phương nơi đến; lưu dạng `YYYY-MM-DDTHH:mm` không kèm offset. `created_at`, `updated_at`, `fetched_at`, `expires_at` lưu UTC theo ISO 8601 có hậu tố `Z`. |

*Bảng 7. Quy tắc nghiệp vụ*

### 2.3 Giao diện ngoài

#### 2.3.1 Giao diện người dùng

- Thanh điều hướng trên cùng có Tổng quan, Chuyến bay, Thống kê, Cài đặt và nút "+ Thêm chuyến bay". Dưới 768 px, bốn mục thu vào menu ☰, nút "+" vẫn hiện.
- Form thêm và sửa là một drawer trượt từ bên phải, 2 bước: bước 1 tra cứu, bước 2 form đầy đủ. Sửa mở thẳng bước 2.
- Trang Tổng quan có bộ lọc năm, bản đồ, 4 thẻ số, 2 thẻ so sánh, top loại máy bay và chuyến gần đây.
- Khi chưa setup, mọi đường dẫn hiện màn hình hướng dẫn setup. §4.9 có wireframe và danh sách màn hình.
- App không gửi email, không gửi push notification.

#### 2.3.2 Giao diện phần mềm

| Hệ thống | Cách dùng | Endpoint | Xác thực |
| --- | --- | --- | --- |
| AeroDataBox \[4\] | Tra chuyến theo số hiệu và ngày | `GET https://aerodatabox.p.rapidapi.com/flights/number/{số hiệu}/{YYYY-MM-DD}` | Header `X-RapidAPI-Key`, `X-RapidAPI-Host: aerodatabox.p.rapidapi.com` |
| adsbdb \[3\] | Đổi mã hãng, tra tuyến theo callsign, tra máy bay theo số đăng ký | `GET https://api.adsbdb.com/v0/airline/{mã}`, `/v0/callsign/{callsign}`, `/v0/aircraft/{số đăng ký}` | Không |
| OurAirports \[2\] | Tải danh sách sân bay lúc setup | `GET https://davidmegginson.github.io/ourairports-data/airports.csv` | Không |
| CARTO \[6\] | Ảnh nền bản đồ, trình duyệt tải | `https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png` | Không |

*Bảng 8. Giao diện phần mềm*

Người code phải gọi thử từng endpoint, đọc JSON thật, rồi mới viết hàm đổi dữ liệu. Tài liệu này không đoán tên field của nguồn; nó chỉ cố định dạng chung sau khi đổi (§4.8).

#### 2.3.3 Giao diện truyền thông

- Trình duyệt nói chuyện với server qua HTTP trên `127.0.0.1:3000` (SR-NF-07).
- Server gọi mọi nguồn bên ngoài qua HTTPS. Trình duyệt không gọi thẳng AeroDataBox hay adsbdb.

### 2.4 Yêu cầu hiệu năng

- SR-NF-02 đặt giới hạn thời gian, SR-NF-03 đặt điều kiện đo, SR-NF-04 đặt dung lượng.
- Thời gian tra cứu phụ thuộc nguồn bên ngoài, nên chỉ có giới hạn trên (20 giây) chứ không có cam kết trung bình.
- BR-11 đặt kích thước mỗi đợt danh sách và thời gian chờ khi gõ.

### 2.5 Ràng buộc thiết kế

- Một project Next.js với TypeScript, một file SQLite, không cần Docker, không cần server cơ sở dữ liệu riêng. §3.7 đề xuất thư viện cụ thể.
- Giao diện tiếng Việt; code, tên bảng, tên field, tên API bằng tiếng Anh.
- Quãng đường lưu bằng km; mile chỉ để hiển thị (SR-F-47).

### 2.6 Thuộc tính chất lượng

#### 2.6.1 Bảo mật và riêng tư

- Dữ liệu nằm trên máy (SR-NF-05). Key chỉ ở server (SR-F-14, SR-NF-06). Server chỉ nghe localhost (SR-NF-07). Đầu vào được kiểm tra (SR-NF-08). §3.8 liệt kê mối đe doạ và cách chặn.

#### 2.6.2 Độ tin cậy

- Tra cứu lỗi không chặn việc lưu (SR-F-10, UR-F-02). Setup lỗi không phá dữ liệu cũ (SR-F-04). Nhập file là một transaction (SR-F-46). Sao lưu bằng file `.db` hoặc JSON (SR-NF-15).

#### 2.6.3 Dễ dùng và trợ năng

- Định dạng số theo BR-13. Số ước lượng có dấu `~` (UR-NF-05). Bàn phím, nhãn và độ tương phản theo SR-NF-10. Giao diện điện thoại theo SR-NF-09.

## 3. Kiến trúc

Kiến trúc có 4 tầng chạy trong một tiến trình Node.js trên máy người dùng (Hình 1). Mọi gọi ra ngoài đều đi từ server, trừ ảnh nền bản đồ. §3.6 đến §3.8 là triển khai, công nghệ và bảo mật.

### 3.1 Giao diện

Năm phần giao diện chạy trong trình duyệt: Tổng quan, Chuyến bay, form thêm và sửa, Thống kê, Cài đặt. Chúng là React component của Next.js, lấy dữ liệu qua `/api/*`. Giao diện không tính toán nghiệp vụ; số km và giờ hiện trước trong form chỉ để xem, số lưu là số server tính (SR-F-16).

### 3.2 Ứng dụng

API Route Handlers nhận request, kiểm tra đầu vào bằng Zod, gọi service, rồi đổi lỗi thành mã thông báo của §4.10. Setup Guard chặn mọi trang và API khi chưa setup (SR-F-05). Config đọc `.env.local` một lần khi khởi động và chỉ cho code server dùng (SR-F-14).

### 3.3 Xử lý nghiệp vụ

- **FlightService:** tạo, sửa, xoá, liệt kê chuyến bay; kiểm tra BR-01, tính km và thời gian, báo trùng.
- **ReferenceDataService:** tìm sân bay (BR-09) và loại máy bay; đối chiếu mã cho LookupService.
- **StatsService:** gom mọi con số cho Tổng quan, Thống kê và bản đồ trong một lần gọi.
- **ImportExportService:** xuất JSON, CSV; nhập file qua cùng bước kiểm tra của FlightService.
- **SettingsService:** đơn vị hiển thị, phiên bản setup, trạng thái nguồn tra cứu.
- **Rules module (`lib/rules`):** mọi quy tắc BR-01 đến BR-15 và các thuật toán §4.7. Mọi service gọi vào đây, không tự viết lại quy tắc (SR-NF-12).
- **LookupService:** chuẩn hoá số hiệu, đọc cache, gọi lần lượt `AeroDataBoxProvider` và `AdsbdbProvider`. Mỗi provider có cùng interface `lookup(flight, date): Promise<ProviderResult>` để thêm hoặc thay nguồn mà không sửa LookupService.

### 3.4 Lưu trữ

Năm bảng trong một file SQLite: `flights`, `airports`, `aircraft_types`, `settings`, `lookup_cache`. §4.5 có mô hình dữ liệu đầy đủ.

### 3.5 Nguồn bên ngoài

LookupService dùng AeroDataBox và adsbdb. Script setup dùng OurAirports. Trình duyệt tải ảnh nền từ CARTO.

*Image: Kiến trúc tổng thể*

*Hình 1. Kiến trúc hệ thống Flight Log*

### 3.6 Triển khai

Hình 2 cho thấy mọi thứ chạy trên một máy. Trình duyệt gọi một tiến trình Node.js ở cổng 3000. Tiến trình này đọc ghi `data/flightlog.db` và đọc key từ `.env.local`. Script setup chạy riêng, một lần, và có thể chạy lại. Điện thoại cùng mạng chỉ dùng được khi người dùng bật `HOST=0.0.0.0` (SR-NF-07). Sao lưu là chép file `.db` hoặc xuất JSON (SR-NF-15).

*Image: Sơ đồ triển khai*

*Hình 2. Triển khai Flight Log*

### 3.7 Công nghệ đề xuất

Bảng 9 là đề xuất. Mỗi lựa chọn thay được nếu yêu cầu ở cột cuối vẫn đạt. Dùng bản stable mới nhất của từng thư viện tại lúc cài.

| Phần | Đề xuất và lý do | Yêu cầu |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript strict. Một project chứa cả trang và API (Route Handlers trong `app/api`). | SR-NF-01, SR-NF-13 |
| Giao diện | Tailwind CSS với token màu ở §4.9.4; font Inter và JetBrains Mono qua `next/font`. | SR-NF-09, SR-NF-10 |
| Cơ sở dữ liệu | SQLite qua `better-sqlite3`, Drizzle ORM và Drizzle Kit cho migration. Truy vấn có tham số, có transaction. | SR-F-01, SR-F-46, SR-NF-08 |
| Bản đồ | Leaflet + `react-leaflet`, import bằng `dynamic(..., { ssr: false })`; nền CARTO Dark Matter. | SR-F-29 đến SR-F-33 |
| Biểu đồ | Recharts cho bar ngang và bar dọc. | SR-F-36, SR-F-39 |
| Kiểm tra đầu vào | Zod, dùng chung schema giữa form và API. | SR-F-15, SR-NF-08 |
| Thời gian | `luxon` để đổi giờ theo múi IANA; `tz-lookup` để suy múi giờ từ toạ độ lúc setup. | BR-07, BR-15 |
| CSV | `papaparse` để đọc và ghi CSV. | SR-F-44, SR-F-45 |
| Gọi mạng | `fetch` có sẵn của Node với `AbortSignal.timeout(8000)`. | SR-F-09 |
| Kiểm thử | Vitest cho unit và integration; Playwright cho kiểm thử qua giao diện. | SR-NF-12, §5.4 |
| Chất lượng code | ESLint cấu hình Next.js, Prettier. | SR-NF-13 |

*Bảng 9. Công nghệ đề xuất*

Cấu trúc thư mục:

```text
flight-log/
  app/
    layout.tsx               # thanh điều hướng, Setup Guard
    page.tsx                 # M02 Tổng quan
    flights/page.tsx         # M03 Chuyến bay
    stats/page.tsx           # M06 Thống kê
    settings/page.tsx        # M07 Cài đặt
    api/
      health/route.ts
      flights/route.ts
      flights/[id]/route.ts
      lookup/route.ts
      lookup/status/route.ts
      airports/search/route.ts
      aircraft-types/search/route.ts
      stats/route.ts
      settings/route.ts
      export/route.ts
      import/route.ts
  components/                # FlightDrawer, FlightMap, StatCard, ...
  lib/
    rules/                   # BR-01 đến BR-15 và §4.7, có test
      flight-number.ts  geo.ts  duration.ts  format.ts
      airport-rank.ts   dedupe.ts  map-scale.ts  validate.ts
    db/schema.ts  db/client.ts
    services/                # flight, reference, stats, import-export, settings
    lookup/                  # lookup-service.ts, aerodatabox.ts, adsbdb.ts, mapper.ts
  scripts/
    setup.ts  seed-demo.ts  seed-bench.ts
  tests/
    unit/  integration/  e2e/  fixtures/lookup/
  data/                      # flightlog.db, nằm trong .gitignore
  .env.example  README.md
```

### 3.8 Kiến trúc bảo mật

App có một người dùng và không có đăng nhập, nên ranh giới bảo vệ là chiếc máy: ai dùng được máy và cổng 3000 thì dùng được app. Bảng 10 liệt kê mối đe doạ và cách chặn.

| Mối đe doạ | Cách chặn | Yêu cầu |
| --- | --- | --- |
| Người khác trong cùng mạng mở app | Mặc định chỉ nghe `127.0.0.1`; mở ra mạng nội bộ phải bật tay và có cảnh báo | SR-NF-07 |
| Lộ API key | Key chỉ ở server, không vào bundle, không vào log; `.env.local` không commit | SR-F-14, SR-NF-06, SR-NF-14 |
| Dữ liệu xấu từ nguồn tra cứu | Kiểm tra và đổi về dạng chung; người dùng xem lại trước khi lưu; React tự escape khi hiển thị | SR-F-12, SR-F-13 |
| File nhập bị sửa để phá dữ liệu | Kiểm tra từng dòng, giới hạn kích thước, một transaction | SR-F-45, SR-F-46 |
| CSV xuất ra chạy công thức trong Excel | Thêm `'` trước ô bắt đầu bằng `=`, `+`, `-`, `@` | SR-NF-08 |
| SQL injection | Truy vấn có tham số qua Drizzle; không ghép chuỗi SQL | SR-NF-08 |
| Tốn quota AeroDataBox | Cache kết quả, chỉ gọi khi người dùng bấm Tra cứu, không tra hàng loạt | BR-05, SR-F-08 |
| Mất dữ liệu | Setup không xoá `flights`; sao lưu bằng file hoặc JSON | SR-F-01, SR-NF-15 |

*Bảng 10. Mối đe doạ và cách chặn*

## 4. Thiết kế

### 4.1 Thêm chuyến bay bằng tra cứu

Hình 3 cho thấy các thành phần của luồng tra cứu. Người dùng nhập số hiệu và ngày ở bước 1. LookupService chuẩn hoá số hiệu, đọc cache, rồi gọi lần lượt hai provider. ResultMapper đổi kết quả về dạng chung và đối chiếu sân bay. Nếu có nhiều chặng, giao diện cho chọn một; sau đó bước 2 hiện form điền sẵn. Việc lưu đi qua FlightService như nhập tay (§4.2).

*Image: Luồng tra cứu chuyến bay*

*Hình 3. Thêm chuyến bay bằng tra cứu*

Hình 4 là thứ tự quyết định bên trong LookupService. Ba kết cục `found`, `not_found`, `unavailable` đều dẫn tới bước 2; chỉ khác dòng thông báo phía trên form.

*Image: Chuỗi nhà cung cấp dữ liệu*

*Hình 4. Điều phối nguồn tra cứu*

| Quyết định | Thiết kế | Yêu cầu |
| --- | --- | --- |
| Gọi từ server | Trình duyệt chỉ gọi `/api/lookup`. Server gắn key và gọi nguồn. | SR-F-14 |
| AeroDataBox đi trước | AeroDataBox biết chuyến theo ngày và có giờ, loại máy bay, số đăng ký. adsbdb chỉ biết tuyến chung của callsign. | BR-04 |
| Làm giàu kết quả adsbdb | Nếu có số đăng ký, gọi thêm `/v0/aircraft/{số đăng ký}` để lấy loại máy bay. adsbdb trả tuyến không có ngày, nên dòng thông báo nhắc kiểm tra tuyến (I-ADSBDB). | SR-F-12 |
| Khoá cache | `nguồn:SỐHIỆU:NGÀY`. Lưu payload gốc để có thể map lại khi sửa mapper mà không tốn lượt gọi. | BR-05 |
| Nhiều chặng | Trả tối đa 5 chặng, sắp theo giờ đi. Giao diện hiện danh sách thẻ "SGN → HAN, 06:00" để chọn. | SR-F-11 |
| Sân bay ngoài danh sách | Nguồn trả mã không có trong `airports` thì ô đó để trống, không đoán. | SR-F-12 |
| Dấu tự điền | Response có `filled_fields`. Mỗi ô trong danh sách có chấm cyan cạnh nhãn; chấm mất khi người dùng sửa. | SR-F-13 |
| Kiểm thử không gọi mạng thật | Biến `LOOKUP_FIXTURES_DIR` khiến provider đọc file `tests/fixtures/lookup/{nguồn}/{khoá}.json` thay vì gọi mạng. File fixture có nội dung `{ "timeout": true }` giả lập timeout; `{ "status": N, "body": ... }` giả lập response; không có file là 404. Biến này chỉ được đọc khi `NODE_ENV=test`. | §5.4 |

*Bảng 11. Quyết định thiết kế cho tra cứu*

### 4.2 Nhập tay, sửa và xoá

Hình 5 cho thấy form bước 2, hai ô gợi ý, và bảng chuyến bay. Form tính trước km và thời gian ngay khi đủ dữ liệu, dùng cùng hàm trong `lib/rules` với server, nhưng giá trị lưu là giá trị server tính lại (SR-F-16, SR-F-17). Khi tạo trùng số hiệu và ngày, server trả E-DUP; giao diện hỏi "Vẫn lưu" hoặc "Huỷ" rồi gửi lại với `allowDuplicate=true` nếu người dùng chọn lưu.

*Image: Luồng nhập tay*

*Hình 5. Nhập tay, sửa và xoá chuyến bay*

Bảng 12 liệt kê mọi ô của bước 2. Thứ tự trong bảng là thứ tự trên màn hình và thứ tự phím Tab.

| Nhãn | Field | Bắt buộc | Kiểu nhập và quy tắc |
| --- | --- | --- | --- |
| Số hiệu | `flight_number` | Không | Text, tự chuẩn hoá khi rời ô (BR-02) |
| Hãng bay | `airline_name` | Không | Text, tối đa 80 ký tự |
| Ngày bay | `date` | Có | Chọn ngày, không cho ngày tương lai (BR-01) |
| Từ | `origin_iata` | Có | AirportCombobox (SR-F-23) |
| Đến | `dest_iata` | Có | AirportCombobox; khác ô Từ |
| Cất cánh | `dep_local` | Không | Giờ HH:mm theo giờ nơi đi; ghi múi giờ bên cạnh, ví dụ "giờ SGN, UTC+7" |
| Hạ cánh | `arr_local` | Không | Giờ HH:mm theo giờ nơi đến, kèm lựa chọn ngày: cùng ngày, hôm sau, 2 ngày sau, hôm trước |
| Thời gian bay | `duration_min` | Không | Hai ô giờ và phút. Tự điền từ giờ đi, giờ đến; người dùng gõ vào thì thành `manual` (BR-07) |
| Loại máy bay | `aircraft_icao_type` | Không | AircraftCombobox, cho gõ mã tự do (SR-F-24) |
| Số đăng ký | `registration` | Không | Text viết hoa, tối đa 10 ký tự |
| Ghế | `seat` | Không | Text, ví dụ 23A |
| Hạng ghế | `seat_class` | Không | Chọn: Phổ thông, Phổ thông đặc biệt, Thương gia, Hạng nhất |
| Ghi chú | `note` | Không | Nhiều dòng, tối đa 500 ký tự |

*Bảng 12. Các ô của form bước 2*

Dưới form có một dòng tóm tắt cập nhật theo lúc gõ, ví dụ "1.160 km · bay 2 giờ 05 phút". Khi thời gian là ước lượng, dòng này ghi "\~1 giờ 53 phút (ước lượng từ quãng đường)".

Sửa mở thẳng bước 2 với dữ liệu đã lưu, không có dấu tự điền. Nút "Xoá chuyến bay" nằm cuối form sửa, màu đỏ, mở hộp xác nhận M08 có nội dung "Xoá chuyến VN253 SGN → HAN ngày 14/03/2026? Không hoàn tác được." Xoá là xoá hẳn; người dùng muốn giữ bản cũ thì xuất JSON trước (SR-NF-15).

### 4.3 Bản đồ và thống kê

Hình 6 cho thấy một lần gọi `GET /api/stats?year=` trả đủ dữ liệu cho bản đồ, các thẻ số và trang Thống kê. StatsService chạy các truy vấn gộp trên `flights` nối với `airports` và `aircraft_types`. Đường cong great circle được tính ở trình duyệt từ toạ độ hai đầu, nên response gọn. Formatter đổi số sang chuỗi theo BR-13 và đơn vị đang chọn.

*Image: Luồng thống kê*

*Hình 6. Bản đồ và thống kê*

| Chỉ số | Cách tính | Hiển thị | Yêu cầu |
| --- | --- | --- | --- |
| Tổng số chuyến | `COUNT(*)` | `8` | SR-F-34 |
| Tổng quãng đường | `SUM(distance_km)` | `26.192 km` | SR-F-34 |
| Tổng thời gian | `SUM(duration_min)` | `1 ngày 11 giờ 3 phút`, dòng phụ `35 giờ 3 phút` | SR-F-34 |
| Sân bay, quốc gia | Số mã khác nhau trong hợp của `origin_iata` và `dest_iata`; số `country_iso` khác nhau | `8`, dòng phụ `4 quốc gia` | SR-F-34 |
| Hãng | Số `airline_name` khác nhau, không tính rỗng | `3` | SR-F-34 |
| Vòng trái đất | tổng km / 40.075 | `0,65 vòng` | SR-F-35 |
| Đường lên mặt trăng | tổng km / 384.400 | `6,8%` | SR-F-35 |
| Theo loại máy bay | `GROUP BY aircraft_icao_type`, đếm và cộng km | Bar ngang, mã và tên, số lần, km | SR-F-36 |
| Theo hãng | `GROUP BY airline_name` | Bar ngang | SR-F-37 |
| Sân bay ghé nhiều | Đếm mỗi mã trong `origin_iata` và `dest_iata` | Top 10 | SR-F-38 |
| Tuyến nhiều | Đếm theo cặp (mã nhỏ hơn, mã lớn hơn) | Top 10, `HAN ⇄ SGN, 2 lần` | SR-F-38 |
| Theo năm | `GROUP BY substr(date, 1, 4)` | Bar dọc, nút đổi Chuyến ↔ Km | SR-F-39 |
| Kỷ lục | `MAX`, `MIN` của `distance_km`; trung bình km và phút; đếm `duration_source = 'estimated'` | Tuyến, km, thời gian | SR-F-40 |

*Bảng 13. Chỉ số thống kê (số ví dụ lấy từ bộ dữ liệu kiểm thử §5.1)*

Thẻ so sánh trái đất vẽ các vòng tròn SVG: mỗi vòng đủ tô kín viền amber, vòng cuối tô theo phần lẻ. Quá 5 vòng thì vẽ 1 vòng kèm "× N". Thẻ mặt trăng là một thanh ngang, trái đất bên trái, mặt trăng bên phải, hình máy bay nhỏ đứng ở vị trí phần trăm; quá 100% thì thanh đầy. Dưới số quãng đường có chú thích nhỏ: "Tính theo đường ngắn nhất giữa hai sân bay."

Trạng thái rỗng: khi không có chuyến nào (hoặc không có chuyến trong năm đang lọc), bản đồ hiện cả thế giới, mọi thẻ số hiện 0, và ở giữa có thông báo N-EMPTY kèm nút mở form thêm chuyến.

### 4.4 Nhập xuất, cài đặt và khởi tạo dữ liệu

Hình 7 cho thấy trang Cài đặt và các service phía sau. Đơn vị chỉ đổi cách hiển thị. Trạng thái tra cứu chỉ trả `true` hoặc `false` cho việc có key. Xuất file đọc toàn bộ `flights`. Nhập file đi qua cùng schema với tạo chuyến, rồi ghi một lần trong transaction.

*Image: Luồng nhập xuất*

*Hình 7. Nhập xuất và cài đặt*

| Phần | JSON | CSV |
| --- | --- | --- |
| Cấu trúc | `{ "version": 1, "exported_at": "2026-11-16T15:00:00Z", "flights": [ ... ] }` | Dòng 1 là tên field, mỗi dòng sau là một chuyến |
| Cột | Mọi field của `flights` ở §4.5, kể cả `id` | Giống JSON, theo thứ tự của Từ điển dữ liệu |
| Mã hoá | UTF-8 | UTF-8 có BOM để Excel đọc đúng tiếng Việt; RFC 4180 |
| Khi nhập | Bỏ qua `id`, `distance_km`, `duration_source`, `created_at`, `updated_at`; tạo `id` mới và tính lại | Như JSON; cột thừa bị bỏ qua, thiếu cột bắt buộc thì báo lỗi cả file |
| `duration_min` khi nhập | Giữ nếu dòng có `duration_source = manual`; còn lại tính lại theo BR-07 | Như JSON |

*Bảng 14. Định dạng file xuất và nhập*

Kết quả nhập hiện ngay dưới nút: số chuyến đã thêm, số chuyến trùng bị bỏ qua, và tối đa 20 dòng lỗi dạng "Dòng 7: sân bay XYZ không có trong danh sách." Số dòng đếm từ 1 là chuyến đầu tiên (không tính dòng tiêu đề CSV).

Hình 8 là script setup. Script tạo bảng bằng migration, tải `airports.csv` với timeout 60 giây, kiểm tra đủ cột, lọc theo BR-08, suy múi giờ, rồi ghi sân bay và loại máy bay trong transaction. Cuối cùng ghi `settings.setup_version = 1` và `settings.setup_at`, in "Đã nạp 5.458 sân bay, 60 loại máy bay. Chạy npm run dev để mở app." (số sân bay thay đổi theo file nguồn). Lỗi tải hoặc thiếu cột thì in nguyên nhân và URL, thoát với mã 1, không đổi `airports`.

*Image: Luồng cài đặt*

*Hình 8. Khởi tạo dữ liệu (npm run setup)*

Lệnh npm cần có trong `package.json`:

| Lệnh | Việc |
| --- | --- |
| `npm run setup` | Tạo bảng, nạp sân bay và loại máy bay |
| `npm run dev` | Chạy app ở chế độ phát triển, `http://localhost:3000` |
| `npm run build`, `npm start` | Build và chạy bản production |
| `npm test` | Unit và integration test (Vitest) |
| `npm run test:e2e` | Kiểm thử qua giao diện (Playwright) |
| `npm run lint` | ESLint |
| `npm run seed:demo` | Nạp 8 chuyến mẫu F1 đến F8 của §5.1 |
| `npm run seed:bench` | Nạp 2.000 chuyến ngẫu nhiên có seed cố định để đo hiệu năng |

*Bảng 15. Lệnh npm*

### 4.5 Mô hình dữ liệu

Hình 9 cho thấy 5 bảng. `flights` tham chiếu `airports` hai lần bằng khoá ngoại thật, và tham chiếu mềm tới `aircraft_types` (không có ràng buộc khoá ngoại, để lưu được mã ngoài danh sách). Khoảng cách và thời gian được lưu sẵn trong dòng để thống kê chỉ cần cộng. Bảng 16 và Bảng 17 là từ điển dữ liệu.

*Image: Sơ đồ ERD*

*Hình 9. Mô hình dữ liệu*

| Bảng.Field | Kiểu | Bắt buộc | Quy tắc |
| --- | --- | --- | --- |
| `flights.id` | text (UUID v4) | Có | Khoá chính, server tạo |
| `flights.flight_number` | text | Không | Đã chuẩn hoá (BR-02), ví dụ `VN253` |
| `flights.airline_name` | text ≤ 80 | Không | Ví dụ `Vietnam Airlines` |
| `flights.airline_iata`, `airline_icao` | text 2, text 3 | Không | Điền từ tra cứu hoặc tách từ số hiệu |
| `flights.date` | text `YYYY-MM-DD` | Có | Ngày cất cánh, giờ nơi đi (BR-15); có index |
| `flights.origin_iata`, `dest_iata` | text 3 | Có | Khoá ngoại tới `airports.iata`; khác nhau (CHECK) |
| `flights.dep_local` | text `YYYY-MM-DDTHH:mm` | Không | Giờ nơi đi; phần ngày bằng `date` |
| `flights.arr_local` | text `YYYY-MM-DDTHH:mm` | Không | Giờ nơi đến; ngày lệch -1 đến +2 so với `date` |
| `flights.duration_min` | integer | Có | 1 đến 1.440 (CHECK) |
| `flights.duration_source` | text | Có | `times`, `manual`, `estimated` (BR-07) |
| `flights.distance_km` | real | Có | Làm tròn 0,1 (BR-06) |
| `flights.aircraft_icao_type` | text ≤ 4 | Không | Ví dụ `A321`, `B789` |
| `flights.aircraft_name` | text | Không | Lấy từ `aircraft_types.name` hoặc nguồn tra cứu |
| `flights.registration` | text ≤ 10 | Không | Ví dụ `VN-A899` |
| `flights.seat`, `seat_class` | text, text | Không | BR-01 |
| `flights.note` | text ≤ 500 | Không |  |
| `flights.lookup_source` | text | Có | `aerodatabox`, `adsbdb`, `manual` (SR-F-19) |
| `flights.created_at`, `updated_at` | text ISO UTC | Có | BR-15 |

*Bảng 16. Từ điển dữ liệu: flights*

| Bảng.Field | Kiểu | Quy tắc |
| --- | --- | --- |
| `airports.iata` | text 3 | Khoá chính |
| `airports.icao` | text | Lấy từ cột `ident` của OurAirports; có index |
| `airports.name`, `city`, `country_iso` | text | `city` lấy từ cột `municipality` |
| `airports.lat`, `lon` | real | Độ thập phân |
| `airports.size` | text | `large`, `medium`, `small` từ cột `type`; dùng khi xếp hạng (BR-09) |
| `airports.tz` | text | IANA, ví dụ `Asia/Ho_Chi_Minh` |
| `airports.name_search` | text | `name` và `city` đã bỏ dấu, chữ thường, để tìm nhanh |
| `aircraft_types.icao_type` | text ≤ 4 | Khoá chính |
| `aircraft_types.name`, `manufacturer`, `family` | text | Phụ lục C |
| `lookup_cache.key` | text | Khoá chính, BR-05 |
| `lookup_cache.status` | text | `found` hoặc `not_found` |
| `lookup_cache.payload` | text JSON | Response gốc của nguồn; rỗng với `not_found` |
| `lookup_cache.fetched_at`, `expires_at` | text ISO UTC | `expires_at` rỗng nghĩa là không hết hạn |
| `settings.key`, `value` | text, text | Khoá dùng: `unit` (`km` hoặc `mi`, mặc định `km`), `setup_version`, `setup_at` |

*Bảng 17. Từ điển dữ liệu: bảng tham chiếu và vận hành*

Index cần có: `flights(date)`, `flights(flight_number, date)`, `flights(origin_iata)`, `flights(dest_iata)`, `airports(icao)`, `airports(name_search)`.

### 4.6 Mô hình trạng thái

Hình 10 cho thấy hai vòng đời: form thêm chuyến bay và một bản ghi cache tra cứu. Bảng 18 liệt kê từng chuyển trạng thái và điều kiện. Chuyển trạng thái không có trong bảng là không được phép.

*Image: Sơ đồ trạng thái*

*Hình 10. Mô hình trạng thái*

| Đối tượng | Từ → Đến | Điều kiện hoặc sự kiện |
| --- | --- | --- |
| Form | Bước 1 → Đang tra | Bấm Tra cứu, số hiệu và ngày đã nhập |
| Form | Bước 1 → Bước 2 | Bấm "Bỏ qua, nhập tay"; số hiệu và ngày đã nhập được mang sang |
| Form | Đang tra → Bước 2 | `found` với 1 chặng, hoặc `not_found`, hoặc `unavailable`, hoặc E-FN |
| Form | Đang tra → Chọn chặng | `found` với từ 2 chặng |
| Form | Chọn chặng → Bước 2 | Người dùng chọn một chặng |
| Form | Bước 2 → Bước 1 | Bấm Quay lại (chỉ có khi thêm mới) |
| Form | Bước 2 → Đang lưu | Bấm Lưu và kiểm tra phía client qua |
| Form | Đang lưu → Bước 2 | Server trả lỗi validate; ô sai được đánh dấu, dữ liệu giữ nguyên |
| Form | Đang lưu → Hỏi lưu trùng | Server trả E-DUP |
| Form | Hỏi lưu trùng → Đã lưu | Bấm "Vẫn lưu"; gửi lại với `allowDuplicate=true` |
| Form | Hỏi lưu trùng → Bước 2 | Bấm Huỷ |
| Form | Đang lưu → Đã lưu | Server trả 201 hoặc 200; drawer đóng, toast I-SAVED |
| Cache | Chưa có → found | Một nguồn trả kết quả; `expires_at` rỗng |
| Cache | Chưa có → not\_found | Mọi nguồn đã gọi trả rỗng và không nguồn nào lỗi; `expires_at` = bây giờ + 24 giờ |
| Cache | not\_found → Hết hạn | Qua `expires_at`; dòng bị xoá ở lần tra kế tiếp |
| Cache | Hết hạn → Chưa có | Lần tra kế tiếp gọi lại nguồn |

*Bảng 18. Chuyển trạng thái và điều kiện*

### 4.7 Thuật toán chính

Đây là những chỗ viết sai sẽ cho ra số sai mà khó nhận ra. Mỗi thuật toán nằm trong `lib/rules` và có unit test riêng (SR-NF-12).

#### 4.7.1 Chuẩn hoá số hiệu (BR-02)

| Bước | Việc |
| --- | --- |
| 1 | Viết hoa chuỗi, bỏ mọi khoảng trắng và dấu `-`. |
| 2 | So với `^([A-Z0-9]{2}\|[A-Z]{3})([0-9]{1,4})([A-Z]?)$`. Không khớp thì trả E-FN. |
| 3 | Mã hãng 2 ký tự toàn số (ví dụ `12`) thì trả E-FN. Mã 2 ký tự là `kind = iata`; mã 3 chữ cái là `kind = icao`. |
| 4 | Bỏ số 0 đứng đầu phần số; nếu phần số thành rỗng thì E-FN. |
| 5 | Trả `{ code, kind, number, suffix, normalized: code + number + suffix }`. Ví dụ `vn-0253` cho `{ code: "VN", kind: "iata", number: "253", suffix: "", normalized: "VN253" }`. |

*Bảng 19. Thuật toán chuẩn hoá số hiệu*

#### 4.7.2 Tra cứu qua nhiều nguồn (BR-03, BR-04, BR-05)

| Bước | Việc |
| --- | --- |
| 1 | Chuẩn hoá số hiệu (§4.7.1). Kiểm tra ngày theo BR-01. Sai thì trả lỗi, không gọi nguồn. |
| 2 | Xoá các dòng cache đã qua `expires_at` của số hiệu và ngày này. Nếu còn dòng `found` của bất kỳ nguồn nào (ưu tiên AeroDataBox) thì map payload và trả `found`. Nếu còn dòng `all:...` `not_found` thì trả `not_found`. |
| 3 | `failed = false`. Nếu có key: gọi AeroDataBox. Timeout, 429, 5xx, lỗi mạng thì `failed = true`. 401, 403 thì ghi log "key sai" và `failed = true`. 404 hoặc mảng rỗng là không có kết quả. Có chặng thì ghi cache `found` và sang bước 6. |
| 4 | adsbdb: nếu `kind = iata` thì lấy tối đa 3 mã ICAO từ `/v0/airline/{code}`. Với mỗi mã, gọi `/v0/callsign/{ICAO+number+suffix}` cho tới khi có tuyến. Lỗi mạng thì `failed = true`; 404 là không có kết quả. |
| 5 | Không nguồn nào có kết quả: nếu `failed` thì trả `unavailable`, không ghi cache; ngược lại ghi `all:SỐHIỆU:NGÀY` `not_found` hết hạn sau 24 giờ và trả `not_found`. |
| 6 | Map về dạng chung (§4.8): đối chiếu mã sân bay (IATA trước, nếu chỉ có ICAO thì tra `airports.icao`), lấy tên loại máy bay từ `aircraft_types`, tách `HH:mm` giờ địa phương. Nhiều chặng thì sắp theo giờ đi và giữ 5 chặng đầu. Trả `found`. |

*Bảng 20. Thuật toán tra cứu*

#### 4.7.3 Quãng đường (BR-06)

Đổi vĩ độ φ và kinh độ λ sang radian, R = 6.371,0088 km:

```latex
d = 2R \arcsin\sqrt{\sin^2\frac{\varphi_2-\varphi_1}{2} + \cos\varphi_1\cos\varphi_2\sin^2\frac{\lambda_2-\lambda_1}{2}}
```

Kết quả làm tròn 0,1 km. Số để kiểm tra với toạ độ OurAirports: SGN–HAN 1.160,2 km; JFK–LHR 5.539,8 km; SIN–JFK 15.340,6 km; SGN–SFO 12.598,5 km.

#### 4.7.4 Đường cong great circle trên bản đồ

| Bước | Việc |
| --- | --- |
| 1 | Tính góc tâm δ = d / R giữa hai điểm. Nếu δ = 0 thì không vẽ. |
| 2 | Với n = 64 và f = i / (n − 1), i từ 0 đến n − 1: A = sin((1 − f)δ) / sin δ, B = sin(fδ) / sin δ. |
| 3 | x = A cosφ1 cosλ1 + B cosφ2 cosλ2; y = A cosφ1 sinλ1 + B cosφ2 sinλ2; z = A sinφ1 + B sinφ2. |
| 4 | φ = atan2(z, √(x² + y²)), λ = atan2(y, x); đổi về độ. |
| 5 | Duyệt các điểm; khi abs(λᵢ − λᵢ₋₁) > 180 thì kết thúc đoạn hiện tại và bắt đầu đoạn mới. Trả mảng các đoạn cho `Polyline` của Leaflet. |

*Bảng 21. Thuật toán đường cong great circle*

Tuyến SGN–SFO cắt kinh tuyến 180 nên cho ra 2 đoạn; SGN–HAN cho ra 1 đoạn.

#### 4.7.5 Thời gian bay (BR-07)

| Bước | Việc |
| --- | --- |
| 1 | Nếu request có `duration_min` và cờ `duration_manual = true`: dùng số đó, nguồn `manual`. |
| 2 | Nếu có cả `dep_local` và `arr_local`: `dep = DateTime.fromISO(dep_local, { zone: origin.tz })`, `arr = DateTime.fromISO(arr_local, { zone: dest.tz })`, phút = `arr.diff(dep, 'minutes')` làm tròn; nguồn `times`. Giờ không tồn tại do đổi giờ mùa hè thì để luxon xử lý, không tự cộng trừ. |
| 3 | Còn lại: `round(distance_km / 800 * 60 + 30)`, nguồn `estimated`. |
| 4 | Kết quả ngoài 1 đến 1.440: trả lỗi E-DURATION gắn vào ô Hạ cánh (trường hợp 2) hoặc ô Thời gian bay (trường hợp 1). |

*Bảng 22. Thuật toán thời gian bay*

Ví dụ: SGN→SFO cất cánh 2025-09-02 23:30 giờ Việt Nam (16:30 UTC), hạ cánh 2025-09-02 23:25 giờ San Francisco (06:25 UTC ngày 03/09). Giờ hạ cánh nhìn sớm hơn giờ cất cánh nhưng thời gian bay là 835 phút.

#### 4.7.6 Xếp hạng tìm sân bay (BR-09)

Truy vấn SQL lấy ứng viên bằng `iata = :q OR icao = :q OR iata LIKE :q || '%' OR name_search LIKE '%' || :q || '%'`, giới hạn 200 dòng. Code tính hạng 1 đến 5 cho từng dòng, sắp theo (hạng, size, name) và trả 8 dòng đầu. Ví dụ: gõ `sgn` cho SGN ở hạng 1; gõ `vvts` cho SGN ở hạng 2; gõ `ho chi` cho SGN ở hạng 4; gõ `han` cho HAN ở hạng 1, đứng trước mọi sân bay chỉ có tên chứa "han".

#### 4.7.7 Lọc trùng khi nhập file (BR-14)

| Bước | Việc |
| --- | --- |
| 1 | Đọc mọi dòng trong `flights` hiện có, tạo tập khoá trùng theo BR-14. |
| 2 | Duyệt dòng trong file theo thứ tự. Kiểm tra BR-01; sai thì thêm vào danh sách lỗi kèm số dòng. |
| 3 | Dòng hợp lệ có khoá đã nằm trong tập thì đếm vào `skipped`; ngược lại thêm khoá vào tập và đưa dòng vào danh sách ghi. |
| 4 | Ghi mọi dòng trong danh sách ghi trong một transaction. Trả `{ added, skipped, errors }`. |

*Bảng 23. Thuật toán lọc trùng*

#### 4.7.8 Định dạng tổng thời gian (BR-13)

Với tổng `m` phút: ngày = floor(m / 1440), giờ = floor((m mod 1440) / 60), phút = m mod 60. Ghép các phần khác 0 theo thứ tự ngày, giờ, phút. Ví dụ: 2.103 phút thành "1 ngày 11 giờ 3 phút", dòng phụ "35 giờ 3 phút"; 1.485 phút thành "1 ngày 45 phút", dòng phụ "24 giờ 45 phút"; 0 phút thành "0 phút".

### 4.8 Thiết kế API

Mọi API nằm dưới `/api`, nhận và trả JSON UTF-8 (trừ xuất và nhập file). Không có xác thực (§3.8). Khi chưa setup, mọi API trừ `/api/health` trả 503 E-SETUP. Danh sách dùng `limit` và `cursor`, trả `next_cursor`.

| Method | Đường dẫn | Việc | Yêu cầu |
| --- | --- | --- | --- |
| GET | `/api/health` | `{ setup, setup_version, airports, aircraft_types }` | SR-F-05 |
| GET | `/api/flights?year=&q=&aircraft=&route=&sort=&order=&limit=50&cursor=` | Danh sách chuyến bay | SR-F-25 đến SR-F-28 |
| POST | `/api/flights?allowDuplicate=true` | Tạo chuyến; trả 201 và bản ghi đã lưu | SR-F-15 đến SR-F-20 |
| GET | `/api/flights/:id` | Một chuyến | SR-F-21 |
| PUT | `/api/flights/:id` | Sửa; trả 200 và bản ghi sau khi sửa | SR-F-21 |
| DELETE | `/api/flights/:id` | Xoá; trả 204 | SR-F-22 |
| GET | `/api/lookup?flightNumber=&date=` | Tra cứu; luôn trả 200 trừ E-FN và E-VALID | SR-F-06 đến SR-F-13 |
| GET | `/api/lookup/status` | `{ adsbdb: "ready", aerodatabox: "configured" \| "missing" }` | SR-F-48 |
| GET | `/api/airports/search?q=` | Tối đa 8 sân bay | SR-F-23 |
| GET | `/api/aircraft-types/search?q=` | Tối đa 8 loại máy bay | SR-F-24 |
| GET | `/api/stats?year=` | Mọi số liệu cho Tổng quan, Thống kê, bản đồ | SR-F-34 đến SR-F-41 |
| GET, PUT | `/api/settings` | Đọc và đổi `{ unit }` | SR-F-47 |
| GET | `/api/export?format=json` hoặc `csv` | Tải file | SR-F-43, SR-F-44 |
| POST | `/api/import` | `multipart/form-data`, field `file`; trả `{ added, skipped, errors }` | SR-F-45, SR-F-46 |

*Bảng 24. API*

**Lỗi.** Trả dạng `{ "error": { "code": "E-VALID", "message": "...", "fields": { "dest_iata": "E-SAME-AIRPORT" } } }`. Mã HTTP: 400 cho E-VALID và E-FN; 404 cho E-NOTFOUND; 409 cho E-DUP; 413 cho E-FILE-SIZE; 503 cho E-SETUP; 500 cho E-SERVER. `message` là câu chữ ở §4.10.

**Dữ liệu gửi lên khi tạo và sửa** (schema Zod `FlightInput`):

```json
{
  "flight_number": "VN253",
  "airline_name": "Vietnam Airlines",
  "airline_iata": "VN",
  "airline_icao": "HVN",
  "date": "2026-03-14",
  "origin_iata": "SGN",
  "dest_iata": "HAN",
  "dep_time": "06:00",
  "arr_time": "08:05",
  "arr_day_offset": 0,
  "duration_min": null,
  "duration_manual": false,
  "aircraft_icao_type": "A321",
  "registration": "VN-A899",
  "seat": "23A",
  "seat_class": "economy",
  "note": null,
  "lookup_source": "aerodatabox"
}
```

Server ghép `dep_local = date + "T" + dep_time` và `arr_local = (date + arr_day_offset ngày) + "T" + arr_time`. `distance_km`, `duration_source`, `created_at`, `updated_at` do server tính; client gửi lên thì bị bỏ qua.

**Kết quả tra cứu** (`GET /api/lookup`):

```json
{
  "status": "found",
  "provider": "aerodatabox",
  "from_cache": false,
  "results": [
    {
      "flight_number": "VN253",
      "airline_name": "Vietnam Airlines",
      "airline_iata": "VN",
      "airline_icao": "HVN",
      "origin": { "iata": "SGN", "name": "Tan Son Nhat International Airport", "city": "Ho Chi Minh City", "lat": 10.8188, "lon": 106.652 },
      "dest": { "iata": "HAN", "name": "Noi Bai International Airport", "city": "Hanoi (Soc Son)", "lat": 21.221201, "lon": 105.806999 },
      "dep_time": "06:00",
      "arr_time": "08:05",
      "arr_day_offset": 0,
      "aircraft_icao_type": "A321",
      "aircraft_name": "Airbus A321",
      "registration": "VN-A899",
      "filled_fields": ["flight_number", "airline_name", "origin_iata", "dest_iata", "dep_time", "arr_time", "aircraft_icao_type", "registration"]
    }
  ]
}
```

`status` là `found`, `not_found` hoặc `unavailable`; hai trạng thái sau có `results: []`. Field nguồn không có thì là `null` và không nằm trong `filled_fields`. Dữ liệu trong ví dụ là minh hoạ.

**Số liệu** (`GET /api/stats`), với bộ dữ liệu §5.1:

```json
{
  "year": null,
  "years": ["2026", "2025", "2024"],
  "totals": { "flights": 8, "distance_km": 26192.4, "duration_min": 2103, "airports": 8, "countries": 4, "airlines": 3 },
  "comparisons": { "earth_laps": 0.6536, "moon_ratio": 0.0681 },
  "by_aircraft": [ { "icao_type": "B789", "name": "Boeing 787-9", "family": "Boeing 787", "count": 2, "distance_km": 7946.5 } ],
  "by_family": [ { "family": "Airbus A320 family", "count": 3, "distance_km": 2925.0 } ],
  "by_airline": [ { "name": "Vietnam Airlines", "count": 5, "distance_km": 22309.8 } ],
  "by_airport": [ { "iata": "SGN", "name": "Tan Son Nhat International Airport", "city": "Ho Chi Minh City", "lat": 10.8188, "lon": 106.652, "visits": 6 } ],
  "by_route": [ { "a": "HAN", "b": "SGN", "count": 2, "distance_km": 1160.2, "a_lat": 21.221201, "a_lon": 105.806999, "b_lat": 10.8188, "b_lon": 106.652 } ],
  "by_year": [ { "year": "2024", "flights": 2, "distance_km": 3868.6 }, { "year": "2025", "flights": 4, "distance_km": 20003.4 }, { "year": "2026", "flights": 2, "distance_km": 2320.4 } ],
  "records": {
    "longest": { "id": "...", "origin_iata": "SGN", "dest_iata": "SFO", "distance_km": 12598.5, "duration_min": 835 },
    "shortest": { "id": "...", "origin_iata": "AUS", "dest_iata": "DFW", "distance_km": 305.9, "duration_min": 53 },
    "avg_distance_km": 3274.05,
    "avg_duration_min": 262.9,
    "estimated_count": 1
  }
}
```

Mảng chỉ ghi phần tử đầu để gọn. `by_route` gộp hai chiều, `a` luôn đứng trước `b` theo bảng chữ cái. `years` là các năm có chuyến, giảm dần.

### 4.9 Thiết kế giao diện

#### 4.9.1 Điều hướng

Hình 11 cho thấy các màn hình nối với nhau. Mọi đường dẫn đi qua bước kiểm tra setup trước. Bốn trang chính ngang hàng trên thanh điều hướng; form thêm và sửa là drawer chồng lên trang hiện tại, không đổi đường dẫn.

*Image: Sơ đồ điều hướng*

*Hình 11. Điều hướng*

#### 4.9.2 Wireframe

Hình 12 đến Hình 14 cố định mỗi màn hình có gì và cho làm gì. Số trong wireframe là số thật của bộ dữ liệu §5.1. Màu và font thật theo §4.9.4; wireframe dùng nền trắng cho dễ đọc.

*Image: Wireframe Tổng quan*

*Hình 12. Wireframe: Tổng quan*

*Image: Wireframe Chuyến bay*

*Hình 13. Wireframe: Chuyến bay và form 2 bước*

*Image: Wireframe Thống kê*

*Hình 14. Wireframe: Thống kê, Cài đặt, Tổng quan trên điện thoại*

#### 4.9.3 Danh sách màn hình

| ID | Màn hình | Nội dung | Use case |
| --- | --- | --- | --- |
| M00 | Hướng dẫn setup | Tiêu đề "Chưa cài đặt dữ liệu", 3 lệnh cần chạy, nút "Kiểm tra lại" | UC-01 |
| M01 | Thanh điều hướng | Logo, 4 mục, nút "+ Thêm chuyến bay"; menu ☰ dưới 768 px | Mọi UC |
| M02 | Tổng quan | Bộ lọc năm, bản đồ, 4 thẻ số, thẻ trái đất, thẻ mặt trăng, top 5 loại máy bay, 5 chuyến gần đây | UC-07, UC-08, UC-10 |
| M03 | Chuyến bay | Tiêu đề có số chuyến, ô tìm, lọc năm, lọc loại, chip tuyến đang lọc, bảng 7 cột | UC-06 |
| M04 | Drawer bước 1 | Số hiệu, ngày bay, Tra cứu, "Bỏ qua, nhập tay"; danh sách chọn chặng khi nhiều chặng | UC-02 |
| M05 | Drawer bước 2 | Dòng thông báo nguồn, 13 ô của Bảng 12, dòng tóm tắt km và giờ, Quay lại, Lưu; khi sửa có nút Xoá | UC-02, UC-03, UC-04 |
| M06 | Thống kê | 6 thẻ: loại máy bay (có công tắc gộp theo họ), hãng, sân bay, tuyến, theo năm, kỷ lục | UC-09, UC-10 |
| M07 | Cài đặt | Đơn vị, trạng thái tra cứu, Xuất JSON, Xuất CSV, Nhập file, kết quả nhập | UC-11 đến UC-14 |
| M08 | Hộp xác nhận xoá | Câu hỏi có số hiệu, tuyến, ngày; nút Huỷ và Xoá | UC-05 |
| M09 | Hộp hỏi lưu trùng | Câu E-DUP; nút Huỷ và Vẫn lưu | UC-02, UC-03 |

*Bảng 25. Danh sách màn hình*

| Quy tắc | Thiết kế | Yêu cầu |
| --- | --- | --- |
| Đang xử lý | Nút đổi thành spinner và chữ "Đang tra..." hoặc "Đang lưu..."; ô nhập bị khoá trong lúc đó | UR-NF-02 |
| Lỗi | Mỗi lỗi hiện câu ở §4.10. Lỗi theo ô hiện viền đỏ và một dòng chữ ngay dưới ô. Dữ liệu đã nhập giữ nguyên | UR-NF-02 |
| Xác nhận | Xoá chuyến và lưu trùng luôn hỏi lại | SR-F-18, SR-F-22 |
| Ước lượng | Thời gian ước lượng có `~` và tooltip "Ước lượng từ quãng đường" | UR-NF-05 |
| Bàn phím | Tab theo thứ tự hiển thị; Enter ở bước 1 là Tra cứu; Esc đóng drawer và hộp thoại; drawer giữ focus bên trong | SR-NF-10 |
| Màu | Không dùng màu làm tín hiệu duy nhất: dấu tự điền có chấm và tooltip "Điền từ tra cứu", lỗi có chữ | UR-NF-06 |
| Điện thoại | Dưới 768 px: menu ☰, thẻ xếp 1 cột, bảng thành thẻ 2 dòng, drawer toàn màn hình | SR-NF-09 |
| Thông báo ngắn | Toast góc dưới phải, tự tắt sau 3 giây | I-SAVED, I-DELETED |

*Bảng 26. Quy tắc giao diện áp dụng mọi màn hình*

#### 4.9.4 Design system

Giao diện thật dùng nền tối, cảm giác bảng điều khiển buồng lái: nền xanh đen, đường bay amber, số lớn.

| Token | Hex | Dùng cho |
| --- | --- | --- |
| `bg` | `#0B1220` | Nền trang |
| `surface` | `#121A2B` | Thẻ, drawer, bảng |
| `surface-2` | `#18233A` | Hover, ô nhập |
| `border` | `#24314F` | Viền |
| `text` | `#E6EDF7` | Chữ chính |
| `muted` | `#8A98B5` | Nhãn, chữ phụ |
| `accent` | `#F5B841` | Đường bay, nút chính, viền focus |
| `info` | `#4CC9F0` | Chấm sân bay, dấu tự điền |
| `danger` | `#F87171` | Lỗi, nút xoá |
| `success` | `#4ADE80` | Toast lưu xong |

*Bảng 27. Màu*

| Vai trò | Font | Cỡ |
| --- | --- | --- |
| Chữ thường | Inter | 14 px, 400 |
| Số lớn trong thẻ | Inter, `tabular-nums` | 32 px, 600 |
| Nhãn thẻ | Inter, viết hoa, giãn chữ 0,08em, màu `muted` | 11 px, 500 |
| Mã IATA, số hiệu, số đăng ký | JetBrains Mono | 13 px, 500 |
| Tiêu đề trang | Inter | 20 px, 600 |

*Bảng 28. Chữ*

Khoảng cách theo lưới 4 px; padding thẻ 20 px, khoảng giữa thẻ 16 px. Bo góc thẻ 12 px, nút và ô nhập 8 px. Thẻ có viền 1 px màu `border`, không đổ bóng. Nội dung rộng tối đa 1.280 px; bản đồ tràn hết chiều ngang, cao 56% màn hình. Đường bay vẽ dần trong 600 ms và số đếm lên trong 800 ms khi trang tải xong, trừ khi bật giảm chuyển động.

Component cần có: `NavBar`, `SetupScreen`, `YearFilter`, `FlightMap`, `StatCard`, `EarthLaps`, `MoonProgress`, `BarList`, `RecentFlights`, `FlightTable`, `FlightDrawer`, `LegPicker`, `AirportCombobox`, `AircraftCombobox`, `ConfirmDialog`, `Toast`, `ImportResult`.

### 4.10 Danh mục thông báo

Mọi câu chữ app hiện nằm ở Bảng 29, để màn hình, test và tài liệu không lệch nhau. Phần trong ngoặc nhọn do hệ thống điền. Code để các câu này trong một file `lib/messages.ts`. Tiền tố: E là lỗi, I là thông tin, N là ghi chú, D là hộp thoại.

| Mã | Câu chữ | Khi nào | Yêu cầu |
| --- | --- | --- | --- |
| E-SETUP | Chưa cài đặt dữ liệu. Chạy npm run setup rồi tải lại trang. | Chưa có `setup_version` | SR-F-05 |
| E-FN | Số hiệu không hợp lệ. Ví dụ đúng: VN253, VJ122, UA1234. | Sai BR-02 | SR-F-06 |
| E-VALID | Kiểm tra lại các ô được đánh dấu. | Có ô sai | SR-F-15 |
| E-REQUIRED | Ô này bắt buộc. | Thiếu ngày, sân bay đi hoặc đến | BR-01 |
| E-AIRPORT | Không có sân bay này trong danh sách. | Mã sân bay không có trong `airports` | BR-01 |
| E-SAME-AIRPORT | Sân bay đến phải khác sân bay đi. | `origin_iata = dest_iata` | BR-01 |
| E-FUTURE | Chỉ lưu chuyến đã bay. Ngày không được sau hôm nay. | Ngày tương lai | BR-01 |
| E-DATE | Ngày không hợp lệ. | Sai dạng hoặc trước 1950 | BR-01 |
| E-TIME | Giờ phải có dạng HH:mm, ví dụ 06:05. | Sai dạng giờ | BR-01 |
| E-DURATION | Thời gian bay phải từ 1 phút đến 24 giờ. Kiểm tra giờ và ngày hạ cánh. | Ngoài 1 đến 1.440 phút | BR-07 |
| E-AIRCRAFT | Mã loại máy bay gồm 2 đến 4 chữ cái hoặc số, ví dụ A321. | Sai mã loại | BR-01 |
| E-SEAT | Ghế có dạng số và chữ, ví dụ 23A. | Sai dạng ghế | BR-01 |
| E-LENGTH | Tối đa {n} ký tự. | Quá độ dài | BR-01 |
| E-DUP | Đã có chuyến {flight\_number} ngày {date}. Vẫn lưu? | Trùng số hiệu và ngày (M09) | SR-F-18 |
| E-NOTFOUND | Không tìm thấy chuyến bay này. Có thể nó đã bị xoá. | `id` không có | SR-F-22 |
| E-FILE-TYPE | Chỉ nhận file .json hoặc .csv. | Sai đuôi file | SR-F-45 |
| E-FILE-SIZE | File quá lớn. Tối đa 5 MB và 10.000 dòng. | Quá giới hạn | SR-F-46 |
| E-FILE-FORMAT | File thiếu cột bắt buộc: {columns}. | CSV hoặc JSON sai cấu trúc | SR-F-45 |
| E-NET | Không kết nối được với app. Kiểm tra lệnh npm run dev còn chạy không. | Trình duyệt không gọi được server | UR-NF-02 |
| E-SERVER | Có lỗi không mong muốn. Thử lại; nếu vẫn lỗi, xem log ở terminal. | Lỗi 500 | UR-NF-02 |
| I-FOUND | Tìm thấy qua {provider}. Kiểm tra trước khi lưu. | Tra cứu `found` từ AeroDataBox | SR-F-13 |
| I-ADSBDB | Tìm thấy tuyến qua adsbdb. Nguồn này không theo ngày, kiểm tra lại sân bay và giờ. | Tra cứu `found` từ adsbdb | SR-F-13 |
| I-NOTFOUND | Không tìm thấy chuyến này. Nhập tay bên dưới. | `not_found` | SR-F-10 |
| I-UNAVAILABLE | Không tra được lúc này. Nhập tay bên dưới. | `unavailable` | SR-F-10 |
| I-MULTI | Số hiệu này có {n} chặng trong ngày. Chọn chặng bạn đã bay. | Nhiều chặng | SR-F-11 |
| I-SAVED | Đã lưu {origin} → {dest}. | Tạo thành công | SR-F-15 |
| I-UPDATED | Đã cập nhật {origin} → {dest}. | Sửa thành công | SR-F-21 |
| I-DELETED | Đã xoá chuyến {origin} → {dest}. | Xoá thành công | SR-F-22 |
| I-IMPORT | Đã thêm {added} chuyến. Bỏ qua {skipped} chuyến trùng. {errors} dòng lỗi. | Nhập xong | SR-F-45 |
| I-ESTIMATED | Ước lượng từ quãng đường | Tooltip cạnh dấu `~` | UR-NF-05 |
| I-AUTOFILL | Điền từ tra cứu | Tooltip cạnh chấm tự điền | SR-F-13 |
| I-KEY-MISSING | Thêm AERODATABOX\_API\_KEY vào file .env.local rồi chạy lại npm run dev. | AeroDataBox chưa có key | SR-F-48 |
| N-EMPTY | Chưa có chuyến bay nào. Thêm chuyến đầu tiên. | Không có chuyến | §4.3 |
| N-EMPTY-YEAR | Năm {year} chưa có chuyến nào. | Lọc năm không có chuyến | SR-F-41 |
| N-NOMATCH | Không có chuyến nào khớp bộ lọc. | Tìm hoặc lọc không ra | SR-F-26 |
| N-DISTANCE | Tính theo đường ngắn nhất giữa hai sân bay. | Dưới thẻ quãng đường | §1.2.4 |
| D-DELETE | Xoá chuyến {flight\_number} {origin} → {dest} ngày {date}? Không hoàn tác được. | Bấm Xoá (M08) | SR-F-22 |

*Bảng 29. Danh mục thông báo*

## 5. Kiểm thử

Chương này định nghĩa kiểm thử cho bản 1.0. Mỗi test được đặt tên theo yêu cầu nó kiểm cộng số thứ tự, ví dụ SR-F-17.2 là test thứ hai của SR-F-17. Mọi yêu cầu hệ thống có ít nhất một test, trừ SR-NF-03 (điều kiện đo của SR-NF-02). Quy tắc nghiệp vụ được kiểm qua các yêu cầu dùng chúng và qua unit test (§5.4). Các test chưa được chạy; cột Đạt để người kiểm thử ghi Y hoặc N.

### 5.1 Dữ liệu kiểm thử

Mọi test dùng bộ dữ liệu dưới đây trừ khi test nói khác. Trước mỗi test: xóa `data/flightlog.db`, chạy `npm run setup`, rồi `npm run seed:demo`. Môi trường test đặt `NODE_ENV=test` và `LOOKUP_FIXTURES_DIR=tests/fixtures/lookup`. Test cần "có key" đặt `AERODATABOX_API_KEY=test-key`; test cần "không key" để trống. Biến `AIRPORTS_CSV_URL` cho phép setup đọc một file thử thay cho OurAirports. Ngày hôm nay trong test là từ 16/11/2026 trở về sau.

| ID | Số hiệu | Ngày | Tuyến | Giờ đi → giờ đến (giờ địa phương) | Máy bay | Hãng | Km | Phút | Nguồn thời gian |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| F1 | VN253 | 2026-03-14 | SGN → HAN | 06:00 → 08:05 | A321 | Vietnam Airlines | 1.160,2 | 125 | times |
| F2 | VJ122 | 2026-03-16 | HAN → SGN | 21:10 → 23:20 | A320 | Vietjet | 1.160,2 | 130 | times |
| F3 | VN124 | 2025-12-20 | SGN → DAD | 07:00 → 08:20 | A321 | Vietnam Airlines | 604,6 | 80 | times |
| F4 | VN300 | 2025-07-01 | SGN → NRT | 00:05 → 07:35 | B789 | Vietnam Airlines | 4.383,8 | 330 | times |
| F5 | UA1234 | 2025-05-10 | AUS → SFO | 07:00 → 09:00 | B738 | United | 2.416,5 | 240 | times |
| F6 | VN98 | 2025-09-02 | SGN → SFO | 23:30 → 23:25 cùng ngày | A359 | Vietnam Airlines | 12.598,5 | 835 | times |
| F7 | (trống) | 2024-08-15 | AUS → DFW | (trống) | (trống) | (trống) | 305,9 | 53 | estimated |
| F8 | VN408 | 2024-02-10 | SGN → ICN | 23:50 → 07:00 hôm sau | B789 | Vietnam Airlines | 3.562,7 | 310 | times |

*Bảng 30. Chuyến bay mẫu F1 đến F8 (`npm run seed:demo`). Chuyến là dữ liệu thử, không phải lịch bay thật.*

F1 đến F6 và F8 có `lookup_source = aerodatabox`; F7 có `lookup_source = manual`. Km tính từ toạ độ OurAirports ngày 16/11/2026; nếu nguồn đổi toạ độ, sai lệch tới 0,5% vẫn đạt.

| Mục | Giá trị mong đợi với F1 đến F8 |
| --- | --- |
| Tổng | 8 chuyến; 26.192,4 km (hiển thị 26.192 km; 16.275 mi); 2.103 phút (1 ngày 11 giờ 3 phút; 35 giờ 3 phút); 8 sân bay; 4 quốc gia (VN, JP, US, KR); 3 hãng |
| So sánh | 0,65 vòng trái đất; 6,8% đường lên mặt trăng |
| Theo loại | B789 2 (7.946,5 km), A321 2 (1.764,8 km), A359 1 (12.598,5 km), B738 1 (2.416,5 km), A320 1 (1.160,2 km), Chưa rõ 1 (305,9 km) |
| Theo họ | Airbus A320 family 3, Boeing 787 2, Airbus A350 1, Boeing 737 1, Chưa rõ 1 |
| Theo hãng | Vietnam Airlines 5 (22.309,8 km), United 1, Vietjet 1, Chưa rõ 1 |
| Sân bay | SGN 6 lượt; AUS, HAN, SFO mỗi nơi 2 lượt; DAD, DFW, ICN, NRT mỗi nơi 1 lượt |
| Tuyến | HAN ⇄ SGN 2 lần; 6 tuyến còn lại mỗi tuyến 1 lần; tổng 7 tuyến |
| Theo năm | 2024: 2 chuyến, 3.868,6 km; 2025: 4 chuyến, 20.003,4 km; 2026: 2 chuyến, 2.320,4 km |
| Năm 2025 | 4 chuyến; 20.003 km; 1.485 phút (1 ngày 45 phút); 5 sân bay; 3 quốc gia |
| Kỷ lục | Dài nhất SGN → SFO 12.599 km, 13 giờ 55 phút; ngắn nhất AUS → DFW 306 km, \~53 phút; trung bình 3.274 km và 4 giờ 23 phút; 1 chuyến ước lượng |

*Bảng 31. Số liệu mong đợi của bộ F1 đến F8*

| ID | Fixture tra cứu | Nội dung |
| --- | --- | --- |
| X1 | AeroDataBox `VN253` ngày `2026-03-14` | 1 chặng SGN → HAN, 06:00 → 08:05, A321, VN-A899, Vietnam Airlines |
| X2 | AeroDataBox `QH201` ngày `2026-03-10` | 2 chặng: HAN → DAD 07:00 → 08:20, DAD → SGN 09:30 → 10:50 |
| X3 | adsbdb hãng `VN` → `HVN`; callsign `HVN253` | Tuyến SGN → HAN, không có giờ |
| X4 | AeroDataBox `ZZ999` ngày `2026-01-05` trả mảng rỗng; adsbdb hãng `ZZ` trả 404 | Không tìm thấy |
| X5 | AeroDataBox và adsbdb cho `VN777` ngày `2026-01-05` đều là fixture timeout (`{ "timeout": true }`) | Giả lập mất mạng |
| X6 | AeroDataBox `VN999` ngày `2026-02-01` | 1 chặng từ `ZZZ` (không có trong `airports`) tới HAN, A321. Không dùng `XXX` vì OurAirports có sân bay XXX |

*Bảng 32. Fixture tra cứu trong `tests/fixtures/lookup`*

| ID | File | Nội dung | Kết quả mong đợi khi nhập vào bộ F1 đến F8 |
| --- | --- | --- | --- |
| I1 | `flightlog-test.json` | Xuất JSON của F1 đến F8 | Nhập vào DB trống: thêm 8. Nhập vào bộ F1 đến F8: bỏ qua 8 |
| I2 | `import-mixed.csv` | 5 dòng: dòng 1 VN215 2023-06-01 SGN → HAN; dòng 2 không số hiệu 2023-07-01 DAD → HAN; dòng 3 trùng F1; dòng 4 VN1 2023-08-01 SGN → XYZ; dòng 5 VN2 ngày mai SGN → HAN | Thêm 2, bỏ qua 1, lỗi 2 (dòng 4 E-AIRPORT, dòng 5 E-FUTURE) |
| I3 | `big.csv` | 6 MB | E-FILE-SIZE, không lưu gì |
| I4 | `notes.txt` | File chữ | E-FILE-TYPE |
| I5 | `airports-missing-column.csv` | `airports.csv` thiếu cột `iata_code` | Setup báo lỗi, thoát mã 1 |

*Bảng 33. File kiểm thử nhập xuất*

### 5.2 Ma trận kiểm thử

| Yêu cầu | Test case |
| --- | --- |
| SR-F-01 | SR-F-01.1, SR-F-01.2 |
| SR-F-02 | SR-F-02.1, SR-F-02.2 |
| SR-F-03 | SR-F-03.1 |
| SR-F-04 | SR-F-04.1, SR-F-04.2 |
| SR-F-05 | SR-F-05.1 |
| SR-F-06 | SR-F-06.1, SR-F-06.2 |
| SR-F-07 | SR-F-07.1, SR-F-07.2 |
| SR-F-08 | SR-F-08.1, SR-F-08.2 |
| SR-F-09 | SR-F-09.1 |
| SR-F-10 | SR-F-10.1, SR-F-10.2 |
| SR-F-11 | SR-F-11.1 |
| SR-F-12 | SR-F-12.1 |
| SR-F-13 | SR-F-13.1 |
| SR-F-14 | SR-F-14.1 |
| SR-F-15 | SR-F-15.1, SR-F-15.2 |
| SR-F-16 | SR-F-16.1 |
| SR-F-17 | SR-F-17.1, SR-F-17.2, SR-F-17.3, SR-F-17.4 |
| SR-F-18 | SR-F-18.1 |
| SR-F-19 | SR-F-19.1 |
| SR-F-20 | SR-F-20.1 |
| SR-F-21 | SR-F-21.1 |
| SR-F-22 | SR-F-22.1, SR-F-22.2, SR-F-22.3 |
| SR-F-23 | SR-F-23.1 |
| SR-F-24 | SR-F-24.1, SR-F-24.2 |
| SR-F-25 | SR-F-25.1 |
| SR-F-26 | SR-F-26.1 |
| SR-F-27 | SR-F-27.1 |
| SR-F-28 | SR-F-28.1 |
| SR-F-29 | SR-F-29.1 |
| SR-F-30 | SR-F-30.1 |
| SR-F-31 | SR-F-31.1 |
| SR-F-32 | SR-F-32.1 |
| SR-F-33 | SR-F-33.1 |
| SR-F-34 | SR-F-34.1 |
| SR-F-35 | SR-F-35.1 |
| SR-F-36 | SR-F-36.1, SR-F-36.2 |
| SR-F-37 | SR-F-37.1 |
| SR-F-38 | SR-F-38.1 |
| SR-F-39 | SR-F-39.1 |
| SR-F-40 | SR-F-40.1 |
| SR-F-41 | SR-F-41.1, SR-F-41.2 |
| SR-F-42 | SR-F-42.1 |
| SR-F-43 | SR-F-43.1 |
| SR-F-44 | SR-F-44.1 |
| SR-F-45 | SR-F-45.1, SR-F-45.2 |
| SR-F-46 | SR-F-46.1 |
| SR-F-47 | SR-F-47.1 |
| SR-F-48 | SR-F-48.1 |
| SR-NF-01 đến SR-NF-16 | SR-NF-xx.1 cho mỗi yêu cầu, trừ SR-NF-03 |

*Bảng 34. Ma trận: yêu cầu hệ thống và test case*

| Yêu cầu người dùng | Được kiểm qua |
| --- | --- |
| UR-F-01 | SR-F-07.1, SR-F-11.1, SR-F-13.1 |
| UR-F-02 | SR-F-10.1, SR-F-10.2, SR-F-17.3 |
| UR-F-03 | SR-F-23.1 |
| UR-F-04 | SR-F-24.1, SR-F-24.2 |
| UR-F-05 | SR-F-21.1, SR-F-22.1 |
| UR-F-06 | SR-F-25.1, SR-F-26.1, SR-F-27.1 |
| UR-F-07 | SR-F-29.1, SR-F-30.1 |
| UR-F-08 | SR-F-34.1 |
| UR-F-09 | SR-F-36.1, SR-F-37.1, SR-F-38.1, SR-F-39.1, SR-F-40.1 |
| UR-F-10 | SR-F-35.1 |
| UR-F-11 | SR-F-41.1 |
| UR-F-12 | SR-F-43.1, SR-F-44.1, SR-F-45.1 |
| UR-F-13 | SR-F-47.1 |
| UR-F-14 | SR-F-48.1 |
| UR-NF-01 | SR-F-05.1, SR-NF-11.1 |
| UR-NF-02 | SR-F-10.2, SR-F-15.1 |
| UR-NF-03 | SR-NF-09.1 |
| UR-NF-04 | SR-NF-05.1 |
| UR-NF-05 | SR-F-17.3, SR-F-42.1 |
| UR-NF-06 | SR-NF-10.1 |

*Bảng 35. Ma trận: yêu cầu người dùng và test case*

### 5.3 Test case

Mỗi dòng là một test. Cột Bước ghi thao tác theo thứ tự; phần "Mong đợi" là kết quả phải thấy để ghi Đạt = Y.

#### 5.3.1 Khởi tạo và tra cứu

| Test | Tên | Yêu cầu | Dữ liệu | Bước và mong đợi | Đạt |
| --- | --- | --- | --- | --- | --- |
| SR-F-01.1 | Setup tạo cơ sở dữ liệu mới | SR-F-01 | Thư mục `data/` trống | 1) Chạy `npm run setup`. 2) Mở `data/flightlog.db` bằng `sqlite3`, chạy `.tables`. Mong đợi: có đủ `flights`, `airports`, `aircraft_types`, `lookup_cache`, `settings`; lệnh thoát mã 0. | Y / N |
| SR-F-01.2 | Setup chạy lại không mất chuyến bay | SR-F-01, SR-F-04 | F1 đến F8 | 1) Chạy `npm run setup` lần nữa. 2) Mở trang Chuyến bay. Mong đợi: vẫn có 8 chuyến, số liệu như Bảng 31. | Y / N |
| SR-F-02.1 | Sân bay được nạp đúng lọc và múi giờ | SR-F-02, BR-08 | File OurAirports ngày chạy | 1) Sau setup, đếm dòng `airports`. 2) Đếm dòng của file nguồn thỏa BR-08 bằng script riêng. 3) Đọc `tz` của SGN, SFO, NRT. Mong đợi: hai số đếm bằng nhau (khoảng 5.458 vào 16/11/2026); `tz` lần lượt là `Asia/Ho_Chi_Minh`, `America/Los_Angeles`, `Asia/Tokyo`. | Y / N |
| SR-F-02.2 | File sân bay thiếu cột | SR-F-02 | I5 qua `AIRPORTS_CSV_URL` | 1) Chạy setup với I5. Mong đợi: in lỗi nêu tên cột `iata_code`, thoát mã 1. | Y / N |
| SR-F-03.1 | Loại máy bay được nạp | SR-F-03 | Phụ lục C | 1) Sau setup, đếm dòng `aircraft_types` và đọc dòng `A321`. Mong đợi: số dòng bằng số dòng Phụ lục C; `A321` có tên `Airbus A321`, họ `Airbus A320 family`. | Y / N |
| SR-F-04.1 | Chạy setup hai lần không trùng | SR-F-04 |  | 1) Chạy setup hai lần. 2) Đếm `airports` và `aircraft_types` sau mỗi lần. Mong đợi: hai lần đếm bằng nhau. | Y / N |
| SR-F-04.2 | Tải lỗi không đổi bảng sân bay | SR-F-04 | `AIRPORTS_CSV_URL=http://127.0.0.1:9/x.csv` | 1) Ghi lại số dòng `airports`. 2) Chạy setup với URL không tới được. Mong đợi: in lỗi kèm URL, thoát mã 1; số dòng `airports` không đổi. | Y / N |
| SR-F-05.1 | Chưa setup thì hiện hướng dẫn | SR-F-05 | Xóa `data/flightlog.db`, không chạy setup | 1) Chạy `npm run dev`, mở `/` và `/flights`. 2) Gọi `GET /api/flights`. Mong đợi: cả hai trang hiện M00 với 3 lệnh; API trả 503 và mã E-SETUP. | Y / N |
| SR-F-06.1 | Số hiệu được chuẩn hoá | SR-F-06, BR-02 | X1, có key | 1) Mở form, nhập `vn 0253`, ngày 14/03/2026, bấm Tra cứu. 2) Lặp lại với `VN-253`. Mong đợi: cả hai lần tìm thấy X1; ô Số hiệu ở bước 2 là `VN253`. | Y / N |
| SR-F-06.2 | Số hiệu sai không gọi nguồn | SR-F-06 | `12345`, `V`, `VN12345` | 1) Tra cứu từng giá trị. Mong đợi: mỗi lần hiện E-FN dưới ô Số hiệu, form ở lại bước 1; log server không có dòng gọi nguồn. | Y / N |
| SR-F-07.1 | Có key thì dùng AeroDataBox | SR-F-07, BR-04 | X1, có key | 1) Tra `VN253` ngày 14/03/2026. Mong đợi: bước 2 hiện I-FOUND với "AeroDataBox"; SGN → HAN, 06:00, 08:05, A321, VN-A899 được điền; dòng tóm tắt "1.160 km · bay 2 giờ 05 phút". | Y / N |
| SR-F-07.2 | Không key thì dùng adsbdb | SR-F-07, BR-03, BR-04 | X3, không key | 1) Tra `VN253` ngày 14/03/2026. Mong đợi: bước 2 hiện I-ADSBDB; SGN và HAN được điền, ô giờ để trống; log chỉ có lần gọi adsbdb `/airline/VN` và `/callsign/HVN253`. | Y / N |
| SR-F-08.1 | Lần tra thứ hai dùng cache | SR-F-08, BR-05 | X1, có key | 1) Tra `VN253` 14/03/2026. 2) Đổi tên thư mục fixture AeroDataBox. 3) Tra lại. Mong đợi: lần 2 vẫn `found`, response có `from_cache: true`, không có log gọi nguồn. | Y / N |
| SR-F-08.2 | Kết quả không thấy hết hạn sau 24 giờ | SR-F-08, BR-05 | X4 | 1) Tra `ZZ999` 05/01/2026. 2) Tra lại ngay. 3) Sửa `expires_at` của dòng `all:ZZ999:2026-01-05` về quá khứ, tra lại. Mong đợi: lần 2 không gọi nguồn; lần 3 gọi lại nguồn và vẫn `not_found`. | Y / N |
| SR-F-09.1 | Nguồn treo không treo app | SR-F-09 | X5, có key | 1) Tra `VN777` 05/01/2026, bấm giờ. Mong đợi: kết thúc trong 20 giây; log có 2 dòng warn, mỗi dòng ghi tên nguồn và "timeout". | Y / N |
| SR-F-10.1 | Không tìm thấy vẫn nhập tay được | SR-F-10 | X4 | 1) Tra `ZZ999` 05/01/2026. 2) Chọn SGN, HAN, lưu. Mong đợi: bước 2 hiện I-NOTFOUND, số hiệu và ngày giữ nguyên; lưu được với `lookup_source = manual`. | Y / N |
| SR-F-10.2 | Mất mạng báo khác và không ghi cache | SR-F-10, BR-05 | X5 | 1) Tra `VN777` 05/01/2026. 2) Đếm dòng `lookup_cache` có `VN777`. Mong đợi: bước 2 hiện I-UNAVAILABLE; không có dòng cache nào. | Y / N |
| SR-F-11.1 | Nhiều chặng thì cho chọn | SR-F-11 | X2, có key | 1) Tra `QH201` 10/03/2026. 2) Chọn chặng thứ hai. Mong đợi: hiện I-MULTI với 2 thẻ theo thứ tự HAN → DAD 07:00, DAD → SGN 09:30; chọn xong bước 2 có DAD → SGN, 09:30, 10:50. | Y / N |
| SR-F-12.1 | Sân bay ngoài danh sách để trống | SR-F-12 | X6, có key | 1) Tra `VN999` 01/02/2026. Mong đợi: ô Từ trống, ô Đến là HAN, Máy bay là A321; không có lỗi. | Y / N |
| SR-F-13.1 | Đánh dấu ô tự điền | SR-F-13 | X1 | 1) Tra `VN253` 14/03/2026. 2) Sửa ô Ghế và ô Máy bay. Mong đợi: các ô trong `filled_fields` có chấm cyan và tooltip I-AUTOFILL; ô Ghế không có chấm; sau khi sửa, chấm của ô Máy bay mất. | Y / N |
| SR-F-14.1 | Key không lộ ra trình duyệt | SR-F-14, SR-NF-06 | `AERODATABOX_API_KEY=test-key` | 1) `npm run build`, tìm chuỗi `test-key` trong `.next/static`. 2) Gọi `/api/lookup/status` và tra X1, xem response và log. Mong đợi: không nơi nào chứa `test-key`; status chỉ có `"configured"`. | Y / N |

*Bảng 36. Test case: khởi tạo và tra cứu*

#### 5.3.2 Nhập, sửa, xoá và danh sách

| Test | Tên | Yêu cầu | Dữ liệu | Bước và mong đợi | Đạt |
| --- | --- | --- | --- | --- | --- |
| SR-F-15.1 | Kiểm tra từng ô khi lưu | SR-F-15, BR-01 | Form trống | 1) Bấm "Bỏ qua, nhập tay", bấm Lưu ngay. 2) Chọn Từ = SGN, Đến = SGN, ngày 01/01/2026, Ghế = `A23`, lưu. Mong đợi: lần 1 ô Ngày, Từ, Đến báo E-REQUIRED; lần 2 ô Đến báo E-SAME-AIRPORT, ô Ghế báo E-SEAT; không có dòng mới; dữ liệu đã nhập giữ nguyên. | Y / N |
| SR-F-15.2 | Không lưu ngày tương lai | SR-F-15, BR-01 | Ngày mai | 1) Nhập tay SGN → HAN ngày mai, lưu. 2) Gọi `POST /api/flights` với cùng dữ liệu. Mong đợi: giao diện không cho chọn ngày đó hoặc báo E-FUTURE; API trả 400 với `fields.date = "E-FUTURE"`. | Y / N |
| SR-F-16.1 | Server tự tính quãng đường | SR-F-16, BR-06 |  | 1) Gọi `POST /api/flights` với SGN → HAN ngày 2023-01-01 và thêm `"distance_km": 1`. Mong đợi: bản ghi trả về có `distance_km = 1160.2`. | Y / N |
| SR-F-17.1 | Thời gian từ giờ hai múi | SR-F-17, BR-07 | F4 | 1) Mở F4 trong form sửa. Mong đợi: Thời gian bay 5 giờ 30 phút; DB có `duration_min = 330`, `duration_source = times`. | Y / N |
| SR-F-17.2 | Bay qua đường đổi ngày | SR-F-17, BR-07 | F6 | 1) Nhập tay SGN → SFO ngày 2025-09-02, cất cánh 23:30, hạ cánh 23:25 cùng ngày, lưu (chọn Vẫn lưu nếu hỏi). Mong đợi: lưu được, `duration_min = 835`, hiển thị 13 giờ 55 phút. | Y / N |
| SR-F-17.3 | Không có giờ thì ước lượng | SR-F-17, BR-07, UR-NF-05 | F7 | 1) Xem F7 trong danh sách và form sửa. Mong đợi: `duration_min = 53`, `duration_source = estimated`; danh sách hiện `~0g53` kèm tooltip I-ESTIMATED. | Y / N |
| SR-F-17.4 | Người dùng nhập thời gian | SR-F-17, BR-07 | F7 | 1) Sửa F7, gõ 1 giờ 05 phút vào Thời gian bay, lưu. 2) Thử lại với 25 giờ 0 phút. Mong đợi: lần 1 `duration_min = 65`, `duration_source = manual`, không còn `~`; lần 2 báo E-DURATION. | Y / N |
| SR-F-18.1 | Hỏi khi trùng số hiệu và ngày | SR-F-18 | F1 | 1) Nhập tay VN253 ngày 14/03/2026 SGN → HAN, lưu. 2) Chọn Huỷ. 3) Lưu lại, chọn Vẫn lưu. Mong đợi: hiện M09 với E-DUP; sau Huỷ vẫn 8 chuyến và form còn nguyên; sau Vẫn lưu có 9 chuyến. | Y / N |
| SR-F-19.1 | Ghi nguồn điền | SR-F-19 | X1, X3 | 1) Thêm một chuyến qua X1 (có key), một qua X3 (không key, đổi ngày 15/03/2026), một bằng Bỏ qua. Mong đợi: `lookup_source` lần lượt là `aerodatabox`, `adsbdb`, `manual`. | Y / N |
| SR-F-20.1 | Thời điểm tạo và sửa theo UTC | SR-F-20, BR-15 | F3 | 1) Ghi lại `created_at` của F3. 2) Sửa ghi chú F3, lưu. Mong đợi: `created_at` không đổi; `updated_at` mới hơn và có dạng `YYYY-MM-DDTHH:mm:ss.sssZ`. | Y / N |
| SR-F-21.1 | Sửa sân bay thì tính lại | SR-F-21 | F2 | 1) Sửa F2, đổi Đến từ SGN sang DAD, lưu. Mong đợi: toast I-UPDATED; F2 có 628,4 km, thời gian vẫn 130 phút; tổng trên Tổng quan là 25.661 km. | Y / N |
| SR-F-22.1 | Xoá sau khi xác nhận | SR-F-22 | F3 | 1) Mở F3, bấm Xoá, bấm Xoá trong M08. Mong đợi: M08 hiện D-DELETE với VN124 SGN → DAD 20/12/2025; sau khi xoá còn 7 chuyến, toast I-DELETED, tổng 25.588 km. | Y / N |
| SR-F-22.2 | Huỷ xoá | SR-F-22 | F3 | 1) Mở F3, bấm Xoá, bấm Huỷ. Mong đợi: vẫn 8 chuyến. | Y / N |
| SR-F-22.3 | Xoá id không có | SR-F-22 | id ngẫu nhiên | 1) Gọi `DELETE /api/flights/00000000-0000-4000-8000-000000000000`. Mong đợi: 404, mã E-NOTFOUND. | Y / N |
| SR-F-23.1 | Tìm sân bay | SR-F-23, BR-09 |  | 1) Gõ `han`. 2) Gõ `vvts`. 3) Gõ `ho chi`. 4) Gõ `a`. Mong đợi: 1) HAN đứng đầu; 2) SGN đứng đầu; 3) có SGN; 4) đúng 8 dòng. Mỗi dòng có mã IATA đậm, tên, thành phố và quốc gia. | Y / N |
| SR-F-24.1 | Gợi ý loại máy bay | SR-F-24 |  | 1) Gõ `a32` vào ô Máy bay. 2) Gõ `787`. Mong đợi: 1) có A320, A321, A20N, A21N; 2) có B788, B789, B78X. Tối đa 8 dòng. | Y / N |
| SR-F-24.2 | Mã ngoài danh sách | SR-F-24, BR-01 |  | 1) Nhập tay một chuyến với Máy bay = `XY12`, lưu. 2) Thử `XY12345`. 3) Mở Thống kê. Mong đợi: 1) lưu được; 2) báo E-AIRCRAFT; 3) có dòng `XY12` không có tên. | Y / N |
| SR-F-25.1 | Sắp xếp danh sách | SR-F-25 | F1 đến F8 | 1) Mở Chuyến bay. 2) Bấm tiêu đề Km. Mong đợi: 1) thứ tự F2, F1, F3, F6, F4, F5, F7, F8; 2) F6 đứng đầu, F7 đứng cuối. | Y / N |
| SR-F-26.1 | Tìm trong danh sách | SR-F-26 | F1 đến F8 | Gõ lần lượt: `vietnam`, `SFO`, `b789`, `hanoi`, `VIETJET`, `xyz`. Mong đợi: 5, 2 (F5, F6), 2 (F4, F8), 2 (F1, F2), 1 (F2) chuyến; `xyz` hiện N-NOMATCH. | Y / N |
| SR-F-27.1 | Kết hợp bộ lọc | SR-F-27 | F1 đến F8 | 1) Lọc năm 2025 và loại B789. 2) Bỏ lọc, mở `/flights?route=SGN-HAN`. Mong đợi: 1) chỉ F4; 2) F1 và F2 (tuyến không phân biệt chiều). | Y / N |
| SR-F-28.1 | Tải theo đợt | SR-F-28, BR-11 | `npm run seed:bench` (2.000 chuyến) | 1) Mở Chuyến bay, đếm dòng. 2) Cuộn tới cuối. Mong đợi: 1) 50 dòng; 2) thêm 50 dòng, không dòng nào lặp. | Y / N |

*Bảng 37. Test case: nhập, sửa, xoá và danh sách*

#### 5.3.3 Bản đồ, thống kê, nhập xuất và cài đặt

| Test | Tên | Yêu cầu | Dữ liệu | Bước và mong đợi | Đạt |
| --- | --- | --- | --- | --- | --- |
| SR-F-29.1 | Chấm sân bay | SR-F-29, BR-10 | F1 đến F8 | 1) Mở Tổng quan, đếm chấm. 2) Rê chuột lên chấm SGN. 3) Đọc bán kính trong DOM. Mong đợi: 8 chấm; tooltip có SGN, Tan Son Nhat International Airport, Ho Chi Minh City, 6 lượt; bán kính SGN 10 px; AUS, HAN, SFO 5,2 px; các chấm khác 4 px. | Y / N |
| SR-F-30.1 | Đường bay | SR-F-30, BR-10 | F1 đến F8 | 1) Đếm tuyến trong `by_route`. 2) Xem độ dày HAN ⇄ SGN và SGN ⇄ SFO. 3) Rê chuột lên HAN ⇄ SGN. Mong đợi: 7 tuyến; HAN ⇄ SGN dày 4 px, các tuyến khác 1 px; SGN ⇄ SFO vẽ 2 đoạn, không có đường kẻ ngang cả bản đồ; tooltip "HAN ⇄ SGN, 2 lần, 1.160 km". | Y / N |
| SR-F-31.1 | Bấm đường bay | SR-F-31 | F1 đến F8 | 1) Bấm đường HAN ⇄ SGN. Mong đợi: mở `/flights?route=HAN-SGN`, chỉ có F1 và F2, có chip "Tuyến HAN ⇄ SGN ✕". | Y / N |
| SR-F-32.1 | Zoom vừa khít | SR-F-32 | F1 đến F8; DB trống | 1) Mở Tổng quan. 2) Xóa hết chuyến, mở lại. Mong đợi: 1) thấy đủ 8 chấm từ Austin tới Seoul; 2) bản đồ cả thế giới ở zoom 2, có N-EMPTY. | Y / N |
| SR-F-33.1 | Ghi nguồn bản đồ | SR-F-33 |  | 1) Nhìn góc dưới phải bản đồ ở 1.280 px và 375 px. Mong đợi: luôn thấy "© OpenStreetMap contributors © CARTO". | Y / N |
| SR-F-34.1 | Số tổng | SR-F-34, BR-13 | F1 đến F8 | 1) Mở Tổng quan. Mong đợi: 8 chuyến; 26.192 km; 1 ngày 11 giờ 3 phút với dòng phụ 35 giờ 3 phút; 8 sân bay, 4 quốc gia; `/api/stats` có `airlines = 3`. | Y / N |
| SR-F-35.1 | So sánh trái đất và mặt trăng | SR-F-35, BR-12, BR-13 | F1 đến F8 | 1) Xem 2 thẻ so sánh. Mong đợi: "0,65 vòng" với một vòng tròn tô 65%; "6,8%" với máy bay ở 6,8% thanh. | Y / N |
| SR-F-36.1 | Theo loại máy bay | SR-F-36 | F1 đến F8 | 1) Mở Thống kê. Mong đợi: thứ tự B789 2, A321 2, A359 1, B738 1, A320 1, Chưa rõ 1, kèm km đúng Bảng 31. | Y / N |
| SR-F-36.2 | Gộp theo họ | SR-F-36 | F1 đến F8 | 1) Bật "gộp theo họ". Mong đợi: Airbus A320 family 3, Boeing 787 2, Airbus A350 1, Boeing 737 1, Chưa rõ 1. | Y / N |
| SR-F-37.1 | Theo hãng | SR-F-37 | F1 đến F8 | 1) Xem thẻ Hãng bay. Mong đợi: Vietnam Airlines 5, United 1, Vietjet 1, Chưa rõ 1 (United trước Vietjet vì nhiều km hơn). | Y / N |
| SR-F-38.1 | Sân bay và tuyến hàng đầu | SR-F-38 | F1 đến F8 | 1) Xem hai thẻ top 10. Mong đợi: SGN 6 đứng đầu, rồi AUS, HAN, SFO mỗi nơi 2 lượt, 4 sân bay còn lại 1 lượt; HAN ⇄ SGN 2 lần đứng đầu, 6 tuyến còn lại 1 lần. Thứ tự giữa các dòng cùng số không kiểm. | Y / N |
| SR-F-39.1 | Theo năm | SR-F-39 | F1 đến F8 | 1) Xem thẻ Theo năm. 2) Bấm Km. Mong đợi: 2024: 2, 2025: 4, 2026: 2 theo thứ tự năm tăng; chế độ Km: 3.869, 20.003, 2.320. | Y / N |
| SR-F-40.1 | Kỷ lục | SR-F-40 | F1 đến F8 | 1) Xem thẻ Kỷ lục. Mong đợi: dài nhất SGN → SFO 12.599 km, 13 giờ 55 phút; ngắn nhất AUS → DFW 306 km, \~53 phút; trung bình 3.274 km, 4 giờ 23 phút; 1 chuyến ước lượng. | Y / N |
| SR-F-41.1 | Lọc năm | SR-F-41 | F1 đến F8 | 1) Trên Tổng quan chọn 2025. 2) Tải lại trang. 3) Sang Thống kê. Mong đợi: URL có `?year=2025`; 4 chuyến, 20.003 km, 1 ngày 45 phút, 5 sân bay, 3 quốc gia, 5 chấm trên bản đồ; sau khi tải lại vẫn là 2025; Thống kê cũng lọc 2025. | Y / N |
| SR-F-41.2 | Chỉ hiện năm có chuyến | SR-F-41 | F1 đến F8 | 1) Xem bộ lọc năm. 2) Mở `/?year=2019`. Mong đợi: 1) Tất cả, 2026, 2025, 2024; 2) mọi số bằng 0 và có N-EMPTY-YEAR. | Y / N |
| SR-F-42.1 | Định dạng trong danh sách | SR-F-42, BR-13 | F1 đến F8 | 1) Xem dòng F6, F1, F7 ở Chuyến bay. Mong đợi: F6 "02/09/2025", "12.599", "13g55"; F1 "2g05"; F7 "\~0g53". | Y / N |
| SR-F-43.1 | Xuất JSON | SR-F-43 | F1 đến F8 | 1) Cài đặt, bấm Xuất JSON. Mong đợi: file `flightlog-YYYYMMDD.json` theo ngày hôm nay; có `version: 1`, `exported_at`, 8 phần tử, mỗi phần tử đủ field của Bảng 16. | Y / N |
| SR-F-44.1 | Xuất CSV | SR-F-44, SR-NF-08 | F1 đến F8; F3 có ghi chú `=SUM(1)` | 1) Sửa ghi chú F3 thành `=SUM(1)`. 2) Xuất CSV, mở bằng Excel hoặc LibreOffice. Mong đợi: 3 byte đầu là BOM; 9 dòng (1 tiêu đề + 8); tiếng Việt hiển thị đúng; ô ghi chú F3 là chữ `'=SUM(1)`, không phải công thức. | Y / N |
| SR-F-45.1 | Nhập file có dòng trùng và dòng lỗi | SR-F-45, BR-14 | I2 | 1) Nhập I2. Mong đợi: I-IMPORT "Đã thêm 2 chuyến. Bỏ qua 1 chuyến trùng. 2 dòng lỗi."; liệt kê "Dòng 4" với E-AIRPORT và "Dòng 5" với E-FUTURE; còn 10 chuyến; dòng 2 có `duration_source = estimated`. | Y / N |
| SR-F-45.2 | Sai loại file | SR-F-45 | I4 | 1) Nhập I4. Mong đợi: E-FILE-TYPE; vẫn 8 chuyến. | Y / N |
| SR-F-46.1 | File quá lớn | SR-F-46 | I3 | 1) Nhập I3. Mong đợi: E-FILE-SIZE; vẫn 8 chuyến. Phần "ghi lỗi thì không lưu dòng nào" được kiểm bằng integration test (§5.4). | Y / N |
| SR-F-47.1 | Đổi sang mile | SR-F-47 | F1 đến F8 | 1) Cài đặt, chọn mile. 2) Mở Tổng quan, tải lại trang. 3) Đọc `distance_km` của F1 trong DB. Mong đợi: Tổng quan ghi 16.275 mi; sau khi tải lại vẫn là mi; F1 vẫn 1160.2. | Y / N |
| SR-F-48.1 | Trạng thái nguồn | SR-F-48 | Không key, rồi có key | 1) Mở Cài đặt khi không có key. 2) Thêm key, khởi động lại, mở lại. Mong đợi: 1) "adsbdb: sẵn sàng", "AeroDataBox: chưa có key" và I-KEY-MISSING; 2) "AeroDataBox: đã có key". | Y / N |

*Bảng 38. Test case: bản đồ, thống kê, nhập xuất và cài đặt*

#### 5.3.4 Yêu cầu phi chức năng

| Test | Tên | Yêu cầu | Dữ liệu | Bước và mong đợi | Đạt |
| --- | --- | --- | --- | --- | --- |
| SR-NF-01.1 | Chạy trên 3 hệ điều hành và 4 trình duyệt | SR-NF-01 | F1 đến F8 | 1) Trên macOS, Windows, Linux với Node 22: `npm install`, `npm run setup`, `npm run seed:demo`, `npm run dev`. 2) Mở Tổng quan trên Chrome, Edge, Firefox, Safari. Mong đợi: không lỗi; số liệu như Bảng 31 trên mọi trình duyệt. | Y / N |
| SR-NF-02.1 | Thời gian phản hồi | SR-NF-02, SR-NF-03 | `npm run seed:bench` | 1) Chạy `npm run build && npm start`. 2) Đo 50 lần mỗi thao tác bằng script `tests/perf`. Mong đợi: phân vị 95 đạt mọi giới hạn của SR-NF-02. | Y / N |
| SR-NF-04.1 | 10.000 chuyến | SR-NF-04 | `npm run seed:bench -- --count 10000` | 1) Đo như SR-NF-02.1. Mong đợi: `GET /api/stats` dưới 1 giây ở phân vị 95; danh sách và tìm sân bay vẫn đạt SR-NF-02. | Y / N |
| SR-NF-05.1 | Dữ liệu không rời máy | SR-NF-05 | F1 đến F8, có key | 1) Mở DevTools tab Network và bật log request ra ngoài của server. 2) Dùng mọi trang, tra X1 với key thật, xuất file. Mong đợi: request ra ngoài chỉ tới `aerodatabox.p.rapidapi.com`, `api.adsbdb.com` (chỉ chứa số hiệu hoặc ngày) và `basemaps.cartocdn.com`. | Y / N |
| SR-NF-06.1 | Key không vào git | SR-NF-06 |  | 1) Chạy `git check-ignore .env.local`. Mong đợi: lệnh in `.env.local`. | Y / N |
| SR-NF-07.1 | Chỉ nghe localhost | SR-NF-07 | Máy thứ hai cùng mạng | 1) Chạy `npm run dev`, từ máy khác mở `http://<IP>:3000`. 2) Chạy lại với `HOST=0.0.0.0`, mở lại. Mong đợi: 1) không kết nối được; 2) mở được. README có cảnh báo không đăng nhập. | Y / N |
| SR-NF-08.1 | Đầu vào độc hại | SR-NF-08 |  | 1) Gọi `/api/flights?q=' OR 1=1 --`. 2) Gửi body 7 MB tới `POST /api/flights`. 3) Tạo chuyến có ghi chú `<img src=x onerror=alert(1)>`, mở lại. Mong đợi: 1) 200, không dòng nào khớp; 2) 413; 3) ghi chú hiện nguyên dạng chữ, không chạy script. | Y / N |
| SR-NF-09.1 | Điện thoại 375 px | SR-NF-09 | F1 đến F8 | 1) Thu cửa sổ về 375 px, mở từng trang và form. Mong đợi: không có cuộn ngang; menu ☰; bảng thành thẻ; drawer toàn màn hình. | Y / N |
| SR-NF-10.1 | Bàn phím và trợ năng | SR-NF-10, UR-NF-06 | X1 | 1) Chỉ dùng bàn phím: mở form, tra X1, lưu, mở lại, xoá. 2) Chạy axe DevTools trên 4 trang. Mong đợi: làm được hết, Esc đóng drawer, focus luôn nhìn thấy; axe không báo lỗi mức serious trở lên. | Y / N |
| SR-NF-11.1 | Ngôn ngữ | SR-NF-11 | F1 đến F8 | 1) Đọc toàn bộ chữ trên 4 trang, form và hộp thoại. Mong đợi: mọi nhãn, nút, thông báo bằng tiếng Việt đúng Bảng 29; tên sân bay giữ nguyên như OurAirports. | Y / N |
| SR-NF-12.1 | Coverage module quy tắc | SR-NF-12 |  | 1) Chạy `npm test -- --coverage`. Mong đợi: `lib/rules` đạt từ 80% line coverage. | Y / N |
| SR-NF-13.1 | Build sạch | SR-NF-13 |  | 1) Chạy `npm run build`, `npm run lint`, `npm test`. Mong đợi: cả ba thoát mã 0, không có lỗi TypeScript. | Y / N |
| SR-NF-14.1 | Log | SR-NF-14 | X1, X5, có key | 1) Tra X1 và X5, đọc console server. Mong đợi: mỗi lần gọi nguồn có 1 dòng ghi nguồn, mã HTTP hoặc "timeout", thời gian ms; không có `test-key`, không có payload. | Y / N |
| SR-NF-15.1 | Sao lưu và khôi phục | SR-NF-15 | F1 đến F8 | 1) Xuất JSON. 2) Xóa DB, setup lại, nhập file vừa xuất. 3) Chép file `.db` sang máy khác và mở app. Mong đợi: cả hai cách cho 8 chuyến và số liệu đúng Bảng 31. | Y / N |
| SR-NF-16.1 | Thời gian setup | SR-NF-16 | Mạng 10 Mbps | 1) Xóa DB, bấm giờ `npm run setup`. Mong đợi: xong trong 2 phút. | Y / N |

*Bảng 39. Test case: yêu cầu phi chức năng*

### 5.4 Chiến lược kiểm thử và tiêu chí kết thúc

Test case ở §5.3 là kiểm thử hệ thống qua giao diện thật. Chúng là một trong bốn mức kiểm thử.

| Mức | Phạm vi | Công cụ | Khi nào |
| --- | --- | --- | --- |
| Unit | Mỗi quy tắc BR-01 đến BR-15 và mỗi thuật toán §4.7, kể cả giá trị biên: số hiệu 1 và 4 chữ số, `VN0`, mã hãng toàn số, 1 và 1.440 phút, ngày hôm nay và ngày mai, hạ cánh -1 và +2 ngày, giờ đổi mùa hè ở AUS, tỉ lệ mặt trăng 0,999 và 1,0, 0 phút, tuyến cắt kinh tuyến 180, sân bay trùng mã IATA trong file nguồn | Vitest | Mỗi lần sửa code |
| Integration | Mọi API ở §4.8 với SQLite thật trong thư mục tạm và fixture tra cứu: mã HTTP, mã lỗi, transaction nhập file (giả lập lỗi ghi ở dòng thứ 2 và kiểm không dòng nào được lưu), cache, setup với file sân bay nhỏ | Vitest | Mỗi lần sửa code |
| Hệ thống | Test case §5.3 qua trình duyệt với dữ liệu §5.1. Phần lớn tự động bằng Playwright; SR-NF-01, 07, 09, 10, 16 kiểm tay | Playwright và tay | Cuối mỗi mốc, trước khi phát hành |
| Hiệu năng | SR-NF-02, SR-NF-04 theo điều kiện SR-NF-03 | Script `tests/perf` | Trước khi phát hành |

*Bảng 40. Các mức kiểm thử*

Kiểm thử tự động không bao giờ gọi nguồn thật. Trước khi phát hành, chạy tay một lần với key AeroDataBox thật và một lần không key, dùng một chuyến có thật trong 7 ngày gần nhất, để xác nhận hàm map vẫn khớp với response hiện tại. Nếu nguồn đổi format, cập nhật fixture từ response mới.

**Tiêu chí bắt đầu kiểm thử hệ thống:** bản build chạy được `npm run setup` và `npm run seed:demo`; unit và integration test đều qua.

**Tiêu chí kết thúc (được phát hành):**

- Mọi test case ở §5.3 có kết quả Y.
- Không còn lỗi mức Cao hoặc Nghiêm trọng. Lỗi mức Trung bình còn lại được ghi trong README mục "Vấn đề đã biết".
- `lib/rules` đạt từ 80% line coverage (SR-NF-12).
- Lần chạy tay với nguồn thật ở trên thành công.

| Mức lỗi | Định nghĩa | Ví dụ |
| --- | --- | --- |
| Nghiêm trọng | Mất hoặc hỏng dữ liệu chuyến bay; lộ key | Setup xoá `flights`; nhập file lưu một nửa rồi lỗi |
| Cao | Chức năng chính không dùng được hoặc số sai | Không lưu được khi tra cứu lỗi; tổng km sai |
| Trung bình | Chức năng dùng được nhưng sai một phần, có cách lách | Tooltip sai câu; sắp xếp sai ở cột phụ |
| Thấp | Thẩm mỹ, không ảnh hưởng dùng | Lệch 2 px; màu hover nhạt |

*Bảng 41. Mức lỗi*

## 6. Kế hoạch dự án

### 6.1 Cách làm

Build theo 7 gói việc, mỗi gói kết thúc bằng một bản chạy được và test của gói đó đều qua. Module quy tắc `lib/rules` làm trước vì mọi phần khác phụ thuộc vào nó. Code nằm trong một repo Git; mỗi gói là một nhánh, merge khi đạt Định nghĩa hoàn thành (§6.7).

### 6.2 Gói việc và mốc

Thời gian là ước lượng cho một người (hoặc một AI code agent có người duyệt) làm bán thời gian. Một gói chỉ bắt đầu khi các gói ở cột Cần đã xong.

| Gói | Tên | Nội dung | Cần | Ngày |
| --- | --- | --- | --- | --- |
| W1 | Nền móng | Tạo project, Tailwind với token §4.9.4, schema Drizzle §4.5, script setup và seed, Setup Guard, `lib/messages.ts` | — | 2 |
| W2 | Quy tắc | `lib/rules`: BR-01 đến BR-15 và §4.7, unit test đạt 80% | W1 | 2 |
| W3 | Chuyến bay | API flights, tìm sân bay và loại máy bay, trang Chuyến bay, drawer bước 2, sửa, xoá, hỏi trùng (UC-03 đến UC-06) | W2 | 3 |
| W4 | Tra cứu | LookupService, hai provider, cache, fixture, drawer bước 1, chọn chặng (UC-02, UC-14) | W3 | 3 |
| W5 | Bản đồ và thống kê | StatsService, `/api/stats`, FlightMap, Tổng quan, Thống kê, lọc năm (UC-07 đến UC-10) | W3 | 3 |
| W6 | Cài đặt và nhập xuất | Đơn vị, trạng thái nguồn, xuất JSON, CSV, nhập file (UC-11 đến UC-13) | W3 | 2 |
| W7 | Hoàn thiện và kiểm thử | Responsive, trợ năng, chuyển động, README, Playwright cho §5.3, đo hiệu năng, chạy tay với nguồn thật, sửa lỗi | W4, W5, W6 | 3 |

*Bảng 42. Gói việc. Tổng khoảng 18 ngày làm việc; W4, W5, W6 làm song song được.*

| Mốc | Sau gói | Kiểm bằng |
| --- | --- | --- |
| M1. Chạy được | W1, W2 | SR-F-01.1 đến SR-F-05.1; unit test qua |
| M2. Lưu được chuyến | W3 | SR-F-15.1 đến SR-F-28.1 |
| M3. Đủ chức năng | W4, W5, W6 | Mọi test SR-F |
| M4. Phát hành 1.0 | W7 | Tiêu chí kết thúc §5.4 |

*Bảng 43. Mốc*

### 6.3 Vai trò

| Vai trò | Người | Việc |
| --- | --- | --- |
| Chủ dự án | Nhi | Quyết phạm vi, trả lời câu hỏi mở §6.6, duyệt mỗi mốc |
| Người build | Nhi hoặc AI code agent | Viết code và test theo tài liệu này, báo test nào đạt |
| Người kiểm thử | Nhi | Chạy test tay, ghi kết quả Y hoặc N vào §5.3 |

*Bảng 44. Vai trò*

### 6.4 Môi trường và phát hành

| Môi trường | Cấu hình | Dùng để |
| --- | --- | --- |
| Phát triển | `npm run dev`, DB `data/flightlog.db`, key tuỳ chọn | Build và thử nhanh |
| Kiểm thử | `NODE_ENV=test`, DB trong thư mục tạm, `LOOKUP_FIXTURES_DIR` | Unit, integration, Playwright |
| Dùng thật | `npm run build && npm start`, DB `data/flightlog.db` | Ghi chuyến bay thật |

*Bảng 45. Môi trường*

Phát hành là gắn tag Git `v1.0.0` khi đạt tiêu chí kết thúc. Nâng cấp sau này: kéo code mới, `npm install`, `npm run setup` (migration chạy tự động, không mất chuyến bay). Trước khi nâng cấp nên xuất JSON.

### 6.5 Rủi ro

| Rủi ro | Ảnh hưởng | Cách ứng phó |
| --- | --- | --- |
| AeroDataBox đổi giá, giảm gói free, hoặc ngừng | Tra cứu theo ngày không còn | adsbdb và nhập tay vẫn chạy; provider tách riêng để thay nguồn |
| adsbdb sai tuyến hoặc tuyến đã đổi | Điền sai sân bay | Thông báo I-ADSBDB nhắc kiểm tra; người dùng luôn xem trước khi lưu |
| Nguồn đổi format JSON | Hàm map lỗi | Payload gốc nằm trong cache; fixture cập nhật khi chạy tay; lỗi map coi là không có kết quả |
| OurAirports đổi cột | Setup lỗi | Kiểm tra cột và báo lỗi rõ; bảng cũ giữ nguyên (SR-F-04) |
| Sai múi giờ ở sân bay gần biên giới | Thời gian bay lệch | Người dùng sửa thời gian tay (BR-07 mục 1) |
| Mất file DB | Mất lịch sử bay | README hướng dẫn sao lưu; nhắc xuất JSON định kỳ |
| AI code đoán tên field của nguồn | Map sai | Phụ lục E yêu cầu gọi thử và đọc JSON thật trước |

*Bảng 46. Rủi ro*

### 6.6 Câu hỏi mở

Các mục dưới đây đã có mặc định trong tài liệu; chủ dự án đổi được trước gói cần nó.

| Câu hỏi | Mặc định | Cần trước |
| --- | --- | --- |
| Có đăng ký key AeroDataBox không? | Không bắt buộc; app chạy với adsbdb | W4 |
| Đơn vị mặc định | km | W6 |
| Giao diện tối hay sáng | Tối (§4.9.4) | W1 |
| Có cần chạy trên điện thoại qua mạng nhà không? | Không; bật bằng `HOST=0.0.0.0` khi cần | W7 |

*Bảng 47. Câu hỏi mở*

### 6.7 Định nghĩa hoàn thành

| Mục | Kiểm |
| --- | --- |
| Đã build | Hành vi đúng thiết kế chương 4, dùng `lib/rules` cho mọi quy tắc |
| Đã test | Unit và integration qua; test case §5.3 của yêu cầu đó có kết quả Y |
| Đúng câu chữ | Mọi thông báo lấy từ `lib/messages.ts`, đúng Bảng 29 |
| Không lộ key | Không có key trong bundle, response, log |
| Build sạch | `npm run build`, `lint`, `test` đều qua |

*Bảng 48. Định nghĩa hoàn thành*

## 7. Kết luận

Bản 1.0 của Flight Log gồm: cài đặt một lệnh, thêm chuyến bay bằng tra cứu hoặc nhập tay, sửa và xoá, danh sách có tìm và lọc, bản đồ đường bay, số liệu tổng, so sánh với trái đất và mặt trăng, thống kê chi tiết, lọc theo năm, xuất nhập file, và đổi đơn vị. Chương 2 là yêu cầu đầy đủ với quy tắc dùng chung ở §2.2.3. Chương 3 và 4 là kiến trúc và thiết kế tới mức bảng, API, màn hình và câu chữ. Chương 5 là test case cho mọi yêu cầu hệ thống. Chương 6 là kế hoạch build khoảng 18 ngày.

Việc còn lại là build theo §6.2 và chạy test. Các hướng mở rộng sau 1.0: ảnh máy bay theo số đăng ký, quả địa cầu 3D, trang tổng kết cuối năm, nhập từ file của app khác, chuyến nhiều chặng, và đồng bộ giữa nhiều máy.

## Phụ lục A. Thuật ngữ

| Thuật ngữ | Nghĩa |
| --- | --- |
| adsbdb | API public miễn phí tra máy bay, hãng và tuyến theo callsign \[3\] |
| AeroDataBox | API tra chuyến bay theo số hiệu và ngày, bán qua RapidAPI \[4\] |
| BR | Business Rule, quy tắc nghiệp vụ (§2.2.3) |
| Callsign | Mã gọi của chuyến bay trong kiểm soát không lưu, thường là mã ICAO của hãng cộng số chuyến, ví dụ HVN253 |
| CARTO | Nhà cung cấp ảnh nền bản đồ dựa trên OpenStreetMap |
| Chặng | Một lần cất cánh và hạ cánh. Một số hiệu có thể có nhiều chặng trong ngày |
| CSV | File chữ, các cột cách nhau bằng dấu phẩy |
| Drawer | Bảng trượt ra từ cạnh màn hình, chồng lên trang hiện tại |
| Fixture | File dữ liệu giả dùng trong test thay cho gọi mạng thật |
| Great circle | Đường ngắn nhất giữa hai điểm trên mặt cầu |
| Haversine | Công thức tính độ dài great circle từ vĩ độ và kinh độ |
| IANA time zone | Tên múi giờ chuẩn, ví dụ Asia/Ho\_Chi\_Minh |
| IATA | Mã 3 chữ cho sân bay (SGN) và 2 ký tự cho hãng (VN) |
| ICAO | Mã 4 chữ cho sân bay (VVTS), 3 chữ cho hãng (HVN), 2 đến 4 ký tự cho loại máy bay (A321) |
| JSON | Định dạng dữ liệu dạng chữ có cấu trúc |
| Kinh tuyến 180 | Đường kinh độ 180 độ, nơi bản đồ phẳng bị cắt giữa Thái Bình Dương |
| OurAirports | Bộ dữ liệu sân bay mở, public domain \[2\] |
| p95 | Phân vị 95: 95% số lần đo nhanh hơn hoặc bằng giá trị này |
| Số đăng ký | Mã đăng ký của từng chiếc máy bay, ví dụ VN-A899 |
| Số hiệu | Mã chuyến bay in trên vé, ví dụ VN253 |
| SQLite | Cơ sở dữ liệu nằm gọn trong một file |
| SR, UR | System Requirement, User Requirement. F là chức năng, NF là phi chức năng |
| Transaction | Nhóm thao tác ghi chỉ có hiệu lực khi tất cả đều thành công |
| UC | Use case (Phụ lục D) |
| UTC | Giờ quốc tế, không theo múi giờ nào |

*Bảng 49. Thuật ngữ*

## Phụ lục B. Truy vết use case

Mỗi use case ứng với các yêu cầu và quy tắc dưới đây. Yêu cầu không thuộc riêng use case nào áp dụng cho toàn hệ thống: SR-F-42 và SR-NF-01 đến SR-NF-16. UR-NF-01 đến UR-NF-06 áp dụng cho mọi màn hình.

| Use case | Yêu cầu và quy tắc |
| --- | --- |
| UC-01 | SR-F-01, 02, 03, 04, 05; BR-08 |
| UC-02 | UR-F-01, UR-F-03, UR-F-04; SR-F-06 đến SR-F-20; BR-01 đến BR-07, BR-15 |
| UC-03 | UR-F-02, UR-F-03, UR-F-04; SR-F-15 đến SR-F-20, SR-F-23, SR-F-24; BR-01, BR-06, BR-07, BR-09, BR-15 |
| UC-04 | UR-F-05; SR-F-15, 16, 17, 20, 21, 23, 24; BR-01, BR-06, BR-07 |
| UC-05 | UR-F-05; SR-F-22 |
| UC-06 | UR-F-06; SR-F-25, 26, 27, 28, 31; BR-11, BR-13 |
| UC-07 | UR-F-07; SR-F-29 đến SR-F-33; BR-10 |
| UC-08 | UR-F-08, UR-F-10; SR-F-34, 35; BR-12, BR-13 |
| UC-09 | UR-F-09; SR-F-36 đến SR-F-40; BR-13 |
| UC-10 | UR-F-11; SR-F-41 |
| UC-11 | UR-F-12; SR-F-43, 44; SR-NF-08 |
| UC-12 | UR-F-12; SR-F-45, 46; BR-01, BR-14 |
| UC-13 | UR-F-13; SR-F-47; BR-12 |
| UC-14 | UR-F-14; SR-F-48, SR-F-14 |

*Bảng 50. Truy vết use case*

## Phụ lục C. Hằng số và danh sách loại máy bay

### C.1 Hằng số

Khai báo một lần trong `lib/rules/constants.ts`:

```ts
export const EARTH_RADIUS_KM = 6371.0088;       // BR-06
export const EARTH_CIRCUMFERENCE_KM = 40075;    // chu vi xích đạo, BR-12
export const EARTH_MOON_KM = 384400;            // khoảng cách trung bình, BR-12
export const KM_PER_MILE = 1.609344;            // BR-12
export const EST_SPEED_KMH = 800;               // BR-07
export const EST_OVERHEAD_MIN = 30;             // BR-07
export const MIN_DURATION = 1, MAX_DURATION = 1440;
export const LOOKUP_TIMEOUT_MS = 8000;          // SR-F-09
export const NOT_FOUND_TTL_HOURS = 24;          // BR-05
export const MAX_LEGS = 5;                      // SR-F-11
export const PAGE_SIZE = 50, SEARCH_LIMIT = 8, DEBOUNCE_MS = 250; // BR-11, SR-F-23
export const GC_POINTS = 64;                    // §4.7.4
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024, IMPORT_MAX_ROWS = 10000; // SR-F-46
```

### C.2 Loại máy bay nạp sẵn

Setup nạp 60 loại dưới đây (SR-F-03). Mã theo ICAO Doc 8643 \[8\]. Cột Họ dùng cho chế độ gộp ở Thống kê (SR-F-36).

| Mã | Tên | Hãng sản xuất | Họ |
| --- | --- | --- | --- |
| BCS1 | Airbus A220-100 | Airbus | Airbus A220 |
| BCS3 | Airbus A220-300 | Airbus | Airbus A220 |
| A306 | Airbus A300-600 | Airbus | Airbus A300 |
| A310 | Airbus A310 | Airbus | Airbus A310 |
| A318 | Airbus A318 | Airbus | Airbus A320 family |
| A319 | Airbus A319 | Airbus | Airbus A320 family |
| A320 | Airbus A320 | Airbus | Airbus A320 family |
| A321 | Airbus A321 | Airbus | Airbus A320 family |
| A19N | Airbus A319neo | Airbus | Airbus A320 family |
| A20N | Airbus A320neo | Airbus | Airbus A320 family |
| A21N | Airbus A321neo | Airbus | Airbus A320 family |
| A332 | Airbus A330-200 | Airbus | Airbus A330 |
| A333 | Airbus A330-300 | Airbus | Airbus A330 |
| A338 | Airbus A330-800 | Airbus | Airbus A330 |
| A339 | Airbus A330-900 | Airbus | Airbus A330 |
| A343 | Airbus A340-300 | Airbus | Airbus A340 |
| A346 | Airbus A340-600 | Airbus | Airbus A340 |
| A359 | Airbus A350-900 | Airbus | Airbus A350 |
| A35K | Airbus A350-1000 | Airbus | Airbus A350 |
| A388 | Airbus A380-800 | Airbus | Airbus A380 |
| B712 | Boeing 717-200 | Boeing | Boeing 717 |
| B736 | Boeing 737-600 | Boeing | Boeing 737 |
| B737 | Boeing 737-700 | Boeing | Boeing 737 |
| B738 | Boeing 737-800 | Boeing | Boeing 737 |
| B739 | Boeing 737-900 | Boeing | Boeing 737 |
| B37M | Boeing 737 MAX 7 | Boeing | Boeing 737 MAX |
| B38M | Boeing 737 MAX 8 | Boeing | Boeing 737 MAX |
| B39M | Boeing 737 MAX 9 | Boeing | Boeing 737 MAX |
| B3XM | Boeing 737 MAX 10 | Boeing | Boeing 737 MAX |
| B744 | Boeing 747-400 | Boeing | Boeing 747 |
| B748 | Boeing 747-8 | Boeing | Boeing 747 |
| B752 | Boeing 757-200 | Boeing | Boeing 757 |
| B753 | Boeing 757-300 | Boeing | Boeing 757 |
| B762 | Boeing 767-200 | Boeing | Boeing 767 |
| B763 | Boeing 767-300 | Boeing | Boeing 767 |
| B764 | Boeing 767-400 | Boeing | Boeing 767 |
| B772 | Boeing 777-200 | Boeing | Boeing 777 |
| B77L | Boeing 777-200LR | Boeing | Boeing 777 |
| B773 | Boeing 777-300 | Boeing | Boeing 777 |
| B77W | Boeing 777-300ER | Boeing | Boeing 777 |
| B778 | Boeing 777-8 | Boeing | Boeing 777 |
| B779 | Boeing 777-9 | Boeing | Boeing 777 |
| B788 | Boeing 787-8 | Boeing | Boeing 787 |
| B789 | Boeing 787-9 | Boeing | Boeing 787 |
| B78X | Boeing 787-10 | Boeing | Boeing 787 |
| E170 | Embraer E170 | Embraer | Embraer E-Jet |
| E75L | Embraer E175 | Embraer | Embraer E-Jet |
| E190 | Embraer E190 | Embraer | Embraer E-Jet |
| E195 | Embraer E195 | Embraer | Embraer E-Jet |
| E290 | Embraer E190-E2 | Embraer | Embraer E-Jet E2 |
| E295 | Embraer E195-E2 | Embraer | Embraer E-Jet E2 |
| AT45 | ATR 42-500 | ATR | ATR 42 |
| AT72 | ATR 72-200 | ATR | ATR 72 |
| AT75 | ATR 72-500 | ATR | ATR 72 |
| AT76 | ATR 72-600 | ATR | ATR 72 |
| CRJ7 | Bombardier CRJ700 | Bombardier | Bombardier CRJ |
| CRJ9 | Bombardier CRJ900 | Bombardier | Bombardier CRJ |
| DH8D | De Havilland Dash 8-400 | De Havilland Canada | Dash 8 |
| C919 | COMAC C919 | COMAC | COMAC C919 |
| SU95 | Sukhoi Superjet 100 | Sukhoi | Superjet 100 |

*Bảng 51. Loại máy bay nạp sẵn*

## Phụ lục D. Sơ đồ và mô tả use case

### D.1 Sơ đồ use case

Hình 15 cho thấy 14 use case của một tác nhân chính là Người dùng. Ba hệ thống ngoài là tác nhân phụ: AeroDataBox và adsbdb cho UC-02, OurAirports cho UC-01.

*Image: Sơ đồ use case*

*Hình 15. Sơ đồ use case Flight Log*

### D.2 Ngoại lệ chung

Hai ngoại lệ áp dụng cho mọi use case và được gọi bằng mã:

- **E-NET (mất kết nối với server):** giao diện hiện E-NET có nút Thử lại, giữ nguyên dữ liệu đã nhập, không lưu gì.
- **E-SETUP (chưa setup):** mọi trang hiện M00; use case không chạy cho tới khi xong UC-01.

### D.3 Mô tả use case

#### UC-01 Cài đặt và khởi chạy lần đầu

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng; phụ: OurAirports |
| Mô tả | Người dùng cài thư viện, nạp dữ liệu tham chiếu và mở app lần đầu. |
| Kích hoạt | Người dùng vừa tải mã nguồn về, hoặc mở app và thấy M00. |
| Tiền điều kiện | Máy có Node.js 22 trở lên và có mạng. |
| Hậu điều kiện | Thành công: có `settings.setup_version`, bảng `airports` và `aircraft_types` có dữ liệu, app mở Tổng quan. Thất bại: dữ liệu cũ giữ nguyên. |
| Ưu tiên, tần suất | Cao; một lần, và mỗi lần nâng cấp |
| Quy tắc | BR-08 |

Luồng chính:

1. Người dùng chạy `npm install`.
2. Người dùng chép `.env.example` thành `.env.local`, tuỳ chọn điền key.
3. Người dùng chạy `npm run setup`.
4. Hệ thống tạo bảng, tải `airports.csv`, lọc theo BR-08, suy múi giờ, nạp sân bay và loại máy bay, in số đã nạp.
5. Người dùng chạy `npm run dev` và mở `http://localhost:3000`.
6. Hệ thống hiện Tổng quan với N-EMPTY.

Luồng thay thế:

- U01.1 Người dùng mở app trước bước 3: hệ thống hiện M00 với 3 lệnh; người dùng làm bước 3 rồi bấm "Kiểm tra lại".
- U01.2 Chạy lại setup khi đã có chuyến bay: hệ thống cập nhật sân bay, không đụng `flights` (SR-F-01).

Ngoại lệ:

- U01.E1 Tải `airports.csv` lỗi hoặc thiếu cột: in nguyên nhân và URL, thoát mã 1, bảng cũ giữ nguyên (SR-F-04).

#### UC-02 Thêm chuyến bay bằng tra cứu

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng; phụ: AeroDataBox, adsbdb |
| Mô tả | Người dùng nhập số hiệu và ngày, app điền sẵn, người dùng xem lại và lưu. |
| Kích hoạt | Bấm "+ Thêm chuyến bay". |
| Tiền điều kiện | Đã xong UC-01. |
| Hậu điều kiện | Thành công: có thêm một dòng `flights`; bản đồ và số liệu cập nhật. Thất bại: không có dòng mới. |
| Ưu tiên, tần suất | Cao; mỗi chuyến bay |
| Quy tắc | BR-01 đến BR-07, BR-15 |

Luồng chính:

1. Hệ thống mở drawer ở bước 1 (M04).
2. Người dùng nhập số hiệu và ngày bay, bấm Tra cứu.
3. Hệ thống chuẩn hoá số hiệu (BR-02) và tra theo BR-04.
4. Hệ thống tìm thấy một chặng, mở bước 2 (M05) với I-FOUND và các ô được điền sẵn có dấu.
5. Người dùng xem lại, sửa hoặc thêm ghế, hạng ghế, ghi chú.
6. Người dùng bấm Lưu.
7. Hệ thống kiểm tra BR-01, tính km và thời gian, lưu, đóng drawer, hiện I-SAVED.

Luồng thay thế:

- U02.1 Nhiều chặng ở bước 4: hệ thống hiện I-MULTI và danh sách chặng; người dùng chọn một (quay lại bước 4).
- U02.2 Kết quả từ adsbdb: bước 2 hiện I-ADSBDB, ô giờ để trống.
- U02.3 Không tìm thấy: bước 2 hiện I-NOTFOUND, người dùng nhập tay như UC-03.
- U02.4 Trùng số hiệu và ngày ở bước 7: hệ thống hiện M09; Huỷ về bước 5, Vẫn lưu thì lưu.
- U02.5 Người dùng bấm Quay lại ở bước 5: về bước 2 với số hiệu và ngày cũ.

Ngoại lệ:

- U02.E1 Số hiệu sai: E-FN ở bước 3, không gọi nguồn.
- U02.E2 Nguồn lỗi hoặc timeout: bước 2 hiện I-UNAVAILABLE, người dùng nhập tay.
- U02.E3 Lỗi validate ở bước 7: ô sai được đánh dấu, dữ liệu giữ nguyên.

#### UC-03 Thêm chuyến bay thủ công

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng nhập mọi thông tin mà không tra cứu. |
| Kích hoạt | Bấm "Bỏ qua, nhập tay" ở bước 1, hoặc tra cứu không ra. |
| Tiền điều kiện | Đã xong UC-01. |
| Hậu điều kiện | Thành công: thêm một dòng với `lookup_source = manual`. |
| Ưu tiên, tần suất | Cao; khi tra cứu không dùng được |
| Quy tắc | BR-01, BR-06, BR-07, BR-09, BR-15 |

Luồng chính:

1. Hệ thống mở bước 2 trống, mang số hiệu và ngày đã nhập (nếu có).
2. Người dùng gõ vào ô Từ; hệ thống gợi ý sân bay (BR-09); người dùng chọn. Làm tương tự với ô Đến.
3. Hệ thống hiện km và thời gian ước lượng.
4. Người dùng nhập giờ đi, giờ đến; hệ thống cập nhật thời gian bay theo BR-07.
5. Người dùng chọn loại máy bay và các ô còn lại, bấm Lưu.
6. Hệ thống lưu và hiện I-SAVED.

Luồng thay thế:

- U03.1 Không nhập giờ: lưu với thời gian `estimated`, hiển thị có `~`.
- U03.2 Người dùng gõ thời gian tay: lưu với `manual`.
- U03.3 Mã máy bay ngoài danh sách: vẫn lưu nếu đúng BR-01.

Ngoại lệ:

- U03.E1 Lỗi validate: như U02.E3.

#### UC-04 Sửa chuyến bay

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng sửa một chuyến đã lưu. |
| Kích hoạt | Bấm một dòng ở trang Chuyến bay hoặc ở Chuyến gần đây. |
| Tiền điều kiện | Có ít nhất một chuyến. |
| Hậu điều kiện | Thành công: dòng được cập nhật, km và thời gian tính lại, `created_at` giữ nguyên. |
| Ưu tiên, tần suất | Trung bình |
| Quy tắc | BR-01, BR-06, BR-07 |

Luồng chính:

1. Hệ thống mở drawer ở bước 2 với dữ liệu đã lưu.
2. Người dùng sửa và bấm Lưu.
3. Hệ thống kiểm tra, tính lại, lưu, hiện I-UPDATED.

Ngoại lệ:

- U04.E1 Chuyến đã bị xoá ở tab khác: E-NOTFOUND, drawer đóng, danh sách tải lại.
- U04.E2 Lỗi validate: như U02.E3.

#### UC-05 Xoá chuyến bay

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng xoá hẳn một chuyến. |
| Kích hoạt | Bấm Xoá trong form sửa. |
| Tiền điều kiện | Đang ở UC-04. |
| Hậu điều kiện | Thành công: dòng bị xoá, số liệu cập nhật. Huỷ: không đổi gì. |
| Ưu tiên, tần suất | Thấp |
| Quy tắc | SR-F-22 |

Luồng chính:

1. Hệ thống hiện M08 với D-DELETE.
2. Người dùng bấm Xoá.
3. Hệ thống xoá dòng, đóng drawer, hiện I-DELETED.

Luồng thay thế:

- U05.1 Người dùng bấm Huỷ: đóng M08, quay lại form sửa.

Ngoại lệ:

- U05.E1 Chuyến đã bị xoá trước đó: E-NOTFOUND, danh sách tải lại.

#### UC-06 Xem và tìm danh sách chuyến bay

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng xem mọi chuyến, tìm, lọc và sắp xếp. |
| Kích hoạt | Bấm Chuyến bay trên thanh điều hướng, "Xem tất cả" ở Tổng quan, hoặc bấm một đường bay. |
| Tiền điều kiện | Đã xong UC-01. |
| Hậu điều kiện | Danh sách hiện đúng bộ lọc; không đổi dữ liệu. |
| Ưu tiên, tần suất | Cao; thường xuyên |
| Quy tắc | BR-11, BR-13 |

Luồng chính:

1. Hệ thống hiện 50 chuyến đầu, mới nhất trước.
2. Người dùng gõ vào ô tìm; sau 250 ms hệ thống lọc theo SR-F-26.
3. Người dùng chọn năm hoặc loại máy bay; hệ thống lọc thêm.
4. Người dùng bấm tiêu đề cột để đổi sắp xếp.
5. Người dùng cuộn tới cuối; hệ thống tải 50 dòng tiếp.

Luồng thay thế:

- U06.1 Đến từ bản đồ: danh sách đã lọc theo tuyến, có chip tuyến với nút ✕ để bỏ lọc.
- U06.2 Không có kết quả: hiện N-NOMATCH.
- U06.3 Bấm một dòng: chuyển sang UC-04.

#### UC-07 Xem bản đồ chuyến bay

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng xem sân bay và tuyến đã bay trên bản đồ thế giới. |
| Kích hoạt | Mở Tổng quan. |
| Tiền điều kiện | Đã xong UC-01; trình duyệt có mạng để tải ảnh nền. |
| Hậu điều kiện | Bản đồ hiện đủ chấm và đường của bộ lọc năm hiện tại. |
| Ưu tiên, tần suất | Cao; mỗi lần mở app |
| Quy tắc | BR-10 |

Luồng chính:

1. Hệ thống gọi `/api/stats`, vẽ chấm và đường bay, zoom vừa khít.
2. Người dùng di chuột lên chấm hoặc đường; hệ thống hiện tooltip.
3. Người dùng kéo, zoom bản đồ.
4. Người dùng bấm một đường bay; hệ thống mở UC-06 đã lọc tuyến.

Luồng thay thế:

- U07.1 Chưa có chuyến: bản đồ cả thế giới và N-EMPTY.

Ngoại lệ:

- U07.E1 Không tải được ảnh nền: chấm và đường vẫn vẽ trên nền trơn; số liệu không bị ảnh hưởng.

#### UC-08 Xem số liệu tổng quan và so sánh

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng xem tổng số chuyến, km, giờ, sân bay, quốc gia và so sánh với trái đất, mặt trăng. |
| Kích hoạt | Mở Tổng quan. |
| Tiền điều kiện | Đã xong UC-01. |
| Hậu điều kiện | Các thẻ hiện số đúng BR-13. |
| Ưu tiên, tần suất | Cao; mỗi lần mở app |
| Quy tắc | BR-12, BR-13 |

Luồng chính:

1. Hệ thống hiện 4 thẻ số, thẻ trái đất, thẻ mặt trăng, top 5 loại máy bay và 5 chuyến gần đây.
2. Người dùng bấm "Xem tất cả" ở loại máy bay: hệ thống mở UC-09.

#### UC-09 Xem thống kê chi tiết

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng xem xếp hạng theo loại máy bay, hãng, sân bay, tuyến, năm và các kỷ lục. |
| Kích hoạt | Bấm Thống kê. |
| Tiền điều kiện | Đã xong UC-01. |
| Hậu điều kiện | Không đổi dữ liệu. |
| Ưu tiên, tần suất | Trung bình |
| Quy tắc | BR-13 |

Luồng chính:

1. Hệ thống hiện 6 thẻ của M06.
2. Người dùng bật "gộp theo họ": hệ thống đổi thẻ loại máy bay sang `by_family`.
3. Người dùng đổi biểu đồ theo năm giữa Chuyến và Km.
4. Người dùng bấm chuyến dài nhất hoặc ngắn nhất: hệ thống mở UC-04 cho chuyến đó.

#### UC-10 Lọc theo năm

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng xem bản đồ và số liệu của một năm. |
| Kích hoạt | Chọn một năm ở YearFilter trên Tổng quan hoặc Thống kê. |
| Tiền điều kiện | Có ít nhất một chuyến. |
| Hậu điều kiện | URL có `?year=`; bộ lọc giữ khi tải lại và khi đổi giữa Tổng quan và Thống kê. |
| Ưu tiên, tần suất | Trung bình |
| Quy tắc | SR-F-41 |

Luồng chính:

1. Người dùng chọn một năm.
2. Hệ thống ghi `?year=` lên URL, gọi lại `/api/stats?year=`, vẽ lại bản đồ và số.
3. Người dùng chọn "Tất cả": hệ thống bỏ `?year=` và hiện lại toàn bộ.

Luồng thay thế:

- U10.1 URL có năm không có chuyến: mọi số bằng 0 và N-EMPTY-YEAR.

#### UC-11 Xuất dữ liệu

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng tải toàn bộ chuyến bay ra file JSON hoặc CSV. |
| Kích hoạt | Bấm Xuất JSON hoặc Xuất CSV ở Cài đặt. |
| Tiền điều kiện | Đã xong UC-01. |
| Hậu điều kiện | Trình duyệt tải về một file; dữ liệu không đổi. |
| Ưu tiên, tần suất | Trung bình; khi sao lưu |
| Quy tắc | SR-F-43, SR-F-44, SR-NF-08 |

Luồng chính:

1. Người dùng bấm Xuất JSON.
2. Hệ thống tạo file theo Bảng 14 và trình duyệt tải về `flightlog-YYYYMMDD.json`.

Luồng thay thế:

- U11.1 Xuất CSV: như trên, file `.csv` có BOM.
- U11.2 Chưa có chuyến: file vẫn được tạo với danh sách rỗng.

#### UC-12 Nhập dữ liệu

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng thêm nhiều chuyến từ một file JSON hoặc CSV. |
| Kích hoạt | Bấm Nhập file ở Cài đặt. |
| Tiền điều kiện | Đã xong UC-01; có file cùng dạng với file xuất. |
| Hậu điều kiện | Thành công: các dòng hợp lệ, không trùng được thêm trong một lần. Thất bại: không thêm dòng nào. |
| Ưu tiên, tần suất | Thấp; khi chuyển máy hoặc khôi phục |
| Quy tắc | BR-01, BR-14, SR-F-45, SR-F-46 |

Luồng chính:

1. Người dùng chọn file.
2. Hệ thống kiểm tra loại và kích thước file.
3. Hệ thống kiểm tra từng dòng, lọc trùng theo §4.7.7, ghi các dòng hợp lệ trong một transaction.
4. Hệ thống hiện I-IMPORT và danh sách dòng lỗi.

Ngoại lệ:

- U12.E1 Sai loại file: E-FILE-TYPE.
- U12.E2 File quá lớn: E-FILE-SIZE.
- U12.E3 Thiếu cột bắt buộc: E-FILE-FORMAT, không thêm dòng nào.
- U12.E4 Lỗi khi ghi: không dòng nào được lưu, hiện E-SERVER.

#### UC-13 Đổi đơn vị quãng đường

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng chọn hiển thị km hoặc mile. |
| Kích hoạt | Bấm km hoặc mile ở Cài đặt. |
| Tiền điều kiện | Đã xong UC-01. |
| Hậu điều kiện | `settings.unit` đổi; mọi trang hiển thị theo đơn vị mới; `distance_km` không đổi. |
| Ưu tiên, tần suất | Thấp |
| Quy tắc | BR-12, SR-F-47 |

Luồng chính:

1. Người dùng bấm mile.
2. Hệ thống lưu `unit = mi` và hiển thị mọi quãng đường bằng km chia 1,609344.

#### UC-14 Xem trạng thái nguồn tra cứu

| Mục | Nội dung |
| --- | --- |
| Tác nhân | Người dùng |
| Mô tả | Người dùng biết nguồn nào đang dùng được và cách bật AeroDataBox. |
| Kích hoạt | Mở Cài đặt. |
| Tiền điều kiện | Đã xong UC-01. |
| Hậu điều kiện | Không đổi gì. |
| Ưu tiên, tần suất | Thấp |
| Quy tắc | SR-F-14, SR-F-48 |

Luồng chính:

1. Hệ thống gọi `/api/lookup/status` và hiện hai dòng trạng thái.
2. Nếu chưa có key, hệ thống hiện I-KEY-MISSING.
3. Người dùng thêm key vào `.env.local`, chạy lại `npm run dev`, mở lại Cài đặt; hệ thống hiện "đã có key".

## Phụ lục E. Prompt gửi kèm cho AI code

Dán đoạn này lên trên cùng, rồi dán toàn bộ tài liệu (hoặc đính kèm file Word xuất từ doc này) bên dưới.

```text
Build app Flight Log đúng theo tài liệu SRS bên dưới, trong thư mục flight-log mới.

Quy tắc:
- Làm theo 7 gói việc ở §6.2, đúng thứ tự. Xong mỗi gói chạy npm run build, npm run lint, npm test.
- Dùng đúng công nghệ và cấu trúc thư mục ở §3.7, đúng bảng và field ở §4.5, đúng API ở §4.8.
- Mọi quy tắc BR-01 đến BR-15 và thuật toán §4.7 nằm trong lib/rules, có unit test.
- Mọi câu chữ trên giao diện lấy đúng từ Bảng 29, đặt trong lib/messages.ts.
- Giao diện theo wireframe §4.9.2 và design system §4.9.4.
- Với adsbdb và AeroDataBox: gọi thử thật, đọc JSON thật, rồi mới viết hàm map. Không đoán tên field. Lưu response thật làm fixture theo Bảng 32.
- App phải chạy đủ chức năng khi không có AERODATABOX_API_KEY.
- Không thêm tính năng ngoài §1.1.2. Không thêm đăng nhập.
- Chỗ nào tài liệu chưa nói, chọn cách đơn giản nhất và ghi lại trong README mục "Quyết định ngoài SRS".

Xong thì:
- Chạy npm run seed:demo và so số liệu với Bảng 31.
- Chạy các test case ở §5.3 tự động được, báo test nào đạt, test nào chưa.
- Viết README: cách cài, cách lấy key AeroDataBox, cách sao lưu data/flightlog.db, cảnh báo khi dùng HOST=0.0.0.0.
- In ra đúng các lệnh để chạy app.
```

## Nguồn

- [OurAirports open data](https://ourairports.com/data/) và [ourairports-data trên GitHub](https://github.com/davidmegginson/ourairports-data): file `airports.csv`; toạ độ dùng cho số liệu kiểm thử tải ngày 16/11/2026.
- [adsbdb](https://adsbdb.com) và [mã nguồn adsbdb](https://github.com/mrjackwills/adsbdb): endpoint `airline`, `callsign`, `aircraft`, phản hồi 404, điều khoản dữ liệu tuyến bay.
- [AeroDataBox trên RapidAPI](https://rapidapi.com/aedbx-aedbx/api/aerodatabox): đăng ký key, xem quota hiện tại.
- [Tài liệu AirTrail về AeroDataBox](https://airtrail.pages.dev/docs/integrations/aerodatabox): cách kết hợp adsbdb và AeroDataBox, gọi qua server để ẩn key.

Thông tin API lấy từ tài liệu public, chưa gọi thử từng endpoint; vì vậy §2.3.2 và Phụ lục E yêu cầu người build đọc response thật trước khi viết hàm map.
