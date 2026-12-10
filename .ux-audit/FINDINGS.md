# Phát hiện audit Velica

P0 là cổng phát hành. Các kết luận xác nhận trong mock chỉ áp dụng cho cấu hình hiện tại. Xem [ma trận UC](UC-MATRIX.md), [bằng chứng mock](evidence/mock-results.json) và [quy trình kiểm tra](metrics.md).

## BA-01 · FIX

- **Mức độ** — P0
- **Bằng chứng và độ tin cậy** — Cao, xác nhận trong mock
- **Use Case** — UC02–04, UC07–08, UC98–99
- **Actor, module và route** — Mọi vai trò · /auth/login, /profile/security-settings
- **Vị trí source** — src/api/mocks/mockService.ts:536; src/pages/Auth/LoginPage.tsx:21
- **Bằng chứng cụ thể** — E-SESSION ghi duplicateDenied=false và signedOut=true. Google ghi rõ mô phỏng. BR-3/4/5/78/81.
- **Vấn đề** — Đăng nhập lặp chiếm cùng biến phiên và Google chưa xác minh danh tính.
- **Nguyên nhân** — Không có nguồn phiên dùng chung để thực thi giới hạn và thu hồi.
- **Ảnh hưởng nghiệp vụ** — Truy cập và thu hồi phiên chưa đạt hợp đồng nghiệp vụ.
- **Ảnh hưởng UX** — Người dùng có thể nhận tín hiệu thành công với tình trạng phiên sai đặc tả.
- **Phân loại** — FIX
- **Cải thiện** — Tích hợp xác thực và vòng đời phiên theo kênh, giữ Google demo trong môi trường thử.
- **Tiêu chí nghiệm thu** — Hai yêu cầu đồng thời cùng kênh chỉ một thành công; đăng xuất không chạm kênh kia; Google hủy/xung đột không cấp phiên; hết hạn và đổi mật khẩu được đối chiếu với BR-4/8.
- **Công** — L

## BA-02 · FIX

- **Mức độ** — P0
- **Bằng chứng và độ tin cậy** — Cao, xác nhận trong mock và source
- **Use Case** — UC12–15, UC26–30, UC35–40, UC104
- **Actor, module và route** — Student, Teacher, Admin · /teacher/syllabus, /teacher/lessons, /teacher/question-bank, /admin/audit-logs
- **Vị trí source** — src/api/mocks/mockService.ts:1140,1219,1397,2390; src/router/AppRouter.tsx:138
- **Bằng chứng cụ thể** — E-SCOPE trả đề cương ngoài lớp và nhật ký hệ thống dưới vai trò Student. Cùng ca thử chặn đọc ngân hàng Student.
- **Vấn đề** — Router phân vai nhưng một số service không chốt actor và scope tài nguyên.
- **Nguyên nhân** — Kiểm tra quyền nằm rải rác giữa router, service và UI.
- **Ảnh hưởng nghiệp vụ** — Khi triển khai thật, đọc hoặc sửa ngoài phạm vi có thể ảnh hưởng dữ liệu học tập và nhật ký.
- **Ảnh hưởng UX** — Người dùng có thể thấy dữ liệu khác phạm vi hoặc nhận lỗi muộn.
- **Phân loại** — FIX
- **Cải thiện** — Đưa kiểm tra quyền sở hữu/phân công vào mọi điểm đọc, ghi và subscription tại backend.
- **Tiêu chí nghiệm thu** — Ma trận Guest/Student/Teacher/Admin và trong/ngoài phạm vi cho đọc, ghi, xuất và subscription đều khớp SRS. Lỗi quyền không đổi dữ liệu.
- **Công** — L

## BA-03 · ADD

- **Mức độ** — P0
- **Bằng chứng và độ tin cậy** — Cao về kiến trúc, runtime đa máy chưa chạy
- **Use Case** — UC57–65, UC70–74, UC77–88
- **Actor, module và route** — Student/Teacher · /student/assessments/:id/take, /teacher/assessments/:id/monitor, /teacher/classes/:id
- **Vị trí source** — README.md; src/api/services/assessmentService.ts:18; src/api/mocks/mockService.ts:1429; src/pages/Teacher/Assessments/AssessmentMonitor.tsx:62
- **Bằng chứng cụ thể** — Store mock nằm trong bộ nhớ. Monitor gọi getOperations, không thấy nơi cấu hình WebSocket thật trong app.
- **Vấn đề** — Mỗi client có trạng thái riêng; chưa có bản ghi xác nhận chung cho làm bài, giám sát và ghi điểm.
- **Nguyên nhân** — Facade gọi mock; không có backend hoặc cơ chế lưu bền của phiên thi trong repo.
- **Ảnh hưởng nghiệp vụ** — Mất tài nguyên/tiến độ khi tải lại và thiếu nhất quán giữa người thi và giám sát thật.
- **Ảnh hưởng UX** — Thông báo đã lưu trong bản demo không chứng minh khôi phục trên phiên khác.
- **Phân loại** — ADD
- **Cải thiện** — Backend giữ attempt, revision, cutoff, receipt và sự kiện ca thi; client hiển thị theo bản server đã nhận.
- **Tiêu chí nghiệm thu** — Tải lại trong ca khôi phục bản server xác nhận. Nộp và chốt hộ cạnh tranh trả cùng biên nhận, không chấm/ghi điểm hai lần. Giám thị thấy cập nhật của client sinh viên độc lập.
- **Công** — L

## BA-04 · FIX

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Cao, tạo trùng xác nhận trong mock
- **Use Case** — UC26–30, UC35–40, UC49–53
- **Actor, module và route** — Teacher · /teacher/lessons và /teacher/syllabus/:id
- **Vị trí source** — src/api/mocks/mockService.ts:1219–1242
- **Bằng chứng cụ thể** — E-LESSON tạo thêm chủ đề có cùng thứ tự. updateLesson gộp trực tiếp, deleteLesson lọc mảng.
- **Vấn đề** — Ràng buộc thứ tự và tính toàn vẹn bài giảng thiếu tại điểm ghi.
- **Nguyên nhân** — Form và service chưa chia sẻ quy tắc BR-26 và kiểm tra tham chiếu.
- **Ảnh hưởng nghiệp vụ** — Khó bảo đảm ngân hàng và nguồn ra đề vẫn truy vết đúng.
- **Ảnh hưởng UX** — Danh sách có thể hiện hai mục cùng vị trí hoặc liên kết mất đích.
- **Phân loại** — FIX
- **Cải thiện** — Thực thi uniqueness trong đề cương, kiểm tra quan hệ CLO và điều kiện xóa từ SRS.
- **Tiêu chí nghiệm thu** — Tạo/sửa trùng vị trí bị chặn và không đổi dữ liệu. Ca xóa có câu hỏi phụ thuộc bảo toàn quan hệ theo BR tương ứng; ca hợp lệ cập nhật danh sách.
- **Công** — M

## BA-05 · ADD

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Cao, đối chiếu source với SRS
- **Use Case** — UC38
- **Actor, module và route** — Teacher · /teacher/question-bank
- **Vị trí source** — src/pages/Teacher/QuestionBank/QuestionList.tsx:196; src/components/velica/CsvImport.tsx; src/api/mocks/mockService.ts:1274
- **Bằng chứng cụ thể** — Report 3 UC38 ghi CSV, Excel và Word; uploader chỉ hỗ trợ CSV. Backlog cũ không thay thế Report 3.
- **Vấn đề** — Chưa có hai định dạng nhập được mô tả.
- **Nguyên nhân** — Chỉ triển khai parser và một số mẫu CSV demo.
- **Ảnh hưởng nghiệp vụ** — Người dùng phải đổi nguồn dữ liệu trước khi nhập, có thể mất cấu trúc câu.
- **Ảnh hưởng UX** — File hợp lệ theo đặc tả không có đường thực hiện.
- **Phân loại** — ADD
- **Cải thiện** — Hỗ trợ template Excel/Word hoặc cập nhật SRS khi Product Owner chốt thu hẹp V1.
- **Tiêu chí nghiệm thu** — Mỗi định dạng đã duyệt có mẫu, preview theo dòng, lỗi/trùng không ghi dở; ghi xong hiển thị số câu tạo.
- **Công** — L

## PM-06 · ADD

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Cao, source
- **Use Case** — UC102–104
- **Actor, module và route** — Admin · /admin/dashboard, /admin/stats
- **Vị trí source** — src/pages/Admin/Dashboard/AdminDashboard.tsx:73; src/router/AppRouter.tsx:234
- **Bằng chứng cụ thể** — SRS yêu cầu khoảng thời gian, lần cập nhật và xuất theo phạm vi. Dashboard tính tại client; route stats chỉ chuyển tiếp.
- **Vấn đề** — Dashboard có tổng hợp nhưng thiếu điều khiển phạm vi ngày và hành động xuất thống kê tương ứng.
- **Nguyên nhân** — Dashboard được xây quanh dữ liệu fixture và alias cũ.
- **Ảnh hưởng nghiệp vụ** — Không đối chiếu được báo cáo theo kỳ hoặc tái lập cùng tập dữ liệu.
- **Ảnh hưởng UX** — Người dùng không biết số liệu của khoảng nào và tìm xuất ở đâu.
- **Phân loại** — ADD
- **Cải thiện** — Chọn khoảng trên dashboard và dùng chung snapshot cho tải số liệu lẫn xuất.
- **Tiêu chí nghiệm thu** — Hai khoảng có kết quả đúng fixture, hiển thị mốc cập nhật. Export khớp bộ lọc và quyền; lỗi giữ phạm vi.
- **Công** — M

## UX-07 · FIX

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Cao, source; thao tác browser chờ kiểm
- **Use Case** — UC18, UC22, UC29, UC37, UC39
- **Actor, module và route** — Teacher · /teacher/classes/:id/members và đường dẫn editor
- **Vị trí source** — src/router/AppRouter.tsx:186; src/pages/Teacher/Classes/ClassDetail.tsx:85; src/router/constants/routePaths.ts
- **Bằng chứng cụ thể** — Route members đưa ClassDetail, tab mặc định overview khi thiếu query. Có hằng route edit/create bài giảng/câu hỏi nhưng không khai báo trực tiếp.
- **Vấn đề** — Deep link cũ hoặc URL chia sẻ có thể mở sai vùng, hoặc rơi về trang mặc định.
- **Nguyên nhân** — Route alias và điều khiển tab/editor chưa cùng hợp đồng.
- **Ảnh hưởng nghiệp vụ** — Demo, liên kết ngữ cảnh và tài liệu hướng dẫn có thể dẫn sai tác vụ.
- **Ảnh hưởng UX** — Phải tìm lại đúng tab hoặc mất bản ghi đang sửa.
- **Phân loại** — FIX
- **Cải thiện** — Canonical hóa URL theo nhiệm vụ, ánh xạ alias có chủ ý, dùng trạng thái không tìm thấy riêng.
- **Tiêu chí nghiệm thu** — Link thành viên mở đúng tab, Back giữ lớp và lọc; mỗi URL được quảng bá mở đúng tác vụ hoặc hiển thị 404 rõ.
- **Công** — M

## UX-08 · FIX

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Trung bình, source; chưa tái hiện trên trình duyệt
- **Use Case** — UC35–39, UC49–53
- **Actor, module và route** — Teacher · ngân hàng câu hỏi và trình tạo đề
- **Vị trí source** — src/pages/Teacher/QuestionBank/QuestionList.tsx:51; src/pages/Teacher/Assessments/AssessmentBuilder/AssessmentBuilder.tsx:35
- **Bằng chứng cụ thể** — Editor câu hỏi dùng state nội bộ. Luồng từ đề nháp có returnDraft; chưa có bằng chứng browser back, reload và focus phục hồi.
- **Vấn đề** — Cần hợp đồng rõ khi rời màn có thay đổi chưa lưu.
- **Nguyên nhân** — Editor dạng trang nhưng chuyển chế độ bằng state và nhiều đích điều hướng.
- **Ảnh hưởng nghiệp vụ** — Giảng viên có thể phải nhập lại câu hỏi hoặc định vị lại bản nháp.
- **Ảnh hưởng UX** — Khó dự đoán nút quay lại, refresh hay shortcut sẽ giữ gì.
- **Phân loại** — FIX
- **Cải thiện** — Giữ ngữ cảnh lớp/đề, cảnh báo thay đổi khi hủy, cập nhật ID bản nháp sau lưu và dùng cùng nguồn phạm vi.
- **Tiêu chí nghiệm thu** — Thử Back, Hủy, quay về đề nháp và publish lỗi. Giữ đúng lớp/bước và input hợp lệ hoặc cảnh báo rõ trước khi mất. Tránh ghi nháp trùng.
- **Công** — M

## UX-09 · RENAME

- **Mức độ** — P2
- **Bằng chứng và độ tin cậy** — Cao, source; tác động thị giác là giả thuyết
- **Use Case** — UC60–66, UC89–93, UC102
- **Actor, module và route** — Teacher/Admin · monitor, phân tích lớp, dashboard
- **Vị trí source** — src/pages/Admin/Dashboard/AdminDashboard.tsx:425,643; src/pages/Teacher/Classes/components/ClassAnalyticsPanel.tsx:190
- **Bằng chứng cụ thể** — Dashboard đếm PUBLISHED rồi dán nhãn Đang mở thi; UI phân tích trộn ngữ cảnh nhóm điểm/CLO với số liệu phụ.
- **Vấn đề** — KPI thời gian và chỉ số học tập chưa luôn mang đúng tên/căn cứ.
- **Nguyên nhân** — Nhãn trạng thái phát hành dùng thay điều kiện giờ thi; giải thích chỉ số phân bố nhiều chỗ.
- **Ảnh hưởng nghiệp vụ** — Quản trị viên có thể hiểu số đề đã xuất bản là số ca đang mở.
- **Ảnh hưởng UX** — Khó đọc nhanh có bao nhiêu ca cần phản ứng hoặc sinh viên cần hỗ trợ.
- **Phân loại** — RENAME
- **Cải thiện** — Đặt tên theo phép tính thật. Nếu cần ca đang mở thì tính theo cửa sổ thi. Gộp phạm vi, mẫu số và độ mới theo biểu đồ.
- **Tiêu chí nghiệm thu** — Fixture đề đã xuất bản nhưng hết giờ không được tính là đang mở. Mỗi chỉ số CLO/CTT cho biết nguồn, mẫu số và trường hợp thiếu mẫu.
- **Công** — M

## UX-10 · SIMPLIFY

- **Mức độ** — P2
- **Bằng chứng và độ tin cậy** — Cao, source; chưa đo thời gian thao tác
- **Use Case** — UC09–10, UC17, UC35, UC47, UC95
- **Actor, module và route** — Mọi vai trò · shell, tìm kiếm, trang danh sách
- **Vị trí source** — src/components/velica/FilterBar/FilterBar.tsx; src/components/layouts/MainLayout/MainLayout.tsx:199; src/components/velica/GlobalSearch/GlobalSearchModal.tsx
- **Bằng chứng cụ thể** — FilterBar có state debounce nội bộ. Global search đi qua phím tắt, thiếu bằng chứng nút mở rõ ở shell.
- **Vấn đề** — Khám phá và khôi phục trạng thái tìm kiếm không nhất quán.
- **Nguyên nhân** — Điều khiển lọc, địa chỉ trang và lối tắt chưa dùng chung quy ước.
- **Ảnh hưởng nghiệp vụ** — Tăng công rà lớp, đề, người dùng khi chuyển danh sách → chi tiết → quay lại.
- **Ảnh hưởng UX** — Có khả năng lọc mất dấu hoặc người dùng không biết phím tắt.
- **Phân loại** — SIMPLIFY
- **Cải thiện** — Thống nhất tìm theo nội dung thuộc bảng; cho đường truy cập rõ tới Global Search nếu giữ.
- **Tiêu chí nghiệm thu** — Gõ, xóa, lọc không kết quả và quay lại giữ cùng truy vấn theo hợp đồng; thao tác tìm kiếm khả dụng bàn phím và mobile.
- **Công** — M

## UX-11 · ADD

- **Mức độ** — P2
- **Bằng chứng và độ tin cậy** — Trung bình, source; chưa kiểm tra AT
- **Use Case** — UC36–39, UC56–58, UC65, UC76
- **Actor, module và route** — Student/Teacher · editor câu hỏi, làm bài, xem lại
- **Vị trí source** — src/components/velica/QuestionView/QuestionView.tsx:43; src/components/velica/ImageFileField.tsx
- **Bằng chứng cụ thể** — Ảnh nội dung tất cả dùng cùng alt chung. Chưa thấy trường mô tả ảnh tương đương trong editor.
- **Vấn đề** — Ảnh là dữ liệu đề có thể không truyền tải được nghĩa cho người dùng screen reader.
- **Nguyên nhân** — Mô hình ảnh tệp thiếu metadata mô tả theo tác giả.
- **Ảnh hưởng nghiệp vụ** — Người không nhìn ảnh có nguy cơ không tiếp cận đầy đủ đề thi.
- **Ảnh hưởng UX** — Trải nghiệm làm bài mất công bằng nếu ảnh chứa manh mối cần thiết.
- **Phân loại** — ADD
- **Cải thiện** — Cho mô tả nội dung ảnh và phân biệt ảnh trang trí, tiếp tục dùng tệp tải lên.
- **Tiêu chí nghiệm thu** — Câu có ảnh mang nghĩa có văn bản thay thế phù hợp xuất hiện trong đề đã chốt; thử screen reader với ảnh, công thức và lựa chọn. Đối chiếu WCAG 1.1.1.
- **Công** — M

## UX-12 · REDESIGN

- **Mức độ** — P2
- **Bằng chứng và độ tin cậy** — Trung bình, source; reflow chưa đo
- **Use Case** — UC36–39, UC49–53, UC61, UC70–78, UC95
- **Actor, module và route** — Mọi vai trò · bảng, drawer, modal, wizard
- **Vị trí source** — src/styles/components.css; src/components/velica/RecordTable.tsx; src/pages/Teacher/Assessments/AssessmentBuilder/AssessmentBuilder.tsx
- **Bằng chứng cụ thể** — Có token và bảng chung, vẫn tồn tại scroll ngang cấu hình khác nhau, nhiều Segmented/Tabs và nút dài.
- **Vấn đề** — Các khung có thể thiếu phân cấp hoặc tràn ở viewport hẹp.
- **Nguyên nhân** — Ant Design, Bootstrap utilities và CSS theo module cùng định kiểu.
- **Ảnh hưởng nghiệp vụ** — Thao tác quan trọng có thể phải cuộn ngoài khung mới tìm thấy.
- **Ảnh hưởng UX** — Rủi ro chồng nút, focus bị che, tên dài khó đọc.
- **Phân loại** — REDESIGN
- **Cải thiện** — Chuẩn hóa headline/form/dialog và thành phần thao tác; giữ bảng scroll ngang có chủ đích.
- **Tiêu chí nghiệm thu** — Kiểm thử các viewport, 320 px và zoom 200%; không tràn trang do toolbar, focus thấy được, tên tiếng Việt dài không che hành động.
- **Công** — M

## UX-13 · FIX

- **Mức độ** — P2
- **Bằng chứng và độ tin cậy** — Cao, source; hành vi lỗi browser chờ kiểm
- **Use Case** — UC17–18, UC26–31, UC72, UC88
- **Actor, module và route** — Student/Teacher · chi tiết lớp, đề cương, kết quả
- **Vị trí source** — src/pages/Student/Classes/StudentClassDetail.tsx:89; src/components/velica/SyllabusView/SyllabusView.tsx:62
- **Bằng chứng cụ thể** — Chi tiết lớp tải Promise.all; đường lỗi không có catch/finally trong loader. Vùng chủ đề chỉ tắt loading khi promise resolve.
- **Vấn đề** — Lỗi một nguồn có thể giữ trạng thái đang tải, làm mất các phần dữ liệu vẫn có thể hiển thị.
- **Nguyên nhân** — Loading/error chưa tách theo vùng, thiếu xử lý lỗi chung.
- **Ảnh hưởng nghiệp vụ** — Người dùng chưa tiếp tục được khi một module phụ lỗi.
- **Ảnh hưởng UX** — Không rõ là đang tải, bị từ chối hay cần thử lại.
- **Phân loại** — FIX
- **Cải thiện** — Dùng trạng thái rõ theo nguồn, giữ dữ liệu đã tải và gắn thử lại nơi lỗi.
- **Tiêu chí nghiệm thu** — Mô phỏng lỗi lớp, đề cương và danh sách chủ đề độc lập. Loading kết thúc, lỗi có nút thử lại, dữ liệu hợp lệ không bị xóa.
- **Công** — M

## PM-14 · RELOCATE

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Cao, source; phạm vi V1 cần duyệt
- **Use Case** — UC01–104 · mặt demo và module ngoài đặc tả
- **Actor, module và route** — Guest/Admin · /demo, /admin/roles, /admin/notifications, /admin/maintenance
- **Vị trí source** — src/router/AppRouter.tsx:164,233–237; src/pages/Demo/DemoUseCases.tsx:162; backlog.md
- **Bằng chứng cụ thể** — Route demo công khai được thiết kế để chọn role fixture. Router chuyển hướng cho roles/notifications/maintenance. Backlog cũ ghi các khả năng quản trị đó, Report 3 chốt role cố định.
- **Vấn đề** — Ranh giới demo và V1 triển khai thật thiếu phân tách rõ tại build.
- **Nguyên nhân** — Legacy route và helper demo cùng nằm trong bundle ứng dụng.
- **Ảnh hưởng nghiệp vụ** — Nếu dùng bản này để triển khai, đường vào demo không có chỗ trong hợp đồng xác thực sản xuất.
- **Ảnh hưởng UX** — Người dùng có thể nhầm quản trị quyền động/bảo trì là mục đang hỗ trợ.
- **Phân loại** — RELOCATE
- **Cải thiện** — Tách launcher demo theo môi trường. Giữ role cố định và canonical links theo Report 3.
- **Tiêu chí nghiệm thu** — Build demo vẫn tới đủ UC fixtures. Build sản xuất không có lối chọn role demo. Alias cũ có đích và tài liệu giải thích.
- **Công** — M

## QA-15 · ADD

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Cao, khoảng trống kiểm thử xác định
- **Use Case** — UC49–59, UC71–78, UC80–87
- **Actor, module và route** — Teacher/Student · builder, take, results, appeals và gradebook
- **Vị trí source** — package.json; src/api/mocks/mockService.ts:1646,1844,2325; .ux-audit/evidence/mock-results.json
- **Bằng chứng cụ thể** — Không thấy bộ test e2e trong repository. Test mock chỉ chạy các bất biến nhỏ, chưa tạo được bằng chứng giao dịch đồng thời.
- **Vấn đề** — Chuỗi quyết định ảnh hưởng điểm chưa có bộ kiểm thử hồi quy xuyên role và phiên.
- **Nguyên nhân** — Demo UC catalog minh họa đường vào; thiếu harness browser/backend.
- **Ảnh hưởng nghiệp vụ** — Dễ đưa thay đổi gây sai điểm, thiếu audit hoặc cho xử lý trong sổ khóa.
- **Ảnh hưởng UX** — Lỗi chỉ xuất hiện ở cuối luồng hoặc khi hai người thao tác đồng thời.
- **Phân loại** — ADD
- **Cải thiện** — Gắn test theo thay đổi dữ liệu và nhánh hợp đồng trước khi phát hành.
- **Tiêu chí nghiệm thu** — Kiểm tra draft xung đột, đúng snapshot, nộp lặp, rubric thiếu, công bố, gửi đơn trùng, sổ khóa, mở sổ và audit trước/sau. Mỗi ca có assert server và giao diện.
- **Công** — L

## QA-16 · ADD

- **Mức độ** — P2
- **Bằng chứng và độ tin cậy** — Trung bình, chưa đo runtime
- **Use Case** — UC17, UC35, UC47, UC95, UC102
- **Actor, module và route** — Mọi vai trò · landing theo role, bảng dài, dashboard
- **Vị trí source** — vite.config.ts; src/router/AppRouter.tsx:29; src/pages/Admin/Dashboard/AdminDashboard.tsx:73
- **Bằng chứng cụ thể** — Route lazy-load có sẵn. Build và thống kê bundle xem metrics; không có Lighthouse/RUM trong đợt này.
- **Vấn đề** — Chưa có đường cơ sở để đánh giá độ trễ khi mở và thao tác.
- **Nguyên nhân** — Chưa có phép đo theo route, thiết bị và tập dữ liệu.
- **Ảnh hưởng nghiệp vụ** — Khó đặt ngưỡng chất lượng thực tế trước rollout.
- **Ảnh hưởng UX** — Chậm tải hoặc tương tác là rủi ro chưa xác nhận.
- **Phân loại** — ADD
- **Cải thiện** — Đo từng route trọng điểm, cache lạnh/ấm, bộ dữ liệu nhỏ/lớn.
- **Tiêu chí nghiệm thu** — Có log ba lần đo lab ghi phiên bản và cấu hình; ghi LCP/CLS, báo INP từ dữ liệu tương tác phù hợp; ghi riêng field khi có.
- **Công** — M

## UX-17 · SIMPLIFY

- **Mức độ** — P3
- **Bằng chứng và độ tin cậy** — Cao, source
- **Use Case** — UC13, UC18, UC36, UC48, UC76, UC102
- **Actor, module và route** — Các vai trò · shell, đề cương, kết quả, dashboard
- **Vị trí source** — src/styles/design-tokens.css; src/components/velica/SyllabusView/SyllabusView.tsx; src/styles/auth.css
- **Bằng chứng cụ thể** — Topbar đã bỏ tiêu đề lặp. Đề cương vẫn pha nhãn song ngữ, có heading hạng mục kiểu báo cáo và lớp tiện ích cục bộ.
- **Vấn đề** — Giọng văn và nền tảng thị giác chưa đồng đều dù đã có cấu phần dùng chung.
- **Nguyên nhân** — Một số màn kế thừa bản trình bày bảng biểu học vụ và nhãn demo.
- **Ảnh hưởng nghiệp vụ** — Dễ hiểu sai thuật ngữ giữa mô-đun.
- **Ảnh hưởng UX** — Tốn công quét tiêu đề và đọc giải thích trước tác vụ.
- **Phân loại** — SIMPLIFY
- **Cải thiện** — Dùng từ điển thống nhất và giữ thuật ngữ nguyên gốc khi có ích nghiệp vụ.
- **Tiêu chí nghiệm thu** — Cùng trường và trạng thái dùng cùng nhãn trong ba vai trò; tiêu đề export giữ thuật ngữ theo tài liệu; kiểm tra vi-VN.
- **Công** — S

## UX-18 · KEEP

- **Mức độ** — P3
- **Bằng chứng và độ tin cậy** — Cao, source
- **Use Case** — UC05/06, UC09/10, UC13, UC18, UC88
- **Actor, module và route** — Mọi vai trò · menu cá nhân, thông báo, lớp, đề cương
- **Vị trí source** — src/components/layouts/MainLayout/MainLayout.tsx; src/pages/Student/Classes/StudentClassDetail.tsx; src/components/velica/SyllabusView/SyllabusView.tsx
- **Bằng chứng cụ thể** — Có các shortcut hữu ích. Tiêu đề topbar và danh sách chủ đề lặp đã được bỏ ở worktree hiện hành.
- **Vấn đề** — Cần bảo vệ quyết định tinh gọn khỏi việc xóa lối vào theo ngữ cảnh.
- **Nguyên nhân** — Tên giống nhau đôi khi dẫn đến cùng dữ liệu trong một tác vụ khác.
- **Ảnh hưởng nghiệp vụ** — Mất đường đi nhanh nếu gom mọi entry point thành một.
- **Ảnh hưởng UX** — Quay lại từ lớp/đơn/bài làm cần giữ ngữ cảnh đang đọc.
- **Phân loại** — KEEP
- **Cải thiện** — Giữ lối tắt có mục đích, dẫn về cùng nguồn chính thay vì nhân bản logic.
- **Tiêu chí nghiệm thu** — Tab lớp, danh sách toàn hệ thống và liên kết thông báo có scope rõ. Header không sống lại nhãn lặp. Đích đến có một nguồn xử lý.
- **Công** — S

## BA-19 · ADD

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Cao, source
- **Use Case** — UC56–57, BR-10
- **Actor, module và route** — Student/Teacher · /student/assessments/:id/instructions, /student/assessments/:id/take
- **Vị trí source** — src/api/mocks/mockService.ts:1434; src/pages/Student/Assessments/AssessmentInstructions.tsx; src/pages/Teacher/Assessments/AssessmentBuilder/AssessmentBuilder.tsx
- **Bằng chứng cụ thể** — UC57 E2 yêu cầu chặn PIN sai khi bật. Mã ứng dụng chưa thấy trường PIN, cấu hình đề hoặc đối số PIN trên startExam. useCases.json mô tả nhánh bằng text.
- **Vấn đề** — Luồng PIN có điều kiện chưa được thực thi.
- **Nguyên nhân** — Mô hình ca và kiểm tra vào thi chưa biểu diễn tùy chọn PIN.
- **Ảnh hưởng nghiệp vụ** — Các ca cần PIN không thể nghiệm thu nhánh bắt buộc của UC57.
- **Ảnh hưởng UX** — Sinh viên chưa có cách nhập, sửa mã sai hoặc biết lý do không vào được ca có PIN.
- **Phân loại** — ADD
- **Cải thiện** — Chốt cách bật PIN theo SRS hiện hành và thực thi phía server. Giữ luồng đánh giá không bật PIN.
- **Tiêu chí nghiệm thu** — Ca bật PIN chặn mã thiếu/sai và giữ nguyên số attempt. Mã hợp lệ vào đúng một lượt. Ca tắt PIN không hiện trường nhập. Không đưa PIN vào payload hiển thị/lịch sử.
- **Công** — M

## BA-20 · ADD

- **Mức độ** — P1
- **Bằng chứng và độ tin cậy** — Cao, source
- **Use Case** — UC26–30, BR-27
- **Actor, module và route** — Teacher/Student · /teacher/lessons, /teacher/lessons/:id, /student/classes/:id?tab=syllabus
- **Vị trí source** — src/interfaces/velica.interfaces.ts:133; src/pages/Teacher/Lessons/components/LessonFormDrawer.tsx; src/pages/Teacher/Lessons/LessonDetail.tsx
- **Bằng chứng cụ thể** — BR-27 yêu cầu hiển thị định dạng hỗ trợ và tải tệp được cấp quyền. Mô hình Lesson chỉ có content; không thấy vòng đời attachment ở editor/service.
- **Vấn đề** — Vòng đời tệp bài giảng và quyền tải chưa có đường thực thi.
- **Nguyên nhân** — Mô hình và facade chỉ có chủ đề dạng nội dung.
- **Ảnh hưởng nghiệp vụ** — Giảng viên chưa phát hành được học liệu đính kèm theo scope đề cương.
- **Ảnh hưởng UX** — Sinh viên thiếu đường tải tài liệu từ ngữ cảnh lớp.
- **Phân loại** — ADD
- **Cải thiện** — Thực thi liên kết tệp và renderer đúng định dạng dự án, dùng dịch vụ tệp có kiểm scope.
- **Tiêu chí nghiệm thu** — Tạo/chỉnh bài có tệp được xem và tải bởi thành viên đủ quyền. Ngoài lớp bị chặn. Xóa/đổi tệp giữ câu hỏi dùng chung theo BR-28. Hiển thị lỗi định dạng rõ.
- **Công** — L
