# Rà từng màn và checklist UI/UX

Mỗi dòng là nhận định source và kịch bản cần xác nhận. Xem [coverage.csv](coverage.csv) để tra từng URL, guard/alias và kết quả browser. Component không có route độc lập được liệt kê khi đóng vai trò nghiệp vụ hoặc có mã legacy. Kết quả responsive, focus, hover, tương phản và thao tác thực tế đều chưa đo.

| Màn hoặc cấu phần | Đang có | Trọng tâm rà/tiêu chí | Finding |
| --- | --- | --- | --- |
| DemoUseCases | Launcher và nhánh fixture hữu ích | Giữ môi trường demo riêng, thử đích dẫn từng role; không lấy nhánh mô phỏng làm ca nghiệp vụ đã qua | PM-14 |
| LoginPage | Form chính và Google mô phỏng cùng trang | Giữ trạng thái đang xác thực, lỗi đúng trường và điều kiện phiên; thử Enter, autofill, paste | BA-01 |
| SignUpPage | Form theo bước rồi OTP | Thử back giữ dữ liệu, resend, email trùng và lỗi bước xác minh | BA-01 |
| ForgotPasswordPage | Email, mã, mật khẩu theo bước | Kiểm email lạ, mã cũ và hết hạn, không hiển thị trạng thái tiết lộ tài khoản | BA-01 |
| ProfileInfo | Hồ sơ và trường định danh chỉ đọc | Kiểm hủy, lỗi tải ảnh và kết quả sau lưu; kiểm thay đổi đồng thời | UX-12 |
| SecuritySettings | Đổi mật khẩu và xác minh | Đọc đúng yêu cầu mật khẩu, lỗi dưới trường, thu hồi phiên và quay lại | BA-01 |
| ClassList | Bảng tìm kiếm và menu thao tác | Kiểm scope, lớp lưu trữ, tên dài và xóa bộ lọc | UX-10 |
| ClassDetail | Bài đánh giá, Phân tích, Sổ điểm, Thành viên | Chốt deep link, quyền sửa, lỗi từng phần và giữ ngữ cảnh từ lớp | UX-07 |
| ClassAnalyticsRedirect | Chuyển vào tab phân tích | Giữ ID lớp, thử truy cập khi bị bỏ phân công | UX-07 |
| ClassAnalyticsPanel | CLO, phổ điểm, P/D và tiến độ Student | Tách mẫu số, thiếu dữ liệu, phụ thuộc thời điểm công bố và xuất theo scope | UX-09 |
| ClassGradebookTab | Hạng mục, điểm ngoài, visibility, khóa và audit | Giữ giải thích blocker tại nút phù hợp, phân biệt điểm riêng/công khai | QA-15 |
| SyllabusList | Bảng đề cương chung | Kiểm phiên bản dễ nhận biết, CTA và điều kiện xóa | BA-02 |
| SyllabusDetail | Chi tiết đề cương qua view dùng chung | Bảo toàn thông tin bản áp dụng, rút nhãn song ngữ khi thừa | UX-17 |
| SyllabusEditorPage | Form nhiều khối, kiểm tổng trọng số | Kiểm hủy chưa lưu, validate đủ, phản hồi fork và đường đến bản mới | BA-02 |
| LessonList | Lọc đề cương, thao tác theo dòng | Kiểm ngữ cảnh scope, bổ sung ràng buộc vị trí và CLO | BA-04 |
| LessonDetail | Bài giảng và truy cập câu hỏi | Giữ lối sang ngân hàng nhưng lọc đúng bài, xử lý dữ liệu đã xóa | BA-04 |
| QuestionLevels | Bảng Bloom và drawer ngắn | Kiểm mã, hệ số, xóa mức đang dùng và dữ liệu thiếu | UX-12 |
| QuestionList | Bảng, drawer xem nhanh và editor/preview | Kiểm lọc, đối chiếu A/B/C/D và Đúng/Sai, ảnh, giữ ngữ cảnh sau hủy, CSV | BA-05, UX-08, UX-11 |
| RubricList | Bảng và nhóm thao tác rubric | Hiện rubric đã dùng và phản hồi khi xóa bị chặn | UX-12 |
| RubricEditorPage | Tiêu chí nhiều mức, tab editor/preview | Kiểm form dài, vùng lỗi, giữ điểm và tham chiếu từ đề | QA-15 |
| RubricDetailPage | Bảng ma trận rubric lớn | Kiểm cuộn nội bộ và nhận diện đúng phiên bản rubric | UX-12 |
| AssessmentList | Danh sách đề và action menu | Thử thao tác theo trạng thái, audit và ngữ cảnh lớp | UX-07 |
| AssessmentBuilder | Wizard, phạm vi đề cương, review và preview toàn trang | Kiểm bản nháp, lỗi nhập và giữ điều kiện thiếu sau thất bại | UX-08, QA-15 |
| AssessmentMonitor | Danh sách lượt thi, tín hiệu, chốt hộ, bài đã chốt | Kiểm rõ độ mới, quyền, nhiều phiên và trạng thái khi mất nguồn | BA-03 |
| AssessmentResults | Kết quả, readiness, điều chỉnh và xuất | Kiểm điểm trước/sau, công bố đúng điều kiện, scope và log | QA-15 |
| GradingQueue | Bảng đầu việc và bộ lọc | Kiểm đã hoàn tất, chưa chấm, hết quyền và đường quay về | UX-10 |
| ManualGrading | Điều hướng câu, bài làm và rubric | Thử rubric thiếu, nhãn lưu tạm/hoàn tất, điểm và nhận xét | QA-15 |
| GradeAppeals | Hàng chờ, đơn và bài làm cùng vùng | Kiểm form quyết định chỉ có khi đủ điều kiện, responsive và feedback sổ khóa | QA-15 |
| QuestionAnalysisRedirect | Chuyển từ đề tới CTT theo assessmentId | Kiểm lỗi không tìm thấy đề và đề thiếu điểm công bố | UX-07 |
| AssessmentAuditRedirect | Alias tới danh sách đề kèm query audit | Kiểm mở đúng bản ghi, đóng modal và Back | UX-07 |
| StudentClasses | Bảng lớp, nhập mã trong modal | Kiểm trạng thái chưa có lớp, mã sai/trùng và tham gia thành công | UX-13 |
| StudentClassDetail | Đề, đề cương, sổ, thành viên theo tab | Tách lỗi từng nguồn; xác nhận tab và dữ liệu chỉ đọc | UX-13 |
| StudentAssessments | Bảng đề và lọc trạng thái | Kiểm nhãn khả dụng, cutoff và tiến độ | BA-03 |
| AssessmentInstructions | Hướng dẫn, lịch, điều kiện tham gia | Kiểm thông tin thời gian/thời lượng, điều kiện chưa đủ, CTA theo trạng thái | UX-12 |
| AssessmentTaking | Câu hỏi, điều hướng, đồng hồ và nộp | Thử mạng chậm, cutoff, clone tab, 200% zoom, keyboard và pending/accepted | BA-03, UX-11 |
| AssessmentSubmission | Biên nhận và tóm tắt giám sát | Kiểm cùng biên nhận nếu nộp lại, cửa sổ công bố tín hiệu | BA-03 |
| AssessmentSubmissionReview | Điểm chính thức, từng câu và lối phúc khảo | Kiểm ẩn đáp án/điểm, hạn, quyền và chuyển đúng đơn | QA-15 |
| GradeReviews | Danh sách và trạng thái đơn | Kiểm đơn đã giải quyết, không lặp quyết định và mở đúng bài | QA-15 |
| AdminDashboard | Cards, đồ thị, audit rút gọn | Bổ sung khoảng thời gian/xuất; phân biệt đã xuất bản và đang mở | PM-06, UX-09 |
| UserManagement | Bảng/filter, vòng đời và nhập CSV | Kiểm CTA và scope, preview lỗi, thay đổi trạng thái và tác động phiên | BA-01, UX-12 |
| AuditLogs | Tab lịch sử và bảng lọc | Kiểm quyền và nhất quán tên loại sự kiện, lỗi/không có dữ liệu | BA-02 |
| RoleManagement | Có source nhưng route chuyển tới Users | Legacy ngoài baseline role động; giữ alias khi có nhu cầu chuyển tiếp | PM-14 |
| MaintenanceMode | Có source nhưng route chuyển tới Dashboard | Legacy ngoài 104 UC, ghi rõ trạng thái thay vì chấm đã triển khai | PM-14 |
| MainLayout | Sidebar, tài khoản, chuông, tìm toàn cục | Giữ topbar gọn, thử nút chuông trên mobile và menu/focus theo vai trò | UX-10, UX-18 |
| AssessmentLayout | Shell riêng trong ca thi | Kiểm thao tác bàn phím, thoát ca, đồng hồ và xử lý phiên hết hạn | BA-03, UX-12 |
| Navigate | Landing, alias và wildcard chuyển đích | Kiểm đích đúng role và cách phân biệt không tìm thấy với thất bại phân quyền | UX-07 |

## Checklist toàn hệ thống

| Hạng mục skill | Bằng chứng hiện tại | Cần chạy trên trình duyệt |
| --- | --- | --- |
| Product fit và khám phá tính năng | Scope V1 rõ, demo dẫn UC; xem PM-14. | Tác vụ đầu tiên theo từng vai trò, người mới có tìm được lối vào. |
| IA, navigation, redundancy và cognitive load | Sidebar theo actor, alias và nhãn được truy vết; xem ma trận trùng lặp. | Direct link, Back/Forward, active nav, menu mobile, đếm bước từng hành trình. |
| Visual hierarchy và design system | Token dùng chung, Ant Design và CSS riêng. Một số panel có label/spacing riêng. Có AntD Icons lẫn Lucide trong repo. | So desktop/mobile ở cùng dữ liệu, scan title, màu trạng thái, mật độ, icon và thể hiện focus. |
| Interaction và micro-interaction | Hover/disabled và trạng thái Ant Design có dấu vết mã. | Hover, pressed, Escape, trap/restore focus, bàn phím, touch, reduced motion. |
| Forms, search, tables | Có FilterBar, RecordTable, preview CSV và validator theo module. Có mẫu lỗi hiển thị khác nhau. | Nhập sai, paste, autofill, keyboard, retry, no results, sorting/pagination, scope xuất và dữ liệu dài. |
| Workflow, trạng thái và user control | Journeys và mock cho thấy luồng chính có hình hài, số nhánh ngoại lệ còn chưa thử nhiều hơn số đã thử. | Pending, offline, partial, loading, empty, 404, quyền, stale, lỗi submit, re-entry, hủy thay đổi, hồi phục. |
| Accessibility và responsive | Có semantic headings/labels ở nhiều form, ảnh câu hỏi dùng alt chung. Chưa kết luận phù hợp WCAG. | Contrast, đọc biểu đồ, focus, reflow, zoom, target, screen reader, nội dung chỉ dùng màu. |
| Content, trust và xác thực | Nhãn mô phỏng còn xuất hiện đúng mục đích demo; cần bảo đảm phiên và nguồn số liệu thật. | User hiểu thời hạn, điểm đã công bố, thông tin cá nhân, hành động có hậu quả và thông báo khi phiên hết hạn. |
| Performance, reliability, compatibility | Có build, tsc và HTTP smoke. Chưa đo tương tác, độ trễ mạng hoặc app Android. | Chromium, Firefox, Safari theo hỗ trợ; cache lạnh/ấm, lỗi console, mạng chậm, nhiều bài/lượt, NFR tải. |
| Business rules | 96 BR và 104 UC có ma trận; xem BA-01 đến BA-05 và QA-15. | So expected/actual tại UI, phản hồi backend và trạng thái dữ liệu độc lập. |

### Mức độ chuyên nghiệp

Giao diện có nền tảng nhất quán ở bảng, nhãn trạng thái và đầu trang. Những vệt prototype có bằng chứng là lối chọn vai trò fixture, alias legacy chuyển về nơi khác, giả lập Google, số liệu dashboard chưa có phạm vi kỳ báo cáo và service chỉ lưu trong bộ nhớ. Không có cơ sở để kết luận giao diện do AI tạo. Chất lượng typography, màu, spacing, alignment, micro-interaction, độ tương phản và độ hoàn thiện theo thiết bị cần xác nhận trực quan.
