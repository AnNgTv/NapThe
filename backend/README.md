# NapThe 2.0 Backend

Backend tự host cho một Minecraft server. Mỗi server dùng một backend, một database và một token plugin riêng.

## Yêu cầu

- Node.js 20+
- PostgreSQL 14+
- HTTPS tại hosting hoặc reverse proxy

## Chạy backend

1. Sao chép `.env.example` thành `.env`.
2. Điền `DATABASE_URL`, `PGSSL`, `PLUGIN_TOKEN` dài ít nhất 32 ký tự.
3. `npm install`
4. `npm run check`
5. `npm start`
6. Mở domain website đã trỏ về backend.

Không cấu hình `PAYMENT_ADAPTER_MODULE` thì thanh toán mặc định tắt và API trả HTTP 503.

## Chọn cổng gạch thẻ

NapThe không tích hợp cố định một nhà cung cấp. Chủ server chọn cổng có API và webhook có thể xác minh chữ ký, sau đó viết/cài adapter theo [backend/providers/README.md](providers/README.md).

Các biến cấu hình:

```env
PAYMENT_ADAPTER_MODULE=./providers/my-provider.adapter.js
POINTS_PER_VND=0.01
MAX_TOPUP_AMOUNT=5000000
PAYMENT_RETURN_URL=https://your-domain.example/payment/return
```

Adapter cần triển khai `createPayment`, `verifyWebhook`, `parseWebhook`. Adapter mẫu `providers/example.adapter.js` không xử lý thanh toán thật. Chỉ cài mã adapter đáng tin cậy vì nó chạy với quyền của backend.

## API chính

- `GET /health`
- `GET /api/v1/server`
- `GET /api/v1/leaderboard?period=day|week|month|all`
- `POST /api/v1/topups` tạo giao dịch và trả checkout URL HTTPS
- `POST /api/v1/providers/:provider/webhook` nhận callback đã xác minh
- `GET /api/v1/plugin/health` (Bearer token)
- `GET /api/v1/plugin/rewards/pending` (Bearer token)
- `POST /api/v1/plugin/rewards/:id/ack` (Bearer token)

## Lưu ý quan trọng

- API key/secret của cổng thanh toán chỉ nằm trong môi trường backend.
- Callback phải được xác minh trên raw request body theo tài liệu chính thức của provider.
- Không tin redirect trình duyệt hay request từ website để xác nhận thanh toán.
- Provider transaction ID phải duy nhất.
- Plugin bridge hiện là at-least-once. Nếu lệnh thưởng chạy nhưng ACK thất bại/server crash, giao dịch có thể được gửi lại. Dùng lệnh thưởng idempotent và chưa bật tiền thật cho tới khi bổ sung cơ chế chống trùng bền vững.
- Website/backend hiện là nền tảng tích hợp, không có provider adapter hoạt động sẵn.
