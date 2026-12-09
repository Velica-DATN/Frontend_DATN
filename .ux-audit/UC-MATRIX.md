# Ma trận rà soát UC01–UC104

Phạm vi dựa trên Report 3. Mỗi dòng ghi việc cần kiểm tra hoặc sửa và ít nhất một nhánh nghiệm thu. Các bước ở đây được đối chiếu theo mã và tài liệu. Mức P0/P1 đánh dấu việc ưu tiên, các dòng còn lại nằm trong đợt kiểm tra toàn hệ thống. Xem bằng chứng, thứ tự và quy tắc dùng chung trong [báo cáo UX](FINDINGS.md).

## Tài khoản và hồ sơ

Trang đăng nhập, OTP và hồ sơ có thật trong mock. Google và phiên liên kênh cần tích hợp.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC01](../docs/Report3_Software_Requirement_Specification.md#uc01) | Register Account | Một luồng hồ sơ → OTP → kích hoạt. Kiểm thử email trùng, mã sai/hết hạn/đã dùng và gửi lại. |
| [UC02](../docs/Report3_Software_Requirement_Specification.md#uc02) | Sign In | Giữ một form đăng nhập với phản hồi sai thông tin, chờ kích hoạt, khóa và phiên đang chiếm kênh. Kiểm thử đích đến từng vai trò. |
| [UC03](../docs/Report3_Software_Requirement_Specification.md#uc03) | Sign In with Google | Google đang mô phỏng. Kiểm thử đã liên kết, tài khoản mới, xung đột, bị từ chối và chiếm kênh. Tích hợp Google cần backend. |
| [UC04](../docs/Report3_Software_Requirement_Specification.md#uc04) | Sign Out | Đăng xuất từ menu tài khoản, về đăng nhập, giữ phiên kênh kia theo SRS. Thử lệnh lặp và phiên đã hết hạn. |
| [UC05](../docs/Report3_Software_Requirement_Specification.md#uc05) | View Personal Profile | Mở hồ sơ của chính mình, nhãn dễ đọc, xử lý thiếu trường và phiên hết hạn. |
| [UC06](../docs/Report3_Software_Requirement_Specification.md#uc06) | Update Personal Profile | Một editor hồ sơ. Trường định danh và vai trò chỉ đọc. Thử bản cập nhật một phần, dữ liệu sai và phiên hết hạn. |
| [UC07](../docs/Report3_Software_Requirement_Specification.md#uc07) | Change Password | Đổi mật khẩu có yêu cầu rõ theo đặc tả. Kiểm thử mật khẩu hiện tại sai, lệch xác nhận, quy tắc độ mạnh và thu hồi phiên. |
| [UC08](../docs/Report3_Software_Requirement_Specification.md#uc08) | Reset Forgotten Password | Giữ giao diện email → mã → mật khẩu mới. Phản hồi email lạ giống email hợp lệ. Thử mã hết hạn, sai và dùng lại. |

## Thông báo

Ngăn thông báo và thao tác trạng thái có trong MainLayout.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC09](../docs/Report3_Software_Requirement_Specification.md#uc09) | View Personal Notifications | Giữ ngăn thông báo. Xử lý riêng chưa có thông báo, lỗi tải và liên kết đích mất quyền. |
| [UC10](../docs/Report3_Software_Requirement_Specification.md#uc10) | Mark Notifications as Read | Đánh dấu từng mục/tất cả, cập nhật số chưa đọc. Thao tác lặp giữ nguyên số và chỉ ảnh hưởng tài khoản hiện tại. |

## Đề cương

Có danh sách, chi tiết và editor. Ràng buộc và phiên bản dùng cho lớp cần làm lại.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC11](../docs/Report3_Software_Requirement_Specification.md#uc11) | Create Course Syllabus | P0. Một editor tạo đề cương. Kiểm tra mã trùng, ít nhất một CLO, hạng mục và trọng số 100% ở service. Thử tạo qua mọi điểm vào. |
| [UC12](../docs/Report3_Software_Requirement_Specification.md#uc12) | View Course Syllabus List | Danh sách đề cương có tìm mã/tên, phiên bản, vị trí đang dùng và lọc theo quyền. Thử rỗng, lỗi tải và hết quyền. |
| [UC13](../docs/Report3_Software_Requirement_Specification.md#uc13) | View Course Syllabus Details | Trang chi tiết hiển thị một phiên bản xác định, CLO, hạng mục, lớp dùng. Thử bản lưu trữ, lịch sử và truy cập không có quyền. |
| [UC14](../docs/Report3_Software_Requirement_Specification.md#uc14) | Update Course Syllabus | P0. Sửa bằng cùng editor với tạo. Cảnh báo tác động, giữ phiên bản cũ cho sổ điểm. Thử trùng CLO, xóa CLO đang dùng và revision cũ. |
| [UC15](../docs/Report3_Software_Requirement_Specification.md#uc15) | Delete Course Syllabus | P0. Trước khi xóa, hiển thị nơi đang tham chiếu. Đề cương đang được dùng chỉ được lưu trữ khi được phép. Lớp và lịch sử điểm vẫn mở được. |

## Lớp và thành viên

Có trang lớp và các tác vụ chính. Kiểm tra lại các nhánh bảo toàn lịch sử và xung đột.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC16](../docs/Report3_Software_Requirement_Specification.md#uc16) | Create Classroom | Form tạo lớp chọn phiên bản đề cương hợp lệ, hiện mã tham gia sau khi tạo. Thử không có đề cương, mã lớp trùng và quyền sai. |
| [UC17](../docs/Report3_Software_Requirement_Specification.md#uc17) | View Classroom List | Một danh sách lớp theo vai trò, tìm kiếm và trạng thái đang hoạt động/lưu trữ. Thử rỗng, lỗi và phạm vi được phân công. |
| [UC18](../docs/Report3_Software_Requirement_Specification.md#uc18) | View Classroom Details | Trang lớp là điểm vào chuẩn cho thành viên, đề, tài liệu và sổ. Kiểm thử thiếu quyền, lớp lưu trữ, liên kết sâu. |
| [UC19](../docs/Report3_Software_Requirement_Specification.md#uc19) | Update Classroom Details | Chỉ cho đổi đề cương khi lớp chưa có bài đánh giá. Hiện lý do trường bị khóa, kiểm tra lại nếu lớp phát sinh đề trong lúc sửa. |
| [UC20](../docs/Report3_Software_Requirement_Specification.md#uc20) | Enroll in Classroom by Join Code | Tham gia bằng mã 7 ký tự, rõ mã sai, lớp đầy, đã ghi danh, đã bị gỡ và sổ khóa. Ghi danh xong vào đúng lớp. |
| [UC21](../docs/Report3_Software_Requirement_Specification.md#uc21) | Update Classroom Status | Lưu trữ/khôi phục có kiểm tra ca đang mở, lượt đang làm và việc đang chốt. Lịch sử nộp bài, điểm và đơn vẫn đọc được. |
| [UC22](../docs/Report3_Software_Requirement_Specification.md#uc22) | View Classroom Members | Một tab thành viên, tìm theo định danh/tên, lọc hoạt động/đã gỡ. Tách quyền truy cập khỏi danh sách rỗng. |
| [UC23](../docs/Report3_Software_Requirement_Specification.md#uc23) | Add Student to Classroom | Dùng tìm tài khoản sinh viên đã có. Phản hồi trùng, sai vai trò và sổ khóa. Hiện đường khôi phục hồ sơ đã gỡ. |
| [UC24](../docs/Report3_Software_Requirement_Specification.md#uc24) | Import Classroom Roster | Mẫu CSV và preview theo dòng. Dữ liệu sai/trùng/tài khoản lạ có lý do. Xác nhận lại quyền, revision và chính sách lô đang chờ chốt. |
| [UC25](../docs/Report3_Software_Requirement_Specification.md#uc25) | Update Class Membership Status | Một thao tác thay đổi tư cách có xác nhận. Chặn khi ca/lượt đang hoạt động, sổ khóa hoặc đối tượng được bảo vệ. Giữ lịch sử. |

## Bài giảng và tài liệu

Có danh sách, chi tiết và form. Đối chiếu thứ tự, tệp và tham chiếu.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC26](../docs/Report3_Software_Requirement_Specification.md#uc26) | Create Lesson Material | Editor bài giảng có đề cương và thứ tự duy nhất, hỗ trợ nội dung và tệp theo quyền. Thử thiếu nội dung/thứ tự trùng/tệp sai. |
| [UC27](../docs/Report3_Software_Requirement_Specification.md#uc27) | View Lesson Material List | Danh sách bài giảng theo đề cương, thứ tự rõ. Sinh viên mở phiên bản được dùng ở lớp. Thử chưa có bài và đổi phạm vi. |
| [UC28](../docs/Report3_Software_Requirement_Specification.md#uc28) | View Lesson Material Details | Chi tiết bài giảng ưu tiên nội dung, tải tệp theo quyền và nguồn đề cương. Thử link hỏng, nội dung rỗng và không được tải. |
| [UC29](../docs/Report3_Software_Requirement_Specification.md#uc29) | Update Lesson Material | Dùng chung editor tạo/sửa. Kiểm tra xung đột vị trí, quyền và bản sửa đồng thời. Hiện việc đổi thứ tự ảnh hưởng bài nào. |
| [UC30](../docs/Report3_Software_Requirement_Specification.md#uc30) | Delete Lesson Material | Trước khi xóa, hiện liên kết tài liệu bị gỡ. Câu hỏi chia sẻ còn nguyên. Kiểm thử khi bài đang liên kết với ngân hàng. |

## Bloom và ngân hàng câu hỏi

Có màn Bloom, ngân hàng, tạo/sửa và CSV. Đường tạo đang dùng các quy tắc khác nhau.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC31](../docs/Report3_Software_Requirement_Specification.md#uc31) | View Cognitive Level List | Danh sách Bloom thật từ cấu hình, hiện số câu dùng từng mức. Kiểm tra mức mới xuất hiện ở form câu và trình sinh đề. |
| [UC32](../docs/Report3_Software_Requirement_Specification.md#uc32) | Create Bloom Cognitive Level | Tạo mã Bloom viết hoa, duy nhất, đúng ký tự hỗ trợ. Giải thích mã trùng/sai, lấy danh sách mới sau khi tạo. |
| [UC33](../docs/Report3_Software_Requirement_Specification.md#uc33) | Update Bloom Cognitive Level | Sửa nhãn/mô tả theo quyền và revision. Phiên bản đã phát hành vẫn giữ phân loại cũ. Kiểm thử mã trùng và đổi từ màn đã mở. |
| [UC34](../docs/Report3_Software_Requirement_Specification.md#uc34) | Delete Bloom Cognitive Level | Hiện câu và đề tham chiếu trước khi xóa mức. Chặn mức đang dùng và báo cách xử lý khi muốn thay. |
| [UC35](../docs/Report3_Software_Requirement_Specification.md#uc35) | View Question Bank | P1. Ngân hàng có bộ lọc đề cương, chương, CLO, Bloom, loại và trạng thái. Tìm mã/nội dung, giữ bộ lọc khi quay lại. |
| [UC36](../docs/Report3_Software_Requirement_Specification.md#uc36) | View Question Details | Một màn xem chi tiết có preview học viên, đáp án/rubric cho giảng viên, CLO/Bloom và nơi đang dùng. Thử ảnh lỗi, LaTeX và quyền. |
| [UC37](../docs/Report3_Software_Requirement_Specification.md#uc37) | Create Assessment Question | P0. Một editor theo năm loại câu. Kiểm đúng số đáp án, quy tắc điền khuyết, rubric và phân bổ CLO. Thử lỗi qua mọi điểm vào. |
| [UC38](../docs/Report3_Software_Requirement_Specification.md#uc38) | Import Questions into Question Bank | Nhập câu mới vào ngân hàng. Demo CSV hiện hẹp. Hoàn thiện cấu trúc đáp án/CLO/rubric theo mẫu được duyệt, báo lỗi dòng và xác nhận lô một lần. |
| [UC39](../docs/Report3_Software_Requirement_Specification.md#uc39) | Update Assessment Question | P0. Dùng chung validator với tạo. Hiện tác động của sửa câu dùng trong nháp. Thử đổi loại, revision cũ và đề đã xuất bản. |
| [UC40](../docs/Report3_Software_Requirement_Specification.md#uc40) | Delete Question from Bank | P0. Chặn xóa cứng câu còn được nháp tham chiếu. Hiện đề liên quan và đường thay câu. Đề phát hành vẫn đọc được snapshot. |
| [UC41](../docs/Report3_Software_Requirement_Specification.md#uc41) | Export Question Bank | Xuất theo phạm vi bộ lọc và quyền. Hiện tổng số dòng trước khi xuất. Thử không có dữ liệu và lỗi tạo file. |

## Rubric

Có danh sách, chi tiết, editor. Cần kiểm tra toàn bộ ràng buộc và phiên bản.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC42](../docs/Report3_Software_Requirement_Specification.md#uc42) | View Grading Rubric List | Danh sách rubric tìm theo tên/phiên bản với nhãn đang dùng và lưu trữ. Thử bộ lọc, thiếu quyền và danh sách rỗng. |
| [UC43](../docs/Report3_Software_Requirement_Specification.md#uc43) | View Grading Rubric Details | Chi tiết rubric xem tiêu chí, trọng số, mức và nơi đang dùng. Phiên bản đóng băng trong đề chỉ đọc. |
| [UC44](../docs/Report3_Software_Requirement_Specification.md#uc44) | Create Grading Rubric | Tạo rubric từ editor chung, kiểm trọng số 100%, mức tiêu chí hợp lệ. Có preview khi áp dụng cho câu thang điểm khác. |
| [UC45](../docs/Report3_Software_Requirement_Specification.md#uc45) | Update Grading Rubric | Sửa rubric có kiểm revision, giải thích phạm vi áp dụng. Màn chấm đề đã phát hành tiếp tục dùng ảnh chụp trước sửa. |
| [UC46](../docs/Report3_Software_Requirement_Specification.md#uc46) | Delete Grading Rubric | Kiểm tham chiếu trước khi xóa/lưu trữ. Cảnh báo đối tượng bị ảnh hưởng và bảo toàn bản chấm lịch sử. |

## Soạn và xuất bản đề

Có builder, sinh đề, nhân bản và CSV. Đây là nhóm cần thiết kế lại nhiều nhất.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC47](../docs/Report3_Software_Requirement_Specification.md#uc47) | View Teacher Assessment List | Danh sách đề của giảng viên theo lớp, lịch và việc kế tiếp. Giữ lối tắt từ lớp, cùng điểm vào chi tiết. |
| [UC48](../docs/Report3_Software_Requirement_Specification.md#uc48) | View Teacher Assessment Details | Chi tiết đề chuẩn với thông tin, trạng thái, quyền và tab tác vụ. Mở deep link đúng lớp và đúng bản đề. |
| [UC49](../docs/Report3_Software_Requirement_Specification.md#uc49) | Create Assessment Draft | P0. Tạo nháp trong ba bước. Tập câu theo phạm vi lớp. Gợi ý từ điểm chính thức của chính lớp. Thử không đủ dữ liệu và thiếu câu theo ô. |
| [UC50](../docs/Report3_Software_Requirement_Specification.md#uc50) | Duplicate Assessment as Draft | Nhân bản thành nháp độc lập. Hiện câu nguồn hoặc rubric còn thiếu. Thử giữ nguyên nguồn, bỏ lịch/điểm/lượt cũ và mở đúng nháp mới. |
| [UC51](../docs/Report3_Software_Requirement_Specification.md#uc51) | Import Question List into Draft from CSV | Nhập mã câu vào nháp đang có. Preview vị trí, điểm và quyền. Thử mã sai/trùng, import lặp, lớp sai, revision cũ và giữ câu hiện hữu. |
| [UC52](../docs/Report3_Software_Requirement_Specification.md#uc52) | Update Assessment Draft | Dùng chung builder tạo/sửa với cảnh báo thay lớp ảnh hưởng câu đã chọn. Kiểm revision, sổ khóa và điều hướng khi chưa lưu. |
| [UC53](../docs/Report3_Software_Requirement_Specification.md#uc53) | Publish Assessment | P0. Preview sinh viên và checklist lịch, quyền, điểm, câu trùng, rubric, snapshot. Publish thất bại giữ nháp hiện tại. Thử xác nhận lặp/cạnh tranh. |
| [UC54](../docs/Report3_Software_Requirement_Specification.md#uc54) | Delete Assessment Draft | Xóa/lưu trữ nháp có xác nhận đúng đối tượng. Thử đề vừa phát hành, thiếu quyền và lịch sử nguyên vẹn. |

## Tiếp cận đề và làm bài

Có điều hướng, phiên làm bài và biên nhận trong mock. Xác nhận mất mạng và cutoff với backend.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC55](../docs/Report3_Software_Requirement_Specification.md#uc55) | View Student Assessment List | Sinh viên thấy đề được giao, nhóm theo trạng thái mở/chờ/đã nộp. Thử refresh, phạm vi lớp và trạng thái không có bài. |
| [UC56](../docs/Report3_Software_Requirement_Specification.md#uc56) | View Available Assessment Details | Chi tiết hiển thị lịch, thời lượng, quy chế và hành động có thể làm. Thử ca vừa đóng, còn lượt đang dở và đã nộp. |
| [UC57](../docs/Report3_Software_Requirement_Specification.md#uc57) | Start or Resume Exam Attempt | Bắt đầu/tiếp tục một lượt, phân biệt thay đổi đang chờ với dịch vụ đã nhận. Demo trong bộ nhớ, kiểm thử mất mạng, tải lại trên backend và cutoff. |
| [UC58](../docs/Report3_Software_Requirement_Specification.md#uc58) | Submit Exam | Xác nhận nộp và biên nhận thật từ mock/service. Thử nhấn lặp, mất phản hồi, nộp khi hết giờ và phục hồi biên nhận. |

## Giám sát và vận hành

Có monitor, ghi chú và xem bài đã chốt. Các nhánh WebSocket và phân quyền cần nghiệm thu.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC59](../docs/Report3_Software_Requirement_Specification.md#uc59) | Finalize Student Exam Attempt | Chốt hộ hiển thị lần lưu có hiệu lực và yêu cầu lý do. Thử đồng thời sinh viên nộp/hết giờ, trả cùng biên nhận. |
| [UC60](../docs/Report3_Software_Requirement_Specification.md#uc60) | View My Proctoring Summary | Sinh viên xem tóm tắt được phép sau khi đóng. Phân biệt chưa đóng, không có quan sát và không có quyền. Chốt phạm vi trường công bố. |
| [UC61](../docs/Report3_Software_Requirement_Specification.md#uc61) | View Exam Attempt List | Giám sát ca thi theo danh sách được phân công. Thử các trạng thái lượt, tải lỗi, quyền và cập nhật chậm. |
| [UC62](../docs/Report3_Software_Requirement_Specification.md#uc62) | View Student Violation List | Danh sách quan sát theo ca, lượt và thời gian. Phân biệt rỗng, dữ liệu chưa sẵn sàng và bị từ chối. |
| [UC63](../docs/Report3_Software_Requirement_Specification.md#uc63) | View Student Violation Details | Chi tiết quan sát có dấu thời gian, loại sự kiện và ngữ cảnh. Thử quan sát trùng, không còn hoặc ngoài phạm vi. |
| [UC64](../docs/Report3_Software_Requirement_Specification.md#uc64) | Export Exam Operations Report | Xuất dữ liệu vận hành được phép theo ca. Thử tập rỗng, lỗi xuất và không đưa đáp án/điểm vào file. |
| [UC65](../docs/Report3_Software_Requirement_Specification.md#uc65) | View Student Exam Submission | Mở bài đã chốt theo đúng thứ tự và câu bỏ trống. Thử lượt đang làm, sai quyền và dữ liệu không tìm thấy. |
| [UC66](../docs/Report3_Software_Requirement_Specification.md#uc66) | View Exam Session Notes | Ghi chú ca thi trên màn vận hành, rỗng và thiếu quyền có phản hồi riêng. Thử tải lại danh sách và ca khác. |
| [UC67](../docs/Report3_Software_Requirement_Specification.md#uc67) | Create Exam Session Note | Thêm ghi chú với nội dung hợp lệ và báo đã lưu. Thử nội dung trống, mất quyền và lưu hai lần. |
| [UC68](../docs/Report3_Software_Requirement_Specification.md#uc68) | Update Exam Session Note | Sửa ghi chú hiển thị bản mới và người cập nhật. Thử bản vừa bị sửa/xóa, ngoài phạm vi và lưu lỗi. |
| [UC69](../docs/Report3_Software_Requirement_Specification.md#uc69) | Delete Exam Session Note | Xóa ghi chú có xác nhận và quy tắc lưu giữ. Thử ghi chú đã dùng trong báo cáo, đã xóa và thiếu quyền. |

## Chấm, điểm chính thức và phúc khảo

Có hàng chờ, màn chấm, công bố và đơn. Cần thống nhất luồng hoàn tất và quyết định.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC70](../docs/Report3_Software_Requirement_Specification.md#uc70) | View Manual Grading Queue | Hàng chờ ưu tiên việc chưa chấm, lọc theo lớp/đề/trạng thái, quay lại đúng bộ lọc. Thử rỗng, tải lỗi và bài vừa hoàn tất. |
| [UC71](../docs/Report3_Software_Requirement_Specification.md#uc71) | Grade Essay Submission | P0. Màn chấm hai vùng với rubric đóng băng có trọng số, lưu tạm và hoàn tất. Thử tiêu chí thiếu, 0 hợp lệ, sai thang, sổ khóa và xung đột. |
| [UC72](../docs/Report3_Software_Requirement_Specification.md#uc72) | View Assessment Results | Kết quả có bộ lọc, trạng thái bài và số liệu từ đúng lớp/đề. Thử chưa có bài, điểm tạm và mốc Công bố. |
| [UC73](../docs/Report3_Software_Requirement_Specification.md#uc73) | Publish Official Exam Grades | Checklist hết ca, chấm xong và sổ mở. Thử bài chưa chấm, sổ khóa, công bố lặp và sinh viên thấy đúng phiên bản. |
| [UC74](../docs/Report3_Software_Requirement_Specification.md#uc74) | Override Student Grade | Điều chỉnh điểm chính thức với lý do, before/after và audit. Thử đề chưa công bố, đơn Pending, sai thang, khóa hoặc revision cũ. |
| [UC75](../docs/Report3_Software_Requirement_Specification.md#uc75) | Export Assessment Grade Report | Xuất bảng điểm đề theo phạm vi đang xem. Thử rỗng/lỗi, quyền và hiển thị riêng chưa chấm, vắng, điểm 0. |
| [UC76](../docs/Report3_Software_Requirement_Specification.md#uc76) | View Exam Results | Giữ kết quả/biên nhận tách rõ. Hiện điểm cá nhân chính thức và lời giải khi được phép. Thử chưa công bố, ngoài quyền và lời giải chưa mở. |
| [UC77](../docs/Report3_Software_Requirement_Specification.md#uc77) | Submit Grade Appeal | Hiện hạn 72 giờ và điều kiện từ trang kết quả. Khi đã gửi, dẫn tới đơn. Thử hết hạn, trùng, sổ khóa và gửi lại sau gián đoạn. |
| [UC78](../docs/Report3_Software_Requirement_Specification.md#uc78) | Resolve Student Grade Appeal | P1. Một nơi xử lý đơn Pending, đọc bài và so sánh trước/sau điểm, yêu cầu lý do. Thử chấp nhận, từ chối, xung đột và sổ khóa. |
| [UC79](../docs/Report3_Software_Requirement_Specification.md#uc79) | Track Grade Appeal Status | Sinh viên xem timeline và lý do, giảng viên tìm đơn theo đề/trạng thái. Thử thiếu đơn, mở sai quyền và đơn đã xử lý chỉ đọc. |

## Sổ điểm

Có mapping, khóa/mở, công khai và lịch sử. Phụ thuộc phiên bản đề cương và điểm chính thức.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC80](../docs/Report3_Software_Requirement_Specification.md#uc80) | Map Assessments to Syllabus Grade Item | P1. Gán đúng bài đã có điểm chính thức cùng lớp vào một hạng mục. Thử trùng mapping, khác lớp, thiếu điểm và ba cách tính. |
| [UC81](../docs/Report3_Software_Requirement_Specification.md#uc81) | View Classroom Gradebook | Sổ điểm hiển thị theo phiên bản đề cương, nguồn từng cột và trạng thái thiếu/0. Thử lớp cũ, danh sách rỗng và quyền. |
| [UC82](../docs/Report3_Software_Requirement_Specification.md#uc82) | Set Gradebook Visibility | Công khai điểm thành phần độc lập khỏi tổng kết. Tổng chỉ công khai khi khóa. Thử mở lại, chưa có tổng, sinh viên khác và revision cũ. |
| [UC83](../docs/Report3_Software_Requirement_Specification.md#uc83) | Record Offline Gradebook Marks | Nhập điểm ngoài hệ thống theo nguồn hạng mục, xác nhận lưu và audit. Thử điểm 0, vượt thang, cột đã gán đề và sổ khóa. |
| [UC84](../docs/Report3_Software_Requirement_Specification.md#uc84) | Export Classroom Gradebook | Xuất sổ đúng phiên bản và quyền. Excel hoặc CSV UTF-8 BOM theo đặc tả. Thử lọc, rỗng và lỗi tạo tệp. |
| [UC85](../docs/Report3_Software_Requirement_Specification.md#uc85) | Lock Final Classroom Gradebook | Checklist đủ điểm, ca kết thúc, công bố xong, không còn đơn Pending. Cảnh báo hạn phúc khảo còn mở và xác nhận. Thử thay đổi đồng thời. |
| [UC86](../docs/Report3_Software_Requirement_Specification.md#uc86) | Unlock Final Classroom Gradebook | Mở lại với lý do, quyền và revision. Tổng kết về Riêng tư, giữ điểm và chế độ từng cột. Thử sai quyền và mở đồng thời. |
| [UC87](../docs/Report3_Software_Requirement_Specification.md#uc87) | View Classroom Grade Audit Trail | Lịch sử có thao tác, người thực hiện, thời điểm, lý do và giá trị trước/sau bằng nhãn đọc được. Phạm vi đúng lớp, thử rỗng và thiếu quyền. |

## Tiến độ, CLO và CTT

Có màn của hai vai trò và báo cáo. Xác nhận mẫu, công thức và dữ liệu thiếu.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC88](../docs/Report3_Software_Requirement_Specification.md#uc88) | View My Classroom Performance | Sinh viên chỉ thấy cột công khai, tổng kết đã khóa và tiến độ CLO của mình. Thử dữ liệu thiếu, tổng riêng tư và bị gỡ khỏi lớp. |
| [UC89](../docs/Report3_Software_Requirement_Specification.md#uc89) | Analyze Classroom Performance | Báo cáo lớp có mẫu số, tập dữ liệu và phiên bản chính thức. Giữ bộ lọc nhóm điểm khi chuyển sang CLO. Thử chưa đủ dữ liệu. |
| [UC90](../docs/Report3_Software_Requirement_Specification.md#uc90) | Analyze Classroom CLO Attainment | CLO từ phân bổ đóng băng và điểm chính thức có trọng số. Thử một câu nhiều CLO, mẫu số 0 và biên ngưỡng. |
| [UC91](../docs/Report3_Software_Requirement_Specification.md#uc91) | View Student Progress in Classroom | Chi tiết tiến độ sinh viên từ đúng roster/quyền, chỉ số có nguồn. Thử thành viên đã gỡ, dữ liệu ít và liên kết ngoài lớp. |
| [UC92](../docs/Report3_Software_Requirement_Specification.md#uc92) | Export Classroom Analytics Report | Xuất báo cáo đúng bộ lọc, phiên bản và đối tượng được phép. Thử tập rỗng, thiếu quyền và lỗi tạo tệp. |
| [UC93](../docs/Report3_Software_Requirement_Specification.md#uc93) | Analyze Exam Item Quality | CTT có đề/phiên bản, cỡ mẫu và trạng thái chưa đủ. Thử dưới 5 bài hoàn chỉnh, biên 5 bài, đồng điểm và nhóm 27%. |

## Tài khoản quản trị và vận hành

Có màn quản lý, CSV, tổng quan và audit. Điều kiện kích hoạt, quyền và khoảng thời gian cần kiểm tra.

| UC | Tác vụ | Việc cần sửa hoặc nghiệm thu |
| --- | --- | --- |
| [UC94](../docs/Report3_Software_Requirement_Specification.md#uc94) | Provision User Account | Cấp Student/Teacher trên một form với loại tài khoản cố định, phản hồi trạng thái kích hoạt. Kiểm trùng email, tài khoản Admin và gửi thất bại. |
| [UC95](../docs/Report3_Software_Requirement_Specification.md#uc95) | View System User List | Danh sách admin tìm và lọc vai trò, truy cập, lưu trữ. Phân biệt rỗng/lỗi/thiếu quyền. Thử truy cập và mục đã lưu trữ. |
| [UC96](../docs/Report3_Software_Requirement_Specification.md#uc96) | Import Teacher Accounts from CSV | Preview CSV giảng viên có lỗi theo dòng và xác nhận lô. Thử email trùng, lỗi gửi liên kết, xác nhận lặp và tài khoản chờ kích hoạt. |
| [UC97](../docs/Report3_Software_Requirement_Specification.md#uc97) | Update User Account | Cập nhật trường hồ sơ cho phép tại một màn. Thử sửa vai trò, đổi trạng thái ngoài luồng, định danh trùng và bản ghi cũ. |
| [UC98](../docs/Report3_Software_Requirement_Specification.md#uc98) | Set Account Access Status | Khóa hoặc mở quyền truy cập bằng thao tác rõ ràng và audit. Thử tài khoản Admin được bảo vệ, tranh chấp và thu hồi phiên. |
| [UC99](../docs/Report3_Software_Requirement_Specification.md#uc99) | Reset User Password | Admin gửi yêu cầu khôi phục đến kênh cho phép, UI báo trạng thái gửi. Thử đang có yêu cầu, lỗi gửi, không hợp lệ và protected. |
| [UC100](../docs/Report3_Software_Requirement_Specification.md#uc100) | Update Account Archive Status | Lưu trữ/khôi phục với check danh tính trùng, phụ thuộc và trạng thái. Lịch sử học tập còn đầy đủ. Thử thao tác lặp. |
| [UC101](../docs/Report3_Software_Requirement_Specification.md#uc101) | Delete User Account | Xóa vĩnh viễn chỉ từ tài khoản đã lưu trữ đủ điều kiện, xác nhận và lý do. Thử kích hoạt, tham chiếu lịch sử, thay đổi đồng thời. |
| [UC102](../docs/Report3_Software_Requirement_Specification.md#uc102) | View Platform Analytics Dashboard | Dashboard tổng hợp theo khoảng thời gian, nguồn và thời điểm cập nhật. Thử dữ liệu chậm/chưa sẵn sàng và quyền. |
| [UC103](../docs/Report3_Software_Requirement_Specification.md#uc103) | Export System Statistics | Xuất số liệu dùng đúng bộ lọc dashboard, hiện thời điểm/phạm vi và trạng thái tạo tệp. Thử dữ liệu trống và export lỗi. |
| [UC104](../docs/Report3_Software_Requirement_Specification.md#uc104) | View System Audit Trail | Nhật ký hệ thống lọc theo người thực hiện, loại và khoảng thời gian trong quyền. Thử không có kết quả và giới hạn truy cập. |
