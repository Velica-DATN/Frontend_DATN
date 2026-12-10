# Luồng nghiệp vụ và kịch bản QA

Các bước AS-IS bên dưới là đường dẫn đọc từ mã trừ những chỗ có ID evidence. Không đo số click hoặc tỷ lệ hoàn thành từ source.

| Luồng | AS-IS | TO-BE và handoff | Nhánh nghiệm thu |
| --- | --- | --- | --- |
| Đăng ký → xác minh → phiên (UC01–08) | Form và OTP mock, có đổi vai theo fixture demo. | Guest nhập hồ sơ → nhận mã → kích hoạt → phiên theo kênh → workspace đúng loại tài khoản. | Sai/hết hạn/tái sử dụng mã, email trùng, Google hủy, hai yêu cầu cùng kênh, logout một kênh. E-LOGIN và E-SESSION chỉ đo mock. |
| Chuẩn bị lớp → đề cương → chủ đề (UC11–30) | Lớp chọn đề cương, đề cương có fork khi áp dụng, chủ đề còn thiếu ràng buộc trong service. | Giảng viên soạn đề cương → rà CLO và hạng mục → gán phiên bản cho lớp → cập nhật chủ đề trong đúng scope → ghi danh. | Thiếu CLO, trọng số sai, bài giảng trùng thứ tự, mã lớp sai, hết chỗ, học viên bị chặn, lớp đang có ca. E-SYLLABUS/E-JOIN/E-LESSON. |
| Chủ đề → ngân hàng → rubric (UC31–46) | Câu hỏi và Bloom có form/preview. CSV có xem trước. | Chọn scope → soạn/nhập → xem trước đề và đáp án theo chế độ → xác thực liên kết → lưu/cập nhật. | Loại câu sai đáp án, ảnh có nội dung thay thế, sai CLO, CSV/Excel/Word lỗi dòng, rubric đang dùng, xóa còn tham chiếu. E-QUESTION. |
| Tạo đề → chọn/sinh → rà soát → phát hành (UC47–54) | Builder ba bước, scope theo lớp, preview, lưu revision và publish snapshot. | Chọn lớp/phiên bản → lấy ứng viên hợp lệ → khóa bộ câu/điểm → hiển thị điều kiện → phát hành đúng revision → điều hướng tới chi tiết ca. | Thiếu câu theo ô, đổi lớp, trùng ID, CSV sai, xung đột, publish lỗi không mất bản nháp, snapshot bất biến. E-AUTHOR mới kiểm tra nháp/CSV. |
| Sinh viên → attempt → giám thị → biên nhận (UC55–69) | Mock có autosave/revision, chốt hộ, monitor polling và hồi đáp theo ca fixture. | Kiểm tra điều kiện → mở/tiếp tục attempt → phân biệt pending và server đã ghi → chốt bằng nguồn dữ liệu chung → biên nhận ổn định. Giám thị chỉ hành động trong ca được giao. | Trước/sau giờ, sai quyền/PIN, tải lại/mất kết nối, nộp lặp, nộp cùng chốt hộ, dữ liệu cũ và không kết luận từ một tín hiệu. E-ATTEMPT/E-OPERATIONS chưa chạy đa client. |
| Chấm → công bố → sinh viên xem (UC70–76) | Có hàng chờ, chấm rubric, readiness và công bố trong mock. | Hàng chờ dẫn đúng bài → chấm nháp/hoàn tất → rà điều kiện → công bố điểm → sinh viên thấy điểm theo quyền. | Rubric thiếu/0 điểm có chủ ý, thiếu bài, chưa đóng ca, sổ khóa, tải lỗi, điểm chưa công bố, ghim đúng version rubric. |
| Phúc khảo → sổ → kiểm toán (UC77–87) | Đơn và bài làm cùng trang, dùng chung đường xem rubric, sổ tách tab. | Student xem hạn/điều kiện → gửi một đơn → Teacher đối chiếu và ghi lý do → giao dịch cập nhật đơn/điểm/audit/projection → Student theo dõi. | Đơn trùng, quá hạn, sổ khóa, hai quyết định đồng thời, mở sổ đổi visibility theo SRS và không tự đổi điểm. E-LOCK chỉ thử ID thiếu và đọc lý do fixture. |
| Điểm → CLO và CTT (UC88–93) | Có phổ điểm, CLO, sinh viên và P/D. Dùng số liệu report tại mock. | Chọn phạm vi → thấy nguồn và mẫu số → phát hiện thiếu dữ liệu → tìm nhóm/câu hỏi cần xem → xuất cùng phạm vi. | Ít hơn 5 bài, mẫu số 0, đồng điểm, dữ liệu chưa công bố, nhiều CLO, đối chiếu export. E-OPERATIONS mới kiểm tra có report trong lớp. |
| Admin cấp quyền → kiểm tra/audit (UC94–104) | Form tài khoản, import CSV, dashboard và audit. Dashboard chưa có đầy đủ khoảng ngày/xuất. | Cấp account type cố định → gửi kích hoạt → quản lý trạng thái → thống kê theo phạm vi thời gian → xuất/audit. | CSV sai, quyền bất hợp lệ, đình chỉ, khôi phục, xóa tài khoản có lịch sử bị chặn, xuất giống bảng, Student không đọc audit. E-SCOPE. |

## Kịch bản nghiệm thu xuyên vai trò

1. Tạo lớp từ một phiên bản đề cương, thêm Student đủ điều kiện, tạo đề có câu tự luận, phát hành và so sánh snapshot với bản nguồn đã thay đổi.
2. Mở hai phiên browser tách biệt. Student lưu một câu, ngắt mạng và nối lại. Giáo viên kiểm tra tiến độ, chốt hộ đồng thời với nộp. Chỉ một bài nộp và một biên nhận chính thức.
3. Teacher lưu nháp rubric, hoàn tất và công bố. Student nhận thông báo, mở đúng bài, gửi đơn. Sau quyết định chỉ có một thay đổi điểm và bản ghi audit. Thực hiện lại với sổ khóa và sổ được mở hợp lệ.
4. Admin cấp tài khoản và lọc một khoảng ngày. So file xuất với số liệu đã hiển thị. Thử Student truy cập trực tiếp nguồn audit hoặc tệp. Mọi mẫu đều dùng fixture.
5. Chạy lại cùng hành trình với lỗi dữ liệu, timeout, TTL hết, empty, 404, permissions, dữ liệu dài, trình duyệt Back, tải lại, màn hình nhỏ và chỉ bàn phím. Ghi thời điểm, role, URL, viewport và expected/actual; lưu ảnh đã che dữ liệu nếu có công cụ.

Các kịch bản trên mô tả điều kiện nghiệm thu. Kết quả chạy hiện tại nằm trong evidence và không được suy rộng sang backend hoặc thiết bị độc lập.
