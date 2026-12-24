# K06 — Patch notes chính thức

- **Nguồn/link có trong brief:** [Helpshift — Patch notes](https://thatgamecompany.helpshift.com/hc/en/17-sky-children-of-the-light/section/110-patch-notes/). Chưa mở/kiểm chứng trang trong lần scaffold.
- **Dữ liệu:** bài patch notes/tin chính thức để đối chiếu tin leak. Tiêu đề, link bài, ngày, version và tóm tắt là các trường chuẩn hóa đề xuất.
- **Format:** trang web, chưa có HTML mẫu; brief không nêu API/RSS.
- **Truy xuất đề xuất:** biên tập thủ công link bài và tóm tắt trước; chỉ cân nhắc parser HTML sau khi kiểm tra cấu trúc và điều kiện truy xuất. Không mặc định tồn tại RSS/API.
- **Rủi ro/ghi chú nguyên văn:** “Dùng để đối chiếu chéo tin leak”. Brief không cấp quyền sao chép toàn bộ bài.
- **Trạng thái:** đã sẵn sàng dùng làm nguồn chính thức theo brief; chưa xác minh cách tự động hóa.
- **Thiếu:** link bài, thời gian/version, cách phát hiện sửa đổi; thông tin nào đủ chứng cứ để đánh dấu tin cộng đồng được xác nhận.
- **Đầu ra chấp nhận:** tóm tắt kèm link/ngày kiểm tra; không biến “chưa có trong patch notes” thành kết luận sai; ghi nhận bất đồng hoặc chưa xác nhận.
- **Tham chiếu:** [K14](14-discord-editorial.md), [PRD](../docs/PRD.md).

## P1-D06 xác minh — 2026-10-06
Section chính thức đã mở và dẫn tới
[Hotfix34.4](https://thatgamecompany.helpshift.com/hc/en/17-sky-children-of-the-light/faq/1467-hotfix-34-4---august-10-2026---playstation-ios/).
[Evidence](evidence/k06-official-note-2026-10-06.json) ghi title/date/version/link,
publisher, platform và tóm tắt riêng. Ngày2026-08-10 là release date-only,
không suy timezone/update instant. Version giữ `34.4`, không tự thêm0. hay build.
Updated label tương đối51d không được đổi thành timestamp chính xác. Notice
delay cũ bị gạch; nội dung hiện hành nói cả PlayStation/iOS đã có bản vá.
Phạm vi: lỗi startup sau34.3; không gọi article này newest hiện tại hoặc chứng
minh mọi leak. RSS/API/revision ổn định chưa thấy; manual link/article review là
fallback, không tạo scraper/full article copy. Source verification DONE, feed OPEN.

## Manual monthly schedule capability — 2026-10-09
Official thatskygame.com October monthly news page verified; bounded evidence in
[monthly schedule review](evidence/k06-monthly-schedule-2026-10-09.json), raw124094B
HTTP200 HTML/checksum on E:/SkyGuideAssets/research/event-manual-2026-10-09.
K06 now includes this official editorial child URL, distinguished by provenance
record key/URL; no source enum/DB migration. Existing Helpshift-only article input
contract remains restricted. This extension follows the approved Event Service
official-source hierarchy; it does not reclassify community sources as official.
Manual factual projection only: three date ranges/two explicitly timed starts.
Pacific dates retained, no invented midnight/end duration. IANA LA offset checks;
no recurring rule/clock/API/quota/validity inferred. Site All Rights Reserved:
own factual summary/names/dates only; no full article/images/audio/video mirrored.
Canonical crosswalk/import and live service still OPEN. The monthly article does
not identify the voted TS; old K03 upcoming identity is not official confirmation.

## Bản tin tháng 11 và 12 — 2026-12-24

Hai bài "This Month in Sky" được đọc và chép tay ngày tháng vào `src/data/events/official-editions.json`. Chứng cứ và hash: [k06-monthly-editions-2026-12-24.json](evidence/k06-monthly-editions-2026-12-24.json).

- Bài chỉ nêu ngày của các đợt Traveling Spirit, **không nêu tên spirit**. Trang hiển thị nhãn “Ngày chính thức” cho các đợt này; tên spirit đến từ K15.
- Đợt 31/12/2026 – 03/01/2027 chưa có tên trong nguồn đã đọc.
- Bài tháng 12 nói pháo hoa chạy mỗi giờ đến 4:00 sáng PST ngày 1/1. K15 ghi chú suất cuối này các năm trước không diễn ra.
- Chưa tìm thấy bài tháng 1/2027 khi kiểm tra ngày 2026-12-24. Khi có, thêm một edition mới vào file JSON và chạy test.
