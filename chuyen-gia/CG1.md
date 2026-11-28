# CG1 — Rà bảo mật thanh toán (Gripemap web), 28/11/2026

## Đã làm
- Đọc docs/js/{license,app,apple,config}.js, _headers, trang tĩnh; quét khoá/bí mật toàn docs, lib, tools, wrangler.
- Thử thật bằng http.server + Playwright (đã tắt máy chủ, xoá tệp tạm).

## Thấy gì
- Không lộ khoá bí mật: chỉ có org ID, benefit ID, link checkout Polar (công khai theo thiết kế). Không có token/OAT.
- Dữ liệu ra ngoài: chỉ itunes.apple.com (tìm app/đánh giá) và api.polar.sh (khoá). Thử thật: lúc tải trang chỉ gọi localhost. Không phân tích/analytics bên thứ ba. Khoá giấy phép chỉ gửi Polar.
- XSS: chữ đánh giá/tên app dựng bằng text node (h() nối chuỗi), không innerHTML; đường "html" trong h() không được dùng. Trang apps/*.html chỉ có 1 thẻ script (JSON-LD). Ổn.
- Lách Pro (mức THẤP, chấp nhận theo thiết kế site tĩnh): đặt localStorage "gripemap.license" = {ok:true,checkedAt:9e15,...} rồi tải lại -> isPro()=true, nút "Pro ✓" (đã tái hiện). checkedAt lớn khiến revalidate() không bao giờ kiểm lại. Ngoài ra mọi giới hạn miễn phí (25 đánh giá, 1 nước, xuất CSV) chỉ ở phía trình duyệt, F12 là qua được.
- Cổng Polar: kiểm benefit_id + status khi kích hoạt, giới hạn 3 máy do Polar giữ. Hợp lý.

## Sửa gì
- Không sửa mã (theo yêu cầu). Đề xuất nhỏ, tuỳ chọn:
  1. isPro()/revalidate(): coi checkedAt > Date.now() là không hợp lệ (chặn giả mạo ngây thơ; kẻ biết JS vẫn qua được).
  2. Thêm Content-Security-Policy vào docs/_headers (script-src 'self'; connect-src itunes.apple.com api.polar.sh; img-src mzstatic) làm lớp phòng thủ.
  3. validate chưa kiểm benefit_id (activate đã kiểm) — thêm cho đồng bộ.

## Còn gì
- Không có lỗi nặng. Không thể chống người sửa localStorage khi không có máy chủ; mất ~$19 mỗi người lách, rủi ro doanh thu thấp.
