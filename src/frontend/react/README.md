# Soléa React Frontend

Bản Frontend được tổ chức lại theo component React, giữ phong cách giao diện Soléa cũ và dùng các API Backend đã có.

## Chạy dự án

```powershell
npm install
npm run dev
```

Mặc định Vite chạy tại `http://localhost:5173`. Proxy API được cấu hình tới `http://127.0.0.1:8000`.

## Build kiểm tra

```powershell
npm run build
```

## Cấu trúc

- `src/components`: Header, Footer, modal xác thực, giỏ hàng, thẻ sản phẩm.
- `src/contexts`: trạng thái đăng nhập và giỏ hàng.
- `src/pages`: Trang chủ, Cửa hàng, Chi tiết sản phẩm, Hồ sơ, Admin, Blog.
- `src/services`: các hàm gọi API.
- `public/images`: logo và hình minh họa mặc định.

## API được sử dụng

- Auth: register, login, logout, verify-email, resend-verification.
- User: profile, update profile, change password.
- Admin: list users, update user role.
- Category: list categories.
- Product: list/detail/create/update/hide, add variants, add images.
- Product filters: keyword, category, price, size, color, sort, pagination.

Đường dẫn đổi mật khẩu dùng `PUT /api/users/change-password` theo router Backend hiện tại.
Giỏ hàng hiện lưu ở trình duyệt với Local Storage key `solea-cart`; Backend chưa có API giỏ hàng/đơn hàng trong phạm vi được cung cấp.

## Hình ảnh

Các SVG trong `public/images` là ảnh minh họa thay thế để dự án chạy độc lập. Có thể thay bằng ảnh gốc của Soléa bằng cách giữ nguyên tên file hoặc cập nhật đường dẫn trong component.
