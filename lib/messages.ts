// SRS §4.10, Bảng 29. Every string the app shows lives here.
// Placeholders in {braces} are filled by msg().
export const MESSAGES = {
  "E-SETUP": "Chưa cài đặt dữ liệu. Chạy npm run setup rồi tải lại trang.",
  "E-FN": "Số hiệu không hợp lệ. Ví dụ đúng: VN253, VJ122, UA1234.",
  "E-VALID": "Kiểm tra lại các ô được đánh dấu.",
  "E-REQUIRED": "Ô này bắt buộc.",
  "E-AIRPORT": "Không có sân bay này trong danh sách.",
  "E-SAME-AIRPORT": "Sân bay đến phải khác sân bay đi.",
  "E-FUTURE": "Chỉ lưu chuyến đã bay. Ngày không được sau hôm nay.",
  "E-DATE": "Ngày không hợp lệ.",
  "E-TIME": "Giờ phải có dạng HH:mm, ví dụ 06:05.",
  "E-DURATION": "Thời gian bay phải từ 1 phút đến 24 giờ. Kiểm tra giờ và ngày hạ cánh.",
  "E-AIRCRAFT": "Mã loại máy bay gồm 2 đến 4 chữ cái hoặc số, ví dụ A321.",
  "E-SEAT": "Ghế có dạng số và chữ, ví dụ 23A.",
  "E-LENGTH": "Tối đa {n} ký tự.",
  "E-DUP": "Đã có chuyến {flight_number} ngày {date}. Vẫn lưu?",
  "E-NOTFOUND": "Không tìm thấy chuyến bay này. Có thể nó đã bị xoá.",
  "E-FILE-TYPE": "Chỉ nhận file .json hoặc .csv.",
  "E-FILE-SIZE": "File quá lớn. Tối đa 5 MB và 10.000 dòng.",
  "E-FILE-FORMAT": "File thiếu cột bắt buộc: {columns}.",
  "E-NET": "Không kết nối được với app. Kiểm tra lệnh npm run dev còn chạy không.",
  "E-SERVER": "Có lỗi không mong muốn. Thử lại; nếu vẫn lỗi, xem log ở terminal.",
  "I-FOUND": "Tìm thấy qua {provider}. Kiểm tra trước khi lưu.",
  "I-ADSBDB": "Tìm thấy tuyến qua adsbdb. Nguồn này không theo ngày, kiểm tra lại sân bay và giờ.",
  "I-NOTFOUND": "Không tìm thấy chuyến này. Nhập tay bên dưới.",
  "I-UNAVAILABLE": "Không tra được lúc này. Nhập tay bên dưới.",
  "I-MULTI": "Số hiệu này có {n} chặng trong ngày. Chọn chặng bạn đã bay.",
  "I-SAVED": "Đã lưu {origin} → {dest}.",
  "I-UPDATED": "Đã cập nhật {origin} → {dest}.",
  "I-DELETED": "Đã xoá chuyến {origin} → {dest}.",
  "I-IMPORT": "Đã thêm {added} chuyến. Bỏ qua {skipped} chuyến trùng. {errors} dòng lỗi.",
  "I-ESTIMATED": "Ước lượng từ quãng đường",
  "I-AUTOFILL": "Điền từ tra cứu",
  "I-KEY-MISSING": "Thêm AERODATABOX_API_KEY vào file .env.local rồi chạy lại npm run dev.",
  "N-EMPTY": "Chưa có chuyến bay nào. Thêm chuyến đầu tiên.",
  "N-EMPTY-YEAR": "Năm {year} chưa có chuyến nào.",
  "N-NOMATCH": "Không có chuyến nào khớp bộ lọc.",
  "N-DISTANCE": "Tính theo đường ngắn nhất giữa hai sân bay.",
  "D-DELETE": "Xoá chuyến {flight_number} {origin} → {dest} ngày {date}? Không hoàn tác được.",
} as const;

export type MessageCode = keyof typeof MESSAGES;

export function msg(code: MessageCode, params: Record<string, string | number> = {}): string {
  return MESSAGES[code].replace(/\{(\w+)\}/g, (_, k: string) =>
    params[k] === undefined ? `{${k}}` : String(params[k]),
  );
}

// Field-level error codes (subset of MessageCode) used in `error.fields`.
export type FieldErrorCode =
  | "E-REQUIRED"
  | "E-AIRPORT"
  | "E-SAME-AIRPORT"
  | "E-FUTURE"
  | "E-DATE"
  | "E-TIME"
  | "E-DURATION"
  | "E-AIRCRAFT"
  | "E-SEAT"
  | "E-LENGTH"
  | "E-FN"
  | "E-VALID";
