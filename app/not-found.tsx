import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-5 py-16">
      <div className="fl-card">
        <h1 className="fl-title">Không tìm thấy trang</h1>
        <p className="mt-2 text-muted">Đường dẫn này không có trong Flight Log.</p>
        <Link href="/" className="fl-btn fl-btn-primary mt-4">
          Về Tổng quan
        </Link>
      </div>
    </div>
  );
}
