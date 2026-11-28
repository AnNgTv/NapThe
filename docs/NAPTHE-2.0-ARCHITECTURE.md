# NapThe 2.0 Architecture

## Product model

Mỗi server Minecraft tự host một website, backend/API, database, plugin token và cấu hình provider độc lập. NapThe không buộc server owner dùng một cổng thanh toán cố định.

## Provider adapter model

Chủ server chọn cổng gạch thẻ/thanh toán. Provider cần cung cấp API tạo giao dịch và webhook/callback server-to-server có thể xác minh. Backend tải adapter do chủ server cài đặt.

Adapter contract:
- `createPayment(...)`: tạo giao dịch tại provider và trả checkout URL HTTPS.
- `verifyWebhook(...)`: xác minh chữ ký trên raw body, timestamp/replay theo tài liệu provider.
- `parseWebhook(...)`: chuẩn hóa event thành transaction ID NapThe, provider transaction ID, trạng thái và số tiền thực nhận.

Provider secrets chỉ nằm trong biến môi trường backend. Không thể hứa hỗ trợ mọi website gạch thẻ tự động: website không có API/callback xác minh cần adapter riêng, và nếu không thể xác minh an toàn thì không được tích hợp.

## Payment flow

1. Người chơi nhập Minecraft username và mệnh giá trên website.
2. Backend tạo giao dịch pending có UUID.
3. Adapter gọi API chính thức của provider, trả checkout URL HTTPS.
4. Người chơi thanh toán trên trang provider.
5. Provider gửi webhook đến backend.
6. Backend xác minh chữ ký, ánh xạ event và cập nhật trạng thái trong transaction DB.
7. Plugin poll giao dịch confirmed và chạy lệnh thưởng trên main thread.
8. Plugin ACK sau khi lệnh chạy.

## Security requirements

- HTTPS cho website/API.
- Không gửi API key, provider secret hay plugin token tới frontend.
- Chỉ xác nhận qua webhook đã xác minh chữ ký, không dựa vào redirect.
- Provider transaction ID duy nhất, callback idempotent.
- Rate limit, validate username/amount, giới hạn request body.
- Adapter là mã server-side có toàn quyền backend, chỉ cài mã đáng tin cậy.

## Current limitations

- Adapter mẫu chỉ là template và không hoạt động với provider thật.
- Chưa có admin dashboard để tải/cấu hình adapter qua giao diện; cấu hình bằng file/env khi self-host.
- Plugin reward delivery vẫn at-least-once, chưa exactly-once. ACK lỗi sau khi lệnh đã chạy có thể gây chạy lại.
- Chưa kiểm thử live với bất kỳ nhà cung cấp thanh toán nào. Chưa bật thanh toán thật mặc định.
