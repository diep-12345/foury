# =========================================
# STAGE 1 — Build: biên dịch React/Vite ra file tĩnh (dist/)
# =========================================
FROM node:22-alpine AS build
WORKDIR /app

# Vite nhúng biến VITE_* vào file JS NGAY LÚC BUILD (không đổi được lúc container chạy),
# nên phải truyền qua --build-arg khi "docker build", không dùng "docker run -e".
# Để trống (mặc định) nếu bạn định dùng Nginx reverse-proxy sang backend (xem nginx.conf).
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

# Copy package*.json trước để tận dụng cache layer của Docker (chỉ chạy lại npm ci khi
# package.json/package-lock.json thay đổi, không phải mỗi khi sửa code).
COPY package*.json ./
RUN npm ci

# Copy toàn bộ source còn lại rồi build
COPY . .
RUN npm run build

# =========================================
# STAGE 2 — Serve: dùng Nginx nhẹ để phục vụ file tĩnh
# =========================================
FROM nginx:1.27-alpine AS production

# Xoá config mặc định, thay bằng config SPA của mình
RUN rm -f /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Lấy đúng thư mục dist đã build ở stage 1
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
