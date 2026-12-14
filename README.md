# 🎄 Pixel Pine: cây thông Noel voxel 3D

**Xem trực tiếp:** https://quangnx2503.github.io/pixel-noel-tree/

Cây thông Noel 3D làm từ các khối voxel, phong cách pixel retro. Bạn có thể xoay cây bằng chuột, treo đồ trang trí, đổi màu đèn và màu cây. Trang chỉ gồm HTML, CSS và JavaScript (Three.js tải từ CDN), không cần build, nên deploy thẳng lên GitHub Pages được.

## Tính năng

- **Cảnh 3D voxel**: cây 4 tầng tán, đảo tuyết lơ lửng, 4 cây nhỏ, trời đêm có sao và mặt trăng pixel, tuyết rơi bằng các hạt vuông.
- **Xoay và zoom**: kéo chuột (hoặc vuốt trên điện thoại) để xoay, cuộn chuột hoặc chụm hai ngón để zoom. Cây tự xoay khi bạn không thao tác.
- **Đèn nhấp nháy tự nhiên**: mỗi bóng có nhịp riêng, độ sáng chia thành 4 mức theo kiểu 8-bit, khoảng 12% số bóng chập chờn. Có 4 chế độ: Lấp lánh, Đuổi, Sáng, Tắt. Có 5 bảng màu đèn.
- **Tương tác**:
  - Click quả châu hoặc bóng đèn để đổi màu.
  - Click kẹo gậy để xoay, click nơ để lắc.
  - Click hộp quà để quà nảy lên và bắn confetti.
  - Click đỉnh cây để bắn pháo sáng và cho đèn chạy một đợt sáng từ trên xuống.
  - Click cành cây để rung cây và rũ tuyết.
- **Trang trí theo ý thích**:
  - Công cụ **Đặt đồ**: treo quả châu, đèn, kẹo gậy, nơ lên bất kỳ mặt khối lá nào, hoặc đặt hộp quà trên tuyết. Có khung xem trước màu xanh (đặt được) hoặc đỏ (không đặt được).
  - Công cụ **Gỡ**: tháo đồ ra khỏi cây.
  - Có 8 màu sẵn, hoặc chọn màu bất kỳ.
- **Đổi giao diện**:
  - 6 màu cây: Thông xanh, Băng giá, Hoàng kim, Anh đào, Tím đêm, Bạc tuyết.
  - 4 kiểu đỉnh cây: Ngôi sao, Trái tim, Bông tuyết, Kim cương.
- **Chế độ pixel**: Nét / Retro / 8-bit. Hai chế độ sau render ở độ phân giải thấp rồi phóng to giữ cạnh vuông, riêng 8-bit có thêm hiệu ứng vạch quét màn hình CRT.
- **Nhạc nền Jingle Bells 8-bit** (bản nhạc thuộc phạm vi công cộng) cùng **hiệu ứng âm thanh 8-bit**, đều tạo bằng WebAudio, không cần file âm thanh. Nhạc bắt đầu sau lần click đầu tiên (trình duyệt không cho tự phát âm thanh).
- **Chụp ảnh PNG**, và **tự lưu** cách trang trí cùng các cài đặt vào trình duyệt (localStorage).
- Dùng được trên điện thoại. Tôn trọng tùy chọn `prefers-reduced-motion` (giảm chuyển động).

## Phím tắt

| Phím | Tác dụng |
|---|---|
| `1` / `2` / `3` | Công cụ Xem / Đặt đồ / Gỡ |
| `Esc` | Về công cụ Xem |
| `R` | Bật/tắt tự xoay |
| `S` | Bật/tắt tuyết rơi |
| `M` | Bật/tắt nhạc nền |
| `P` | Chụp ảnh |

## Chạy trên máy

Trang dùng ES modules, nên **không mở trực tiếp file `index.html`** (đường dẫn `file://` sẽ bị chặn). Hãy chạy qua một máy chủ web tĩnh:

```bash
# Cách 1: Node
npx serve .

# Cách 2: Python
python -m http.server 8080
```

Sau đó mở `http://localhost:8080` (hoặc địa chỉ mà `serve` in ra). Máy cần có mạng để tải Three.js và font chữ.

Trong VS Code bạn cũng có thể dùng extension **Live Server**.

## Đưa lên GitHub Pages

```bash
git init
git add .
git commit -m "Pixel Pine: cây thông Noel voxel 3D"
git branch -M main
git remote add origin https://github.com/<tên-bạn>/pixel-noel-tree.git
git push -u origin main
```

Tiếp theo, trên GitHub vào **Settings → Pages**, phần **Build and deployment**:

- **Source**: *Deploy from a branch*
- **Branch**: `main`, thư mục `/ (root)`, rồi bấm **Save**

Sau khoảng 1 phút trang sẽ chạy ở `https://<tên-bạn>.github.io/pixel-noel-tree/`.

Các đường dẫn trong dự án đều là đường dẫn tương đối, nên chạy được cả khi trang nằm trong thư mục con. File `.nojekyll` báo cho GitHub phục vụ file nguyên trạng, không xử lý qua Jekyll.

## Đưa lên Vercel (dùng được với repo private, miễn phí)

1. Vào [vercel.com](https://vercel.com), đăng nhập bằng tài khoản GitHub.
2. Chọn **Add New… → Project**, rồi bấm **Import** repo `pixel-noel-tree`. Nếu không thấy repo trong danh sách, bấm **Adjust GitHub App Permissions** để cấp quyền cho Vercel đọc repo đó.
3. **Framework Preset**: *Other*. Để trống Build Command và Output Directory, rồi bấm **Deploy**.

Bạn sẽ nhận được link dạng `https://pixel-noel-tree-xxx.vercel.app`. Từ đó, mỗi lần `git push` lên nhánh `main`, Vercel tự deploy lại.

> GitHub Pages chỉ chạy miễn phí với repo **public**. Repo private cần gói GitHub Pro, nên với repo private hãy dùng Vercel (hoặc Netlify, Cloudflare Pages).

## Cấu trúc

```
noel_tree/
├── index.html        # Khung trang, bảng điều khiển, import map cho Three.js
├── css/style.css     # Giao diện pixel (góc vát, nút kiểu phím 8-bit, mobile)
└── js/
    ├── main.js       # Cảnh 3D, đồ trang trí, đèn, hạt, tương tác chuột, lưu trữ
    ├── world.js      # Sinh voxel: cây, cây nhỏ, đảo tuyết (có seed)
    ├── config.js     # Bảng màu, đồ vật, đỉnh cây, icon pixel, cài đặt mặc định
    ├── ui.js         # Dựng và đồng bộ bảng điều khiển
    ├── sfx.js        # Hiệu ứng âm thanh 8-bit
    └── music.js      # Nhạc nền Jingle Bells 8-bit
```

## Tùy biến nhanh

Hầu hết các tùy biến chỉ cần sửa `js/config.js`:

- **Thêm màu cây**: thêm một mục vào `TREE_THEMES`, gồm 4 tông màu từ tối đến sáng.
- **Thêm bảng màu đèn**: thêm vào `LIGHT_PALETTES`.
- **Thêm đỉnh cây mới**: thêm vào `TOPPERS` một lưới 9×9, trong đó `#` là khối và `.` là ô trống.
- **Đổi hình dáng cây**: sửa `MAIN_TIERS` trong `js/world.js` (độ cao và bán kính của từng tầng tán).

Muốn quay về cây mặc định, bấm **Đặt lại** trong bảng điều khiển.
