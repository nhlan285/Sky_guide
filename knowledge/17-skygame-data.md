# K17 — SkyGame-Data

Nguồn cộng đồng dùng để **đối chiếu** kho lịch sử, không phải nguồn chính thức của TGC. Đã được nêu là ứng viên trong [K16](16-image-price-sources.md); từ 2026-12-24 được dùng thật trong phạm vi hẹp dưới đây.

- **Nguồn:** [Silverfeelin/SkyGame-Data](https://github.com/Silverfeelin/SkyGame-Data), package `skygame-data@1.5.13`, revision `3cb99790b5fcc56b4a620a0d597db35327c3d01f`.
- **File đọc:** `https://unpkg.com/skygame-data@1.5.13/assets/everything.json`, SHA-256 `865a0f78ca3703b4693c70ea8c99b61ab560f96959842cc9c0e208489c7f1cda`. Importer dừng nếu hash khác.
- **Giấy phép:** MIT, Copyright (c) 2025 Silverfeelin. Nguyên văn đi kèm tại `public/licenses/sky-archive-sources.txt`.
- **Phạm vi:** tên và ngày của mùa, sự kiện, lần ghé của Traveling Spirit và nhóm spirit trở lại. Kho lịch sử không lấy ảnh, icon, giá, IAP hay cây spirit.
- **Icon item (2026-12-26):** `pnpm import:icons` đọc thêm trường `icon` và `previewUrl` của từng item để gắn nhãn file Wiki đã có trong kho ảnh. Chỉ dùng tên file; không tải ảnh, không dùng URL của nguồn trên trang. Giấy phép MIT của dữ liệu không áp dụng cho ảnh.
- **Vai trò:** dữ liệu hiển thị lấy từ [K15](15-thatskyapplication.md). K17 chỉ tạo nhãn `match`, `differs` hoặc `absent` và ghi chú khác biệt; không ghi đè K15.

## Kết quả đối chiếu 2026-12-24

| Tập | Khớp | Khác | Không có ở K17 |
|---|---|---|---|
| Mùa (31) | 30 | 1 | 0 |
| Sự kiện (99) | 91 | 2 | 6 |
| Lần ghé (198) | 189 | 8 | 1 |

Ba lần ghé chỉ có ở K17 và chưa được nhập: Provoking Performer (2023-04-13), Saluting Protector (2024-12-09), Playfighting Herbalist (2026-06-18, xếp loại khác K15). Danh sách nằm trong `manifest.json` của kho.

## Giới hạn

- Hai nguồn khớp nhau chưa chắc độc lập hoàn toàn: cả hai do cộng đồng ghi lại và có thể tham khảo cùng một chỗ.
- Các ràng buộc trong Supabase hiện chỉ nhận `K01`–`K15`. Muốn đưa K17 vào database phải có migration riêng.

Chạy lại: `pnpm import:archive`. Muốn nâng phiên bản thì đổi pin và hash trong `scripts/import-archive.mjs`, rồi xem lại phần khác biệt trước khi commit.
