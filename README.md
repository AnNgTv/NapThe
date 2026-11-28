# NapThe

Plugin nạp thẻ cho Minecraft server (Spigot/Paper), đang được phát triển theo hướng **NapThe 2.0: mỗi server có website và backend riêng**.

> **Trạng thái:** Bản hiện tại vẫn là prototype. Website nhúng cũ chưa xử lý giao dịch thật. Không sử dụng endpoint web cũ để nhận thanh toán hoặc xác nhận nạp tiền.

## Tính năng hiện có

- Gửi thẻ qua API TheSieuToc từ luồng trong game.
- GUI chọn loại thẻ bằng lệnh /napthe.
- Tùy chỉnh lệnh thưởng và tin nhắn trong config.yml.
- Biên dịch bằng Java 8 bytecode, lấy Spigot API 1.8.8 làm mốc tương thích thấp nhất dự kiến. Các bản Spigot/Paper mới hơn cần kiểm thử thực tế; không tuyên bố đã xác nhận mọi phiên bản.

## Lệnh

- /napthe: Mở giao diện chọn loại thẻ.
- /napthe <loại> <mệnh giá> <seri> <mã thẻ>: Gửi thẻ trực tiếp.

## NapThe 2.0

Mục tiêu triển khai:

- Mỗi máy chủ Minecraft có một website, backend và cơ sở dữ liệu riêng.
- Plugin kết nối tới backend riêng bằng token riêng; nhận giao dịch đã xác nhận và chạy lệnh thưởng trên luồng chính của Bukkit.
- Website có trang nạp, lịch sử giao dịch, bảng xếp hạng và trang quản trị.
- Thông tin nhà cung cấp thanh toán chỉ lưu ở backend, không đưa vào mã frontend.
- Callback phải được xác thực; giao dịch phải có mã định danh duy nhất và chống cộng thưởng trùng.
- Có hướng dẫn tự host cho VPS hoặc các nền tảng hỗ trợ ứng dụng backend.

Xem [tài liệu kiến trúc NapThe 2.0](docs/NAPTHE-2.0-ARCHITECTURE.md) và [hướng dẫn backend](backend/README.md).

## Cài đặt bản plugin hiện tại

1. Tải file .jar từ phần [Releases](https://github.com/AnNgTv/NapThe/releases).
2. Đặt file vào thư mục plugins của server.
3. Khởi động server và cấu hình plugins/NapThe/config.yml.
4. Không bật web server nhúng cũ trên máy chủ công khai. web.enabled mặc định là false.

## Tương thích Minecraft

- Mục tiêu: Spigot/Paper từ 1.8.8 trở lên.
- Dùng Java 8 bytecode để giữ khả năng chạy trên JVM mới hơn.
- Chưa xác minh runtime trên mọi phiên bản Minecraft; Folia hiện chưa hỗ trợ.
- Xem [ma trận tương thích](docs/MINECRAFT-COMPATIBILITY.md).

## Build và phát hành tự động

GitHub Actions tự build và tạo GitHub Release khi push tag có dạng `v*` (ví dụ `v2.0.0-beta.1`). File plugin JAR sẽ được đính kèm release sau khi các bước kiểm tra thành công.

## Yêu cầu

- Java 8 trở lên.
- Spigot/Paper/CraftBukkit 1.8.8 trở lên (mục tiêu, cần kiểm thử theo bản server).
- API key hợp lệ của nhà cung cấp nếu sử dụng tính năng gửi thẻ trong game.

## Hỗ trợ

Tham gia [Discord hỗ trợ AnNgTv](https://discord.gg/5KvDH4UJcZ) để báo lỗi, hỏi đáp và thảo luận về repository, mod và plugin.
