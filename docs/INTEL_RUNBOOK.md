# Thu tin Discord và Instagram, duyệt leak

Áp dụng cho `pnpm intel:collect` và `pnpm intel:review`. Nguồn và ràng buộc: [K14](../knowledge/14-discord-editorial.md), [K06](../knowledge/06-official-patch-notes.md).

Tính đến 2026-12-24, công cụ mới chạy với tin nhắn giả trong `tests/data/skyIntel.test.mjs`. **Chưa có lần chạy nào với Discord hoặc Instagram thật**, vì cần token của chủ repo.

## Luồng tin

```
Discord / Instagram / nhập tay
  → hộp thư riêng (~/.sky-guide/intel, ngoài mọi repo Git)
  → người duyệt viết lại bằng lời của mình
  → src/data/intel/published.json
  → commit, build → trang /leaks và /traveling-spirits
```

- Không có bước tự đăng. `intel:collect` chỉ ghi vào hộp thư riêng.
- Tin nhắn gốc không đi vào repo. Ảnh và video chỉ được đếm, không tải về.
- `src/data/intel/published.json` nằm trong gói công khai. Mọi thứ đã commit vào đó đều đọc được, kể cả sau khi gỡ.

## Thiết lập Discord (chủ repo tự làm)

Bot không vào được server chính thức nếu admin server đó không mời. Cách được phép là theo dõi kênh thông báo từ server của bạn:

1. Tạo một server Discord riêng.
2. Trong server chính thức "Sky: Children of the Light", mở kênh thông báo như `#news`, bấm **Follow** và chọn một kênh trong server của bạn. Chỉ kênh dạng thông báo mới có nút này.
3. Tạo ứng dụng và bot tại Discord Developer Portal, bật **Message Content Intent**. Nếu không bật, nội dung tin sẽ rỗng và công cụ sẽ cảnh báo.
4. Mời bot vào server của bạn với hai quyền: View Channel và Read Message History.
5. Sao chép ID của kênh nhận tin.

Tin chỉ được gắn `discord-official` khi có cờ chuyển tiếp và xuất phát từ server `575762611111592007`. Mọi tin khác là `discord-community`.

Không dùng token của tài khoản cá nhân: Discord cấm tự động hóa tài khoản người dùng.

## Thiết lập Instagram (chủ repo tự làm)

Công cụ dùng Business Discovery của Meta, đọc bài công khai của một tài khoản chuyên nghiệp khác. Cần:

1. Một tài khoản Instagram chuyên nghiệp của bạn, liên kết với một Trang Facebook.
2. Một ứng dụng Meta dùng Instagram API with Facebook Login.
3. Token có `instagram_basic`, `instagram_manage_insights` và `pages_read_engagement`. Xem lại tài liệu của Meta khi tạo, vì tên quyền có thể đổi.

Mặc định công cụ đọc `thatskygame`. Tên này lấy từ liên kết trên Sky Wiki, **chưa xác nhận được trên trang chính thức**. Hãy tự kiểm tra trước khi tin nhãn `instagram-official`.

Không muốn tạo ứng dụng Meta thì bỏ qua phần này và nhập tay bằng `intel:review add`.

## Cấu hình

Tạo `.env.intel.local` ở gốc repo. Git đã bỏ qua file này. Không dán token vào chat, issue hoặc commit.

| Biến | Ý nghĩa |
|---|---|
| `SKY_DISCORD_BOT_TOKEN` | Token của bot |
| `SKY_DISCORD_CHANNEL_IDS` | ID các kênh nhận tin, cách nhau bằng dấu phẩy |
| `SKY_INSTAGRAM_USER_ID` | ID tài khoản Instagram chuyên nghiệp của bạn |
| `SKY_INSTAGRAM_ACCESS_TOKEN` | Token truy cập của Meta |
| `SKY_INSTAGRAM_ACCOUNTS` | Tài khoản cần đọc, mặc định `thatskygame` |
| `SKY_INTEL_DIR` | Nơi đặt hộp thư, mặc định `~/.sky-guide/intel`; bị từ chối nếu nằm trong repo Git |

Thiếu cấu hình của nguồn nào thì nguồn đó được bỏ qua, nguồn còn lại vẫn chạy.

## Lệnh hằng ngày

```
pnpm intel:collect
pnpm intel:review list
pnpm intel:review show <inbox-id>
pnpm intel:review approve <inbox-id> --draft draft.json
pnpm intel:review reject <inbox-id> --note "Trùng tin cũ"
```

Nhập tay một tin thấy trên Instagram:

```
pnpm intel:review add --text "Ghi chú riêng" --origin instagram-official --url https://www.instagram.com/p/<mã>/
```

Mẫu `draft.json`, đặt ngoài repo:

```json
{
  "topic": "traveling-spirit",
  "title": { "vi": "…", "en": "…" },
  "summary": { "vi": "…", "en": "…" },
  "expectedFrom": "2026-12-31",
  "expectedTo": "2027-01-03",
  "spiritIds": ["tsa-spirit-0"]
}
```

- `topic`: `traveling-spirit`, `event`, `season`, `item`, `update` hoặc `other`.
- `expectedFrom` và `expectedTo` là ngày theo lịch Los Angeles, gồm cả ngày cuối. Bỏ trống nếu tin không nêu ngày.
- `spiritIds` lấy từ `data/public/sky-archive-v1-bd29139e92f9/archive.json`. Số trong mẫu chỉ là ví dụ.
- Tin Traveling Spirit có ngày trùng đợt kế tiếp sẽ hiện ngay trên `/traveling-spirits`.

Duyệt xong thì chạy `pnpm test`, commit `src/data/intel/published.json` và phát hành như thường lệ.

## Khi nào được duyệt

- Viết lại bằng lời của mình. Không chép nguyên bài, không đăng ảnh hoặc video leak.
- Không ghi tên, tài khoản hoặc kênh riêng tư của người đưa tin.
- Tin cộng đồng luôn là "Rò rỉ, chưa xác nhận". Nội dung và tiêu đề được che cho đến khi người xem mở.
- Chỉ dùng `confirm` khi có liên kết chính thức. Validator từ chối nếu thiếu.
- Không thấy trong thông báo chính thức chưa phải là bằng chứng tin sai. Chỉ `debunk` khi có căn cứ.

## Sửa, bác bỏ, gỡ

```
pnpm intel:review correct <intel-id> --draft draft.json --note "Sửa ngày"
pnpm intel:review confirm <intel-id> --url https://www.thatskygame.com/news/<bài>/
pnpm intel:review debunk <intel-id> --note "Lý do" --url https://www.thatskygame.com/news/<bài>/
pnpm intel:review remove <intel-id> --note "Lý do"
```

`remove` xóa nội dung khỏi trang và giữ lại dấu vết. Nội dung cũ vẫn còn trong lịch sử Git và trong các bản deploy trước. Nếu phải xóa hẳn, chủ repo cần xử lý lịch sử Git và các bản deploy đó riêng.

Khi bài gốc bị sửa hoặc xóa sau khi duyệt, `intel:review list` hiện lại tin đó để xem xét. Công cụ chỉ biết điều này trong phạm vi các tin được đọc lại ở lần chạy sau.

## Lỗi thường gặp

| Thông báo | Cách xử lý |
|---|---|
| `Nothing to collect` | Chưa có `.env.intel.local` hoặc thiếu biến |
| `HTTP 401 (check the token)` | Tạo lại token, cập nhật `.env.intel.local` |
| `HTTP 403 (the bot cannot read this channel)` | Cấp View Channel và Read Message History |
| `every message is empty` | Bật Message Content Intent |
| `rate limited, try again later` | Chờ rồi chạy lại, không chạy lặp liên tục |
