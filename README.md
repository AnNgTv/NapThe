# NapThe

Plugin nạp thẻ cho Minecraft server (Spigot/Paper), đang được phát triển theo hướng **NapThe 2.0: mỗi server có website và backend riêng**.

> **Trạng thái:** Bản hiện tại vẫn là prototype. Website nhúng cũ chưa xử lý giao dịch thật. Không sử dụng endpoint web cũ để nhận thanh toán hoặc xác nhận nạp tiền.

## Tính năng hiện có

- Gửi thẻ qua API TheSieuToc từ luồng trong game.
- GUI chọn loại thẻ bằng lệnh /napthe.
- Tùy chỉnh lệnh thưởng và tin nhắn trong config.yml.
- Mục tiêu tương thích Java 8 và Spigot API 1.12.2 (cần kiểm thử trên từng phiên bản server).

## Lệnh

- /napthe: Mở giao diện chọn loại thẻ.
- /napthe <loại> <mệnh giá> <seri> <mã thẻ>: Gửi thẻ trực tiếp.

## NapThe 2.0

Mục tiêu triển khai:

- Mỗi máy chủ Minecraft có một website, backend và cơ sở dữ liệu riêng.
- Plugin kết nối ra ngoài tới backend của chính server đó bằng token riêng.
- Website có trang nạp, lịch sử giao dịch, bảng xếp hạng và trang quản trị.
- Thông tin nhà cung cấp thanh toán chỉ lưu ở backend, không đưa vào mã frontend.
- Callback phải được xác thực; giao dịch phải có mã định danh duy nhất và chống cộng thưởng trùng.
- Có hướng dẫn tự host cho VPS hoặc các nền tảng hỗ trợ ứng dụng backend.

Xem [tài liệu kiến trúc NapThe 2.0](docs/NAPTHE-2.0-ARCHITECTURE.md).

## Cài đặt bản plugin hiện tại

1. Tải file .jar từ phần [Releases](https://github.com/AnNgTv/NapThe/releases).
2. Đặt file vào thư mục plugins của server.
3. Khởi động server và cấu hình plugins/NapThe/config.yml.
4. Không bật web server nhúng cũ trên máy chủ công khai. web.enabled mặc định là false.

## Yêu cầu

- Java 8 trở lên.
- Spigot/Paper/CraftBukkit.
- API key hợp lệ của nhà cung cấp nếu sử dụng tính năng gửi thẻ trong game.

## Hỗ trợ

Tham gia [Discord hỗ trợ AnNgTv](https://discord.gg/5KvDH4UJcZ) để báo lỗi, hỏi đáp và thảo luận về repository, mod và plugin.
