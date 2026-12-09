# Rà soát UX và kế hoạch sửa luồng nghiệp vụ Velica

## Phạm vi và bằng chứng

- Phạm vi toàn bộ UC01–UC104 của Report 3, với năm luồng ưu tiên là đề cương, ngân hàng câu hỏi, soạn đề, chấm tự luận và phúc khảo. [Report 3](../docs/Report3_Software_Requirement_Specification.md) · [Danh mục use case](../docs/UC_List_Velica_Edu_De_Xuat_Gom.md)
- Đã đối chiếu màn hình, điều hướng và các điều kiện kiểm tra trong mã. Chạy thử nghiệp vụ bằng mock trong một tiến trình độc lập, dùng dữ liệu trong bộ nhớ. Không chỉnh mã ứng dụng trong đợt rà soát.
- Chưa thao tác trực tiếp trên trình duyệt. Đánh giá tải nhận thức và khả năng tìm nút dựa trên thứ tự, số lượng và trách nhiệm của các thành phần trong mã. Khoảng cách, độ tương phản, focus bàn phím, touch target và bố cục mobile cần xác nhận khi có bản chạy. [Ma trận UC01–UC104](UC-MATRIX.md)

## Kết luận

Mô hình hiện tại đặt nhiều quyết định nghiệp vụ vào từng màn, khiến người dùng phải tự nhớ đề thuộc lớp nào, dùng phiên bản đề cương nào, câu nào hợp lệ, điểm nào đã chính thức và đơn nào còn xử lý được. Cùng một thao tác có thể cho kết quả khác khi đi từ đề cương, ngân hàng, trình soạn đề hoặc phúc khảo. Cần thống nhất quy tắc và nguồn dữ liệu trước khi tinh gọn giao diện.

Bốn lỗi đã tái hiện trong tiến trình mock hoặc phép tính trích từ mã:

1. Cập nhật đề cương đang liên kết với danh sách CLO/hạng mục trống được chấp nhận. Sổ điểm lập tức mất các hạng mục. Sau khi xóa đề cương, lớp vẫn trỏ tới ID đã mất. [Mock service](../src/api/mocks/mockService.ts#L1018) · [Tính sổ điểm](../src/api/mocks/mockService.ts#L273)
2. Mock nhận câu nhiều đáp án chỉ có một lựa chọn đúng. Một đề chứa cùng ID câu hỏi hai lần vẫn xuất bản khi tổng điểm khớp. [Ngân hàng câu hỏi](../src/pages/Teacher/QuestionBank/QuestionList.tsx#L199) · [Xuất bản](../src/api/mocks/mockService.ts#L1394)
3. Khi yêu cầu 2 câu với tỷ lệ 25/25/25/25, ba ngăn đầu có đủ câu có thể trả tổng cộng 3 câu vì mỗi tỷ lệ 0,5 được làm tròn thành 1. Nhánh bù thiếu cũng có thể tự lấy từ mức Bloom khác. [Trình sinh đề](../src/components/velica/RandomExamGenerator/RandomExamGeneratorModal.tsx#L159)
4. Mock chấp nhận một câu tự luận 0 điểm với bộ tiêu chí trống và chuyển bài sang Đã chấm. Màn chấm hiện gửi 0 qua đường lưu điểm khi chưa có lựa chọn. [Màn chấm](../src/pages/Teacher/Assessments/ManualGrading.tsx#L175) · [Ghi điểm](../src/api/mocks/mockService.ts#L1791)

## Độ phủ và ranh giới kiểm tra

| Vai trò và vùng | Màn và trạng thái đã đọc | Bằng chứng | Kiểm tra còn lại |
| --- | --- | --- | --- |
| Khách, xác thực, hồ sơ | Đăng nhập, OTP, Google mô phỏng, thông báo, cập nhật hồ sơ và bảo mật | Route và điều kiện mock | Kiểm thử thông báo, form, phiên Web/Mobile và tích hợp xác thực |
| Giảng viên, thiết lập học phần | Danh sách/chi tiết/sửa đề cương, bài giảng, lớp, ghi danh, thành viên | Route, biểu mẫu và gọi service. Tái hiện sửa/xóa đề cương đã gắn | Tạo lớp, tìm kiếm, nhập lỗi dòng, lưu trữ và quyền truy cập trên trình duyệt |
| Giảng viên, ngân hàng và rubric | Danh sách, xem trước, tạo/sửa, Bloom, nhập/xuất, xóa | Mã form và dữ liệu. Tái hiện câu nhiều đáp án sai quy tắc | Bàn phím, ảnh/LaTeX, toàn bộ loại câu và mọi lỗi nhập |
| Giảng viên, ra đề | Tạo/nhân bản/lưu/sửa/xuất bản, sinh/chọn/thay/nhập câu | Mã generator, builder và service. Tái hiện tính số lượng và đề có ID trùng | Đi xuyên luồng đề nháp, sửa lỗi, giữ ngữ cảnh và đối chiếu bản xuất bản |
| Sinh viên, thi và nhận kết quả | Danh sách đề, hướng dẫn, làm bài, biên nhận, kết quả, đơn phúc khảo | Route, điều kiện tải đề, lưu câu và mở điểm | Mất mạng, hết giờ, nộp trùng, hết phiên và kích thước màn hình |
| Giảng viên, vận hành và chấm | Giám sát, ghi chú, bài đã chốt, chấm, công bố, điều chỉnh và xử lý đơn | Mã màn và service. Tái hiện rubric trống thành đã chấm | Giám sát thời gian thực, đồng thời, công bố và xử lý đơn trong sổ khóa |
| Giảng viên/sinh viên, sổ điểm và phân tích | Gán hạng mục, điểm ngoài, quyền hiển thị, khóa/mở, lịch sử, báo cáo CLO/CTT | Mã sổ điểm/phân tích và quan hệ đề cương | Không đủ mẫu, thiếu dữ liệu, điều chỉnh làm thay đổi tổng điểm và xuất báo cáo |
| Quản trị viên | Tài khoản, CSV, vòng đời, dashboard và audit | Route, màn, service | Kích hoạt thật, phiên bị thu hồi, phạm vi số liệu và phiên bản export |
| Demo UC | Chọn UC, chọn nhánh và mở màn nghiệp vụ theo vai trò | Catalog tĩnh và ánh xạ route | Kiểm tra từng nhánh bằng thao tác thực trên màn tương ứng. [Demo](../src/pages/Demo/DemoUseCases.tsx) |

## Phát hiện ưu tiên cao

| Mã | Mức | Bằng chứng và tác động | Kế hoạch và tiêu chí nghiệm thu | Công |
| --- | --- | --- | --- | --- |
| UX-01 | P0 | Editor có kiểm tra CLO và tổng trọng số, nhưng các thao tác tạo/sửa/xóa tại service chưa dùng chung ràng buộc, sổ điểm đọc đề cương hiện tại. Có thể mất dữ liệu quy chiếu của lớp. [Editor](../src/pages/Teacher/Syllabus/SyllabusEditorPage.tsx#L202) · [Danh sách](../src/pages/Teacher/Syllabus/SyllabusList.tsx#L60) · [Service](../src/api/mocks/mockService.ts#L1018) | Chuẩn hóa ID ổn định cho CLO/hạng mục. Dùng chung validate ở form và tầng nghiệp vụ. Hiện lớp/đề đang sử dụng, đóng băng phiên bản dùng cho lịch sử. Thử CLO trùng hoặc trống, trọng số sai, đổi/xóa CLO còn liên kết và sửa/xóa đề cương đang áp dụng. Lịch sử điểm giữ nguyên. | L |
| UX-02 | P0 | Danh sách CLO và ánh xạ bài học được gắn cứng trong generator. Generator nhận cả ngân hàng, tính số câu bằng làm tròn từng mức, tự bù thiếu và đổi câu qua các mức ràng buộc. Khi áp dụng, builder thay cả danh sách và điểm đang có. [Generator](../src/components/velica/RandomExamGenerator/RandomExamGeneratorModal.tsx#L91) · [Áp dụng vào đề](../src/pages/Teacher/Assessments/AssessmentBuilder/AssessmentBuilder.tsx#L4483) | Một bộ chọn chung cho thêm tay, sinh đề, đổi câu và rà CSV. Lọc trước theo đề cương phiên bản, chương, CLO, Bloom, loại câu, trạng thái và khả năng sử dụng. Xem số khả dụng từng ô, thiếu ô nào báo ô đó. Xem trước phương án và chênh lệch, giữ câu ghim, xác nhận rõ phần thêm/thay. Đúng số lượng, đúng tổng điểm, không trùng ID và không tự nới điều kiện. Tỷ lệ gợi ý UC49 lấy từ kết quả **chính thức của chính lớp**. | L |
| UX-03 | P0 | Ngân hàng cho chọn một đáp án đúng cho nhiều lựa chọn. Form dùng lựa chọn Bloom cố định và danh sách bài giảng tải chung. Mock nhận câu không hợp lệ và xóa theo ID dù đề nháp còn tham chiếu. [Form](../src/pages/Teacher/QuestionBank/QuestionList.tsx#L199) · [Bloom và bài giảng](../src/pages/Teacher/QuestionBank/QuestionList.tsx#L621) · [Service](../src/api/mocks/mockService.ts#L1157) | Dùng một trình soạn câu cho ngân hàng và lối tắt trong đề. Cấu hình theo từng loại câu, hiện quy tắc đáp án, khớp điền khuyết, rubric và preview đúng vai trò. Có bộ lọc đề cương/CLO/Bloom/loại/trạng thái. Thử câu không hợp lệ qua tạo, sửa, CSV và soạn trong đề. Chặn xóa cứng khi còn tham chiếu, báo các đề đang dùng và giữ snapshot đề đã xuất bản. | L |
| UX-04 | P0 | Màn chấm cộng thô các điểm tiêu chí rồi chặn bằng trần điểm. Trạng thái chưa chọn rubric có thể thành 0 và được đánh dấu đã chấm. Ô nhận xét chung đặt trong state riêng ngoài payload lưu. [Chấm bài](../src/pages/Teacher/Assessments/ManualGrading.tsx#L175) · [Nhận xét chung](../src/pages/Teacher/Assessments/ManualGrading.tsx#L698) · [Service](../src/api/mocks/mockService.ts#L1791) | Tách lưu tạm và hoàn tất. Tính từ rubric đóng băng có trọng số và hợp lệ đủ tiêu chí. Hiện trạng thái chưa chấm riêng khỏi 0 đã chọn. Lưu nhận xét chung rõ ràng nếu giữ trường này. Kiểm thử rubric 60/40, thang câu khác thang rubric, chấm thiếu một tiêu chí và nộp lại bản sửa. | L |
| UX-05 | P1 | Builder bắt chọn hạng mục ở bước đầu. Report 3 đặt gán hạng mục từ sổ điểm khi có điểm chính thức. Builder có nhiều đường thêm câu, sửa, nhập và sinh. Publish tạo/lưu đề rồi gọi xuất bản riêng. Nếu xuất bản thất bại khi đang tạo mới, nháp đã được tạo trong mock nhưng màn chưa đổi sang ID nháp đó. [Bước đầu](../src/pages/Teacher/Assessments/AssessmentBuilder/AssessmentBuilder.tsx#L649) · [Xuất bản](../src/pages/Teacher/Assessments/AssessmentBuilder/AssessmentBuilder.tsx#L1873) | Ba bước gồm Thông tin và lịch, Cấu trúc đề, Rà soát. Một thao tác chính mỗi bước, thanh tóm tắt số câu/điểm/lỗi, điều hướng tới lỗi. Bỏ hạng mục điểm bắt buộc khi soạn. Sau lỗi phát hành, giữ đúng nháp và không sinh nháp trùng. Xác nhận màn xem trước sinh viên và kết quả khóa phiên bản. | L |
| UX-06 | P1 | Có hai nơi ra quyết định cho cùng đơn, drawer của danh sách phúc khảo và chế độ phúc khảo trong màn chấm. Đơn đã xử lý vẫn hiện nhãn Chấm lại, trong khi service yêu cầu Pending. Sinh viên có điểm chính thức thấy nút gửi đơn trước khi service kiểm tra hạn, trùng và khóa sổ. [Danh sách phúc khảo](../src/pages/Teacher/Assessments/GradeAppeals.tsx#L257) · [Chấm bài](../src/pages/Teacher/Assessments/ManualGrading.tsx#L116) · [Service](../src/api/mocks/mockService.ts#L2023) | Một trang chi tiết đơn theo trạng thái, có bài đã nộp, điểm chính thức, lý do sinh viên, dự kiến trước/sau và một chỗ quyết định. Đơn đã xử lý mở ở chế độ xem. Giữ điều chỉnh hành chính ở kết quả bài thi khi không có đơn Pending. Mô phỏng sổ khóa, quá 72 giờ, gửi trùng và xác nhận đồng thời, điểm/audit phải khớp. | M |
| UX-07 | P1 | Nút công bố chủ yếu dựa vào tồn tại đề và đã công bố hay chưa. Điều kiện hết ca, đã chấm và sổ còn mở kiểm tra ở service sau thao tác. Thiếu cách tới bài còn vướng từ chính màn công bố. [UI công bố](../src/pages/Teacher/Assessments/AssessmentResults.tsx#L84) · [Điều kiện service](../src/api/mocks/mockService.ts#L1280) | Hiện danh sách điều kiện ngay trên Kết quả, đếm bài thiếu, dẫn vào hàng chờ đã lọc. Có bản xem trước tác động công bố. Tách công bố điểm bài thi, công khai cột sổ điểm và công khai tổng kết. | M |
| UX-08 | P2 | Một số thao tác quay lại danh sách chung hoặc dùng lịch sử trình duyệt, dù được mở từ lớp, hàng chờ hay đơn. Bộ lọc ngân hàng tìm chủ yếu theo nội dung, khó khoanh nhóm còn cần xử lý. [Quay lại chấm](../src/pages/Teacher/Assessments/ManualGrading.tsx#L244) · [Tìm ngân hàng](../src/pages/Teacher/QuestionBank/QuestionList.tsx#L316) | Đường dẫn giữ lớp, đề, tab và bộ lọc phù hợp. Danh sách có trạng thái rỗng, lỗi và chưa tải riêng. Kiểm tra browser Back, deep link và mở trực tiếp. | M |

## Ma trận trùng lặp và lối tắt

| Hai vị trí hiện tại | Nhận định | Quyết định |
| --- | --- | --- |
| Danh sách đề cương và trang biên tập đề cương | Trùng tác vụ tạo/sửa ở hai biểu mẫu | Dùng một editor, giữ nút tạo/sửa từ danh sách và chi tiết |
| Ngân hàng câu hỏi, builder và khu thêm nhanh trong builder | Cùng chỉnh cấu trúc câu nhưng bối cảnh khác nhau | Dùng chung form/validator. Giữ lối tắt theo đề, phân biệt thêm câu sẵn, tạo vào ngân hàng và sửa câu nguồn |
| Sinh đề, đổi câu và chọn thủ công | Cùng thay đổi tập câu, khác ý định | Giữ ba tác vụ dưới một khu Cấu trúc đề. Dùng chung nguồn đủ điều kiện và cảnh báo. Nới tiêu chí có xác nhận |
| Danh sách đề trong lớp và danh sách đề toàn hệ thống | Hai điểm vào theo bối cảnh hữu ích | Giữ hai lối tắt cùng trỏ chi tiết đề chuẩn, trong đó có tab Vận hành, Chấm, Kết quả và Phúc khảo |
| Hàng chờ chấm toàn bộ và hàng chờ theo đề | Phạm vi khác nhau | Dùng chung danh sách với bộ lọc ngữ cảnh. Quay lại đúng bộ lọc |
| Drawer xử lý phúc khảo và chế độ phúc khảo của màn chấm | Trùng quyền quyết định và ghi điểm | Dồn quyết định về trang chi tiết đơn. Màn chấm cung cấp bài và rubric để tham chiếu |
| Kết quả bài thi và sổ điểm lớp | Giá trị, phạm vi và thao tác công bố khác nhau | Giữ riêng, đặt tên nhất quán và dẫn chéo bằng đúng lớp/đề |

## Luồng đề xuất

1. **Chuẩn bị dữ liệu.** Mở đề cương → thông tin học phần → CLO → hạng mục điểm → rà lỗi và công bố phiên bản dùng cho lớp. Mở Ngân hàng câu hỏi từ môn/đề cương → chọn loại câu → viết nội dung → đáp án hoặc rubric → phân loại CLO/Bloom → xem trước → lưu. Màn chi tiết cho biết câu đã dùng trong đề nháp và bản đã phát hành.
2. **Ra đề.** Lớp → Bài đánh giá → Tạo đề. Bước 1 chọn lớp, tên, thang và lịch. Bước 2 chọn hoặc sinh câu theo ô mục tiêu và số khả dụng. Bước 3 xem trước đúng vai trò sinh viên, kiểm tổng điểm, câu trùng, rubric, lịch, ràng buộc và xác nhận xuất bản. Nháp có điểm vào từ danh sách và giữ nguyên khi quay lại sửa.
3. **Sinh đề.** Lấy phạm vi từ lớp và phiên bản đề cương. Cho chọn mục tiêu theo số câu hoặc tỷ lệ, làm tròn có tổng cố định, xử lý câu thuộc nhiều CLO mà chỉ lấy câu đó một lần. Preview liệt kê mục tiêu, số câu có thể dùng, số đã lấy, điểm và lý do thiếu. Cho thêm vào chỗ trống hoặc thay phần chọn. Hỗ trợ đề có câu tay ghim sẵn, câu thay thế giữ điều kiện của ô, tổng điểm tính theo đơn vị chính xác.
4. **Làm bài và vận hành.** Danh sách đề theo trạng thái → hướng dẫn và giờ đóng → bắt đầu/tiếp tục → trả lời và xem trạng thái lưu → xác nhận nộp → biên nhận. Giám sát có danh sách lượt, quan sát mang tính tham khảo, ghi chú, xem bài đã chốt và chốt hộ có lý do.
5. **Chấm và công bố.** Chọn đề → hàng chờ cần chấm → mở bài. Một vùng đọc bài, một vùng chọn tiêu chí theo rubric cố định, có tiến độ số câu cần chấm. Lưu tạm hoặc hoàn tất và đi bài tiếp theo. Kết quả chỉ bật công bố khi đạt điều kiện, cập nhật bản chính thức dùng cho sổ điểm và báo cáo.
6. **Phúc khảo.** Sinh viên mở kết quả chính thức → kiểm tra hạn và điều kiện → gửi đơn → theo dõi. Giảng viên chọn đơn Pending → đọc yêu cầu, bài, rubric và điểm trước đó → ghi quyết định/lý do → xem tác động → xác nhận. Lịch sử lưu người thao tác, điểm trước/sau và đối tượng bị ảnh hưởng.

## Thứ tự triển khai và điều kiện nghiệm thu

| Đợt | Thay đổi | Điều kiện qua đợt |
| --- | --- | --- |
| 0. Sửa sai dữ liệu | Chặn xuất bản đề trùng hoặc sai thang, chặn hoàn tất rubric trống, bảo toàn đề cương đã áp dụng. Kiểm tra cạnh tranh thao tác ở tầng nghiệp vụ. | Tái hiện bốn lỗi ở trên và xác nhận bản sửa chặn được. Mọi lỗi chỉ rõ dữ liệu cần sửa. |
| 1. Đề cương và Kho câu hỏi | Dùng chung model phiên bản, CLO, Bloom, hạng mục, rubric và validator. Gọn danh sách, editor theo loại câu, luồng nhập/xuất và trạng thái đang sử dụng. | Tạo hợp lệ, nhập lỗi dòng, chỉnh sửa khi có tham chiếu, quyền khác vai trò và dữ liệu cũ đều có tình huống kiểm thử. |
| 2. Builder và Sinh đề | Một nguồn câu đủ điều kiện, một ma trận, một preview, một đường xuất bản. Thêm/đổi câu, CSV, điểm, câu ghim, kiểm tra lịch và đề đã xuất bản. | Chọn 2 câu ở tỷ lệ 25/25/25/25 ra đúng 2. Thiếu ô báo rõ. Câu đã ghim còn nguyên. Tổng điểm bằng thang 10/100. Sửa câu nguồn không đổi đề đã phát hành. |
| 3. Chấm và Phúc khảo | Hàng chờ lọc theo việc cần làm. Chấm theo rubric có lưu tạm. Công bố có checklist. Đơn phúc khảo có chi tiết và audit. | Chấm thiếu, đánh giá 0 hợp lệ, lưu lỗi/kết nối gián đoạn, khóa sổ, phúc khảo trùng, quá hạn và đã xử lý đều có phản hồi đúng. |
| 4. Kiểm tra các nhánh còn lại | Hoàn thiện các điểm giao với sinh viên, giám sát, sổ điểm, báo cáo, hồ sơ và admin theo ma trận. Tạo tình huống được điều khiển trong bộ nhớ cho demo. | Mỗi UC có màn và lối vào phù hợp hoặc ghi rõ còn cần tích hợp. Các nhánh thường, thay thế, ngoại lệ quan trọng có kết quả thao tác và bằng chứng. |

Trong bản demo, giữ trạng thái cần cho thao tác trong bộ nhớ của tab. Dùng service có hợp đồng rõ cho sinh đề, kiểm tra hồ sơ và chuyển trạng thái. Trước khi nghiệm thu sản phẩm, xác nhận WebSocket, xác thực, gửi email, khôi phục bài sau tải lại và các thao tác đồng thời bằng dịch vụ backend.

### Các quyết định nghiệp vụ cần ghi nhận

- Report 3 mới là cơ sở về gán hạng mục điểm, phiên bản đề và đóng/mở sổ. Số câu theo từng ô, câu ghim và so sánh trước/sau là đề xuất UX để hiện rõ điều kiện.
- Chính sách nhập thành viên có dòng lỗi, phạm vi quan sát công bố và lưu giữ ghi chú, ngưỡng báo cáo cần xác nhận theo mục pending của Report 3. Phần trăm Bloom gợi ý cần số liệu từ điểm chính thức của lớp, hoặc trạng thái chưa có dữ liệu.
- Mức độ ưu tiên phản ánh tác động suy ra từ mã và yêu cầu. Khi có bản chạy, đi lại ít nhất theo ba vai trò, kiểm tra phím Tab, nút quay lại, desktop/mobile, rỗng/lỗi/thiếu quyền và các tình huống khóa phiên bản.
