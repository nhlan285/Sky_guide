# Cập nhật dữ liệu hằng ngày

Máy của GitHub tự lấy dữ liệu mới mỗi ngày, kiểm tra rồi đưa lên trang. Kế hoạch chung nằm ở [UPGRADE_2027.md](UPGRADE_2027.md).

## Cách hoạt động

Lịch chạy lúc 17:37 giờ Việt Nam ([data-sync.yml](../../.github/workflows/data-sync.yml)). GitHub có thể chạy trễ.

1. Tải bản `skygame-data` mới nhất từ npm và kiểm tra checksum.
2. Chuyển thành `data/live/*.json`, rồi so với bản đang dùng.
3. Tải ảnh mới từ Sky Wiki, tạo 3 cỡ, đưa lên R2. R2 hết chỗ thì dùng Oracle. Ảnh gốc được cất ở Oracle.
   Món mặc được thì máy tự cắt khỏi ma-nơ-canh và đưa vào tủ đồ. Món không cắt được hiện bên cạnh nhân vật.
4. Không có gì mới thì dừng ở đây.
5. Chạy lint, typecheck, test và build.
6. Commit riêng `data/live` lên `main` để Vercel phát hành, rồi gộp `main` vào `develop`.

Trang đọc ảnh từ R2. Chỉ khi R2 không có ảnh đó, trang mới hỏi Oracle.

## Khi nào dừng

Trang giữ nguyên dữ liệu cũ nếu gặp một trong các trường hợp sau:

- Checksum sai, thiếu bảng, hoặc có tham chiếu hỏng.
- Mất hơn 5 món, hơn 1 spirit, hoặc bất kỳ mùa hay nơi chốn nào.
- Hơn 40 giá cũ đổi cùng lúc, hoặc hơn 25 món đổi mùa hay nơi chốn.
- Có món mất địa chỉ trang cũ.
- Mọi kho ảnh đã tới mức dừng.
- Khóa của một kho chỉ được điền một phần.
- Lint, typecheck, test hoặc build hỏng.
- `main` có commit mới trong lúc đang chạy. Lần sau sẽ tự thử lại.

Khi đó GitHub có issue **"Cập nhật dữ liệu tự động đã dừng"** (nhãn `data-sync`), ghi lý do và link tới lần chạy. Issue tự đóng khi một lần sau chạy được.

Hai trường hợp không làm dừng:

- Một ảnh tải lỗi: trang dùng tạm không có ảnh đó, hôm sau thử lại.
- `main` không gộp được vào `develop`: dữ liệu vẫn lên trang, `develop` giữ nguyên, issue nhắc gộp tay.

Nếu thay đổi lớn là đúng, ví dụ game đổi giá hàng loạt, hãy xem lại rồi nới số trong `allowed` ở [guard.mjs](../../scripts/live/guard.mjs).

## Chạy bằng tay

Trên GitHub: **Actions** > **Data sync** > **Run workflow**, chọn nhánh `main`. Nút này chỉ có sau khi file lịch đã lên `main`.

Trên máy (chỉ ghi `data/live`, không commit):

```bash
node --env-file=.env.local scripts/live/sync.mjs
```

Không có gì mới thì lệnh chạy khoảng 15 giây và báo "Không có gì mới".

GitHub tắt lịch của repo công khai sau 60 ngày không có hoạt động. Khi đó vào **Actions** > **Data sync** > **Enable workflow**.

## Việc chủ repo làm một lần

Không dán khóa vào chat, issue, commit hay file trong repo. Trên máy, khóa chỉ nằm trong `.env.local`.

### 1. Đưa khóa R2 vào GitHub

Vào repo > **Settings** > **Secrets and variables** > **Actions** > **New repository secret**, tạo đủ 4 tên:

`R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`

Khóa chỉ cần quyền đọc và ghi object trong bucket đang dùng. Chưa có khóa thì chữ và giá vẫn cập nhật, còn ảnh mới sẽ chờ.

### 2. Tạo tài khoản Oracle Cloud

1. Đăng ký Free Tier tại `oracle.com/cloud/free`.
2. Dùng thẻ tín dụng hoặc thẻ ghi nợ thật để xác minh. Thẻ ảo và thẻ trả trước không được nhận.
3. Chọn **Home Region** gần Việt Nam. Không đổi được về sau.
4. Không bấm nâng cấp lên tài khoản trả tiền (Pay As You Go).

### 3. Tạo bucket và khóa

1. **Storage** > **Buckets** > **Create Bucket**. Chọn loại **Standard** và để **Private**.
2. Mở bucket, ghi lại **Namespace**.
3. Ảnh đại diện > **User settings** > **Customer Secret Keys** > **Generate Secret Key**. Khóa bí mật chỉ hiện một lần. Access Key nằm trong danh sách khóa.

| Tên | Giá trị |
|---|---|
| `OCI_ENDPOINT` | `https://<namespace>.compat.objectstorage.<region>.oraclecloud.com` |
| `OCI_REGION` | Mã vùng, dạng `ap-<thành phố>-1` |
| `OCI_BUCKET` | Tên bucket |
| `OCI_ACCESS_KEY_ID` | Access Key |
| `OCI_SECRET_ACCESS_KEY` | Khóa bí mật |

### 4. Điền khóa Oracle vào 3 nơi

Nơi nào cũng cần đủ 5 tên:

1. GitHub: cùng chỗ với khóa R2.
2. Vercel: **Settings** > **Environment Variables**, chọn Production và Preview, rồi **Redeploy**.
3. `.env.local` trên máy, để chạy sao lưu.

### 5. Sao lưu ảnh gốc

```bash
node scripts/live/backup.mjs --dry-run
node --env-file=.env.local scripts/live/backup.mjs
```

Lệnh đầu chỉ đếm, không cần khóa. Lệnh sau đọc `E:\SkyGuideAssets\raw\images` và gửi những ảnh Oracle chưa có. Dừng giữa chừng thì chạy lại, ảnh đã gửi được bỏ qua. Lệnh từ chối chạy nếu cần hơn 30.000 lượt gọi.

### 6. Kiểm tra lần đầu

Chạy **Data sync** bằng tay. Nếu có dữ liệu mới, xem trên Vercel có bản phát hành từ commit `data: update to skygame-data …` không.

## Mức miễn phí

| Kho | Miễn phí | Script dừng ở |
|---|---|---|
| Cloudflare R2 | 10 GB | 9 GB |
| Oracle Cloud | Tổng 20 GB sau thời gian dùng thử, 50.000 lượt gọi mỗi tháng | 18 GB, và 30.000 lượt gọi cho một lần sao lưu |

Mức dừng tính theo dung lượng đang có trong bucket. Các bucket khác cùng tài khoản không được tính vào.
