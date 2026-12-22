# NapThe

Plugin nạp tiền cho Minecraft server (Spigot/Paper), theo mô hình **NapThe 2.0: mỗi server có website, backend và database riêng**.

> **Trạng thái:** Nền tảng đang phát triển. Thanh toán chỉ hoạt động khi chủ server tự cài một provider adapter tương thích vào backend. Không có cổng thanh toán mặc định.

## Mô hình nhà cung cấp thanh toán

- Không khóa vào TheSieuToc hoặc một dịch vụ gạch thẻ cụ thể.
- Chủ server tự chọn cổng gạch thẻ/thanh toán có API tạo giao dịch và callback máy chủ có thể xác minh.
- Backend nạp adapter riêng do chủ server cài đặt, giữ API key/secret trong biến môi trường.
- Website hỗ trợ luồng chuyển khoản VietQR Techcombank (TCB) qua adapter SePay đi kèm.
- Mỗi giao dịch có nội dung chuyển khoản riêng; backend chỉ xác nhận khi webhook SePay đã xác thực khớp tài khoản nhận, mã giao dịch và đúng số tiền.
- Website chỉ hiển thị QR và hướng dẫn chuyển khoản; không tự xác nhận từ thao tác phía trình duyệt.
- API key SePay và thông tin tài khoản nhận tiền phải đặt trong biến môi trường riêng của backend, không commit vào Git.
- Chỉ callback đã xác minh mới có thể xác nhận giao dịch và đưa thưởng vào hàng đợi plugin.
- Provider không có API/callback xác minh được sẽ cần adapter riêng được đánh giá bảo mật, hoặc không được hỗ trợ.

## Tính năng nền tảng

- Website có form nạp, bảng xếp hạng.
- Backend Node.js + PostgreSQL.
- Plugin kết nối backend bằng token riêng, nhận giao dịch đã xác nhận và chạy lệnh thưởng trên luồng chính Bukkit.
- Quy đổi tiền thành điểm và tùy chỉnh lệnh thưởng.
- Java 8 bytecode, mục tiêu Spigot/Paper 1.8.8 trở lên; chưa xác minh mọi phiên bản.

## Cài đặt

1. Tải plugin từ [Releases](https://github.com/AnNgTv/NapThe/releases).
2. Đặt JAR vào thư mục `plugins`, khởi động server.
3. Cài backend trong thư mục `backend` theo [hướng dẫn backend](backend/README.md).
4. Cấu hình Techcombank + SePay theo [hướng dẫn provider adapters](backend/providers/README.md), hoặc cài adapter khác nếu dùng nhà cung cấp khác.
5. Cấu hình `backend.enabled`, URL và token riêng trong `plugins/NapThe/config.yml`.

## Lệnh

- `/napthe`: giao diện lệnh cũ. Gửi thẻ trực tiếp trong game đã tắt; người chơi sử dụng website của server.

## Bảo mật và giới hạn

- Không đưa API key, secret hoặc plugin token vào website/frontend hay Git.
- Không xác nhận giao dịch dựa vào redirect trình duyệt hoặc tham số `status=success`.
- Cơ chế plugin hiện tại giao nhận theo kiểu at-least-once. Lệnh thưởng cần idempotent cho đến khi hoàn thiện chống trùng bền vững.
- Chưa bật thanh toán thật mặc định; adapter mẫu chỉ là template, không phải tích hợp thanh toán hoạt động.

## Tương thích và phát hành

- Mục tiêu Spigot/Paper 1.8.8+; Folia chưa hỗ trợ và chưa kiểm thử mọi phiên bản.
- GitHub Actions tự tạo release khi push tag dạng `v*`, ví dụ `v2.0.0-beta.1`.

## Hỗ trợ

[Discord hỗ trợ AnNgTv](https://discord.gg/5KvDH4UJcZ)
