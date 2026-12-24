# K14 — Discord: tin leak biên tập thủ công

Nguồn này có trong **mục 2.2 và 8**, ngoài bảng mục 3 của [brief](../docs/PROJECT_BRIEF.md).

- **Nguồn/link:** Discord; chưa có server/channel/message URL hay người cung cấp.
- **Dữ liệu/format:** tin dạng text/link do biên tập viên đưa vào hàng đợi; không có API hoặc bot ingestion được xác định.
- **Truy xuất đề xuất:** nhập thủ công tối thiểu nội dung cần thiết và link có thể dẫn; lưu provenance nội bộ; đối chiếu K06. Không tự thu thập kênh riêng hoặc auto-publish.
- **Ràng buộc nguyên văn:** “có lớp duyệt thủ công, không auto-publish”. Ai duyệt/quy trình/tool là câu hỏi chưa quyết định.
- **Trạng thái:** cần placeholder quy trình và chưa có nguồn cụ thể để xuất bản. Brief không cấp quyền dùng lại ảnh/video leak hoặc quyền truy cập server/channel.
- **Đầu ra chấp nhận:** chỉ bản ghi `approved` được đưa vào public build; luôn giữ nhãn leak/unconfirmed nếu chưa có chứng cứ chính thức; bản nháp/rejected không nằm trong bundle/cache; gỡ/correct có dấu vết.
- **Thiếu:** người duyệt, nguồn được phép tham khảo, nội dung cấm, spoiler policy, cách liên kết nguồn mà không lộ nội dung/định danh không cần thiết.
- **Tham chiếu:** [K06](06-official-patch-notes.md), [PRD](../docs/PRD.md), [Legal](../docs/LEGAL_STATUS.md).

## Thu tin có người duyệt — 2026-12-24

Chủ repo yêu cầu lấy lịch, leak và Traveling Spirit từ Discord của game hoặc Instagram. Phần này thay cho câu “không có API hoặc bot ingestion được xác định” ở trên. Hai ràng buộc cũ vẫn giữ: có người duyệt và không auto-publish.

- **Discord:** bot của chủ repo đọc các kênh trong server của chính họ. Kênh thông báo chính thức vào đó bằng tính năng Follow. Server chính thức là guild `575762611111592007`, xác minh qua lời mời công khai `thatskygame` (verified, partnered).
- **Instagram:** Business Discovery của Meta, chỉ đọc bài công khai. Tên `thatskygame` lấy từ liên kết trên Sky Wiki, chưa xác nhận trên trang chính thức.
- **Không làm:** tự động hóa tài khoản Discord cá nhân, scrape, tải ảnh hoặc video leak.
- **Lưu trữ:** tin gốc ở hộp thư riêng ngoài Git. Chỉ bản viết lại đã duyệt vào `src/data/intel/published.json`.
- **Nhãn:** tin cộng đồng luôn là chưa xác nhận; muốn chuyển thành đã xác nhận phải có liên kết chính thức.
- **Người duyệt:** mặc định là chủ repo, giả định đến khi có quyết định khác.
- **Trạng thái:** 9 test với tin giả đạt. Chưa chạy với tài khoản thật. Danh sách đã đăng đang trống.

Cách dùng: [INTEL_RUNBOOK](../docs/INTEL_RUNBOOK.md).
