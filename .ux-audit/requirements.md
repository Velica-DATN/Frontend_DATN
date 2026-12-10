# Phân tích yêu cầu và phạm vi V1

## Tài liệu và thứ tự dùng

| Tài liệu | Cách áp dụng |
| --- | --- |
| [Report 3](../docs/Report3_Software_Requirement_Specification.md) | Chuẩn hiện hành. Mục 1–2 cho mục tiêu, actor, sơ đồ và 104 đặc tả. Mục 3 có 96 BR. Mục 4 có UI, phân quyền, xử lý ngoài màn và ERD. Mục 5 có NFR và kiến trúc đích. Phụ lục A đối chiếu yêu cầu với kiểm thử. |
| [Danh mục UC](../docs/UC_List_Velica_Edu_De_Xuat_Gom.md) | Đối chiếu số UC, actor, cách gom luồng và lưu ý. Giữ nội dung Report 3 khi bảng tổng hợp diễn giải khác. |
| [Backlog 83 mục](../backlog.md) | Bản cũ, chỉ dùng để nhận ra dấu vết phạm vi. Ví dụ role động, phát thông báo, bảo trì và Global Ban không được tự đưa vào 104 UC. |
| [README](../README.md) và mã | Nêu bản chất frontend demo, dữ liệu trong bộ nhớ, React/Vite/Ant Design. Đây là bằng chứng triển khai, không phải baseline nghiệp vụ. |
| Tài liệu chưa tìm thấy | Report 2, Report 5, Report 6, backend/Android source và hồ sơ test được SRS tham chiếu nhưng không có trong worktree. Không thấy tập user stories, activity diagram hoặc system design độc lập. User story có trong trường Description của từng UC. Sơ đồ ngữ cảnh, use case, screen flow, ERD và mô tả kiến trúc có trong Report 3. |

## Mục tiêu và quyền

Velica phục vụ tổ chức đánh giá đại học. Lớp xác định phạm vi ghi danh và phân quyền. Chuỗi chính đi từ đề cương/CLO, bài giảng, ngân hàng/Bloom/rubric tới đề đã chốt, lượt thi, bài nộp, điểm, phúc khảo, sổ điểm và dữ liệu phân tích.

| Actor | Phạm vi theo tài liệu | Phần cần xác minh |
| --- | --- | --- |
| Guest | Đăng ký Student, bắt đầu khôi phục theo chính sách tài khoản. | Email thật, pending, mã hết hạn, lỗi trùng và enum tài khoản. |
| Student | Lớp đủ điều kiện, đề được giao, bài thi, điểm đã công bố và đơn của chính mình. | Quyền giữa hai tài khoản và xuyên lớp, khôi phục attempt, điểm Private, Android riêng. |
| Teacher | Tài nguyên được phân công, nội dung, đề, ca thi, chấm, phúc khảo, sổ điểm và phân tích. | Đọc/ghi/export/subscription ngoài phạm vi, chuyển vai trong fixture, lịch sử bất biến. |
| Admin | Cấp tài khoản loại cố định, vận hành/dashboard và audit hệ thống. | Kiểm tra truy cập trực tiếp, phạm vi xuất tổng hợp và thu hồi phiên. |
| Email, Google, System Worker | Xác minh/gửi mã, định danh Google, timeout, chấm tự động, projection, thông báo. | Chưa có tích hợp đủ trong repo. Kiến trúc đích còn có object storage, HTTPS/WSS và backend riêng. |

## Quan hệ và quyết định cần ghi nhận

- Bản đề cương áp dụng → CLO/hạng mục → bài giảng → câu hỏi → đề nháp → snapshot đề đã công bố. Tách sửa nội dung nguồn khỏi lịch sử thi và điểm.
- Thành viên hợp lệ → vào ca → một attempt → biên nhận/bài nộp → rubric/chấm → điểm chính thức → sổ và CLO. Chốt hộ chia sẻ cơ chế chốt với nộp bài.
- Điểm chính thức → hạn phúc khảo 72 giờ → đơn Pending → quyết định → điểm/audit/sổ cập nhật nhất quán. Sổ khóa chặn các hành động nêu trong BR-76/80/96.
- Web là baseline V1. Android Student là đường nghiệm thu riêng. Đổi thiết bị thi, tự kết luận gian lận, thi bù, nộp trễ và dời ca đã công bố ở ngoài phạm vi V1.
- Report 3 yêu cầu lưu pending trong lúc mất kết nối và phân biệt với bản server đã nhận. Bản demo bỏ lưu trữ cục bộ theo quyết định trước. Đây là hai cấp triển khai khác nhau. Cần chốt giải pháp đáp ứng BR-55 khi làm sản phẩm thật, không tự thêm localStorage.
- Ngưỡng phân tích còn mục cần Product Owner xác nhận. Áp dụng các giá trị SRS đã ghi, ví dụ BR-18, và tách các ngưỡng báo cáo còn tạm. Không suy riêng chuẩn đạt từ cách fixture hiển thị.
- [Ma trận đầy đủ](traceability.csv) ghi PRE, POST, đường chính, nhánh thay thế và ngoại lệ từng UC. [Danh mục BR](business-rules.csv) có quy tắc không được UC tham chiếu trực tiếp để tránh bỏ sót NFR và ràng buộc xuyên mô-đun.
