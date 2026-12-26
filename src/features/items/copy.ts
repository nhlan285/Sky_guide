import type { Category, Acquisition } from '../../data/itemLookup/model.ts'
import type { Locale } from '../../shared/i18n/translations.ts'

interface ItemCopy {
  title: string; subtitle: string; search: string; placeholder: string; filters: string; category: string; slot: string; season: string; spirit: string; acquisition: string; all: string; clear: string
  results: string; empty: string; emptyHint: string; previous: string; next: string; page: string; open: string; back: string; notFound: string; unknown: string; unknownCost: string; free: string
  identity: string; origin: string; dataQuality: string; sources: string; upstreamId: string; identifier: string; revision: string; snapshot: string; imported: string; credit: string; license: string; caveat: string; imageNote: string
  creditsTitle: string; upstreamSource: string; technicalMetadata: string; categoryPlaceholder: string; imageCredit: string
  activeFilters: string; removeFilter: string; previews: string; wornPreview: string; referenceOnly: string; referenceImage: string
  preferenceNote: string; preferenceMemory: string; preferenceFuture: string; preferenceInvalid: string; preferenceRetry: string
  imageUnavailable: string; iconLabels: string; mediaUnavailable: string; retry: string; alternateView: string; mediaPermission: string
  offers: string; noOffers: string; pass: string; bundle: string; money: string; priceNote: string; qualityNote: string; unavailable: string; browse: string; total: string
  categoryFromSource: string; categoryNotInSource: string; categoryBasis: string
  categories: Record<Category, string>; acquisitions: Record<Acquisition, string>; slots: Record<string, string>; currencies: Record<string, string>
}
export const itemCopy: Record<Locale, ItemCopy> = {
  vi: {
    preferenceNote: 'Bộ lọc được lưu trên thiết bị. Liên kết có tham số dùng bộ lọc trong liên kết; Xóa bộ lọc cũng xóa lựa chọn đã lưu.',
    preferenceMemory: 'Bộ lọc hiện tại vẫn dùng được nhưng chưa lưu trên thiết bị. Thử lại hoặc xóa bộ lọc để về mặc định.',
    preferenceInvalid: 'Bộ lọc này chưa thể lưu. Rút ngắn nội dung tìm kiếm hoặc chọn bộ lọc hiện có; lựa chọn đã lưu vẫn được giữ lại.',
    preferenceFuture: 'Lựa chọn đã lưu dùng phiên bản mới hơn và chưa bị ghi đè. Xóa bộ lọc sẽ đặt riêng lựa chọn này về mặc định.', preferenceRetry: 'Thử lưu bộ lọc lại',
    imageUnavailable: 'Chưa có hình ảnh', iconLabels: 'Icon và ảnh là của Sky Wiki; phân loại icon và ảnh minh họa theo', mediaUnavailable: 'Chưa tải được dữ liệu ảnh.', retry: 'Thử lại', alternateView: 'Góc nhìn khác', mediaPermission: 'Ảnh công khai từ Sky Wiki; thông tin quyền sử dụng riêng của ảnh chưa được xác minh.',
    title: 'Tra cứu vật phẩm', subtitle: 'Tìm theo tên, loại, mùa hoặc spirit.',
    search: 'Tìm trong danh mục', placeholder: 'Ví dụ: áo choàng, Season of Dreams…', filters: 'Bộ lọc', category: 'Loại vật phẩm', slot: 'Vị trí mặc', season: 'Mùa', spirit: 'Spirit', acquisition: 'Cách nhận', all: 'Tất cả', clear: 'Xóa bộ lọc',
    results: 'kết quả', empty: 'Không tìm thấy vật phẩm phù hợp', emptyHint: 'Tên item là tiếng Anh; loại thì tìm được bằng tiếng Việt. Thử từ khác hoặc bớt bộ lọc.', previous: 'Trang trước', next: 'Trang sau', page: 'Trang', open: 'Xem chi tiết', back: 'Về danh mục', notFound: 'Không tìm thấy vật phẩm',
    unknown: 'Chưa xác minh', unknownCost: 'Chưa xác minh giá', free: 'Miễn phí', identity: 'Thông tin vật phẩm', origin: 'Nguồn gốc', dataQuality: 'Độ đầy đủ dữ liệu', sources: 'Nguồn dữ liệu', upstreamId: 'ID nguồn', identifier: 'Định danh gốc', revision: 'Revision nguồn',
    snapshot: 'Bản dữ liệu đã ghim · không phải dữ liệu live', imported: 'Nhập ngày', credit: 'Dữ liệu danh mục được tổng hợp từ các nguồn cộng đồng công khai và chuẩn hóa cho Sky Guide.', license: 'Giấy phép MIT và ghi công',
    creditsTitle: 'Nguồn dữ liệu & cập nhật', upstreamSource: 'Một trong các nguồn được sử dụng:', technicalMetadata: 'Định danh & bằng chứng nguồn', categoryPlaceholder: 'Biểu tượng loại tự tạo', imageCredit: 'Nguồn ảnh & ghi công',
    activeFilters: 'Đang lọc theo', removeFilter: 'Bỏ lọc', previews: 'Hình tham khảo', wornPreview: 'Hình mặc trên nhân vật', referenceOnly: 'Chỉ liên kết tham khảo · quyền dùng ảnh chưa xác minh', referenceImage: 'Hình vật phẩm',
    caveat: 'Phạm vi V1: định danh/tên, cây spirit, mùa và bốn danh mục shop. Giá/sự kiện chưa được nhập đầy đủ; các mục khác hiện chưa có dữ liệu live.', imageNote: 'Chưa có hình ảnh được đối chiếu cho vật phẩm này.',
    offers: 'Cách nhận và giá trong nguồn', noOffers: 'Chưa nhập được thông tin cách nhận hoặc giá cho vật phẩm này.', pass: 'Cần Season Pass theo nguồn', bundle: 'Giá của cả gói, không phải giá riêng vật phẩm', money: 'Giá tiền thật theo nguồn, chưa rõ loại tiền',
    priceNote: 'Giá lấy từ một bản dữ liệu cố định. Item có thể không còn bán, và đây chưa phải tổng chi phí mở khóa. Thiếu giá không có nghĩa là miễn phí.', qualityNote: 'Chỗ nào nguồn chưa rõ, trang ghi là chưa xác minh chứ không đoán.',
    categoryFromSource: 'Loại vật phẩm lấy từ tên gốc trong nguồn.', categoryNotInSource: 'Nguồn chưa cho biết loại vật phẩm.', categoryBasis: 'Căn cứ phân loại',
    unavailable: 'Danh mục chưa sẵn sàng. Dữ liệu đã ghim không vượt qua kiểm tra; thử tải lại hoặc quay về Hub.', browse: 'Mở toàn bộ danh mục', total: 'vật phẩm trong danh mục',
    categories: { hair: 'Tóc', mask: 'Mặt nạ', 'face-accessory': 'Phụ kiện mặt', cape: 'Áo choàng', outfit: 'Trang phục', shoes: 'Giày', 'head-accessory': 'Phụ kiện đầu', 'neck-accessory': 'Phụ kiện cổ', prop: 'Đạo cụ', instrument: 'Nhạc cụ', 'music-sheet': 'Bản nhạc', expression: 'Biểu cảm / tiếng gọi', other: 'Khác', unknown: 'Chưa phân loại' },
    acquisitions: { 'spirit-current': 'Cây spirit hiện tại', 'spirit-seasonal': 'Cây spirit trong mùa', 'season-items': 'Vật phẩm theo mùa', shop: 'Shop / gói', default: 'Có sẵn ban đầu', unknown: 'Chưa xác minh' },
    slots: { hair: 'Tóc', mask: 'Mặt nạ', cape: 'Áo choàng', accessory: 'Phụ kiện', top: 'Áo', bottom: 'Quần', unknown: 'Chưa xác minh' },
    currencies: { candles: 'Nến', hearts: 'Tim', ascendedCandles: 'Nến thăng hoa', seasonalCandles: 'Nến mùa', seasonalHearts: 'Tim mùa', eventTickets: 'Vé sự kiện' },
  },
  en: {
    preferenceNote: 'Filters are saved on this device. Links with query parameters use their own filters; Clear filters also resets saved choices.',
    preferenceMemory: 'Current filters still work but could not be saved on this device. Retry or clear filters to use defaults.',
    preferenceInvalid: 'These filters cannot be saved. Shorten the search or choose available filters; saved choices are preserved.',
    preferenceFuture: 'Saved choices use a newer version and have not been overwritten. Clear filters resets only these choices.', preferenceRetry: 'Retry saving filters',
    imageUnavailable: 'Image unavailable', iconLabels: 'Icons and pictures come from Sky Wiki; which is which follows', mediaUnavailable: 'Image data could not be loaded.', retry: 'Try again', alternateView: 'Alternate view', mediaPermission: 'Public images from Sky Wiki; individual image reuse permissions have not been verified.',
    title: 'Item lookup', subtitle: 'Search by name, category, season or spirit.', search: 'Search the catalogue', placeholder: 'For example: cape, Season of Dreams…', filters: 'Filters', category: 'Category', slot: 'Worn as', season: 'Season', spirit: 'Spirit', acquisition: 'Acquisition', all: 'All', clear: 'Clear filters',
    results: 'results', empty: 'No matching items', emptyHint: 'Try another word or fewer filters.', previous: 'Previous', next: 'Next', page: 'Page', open: 'View details', back: 'Back to catalogue', notFound: 'Item not found', unknown: 'Not verified', unknownCost: 'Cost not verified', free: 'Free',
    identity: 'Item identity', origin: 'Origin', dataQuality: 'Data completeness', sources: 'Sources', upstreamId: 'Source ID', identifier: 'Original identifier', revision: 'Source revision', snapshot: 'Pinned dataset · not live data', imported: 'Imported on',
    credit: 'Catalogue information is compiled from public community sources and normalized for Sky Guide.', license: 'MIT license and attribution', caveat: 'V1 scope: identities/names, spirit trees, seasons and four shop catalogues. Prices/events are incomplete; other sections have no live data yet.', imageNote: 'No image has been mapped to this item yet.',
    creditsTitle: 'Data sources & updates', upstreamSource: 'One of the sources used:', technicalMetadata: 'Identifiers & source evidence', categoryPlaceholder: 'Self-created category glyph', imageCredit: 'Image source & credit',
    activeFilters: 'Filtering by', removeFilter: 'Remove filter', previews: 'Reference images', wornPreview: 'Worn preview', referenceOnly: 'Reference link only · image reuse not verified', referenceImage: 'Item image',
    offers: 'Source acquisition and costs', noOffers: 'Acquisition and costs for this item have not been imported.', pass: 'Season Pass required according to source', bundle: 'Price covers the entire bundle, not this individual item', money: 'Real-money price in the source, currency unknown', priceNote: 'Prices come from a fixed copy of the data. The item may no longer be on sale, and this is not the total unlock cost. A missing price does not mean free.',
    categoryFromSource: 'The category comes from the original name in the source.', categoryNotInSource: 'The source does not state a category.', categoryBasis: 'Basis for category', qualityNote: 'Where the source is unclear, this page says not verified instead of guessing.',
    unavailable: 'Catalogue unavailable. The pinned dataset failed validation; reload or return to the Hub.', browse: 'Browse the full catalogue', total: 'catalogue items',
    categories: { hair: 'Hair', mask: 'Mask', 'face-accessory': 'Face accessory', cape: 'Cape', outfit: 'Outfit', shoes: 'Shoes', 'head-accessory': 'Head accessory', 'neck-accessory': 'Neck accessory', prop: 'Prop', instrument: 'Instrument', 'music-sheet': 'Music sheet', expression: 'Expression / call', other: 'Other', unknown: 'Unclassified' },
    acquisitions: { 'spirit-current': 'Current spirit tree', 'spirit-seasonal': 'Seasonal spirit tree', 'season-items': 'Season items', shop: 'Shop / pack', default: 'Unlocked by default', unknown: 'Not verified' },
    slots: { hair: 'Hair', mask: 'Mask', cape: 'Cape', accessory: 'Accessory', top: 'Top', bottom: 'Bottom', unknown: 'Not verified' },
    currencies: { candles: 'Candles', hearts: 'Hearts', ascendedCandles: 'Ascended candles', seasonalCandles: 'Seasonal candles', seasonalHearts: 'Seasonal hearts', eventTickets: 'Event tickets' },
  },
}
