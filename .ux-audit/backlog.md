# Backlog sau audit

Triển khai sau khi báo cáo được duyệt. Công S/M/L là ước lượng tương đối.

| Ưu tiên | ID | Quyết định | Việc thực hiện | Công |
| --- | --- | --- | --- | --- |
| P0 | [BA-01](FINDINGS.md#ba-01--fix) | FIX | Tích hợp xác thực và vòng đời phiên theo kênh, giữ Google demo trong môi trường thử. | L |
| P0 | [BA-02](FINDINGS.md#ba-02--fix) | FIX | Đưa kiểm tra quyền sở hữu/phân công vào mọi điểm đọc, ghi và subscription tại backend. | L |
| P0 | [BA-03](FINDINGS.md#ba-03--add) | ADD | Backend giữ attempt, revision, cutoff, receipt và sự kiện ca thi; client hiển thị theo bản server đã nhận. | L |
| P1 | [BA-04](FINDINGS.md#ba-04--fix) | FIX | Thực thi uniqueness trong đề cương, kiểm tra quan hệ CLO và điều kiện xóa từ SRS. | M |
| P1 | [BA-05](FINDINGS.md#ba-05--add) | ADD | Hỗ trợ template Excel/Word hoặc cập nhật SRS khi Product Owner chốt thu hẹp V1. | L |
| P1 | [PM-06](FINDINGS.md#pm-06--add) | ADD | Chọn khoảng trên dashboard và dùng chung snapshot cho tải số liệu lẫn xuất. | M |
| P1 | [UX-07](FINDINGS.md#ux-07--fix) | FIX | Canonical hóa URL theo nhiệm vụ, ánh xạ alias có chủ ý, dùng trạng thái không tìm thấy riêng. | M |
| P1 | [UX-08](FINDINGS.md#ux-08--fix) | FIX | Giữ ngữ cảnh lớp/đề, cảnh báo thay đổi khi hủy, cập nhật ID bản nháp sau lưu và dùng cùng nguồn phạm vi. | M |
| P1 | [PM-14](FINDINGS.md#pm-14--relocate) | RELOCATE | Tách launcher demo theo môi trường. Giữ role cố định và canonical links theo Report 3. | M |
| P1 | [QA-15](FINDINGS.md#qa-15--add) | ADD | Gắn test theo thay đổi dữ liệu và nhánh hợp đồng trước khi phát hành. | L |
| P1 | [BA-19](FINDINGS.md#ba-19--add) | ADD | Chốt cách bật PIN theo SRS hiện hành và thực thi phía server. Giữ luồng đánh giá không bật PIN. | M |
| P1 | [BA-20](FINDINGS.md#ba-20--add) | ADD | Thực thi liên kết tệp và renderer đúng định dạng dự án, dùng dịch vụ tệp có kiểm scope. | L |
| P2 | [UX-09](FINDINGS.md#ux-09--rename) | RENAME | Đặt tên theo phép tính thật. Nếu cần ca đang mở thì tính theo cửa sổ thi. Gộp phạm vi, mẫu số và độ mới theo biểu đồ. | M |
| P2 | [UX-10](FINDINGS.md#ux-10--simplify) | SIMPLIFY | Thống nhất tìm theo nội dung thuộc bảng; cho đường truy cập rõ tới Global Search nếu giữ. | M |
| P2 | [UX-11](FINDINGS.md#ux-11--add) | ADD | Cho mô tả nội dung ảnh và phân biệt ảnh trang trí, tiếp tục dùng tệp tải lên. | M |
| P2 | [UX-12](FINDINGS.md#ux-12--redesign) | REDESIGN | Chuẩn hóa headline/form/dialog và thành phần thao tác; giữ bảng scroll ngang có chủ đích. | M |
| P2 | [UX-13](FINDINGS.md#ux-13--fix) | FIX | Dùng trạng thái rõ theo nguồn, giữ dữ liệu đã tải và gắn thử lại nơi lỗi. | M |
| P2 | [QA-16](FINDINGS.md#qa-16--add) | ADD | Đo từng route trọng điểm, cache lạnh/ấm, bộ dữ liệu nhỏ/lớn. | M |
| P3 | [UX-17](FINDINGS.md#ux-17--simplify) | SIMPLIFY | Dùng từ điển thống nhất và giữ thuật ngữ nguyên gốc khi có ích nghiệp vụ. | S |
| P3 | [UX-18](FINDINGS.md#ux-18--keep) | KEEP | Giữ lối tắt có mục đích, dẫn về cùng nguồn chính thay vì nhân bản logic. | S |

## Thứ tự phụ thuộc

1. P0 BA-01, BA-02 và BA-03 tạo phiên, phân quyền và nguồn dữ liệu dùng chung. QA-15 có thể bắt đầu song song để chuẩn bị fixture và assert.
2. Hoàn thành tài liệu/học liệu và quyền trước kiểm thử nhập, ra đề, PIN và làm bài. Chốt định dạng UC38 trước khi xây parser.
3. Chạy luồng chấm, phúc khảo, khóa sổ và thống kê trên dữ liệu thật trong môi trường thử nghiệm. Khóa phát hành đến khi các P0 đạt.
4. P2/P3 hoàn thiện nội dung, responsive, accessibility và phép đo sau khi có preview build có thể kiểm thử.
