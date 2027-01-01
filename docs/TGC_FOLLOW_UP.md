# TGC follow-up clarification — Phase 0 process contract

Chốt ngày **2026-10-02**, phục vụ P0-D03 / P0-L01–L03 / Q16. Đây là tài liệu quy trình công khai và draft chưa gửi, không là private evidence hoặc kết luận pháp lý. Baseline: Sky Player Support / Ray đã phản hồi; phản hồi không phải explicit permission. K13 vẫn `pending_clarification / pending legal confirmation`, Full AssetRegistry path đóng, fallback là hình học generic tự tạo. Không rip/extract game client, không mod hoặc tải asset trong task này.

## Ownership và evidence boundary — Q16

- **Accountable owner:** Maintainer / repository owner theo Q15; chịu trách nhiệm theo dõi, chọn thời điểm follow-up, lưu request/response đúng revision, review và cập nhật trạng thái. Legal / Rights là vai trò review nguồn/quyền trong KB, không thay hoặc nhân đôi owner ticket. Không bịa tên/email người đảm nhiệm.
- **Một nơi lưu logic:** `Sky Guide private workspace → Legal → TGC`, ngoài checkout public/client/build/deploy. Đây chỉ là documentation identifier cho vùng evidence private trong contract Q01; chưa tạo storage/folder, chưa chọn dịch vụ/URL/path thật, chưa nhận/lưu raw evidence trong task này. Maintainer chọn nơi lưu vật lý riêng tư trước khi nhập evidence; không đặt bản raw trong repo kể cả folder ignored.
- **Private record:** lưu thư/support transcript, private attachments, ticket/email identifier, địa chỉ/contact cá nhân, timestamp nhạy cảm, request/response revision và evidence nội bộ ở nơi logic trên. Không đưa lên Git, Vercel, cache client hoặc public artifact.
- **Public projection allowlist:** status, `evidenceRef` không chứa ticket/contact/path (hoặc null nếu chưa có record), summary phạm vi quyền không nhạy cảm và follow-up state. Không copy record private rồi chỉ xóa vài field. Nội dung ngoài allowlist giữ private; ticket chỉ có thể công khai nếu được chủ evidence chủ động duyệt riêng, task này không cấp approval đó.
- Maintainer cấp `evidenceRef` opaque khi record private thật tồn tại, không dùng ticket ID/hash của contact làm reference. `evidenceRef` không phải link tải evidence và không chứng minh quyền. Hiện chưa có reference, không tạo một ID giả cho phản hồi Ray.
- Mỗi phản hồi/thay đổi scope: lưu evidence → review đúng revision và asset coverage → cập nhật public summary, K13, Legal/Asset rights tương ứng. Silence/referral/acknowledgement không nâng permission. Permission mơ hồ giữ pending; scope bị rút thì đóng capability liên quan và thay placeholder. Không liên hệ tự động.

**Q16 CLOSED** resolves ownership/evidence handling only. **Q16 closure does not imply asset permission.** P0 hoàn thành contract; việc nhập evidence thật, gửi follow-up và review quyền vẫn ở Phase 1, full assets ở Phase 8 có gate.

## Permission scope — P0-L01

Phạm vi cần làm rõ sau phản hồi Support, không là danh sách quyền đã có:

| Nhóm asset | Scope/câu hỏi riêng | Trạng thái hiện tại / fallback |
|---|---|---|
| Official/full TGC game assets | Character/wardrobe model/mesh, rig/skeleton nếu áp dụng, texture/material, dye masks/layer data, anchor/scale/calibration metadata; quyền access/use/display/modify/redistribute theo asset/revision | pending legal confirmation; generic 2D placeholder, không có nguồn tải được duyệt |
| Wiki/media assets | Quyền media/ảnh riêng, khác text attribution/license; public Wiki không chứng minh được dùng interactive preview hoặc redistributable | Chưa có căn cứ quyền mới; không download, giữ placeholder generic |
| Community-created assets | Tác giả/quyền/credit theo asset, ví dụ map; TGC không mặc nhiên đại diện tác giả khác | RIGHTS gate riêng, text/sơ đồ generic có nhãn khi phù hợp |
| Project self-created geometric placeholders | Silhouette/layer generic không mô phỏng chính xác Sky; fixture=true, không provenance K13 giả | Fallback hiện có self_created_placeholder; không suy ra quyền game assets |
| Project self-created 3D lookalike/reference model | Có được tạo/hiển thị/chỉnh sửa/phân phối model tự dựng nhưng giống nhân vật Sky không? Phạm vi reference/derivative và repository cụ thể nào? | pending_clarification; không tự cho phép vì self-created, không triển khai 3D |

Mọi scope cần ghi nơi phân phối web/PWA, interactive wardrobe preview, biến đổi/render/dye, redistribute file hay chỉ output hiển thị, repository/open-source implications, credit, commercial/non-commercial restrictions, expiry/withdrawal/revocation. Hỏi approved asset/source delivery/access mechanism **nếu** có permission; không hứa TGC cung cấp file hoặc coi Content Library là delivery mechanism đã được duyệt. Hỏi đầu mối IP / Creator Community có thẩm quyền nếu Support không thể quyết định; không suy ra thẩm quyền của Ray.

## Follow-up clarification package — P0-L02

**Revision:** `tgc-follow-up-draft-v1`. **State:** ready-to-send draft, **not sent**. Không có sentAt, ticket mới, contact URL hay response revision được tạo trong task này. Maintainer review kênh/contact thật trước khi gửi trong task được phép gửi; draft dưới đây có thể dùng trong thread Support hiện có, không cần chèn thông tin riêng tư vào repo.

### Draft message (English)

Subject: Sky Guide — follow-up clarification on interactive asset use

Hello Sky Player Support,

Thank you for the response from Ray. We would like to clarify the remaining permission scope; we are not treating that response as explicit permission to use full game assets.

Sky Guide is a free, non-commercial community guide with a planned interactive wardrobe preview. V1 requires no user login. We intend to make the project code available in an open-source repository. We will not modify the game or rip/extract assets from the game client, and will not distribute private or unapproved game assets. Until the scope is clear, we will use self-created generic geometric placeholders.

Could you please provide explicit answers, including any asset-specific limits, to the following questions?

1. For official character/wardrobe assets (model/mesh, rig/skeleton where applicable, texture/material, dye masks/layer data and anchor/scale/calibration metadata), what access and use, if any, may be authorized?
2. May covered assets be displayed in an interactive browser/web preview, including a PWA? Are placement, scaling, rotation, layering, recoloring/dye or other modifications/transforms allowed, and within what limits?
3. What redistribution is allowed, if any: source files, transformed files, data/metadata or rendered outputs? A browser preview may deliver asset data to users; what constraints apply to this delivery?
4. What repository/open-source implications apply to the project code and any assets/metadata? We can keep restricted source assets private and separate from the public repository, and will not include them without explicit permission covering the intended distribution. What restrictions must the browser build also meet?
5. Separately from official files and generic placeholders, may we create and use a self-created 3D lookalike/reference model resembling a Sky character? What limits apply to creating, displaying, modifying and redistributing that model or its outputs? We do not assume that making it ourselves grants permission.
6. What attribution/credit wording and placement are required? What commercial/non-commercial, platform, territory, duration or other restrictions apply?
7. What expiry, withdrawal/revocation terms apply, and what removal obligations would the project have?
8. If permission is available, which source/access or delivery method is approved? We do not assume that any public library is authorized for this use or that files will be supplied.
9. For Wiki/media or community-created assets, does any answer cover those specific assets, or must rights be obtained separately from their owners? We will not treat a TGC response as permission from third-party creators.
10. If Player Support cannot authorize this scope, could you direct us to the appropriate IP / Creator Community team or authorized contact?

If permission is unavailable or incomplete, we will keep using generic placeholders and leave the full-asset/3D path closed. Thank you for helping us distinguish what is permitted from what still needs clarification.

## Thư thứ hai: xin dùng âm thanh và mô hình 3D

**Revision:** `tgc-permission-request-sound-3d-v1`, soạn 2027-01-01. **State:** ready-to-send draft, **not sent**. Maintainer thay phần trong ngoặc vuông rồi tự gửi; không lưu tên hay địa chỉ liên hệ thật vào repo. Thư này không thay thư thứ nhất và không chứng minh đã có quyền nào. Chưa có câu trả lời rõ ràng thì trang tiếp tục dùng âm tự tổng hợp và không có mô hình 3D.

### Draft message (English)

Subject: Permission request: instrument sounds, call sounds and 3D cosmetic models for a free fan site

Hello thatgamecompany team,

My name is [your name]. I run Sky Guide ([site address]), a free, unofficial, non-commercial fan site that helps players look up items, spirits and seasons in Sky: Children of the Light. It is not affiliated with or endorsed by thatgamecompany.

I am writing to ask for permission to use three kinds of material on the site:

1. Instrument sounds: the notes of the instruments that players can hold, so that visitors can try each one on a 15-key music page.
2. Call sounds: the small and big versions of the calls that players can unlock.
3. 3D cosmetic models: capes, hair, masks, outfits and accessories with their textures, so that visitors can preview how items look together.

I want to be open about what the site does today:

- The instrument and call sounds are simulations that we synthesise ourselves. The page says so. They are not recordings, and nothing was taken from the game.
- The site has no 3D models from the game.
- The site does show item pictures from the community Wiki. Their rights are unconfirmed, and we do not have your permission for them. If you would like any or all of them removed, please tell me and I will remove them.

If you are willing to allow some or all of this, could you please tell me:

1. Which of the three kinds may be used, and whether any items are excluded.
2. How I should obtain the files. I will not extract them from the game, so I would need files or a source that you approve.
3. Whether the files may be sent to visitors' browsers, and whether they may be converted to web formats, shortened, resized or recoloured to show dyes.
4. Whether they must be kept out of the project's public code repository. I can store them separately.
5. What credit you would like, in which words and where.
6. Any other limits, such as an end date or regions.

In return, I offer to:

- show your credit wording next to the material and on the About page;
- keep this material free to use, with no sale, paid access or other commercial use;
- remove any or all of it immediately whenever you ask, for any reason.

A yes to only one part would already help, and a no is a clear answer too. I will not treat silence as permission: until you reply, the site will keep its own simulated sounds and will have no 3D models from the game.

If another team decides this, could you please forward my message or tell me whom to contact?

Thank you for your time, and for making Sky.

[Your name]
[Contact address]
Sky Guide, [site address]

### Bản dịch tiếng Việt (để chủ repo đọc, không cần gửi)

Tiêu đề: Xin phép dùng âm thanh nhạc cụ, tiếng gọi và mô hình 3D của vật phẩm cho một trang người hâm mộ miễn phí

Chào đội ngũ thatgamecompany,

Tôi là [tên của bạn]. Tôi phụ trách Sky Guide ([địa chỉ trang]), một trang người hâm mộ miễn phí, không chính thức và phi thương mại, giúp người chơi tra cứu vật phẩm, spirit và các mùa trong Sky: Children of the Light. Trang không liên kết với thatgamecompany và không được thatgamecompany bảo trợ.

Tôi viết thư này để xin phép dùng ba loại nội dung trên trang:

1. Âm thanh nhạc cụ: các nốt của những nhạc cụ người chơi cầm được, để khách truy cập thử từng nhạc cụ trên trang chơi nhạc 15 phím.
2. Âm thanh tiếng gọi: bản nhỏ và bản lớn của các tiếng gọi người chơi mở khóa được.
3. Mô hình 3D của vật phẩm: áo choàng, tóc, mặt nạ, trang phục và phụ kiện kèm texture, để khách truy cập xem trước các món khi phối cùng nhau.

Tôi muốn nói rõ hiện trạng của trang:

- Âm thanh nhạc cụ và tiếng gọi là âm mô phỏng do chúng tôi tự tổng hợp. Trang có ghi rõ điều này. Đó không phải bản thu, và không có gì được lấy từ game.
- Trang không có mô hình 3D nào từ game.
- Trang có hiển thị ảnh vật phẩm lấy từ Wiki của cộng đồng. Quyền của những ảnh này chưa được xác nhận, và chúng tôi chưa có sự cho phép của các bạn. Nếu các bạn muốn gỡ một phần hoặc toàn bộ, xin cho tôi biết, tôi sẽ gỡ.

Nếu các bạn đồng ý cho dùng một phần hoặc tất cả, xin cho tôi biết:

1. Loại nào trong ba loại được dùng, và có món nào bị loại trừ không.
2. Tôi nên nhận file bằng cách nào. Tôi sẽ không trích file từ game, nên cần file hoặc nguồn do các bạn chấp thuận.
3. File có được gửi tới trình duyệt của khách truy cập không, và có được chuyển sang định dạng web, cắt ngắn, đổi kích thước hoặc đổi màu để thể hiện màu nhuộm không.
4. File có phải để ngoài kho code công khai của dự án không. Tôi có thể lưu riêng.
5. Các bạn muốn ghi công thế nào, dùng câu chữ nào và đặt ở đâu.
6. Các giới hạn khác, ví dụ ngày hết hạn hoặc khu vực.

Đổi lại, tôi cam kết:

- hiển thị lời ghi công theo ý các bạn cạnh nội dung đó và trên trang Giới thiệu;
- để nội dung này miễn phí, không bán, không thu phí truy cập và không dùng cho mục đích thương mại nào khác;
- gỡ một phần hoặc toàn bộ ngay khi các bạn yêu cầu, với bất kỳ lý do nào.

Chỉ cần đồng ý một phần cũng đã giúp ích, và lời từ chối cũng là một câu trả lời rõ ràng. Tôi sẽ không coi im lặng là cho phép: trước khi có phản hồi, trang vẫn dùng âm mô phỏng tự tạo và không có mô hình 3D nào từ game.

Nếu một nhóm khác quyết định việc này, xin chuyển giúp thư hoặc cho tôi biết cần liên hệ với ai.

Cảm ơn các bạn đã dành thời gian, và cảm ơn vì đã làm ra Sky.

[Tên của bạn]
[Địa chỉ liên hệ]
Sky Guide, [địa chỉ trang]

## Private evidence ledger template — P0-L03

Đây là **field template**, không có raw evidence/record thật trong repo. Maintainer tạo record riêng tư ở nơi logic đã chốt, giữ unknown/null khi chưa biết, không suy diễn ngày/ticket/quyền từ draft. `permissionStatus` chỉ thuộc vocabulary hữu hạn: `pending_clarification`, `permission_confirmed`, `partially_confirmed`, `not_permitted`, `withdrawn`. Các trạng thái này là schema, **current K13 = pending_clarification**, không phải permission_confirmed.

| Field | Kiểu/quy tắc trong private ledger |
|---|---|
| evidenceRef | Opaque reference ổn định, chỉ cấp khi record thật tồn tại; projection public có thể dùng ID này, không record contents |
| channel | Kênh đã biết hoặc null; baseline Support trong game / Helpshift, không bịa URL |
| contactTeamRole | Vai trò/team nếu response nói rõ, hoặc null; không tự gán thẩm quyền; personal contact luôn private |
| ticketEmailIdentifier | string hoặc null, private only; không lấy draft revision làm ticket |
| sentAt / receivedAt | Thời điểm thực có nguồn hoặc null; private, đặc biệt khi nhạy cảm; ngày doc không là ngày correspondence |
| requestRevision / responseRevision | Revision bản request/response đã lưu hoặc null; draft revision không chứng minh đã gửi/đã nhận |
| requestScope / responseScope | Phạm vi yêu cầu và phạm vi thực được trả lời riêng; không gộp khoảng trống thành permission |
| permissionStatus | Một trong năm trạng thái hữu hạn trên, theo evidence đúng revision |
| explicitRights | Map access/use/display/modify/redistribute; mỗi quyền có status theo vocabulary trên, scope/conditions và private evidence reference; unknown dùng pending_clarification |
| interactivePreviewStatus | Status + scope/conditions; không suy ra từ quyền download/access |
| openSourceStatus | Status + scope/conditions cho code/assets/repo/build; không tự thêm license |
| lookalikeReferenceModelStatus | Status + scope/conditions riêng cho self-created 3D lookalike/reference, không thừa hưởng quyền generic placeholder |
| attributionCreditRequirements | Yêu cầu credit được trả lời hoặc null; không invent attribution/license terms |
| restrictions | Điều kiện đã trả lời hoặc null; null là unknown, không nghĩa không hạn chế |
| expiryRevocationTerms | Thời hạn/thu hồi/removal obligations có nguồn hoặc null |
| assetSourceCoverage | Asset/type/revision/source thật được bao phủ hoặc unknown; không tạo asset IDs/delivery URL giả |
| followUpRequired / followUpState | boolean; state draft/not_sent/sent/awaiting_response/answered/no_further_action theo hành động thật, không tự gửi |
| decision | keep_gate_closed/allow_scoped_use/deny_use/withdraw_scoped_use; kèm lý do, scope và revision đã review |
| reviewerMaintainer | Vai trò/người review thực ở private ledger; accountable owner Maintainer / repository owner, chưa bịa danh tính |
| publicSummary | Chỉ status/evidenceRef/scope summary/follow-up state không nhạy cảm qua allowlist |
| privateEvidenceRefs | Reference tới request/response/attachments trong vùng private, không serialize ra public |

Current baseline: `permissionStatus=pending_clarification`, các explicit rights/interactive/open-source/lookalike status đều pending_clarification, `decision=keep_gate_closed`, `followUpRequired=true`, `followUpState=draft` (draft not_sent), `evidenceRef=null` trong public summary. Raw evidence, ngày/ticket và response revision chưa được cung cấp; không tạo filled ledger giả.

`permission_confirmed` chỉ khi evidence explicit bao phủ đúng quyền/asset/use; `partially_confirmed` không mở toàn bộ gate: chỉ scope đã được review, phần thiếu vẫn pending. `not_permitted`/`withdrawn` chặn scope tương ứng; scope bị rút không hồi sinh bằng rollback. Trạng thái ledger không tự đổi `Asset.legalStatus`: maintainer phải đối chiếu AssetRegistry/rights evidence và review gate Phase 1/8. Không thực hiện chuyển gate trong task Phase 0 này.
