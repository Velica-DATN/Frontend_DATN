# Trùng lặp, điểm vào theo ngữ cảnh và quyết định

| Hai vị trí | So sánh ý định và kết quả | Quyết định | Ảnh hưởng và bằng chứng |
| --- | --- | --- | --- |
| Sidebar và topbar cũ | Cùng ghi tên module. Worktree hiện tại đã bỏ tiêu đề topbar. | KEEP trạng thái hiện tại | Không tái tạo nhãn trùng. Sidebar biểu thị vị trí, H1 nói tác vụ. MainLayout và DetailHeading. |
| Chi tiết lớp Student và SyllabusView | Danh sách chủ đề trước đây lặp với bảng chủ đề nhúng. Mã hiện tại chỉ dùng SyllabusView. | KEEP trạng thái hiện tại | Một nguồn dữ liệu chủ đề, giữ lối vào từ lớp. StudentClassDetail và SyllabusView. |
| Bài đánh giá trong lớp và danh sách tất cả đề | Cùng thực thể nhưng phạm vi một lớp và toàn bộ lớp được giao. | KEEP | Giữ hai điểm vào, tái dùng trạng thái và cột chung. Không bỏ ngữ cảnh lớp khi mở lại. |
| Duyệt đề từ ngân hàng và chi tiết câu trong đề | Cùng prompt nhưng mục đích kiểm tra liệu câu có đúng snapshot hay sửa nguồn. | MERGE renderer | Dùng QuestionView, giữ khác biệt giữa quyền tác giả và preview sinh viên. |
| Điểm ở kết quả, sổ và phân tích | Điểm bài, điểm tổng kết và thống kê mẫu có ý nghĩa, thời gian và quyền khác. | KEEP và RENAME | Nhãn chỉ rõ chính thức/tổng kết/CLO. Tránh gọi đã xuất bản là ca đang mở. |
| Chấm tự luận và xem bài trong phúc khảo | Dùng chung rubric. Chấm và quyết định phúc khảo là hai trạng thái khác quyền ghi. | KEEP | ManualGrading dùng chế độ đọc khi nhúng. Bảo toàn quyết định duy nhất ở GradeAppeals. |
| Menu post-login và Global Search | Menu duyệt tác vụ; tìm kiếm truy ra tài nguyên. | SIMPLIFY | Tìm kiếm cần affordance nếu giữ. Không gom mọi tìm kiếm theo cột thành tìm kiếm toàn cục. |
| Alias admin stats, notifications và maintenance | Chuyển hướng về dashboard, không có kết quả riêng cho hai đường cuối. | RELOCATE | Công bố lại canonical route cho thống kê. Chỉ ghi chức năng legacy nếu thuộc phạm vi đã duyệt. |
| Cảnh báo hạn phúc khảo và nút gửi | Cảnh báo giải thích trạng thái, nút khởi tạo đơn khi đủ điều kiện. | KEEP | Gắn cùng khu vực, không nhân form giữa màn kết quả và danh sách đơn. |
| Demo danh mục UC và sidebar nghiệp vụ | Demo mở fixture theo actor. Sidebar phục vụ tài khoản thực. | RELOCATE | Tách launcher theo môi trường, bảo toàn URL và quyền trong phiên thật. |
