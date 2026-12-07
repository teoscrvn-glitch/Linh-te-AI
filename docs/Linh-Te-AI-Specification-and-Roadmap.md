# LINH TÊ AI — ĐẶC TẢ SẢN PHẨM VÀ KẾ HOẠCH TRIỂN KHAI

Nguồn: tài liệu do chủ dự án cung cấp ngày 07/12/2026. Bản gốc giữ nguyên trong cuộc trò chuyện; đây là bản lưu trong repository để đội phát triển tham chiếu.

## Bốn trụ cột
1. Cloud AI Core.
2. Adaptive Personality.
3. Memory Engine.
4. Skill Engine.

Slash Command System là lớp điều khiển.

## Kiến trúc đã chốt cho MVP
- Cloudflare Workers: API gateway, auth, orchestration.
- Cloudflare Workers AI: inference cloud theo lựa chọn gần nhất của chủ dự án. Đây là khác biệt có chủ đích so với phương án RunPod Serverless/GPU cloud tham chiếu trong tài liệu.
- Cloudflare D1: dữ liệu quan hệ, tài khoản, hội thoại, preference, memory, Skill registry, usage.
- Cloudflare R2: file upload và gói Skill sau khi tạo bucket và cấu hình binding.
- Vector search/RAG: giai đoạn sau, khi có nhu cầu và benchmark.

## Các giai đoạn nghiệm thu
1. Cloud foundation: Worker, D1, auth, health, chat end-to-end.
2. AI Core: model routing, streaming, context, usage/quota, timeout.
3. Adaptive Personality + Memory: preferences, style analyzer, slash commands, privacy controls.
4. Skill Engine: inspect, quarantine, install/load/unload/update/remove, audit, sandbox nếu có executable tools.
5. Production: responsive UI, admin, monitoring, backup, security tests, benchmark và cost controls.

## Chính sách sản phẩm
Ưu tiên hoàn thành yêu cầu; không từ chối tùy tiện. Cho phép nội dung người lớn bằng văn bản trong giới hạn pháp luật và an toàn; không tạo hình ảnh khiêu dâm 18+; không hỗ trợ lừa đảo, chiếm đoạt tài sản, đánh cắp dữ liệu bí mật hoặc mã nguồn riêng tư trái phép. Không giả vờ đã thực hiện thao tác chưa chạy thành công. Provider/model vẫn có điều khoản và giới hạn riêng.

## Nguyên tắc bảo mật
- Dữ liệu luôn phân vùng theo user_id và backend kiểm tra quyền.
- Không đưa secret vào frontend, memory hoặc Skill.
- Skill bên ngoài là dữ liệu không đáng tin cậy; ưu tiên instruction-only, quét và hiển thị quyền trước khi cài.
- Không chạy script Skill trong Worker chính.
- Không tự động cộng sao từ client; chỉ xác minh qua backend/callback đáng tin cậy.
- Theo dõi usage và chi phí theo model/user.

Tài liệu đầy đủ và các API/schema/checklist được lưu trong file nguồn của chủ dự án đính kèm cuộc trò chuyện này.
