# KIỂM CHỨNG: Gripemap web
Loại: web
Gói: docs

## Chức năng
- CN1 (chính): nhập tên app → báo cáo chủ đề bị chê kèm trích dẫn (miễn phí 1 nước)
- CN2: trang SEO "app X bị chê gì" cho app top chart + mục lục /apps/
- CN3: mua Pro $19 (link Polar) + nhập khoá

## Bảng
| Mã | Chức năng | Nơi thử | Cách thử → thấy gì ở đích | Kết quả | Bằng chứng | Ghi chú |
|---|---|---|---|---|---|---|
| D01 | CN1 | https://hoanghoang290393.github.io/gripemap/ (Chrome máy tính 1280) | gõ "Duolingo", chọn gợi ý, chạy → thấy thẻ chủ đề + trích dẫn | đạt | kiem/bang-chung/D01.png | |
| D02 | CN1 | https://hoanghoang290393.github.io/gripemap/ (WebKit iPhone 390 px) | mở link chia sẻ ?app=&cc=gb → báo cáo tự chạy, không tràn | đạt | kiem/bang-chung/D02.png | |
| D03 | CN1 | https://hoanghoang290393.github.io/gripemap/ (Safari/WebKit máy tính 1440) | gõ "Spotify", chạy → thấy thẻ chủ đề | đạt | kiem/bang-chung/D03.png | đổi: gripemap.macappkit.com chỉ có sau phát hành; tên miền mới được kiểm bằng lệnh --sau-phat-hanh, nơi thay = trình duyệt khác D01/D02 |
| D04 | CN2 | https://hoanghoang290393.github.io/gripemap/apps/ | mở mục lục → bấm 1 app → trang có chủ đề + trích dẫn | đạt | kiem/bang-chung/D04.png | |
| D05 | CN3 | https://buy.polar.sh/polar_cl_3VGiMUybPFHaQdVybIRZjdWTqXgnf3X1hLXeP2hpJuR | trang thanh toán hiện "Gripemap Pro" $19 | đạt | kiem/bang-chung/D05.png | |
| D06 | CN3 | https://hoanghoang290393.github.io/gripemap/ | bấm "Enter key", nhập khoá sai → báo "wasn't recognised" (Polar thật trả 404) | đạt | kiem/bang-chung/D06.png | |

## Kiểm máy
- KM01 bài thử | `npm test`
- KM02 liên kết không gãy | `node kiem/lien-ket.mjs`
- KM03 lề ≥ 16 px, chữ không cắt 320/390/768/1280, Sáng và Tối | `node kiem/giao-dien.mjs`
- KM04 tốc độ: trang chính ≤ 2,5 s | `node kiem/toc-do.mjs`
