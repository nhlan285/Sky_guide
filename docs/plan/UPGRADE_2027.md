# Nâng cấp lớn 2027: dữ liệu sống, sân khấu mùa, tủ đồ ảnh thật, âm thanh

Ngày lập: 2027-01-01. Nhánh: `feature/season-stage`. Chủ repo đã chốt 6 quyết định ở mục 2 và cho phép làm liền tới production.

## 1. Mục tiêu

| Vấn đề chủ repo nêu | Kết quả cần đạt |
|---|---|
| Item và ảnh phải tự đồng bộ | Mỗi ngày máy tự lấy bản mới, kiểm tra, rồi lên trang. Có dấu hiệu lạ thì dừng và báo |
| Kho lưu trữ đủ lớn | R2 là kho chính, Oracle Cloud là kho thứ hai. Không bao giờ tự vượt mức miễn phí |
| Khó tìm item theo tên, khó nhớ tên spirit | Chọn mùa, thấy ảnh spirit, thấy món đồ. Trang item và tủ đồ dùng cùng cách chọn |
| Honk và nhạc cụ đúng danh sách game, tự cập nhật | 12 honk và 32 nhạc cụ từ cùng nguồn dữ liệu, nghe và chơi được |
| Tủ đồ như tranh trẻ con | Mặc thử bằng ảnh thật của từng món, đổi từng món độc lập |

Không làm trong đợt này: mô hình 3D, âm thanh hoặc mô hình trích từ file game, tự lưu video, tài khoản người dùng.

## 2. Quyết định của chủ repo (2027-01-01)

1. Tủ đồ: ghép ảnh thật, có mặt trước và mặt sau, không xoay 360°.
2. Xem theo mùa: "Sân khấu mùa". Trang item và bộ chọn đồ dùng lại khay món đồ của nó.
3. Âm thanh: tự tạo cho mọi nhạc cụ và honk, kèm thư xin phép TGC do chủ repo gửi.
4. Tự cập nhật: lên thẳng trang khi qua kiểm tra, kể cả ảnh mới từ Wiki dù quyền vẫn là `unknown`. Có dấu hiệu lạ thì dừng.
5. Lưu trữ: Cloudflare R2 (10 GB) và Oracle Cloud (20 GB).
6. Quyền trong đợt này: push, PR, merge `develop` và `main`, trình duyệt trong app, khóa R2 trên máy, subagent.

## 3. Kiến trúc

```text
npm skygame-data (K17, MIT, có checksum)      Sky Wiki (K01, ảnh)
          │                                         │
          ▼                                         ▼
   scripts/live/sync.mjs ── chuẩn hóa ── chốt chặn ── tải ảnh, cắt món đồ
          │                                         │
          ▼                                         ▼
   data/live/*.json (trong Git)              R2, rồi Oracle khi R2 đầy
          │                                         │
          └──────────────► trang web ◄──────────────┘
```

- **Các bản dữ liệu khóa cũ (`data/public/*`) giữ nguyên.** Chúng vẫn nuôi trang chi tiết item, cây spirit và lưu trữ. Dữ liệu sống là lớp mới, nối với bản cũ bằng `legacy`.
- **`data/live/catalog.json`**: mùa, vùng đất, sự kiện, spirit, món đồ, giá. Món đồ có `id` số của nguồn, ổn định và ngắn nên dùng được trong liên kết.
- **`data/live/media.json`**: tên file Wiki → mã ảnh trong kho. Chỉ có mặt khi ảnh đã thật sự nằm trong kho.
- **`data/live/wear.json`**: mỗi món mặc được → các lớp ảnh đã cắt và vị trí neo.
- Ảnh không bao giờ nằm trong Git.

### Cắt món đồ khỏi ma-nơ-canh

Ảnh Wiki chụp cùng một ma-nơ-canh. Hai mắt và cằm cho biết vị trí, tỉ lệ và hướng quay đầu. Trung vị của các ảnh cùng hướng chính là ma-nơ-canh trống. Điểm ảnh nào khớp ma-nơ-canh trống thì bỏ, phần còn lại là món đồ. Món nào không cắt được một cách chắc chắn thì không đưa vào tủ đồ và được liệt kê trong báo cáo.

### Chốt chặn khi tự cập nhật

Dừng, không đổi gì trên trang, mở issue `data-sync` khi: checksum sai; mất quá 5 món hoặc 1 spirit; hơn 40 giá cũ bị đổi trong một lần; có tham chiếu hỏng; ảnh từ máy chủ lạ; lint, typecheck, test hoặc build hỏng; kho tới 9 GB mà chưa có kho thứ hai.

## 4. Các phần việc

| Phần | Nội dung | File chính | Xong khi |
|---|---|---|---|
| A. Dữ liệu sống | Chuẩn hóa K17, nối ID cũ, chốt chặn | `scripts/live/`, `src/data/live/` | Chạy lại ra đúng file cũ; test chốt chặn đạt |
| B. Ảnh và kho | Tải, xử lý, đưa lên R2 hoặc Oracle, đọc dự phòng | `scripts/live/store.mjs`, `api/asset/` | Ảnh mới hiện trên trang |
| C. Lịch hằng ngày | GitHub Actions, báo issue khi dừng | `.github/workflows/data-sync.yml` | Một lần chạy thật thành công |
| D. Sân khấu mùa | `/seasons`, `/spirits`, khay món đồ ở `/items` | `src/features/stage/` | Dùng tốt ở 375, 768 và 1280 px |
| E. Tủ đồ | Cắt ảnh, ghép trước và sau, tổng giá, giữ outfit cũ | `scripts/live/cutout.mjs`, `src/features/closet/` | Mỗi món đổi độc lập |
| F. Âm thanh | 32 nhạc cụ, 12 honk, trang nhạc | `src/features/music/` | Chơi được mọi món trong danh sách |
| G. Thư TGC | Xin dùng âm nhạc cụ, honk, mô hình | `docs/TGC_FOLLOW_UP.md` | Chủ repo gửi được ngay |

### Kết quả đo ngày 2027-01-01

- Dữ liệu sống: 1.452 món, 279 spirit, 69 mùa và nơi chốn. Chạy lại không đổi file nào, mất khoảng 15 giây.
- Kho R2: 1,76 GB trên mức dừng 9 GB.
- Tủ đồ: 770 trong 878 món mặc được đã cắt thành công. Còn lại 46 món máy không cắt được và 59 món bị bỏ vì xem bằng mắt thấy xấu (danh sách `missed` và `skip` trong `wear.json`); chúng hiện bên cạnh nhân vật.
- Âm thanh: cao độ đúng, nhưng chưa có ai nghe và so với game.

### Đổi luật cắt ảnh

Sửa luật trong `cutout.mjs` thì tăng `recipe` ở `wear.mjs`, lần đồng bộ sau sẽ cắt lại mọi món (khoảng 5 phút). `plates.mjs` chỉ chạy tay khi cần dựng lại ma-nơ-canh trống.

## 5. Rủi ro

- Quyền ảnh vẫn `unknown` theo Q24. Có thể thu hồi từng ảnh bằng cách xóa khỏi kho.
- Nguồn K17 do một nhóm người hâm mộ giữ. Nếu họ dừng, trang vẫn chạy với bản cuối cùng.
- Oracle cho 50.000 lượt gọi mỗi tháng. Vì vậy chỉ đọc từ đó khi R2 không có ảnh, và CDN giữ ảnh 30 ngày.
- Khóa R2 phải do chủ repo đưa vào GitHub Secrets. Chưa có khóa thì lịch hằng ngày vẫn cập nhật chữ và giá, còn ảnh mới chờ.
