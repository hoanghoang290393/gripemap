# CG1 — Rà bảo mật / thanh toán (28/11/2026)

## Làm gì
- Đọc docs/js/{config,license,apple,app}.js, build/build.mjs, docs/_headers, wrangler.jsonc, privacy.html, 135 trang docs/apps.
- Quét toàn bộ lịch sử git tìm khoá bí mật (polar_oat/pat, sk_live, token, api_key).
- Thử thật license.js trong Node (localStorage giả) + npm test (28/28 e2e trên gói docs).

## Thấy gì
1. NẶNG (đã giảm, chưa hết) — Lách Pro bằng 1 dòng trong Console:
   `localStorage.setItem("gripemap.license",JSON.stringify({ok:true,checkedAt:Date.now()+1e12}))` → tải lại trang là Pro vĩnh viễn
   (checkedAt ở tương lai nên revalidate() không bao giờ gọi Polar). Đã tái hiện: before=false, after=true.
2. VỪA — Xuất CSV không chặn công thức: đánh giá bắt đầu bằng `=`/`+`/`-`/`@` chạy như công thức khi mở bằng Excel/Sheets.
3. Không lộ khoá: config.js chỉ có org_id, benefit_id, link checkout công khai (đúng kiểu Polar customer-portal, không cần khoá bí mật). Git sạch.
4. Không XSS: app.js chỉ dựng DOM bằng text node (không dùng `html:`), build.mjs escape mọi chữ của đánh giá, JSON-LD thay `<`. Không có script bên thứ ba/analytics.
5. Dữ liệu gửi ra ngoài: chỉ itunes.apple.com (tra cứu/đánh giá công khai) và api.polar.sh (khoá giấy phép + nhãn "browser <platform>"). Khớp privacy.html. Trang tĩnh không đòi quyền gì; tên người viết đánh giá không hiện trên trang tĩnh (chỉ có trong CSV/JSON Pro — dữ liệu công khai của Apple).

## Sửa gì (chưa commit, để phiên chủ commit)
- docs/js/license.js: isPro() đòi có key + activationId và checkedAt không ở tương lai; revalidate() xoá bản ghi thiếu key/activationId hoặc giờ tương lai; Polar trả 422 cũng xoá.
  Kiểm: bản giả mạo trên → false; bản thật vừa kích hoạt → true; bản thật 8 ngày → gọi validate 1 lần, vẫn true.
- docs/js/app.js (CSV): ô bắt đầu bằng = + - @ tab CR được thêm `'` phía trước. `'=HYPERLINK(...)` đã kiểm.
- npm test sau sửa: 28/28 đạt.

## Còn gì (phiên chủ quyết)
- Giới hạn Pro vẫn nằm hết trong trình duyệt → người rành vẫn giả được bản ghi có key/activationId bịa (tồn tại tới lần kiểm lại sau 7 ngày, rồi tự giả lại).
  Chặn thật cần máy chủ (vd Worker riêng của gripemap kiểm Polar rồi mới trả dữ liệu). Dữ liệu là đánh giá công khai của Apple nên rủi ro doanh thu thấp → đề xuất chấp nhận.
- DNS: gripemap.macappkit.com KHÔNG phân giải (curl rc=6, dig rỗng) lúc 28/11; trang đang chạy ở hoanghoang290393.github.io/gripemap (server GitHub.com). Mọi canonical/sitemap trỏ tên miền riêng → cần sửa DNS trước khi tính lập chỉ mục.
- docs/_headers (nosniff, Referrer-Policy) là tệp kiểu Cloudflare, GitHub Pages bỏ qua → hiện không có header bảo mật. Nếu chuyển Cloudflare (wrangler.jsonc) thì có hiệu lực; khi đó cập nhật dòng "Hosting: GitHub Pages" trong privacy.html.
- Không có CSP; nếu thêm, dùng <meta http-equiv> với connect-src itunes.apple.com api.polar.sh.
