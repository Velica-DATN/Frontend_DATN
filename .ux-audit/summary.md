# Audit hệ thống Velica

**Kết luận** — Phù hợp để trình diễn các luồng nghiệp vụ trên fixture. Chưa đủ bằng chứng để phát hành cho một kỳ thi thật. Ba cổng P0 là phiên xác thực theo kênh, quyền trên tài nguyên và tính nhất quán khi nhiều client làm bài/chốt bài/ghi điểm.

## Kết quả

| Nhóm | Kết quả |
| --- | --- |
| Yêu cầu | 104/104 UC có dòng truy vết, 96 BR được lập chỉ mục. 33 UC có khoảng trống xác định, 2 chưa có hành vi yêu cầu, 69 có đường nghiệp vụ demo và chưa được chứng nhận đầy đủ. 0 UC có đủ bằng chứng end-to-end sản xuất. |
| Route và mã | 60 khai báo route, 59 path khác nhau gồm alias, redirect và wildcard. 5 dòng bổ sung là hằng route chưa khai báo trực tiếp. Kiểm kê 109 tệp trong src. |
| Kiểm thử mock | 14 ca có kết quả, gồm tài khoản fixture Student/Teacher/Admin, từ chối sai mật khẩu, giới hạn phiên, quyền, nhập dữ liệu, làm/nộp bài và giám sát. Ba ca phát hiện sai lệch gồm phiên, phạm vi đọc và thứ tự chủ đề. |
| Website | 9 yêu cầu HTTP local trả 200. 0/59 path được thao tác và quan sát bằng trình duyệt. Không có screenshot, Lighthouse, axe hay số liệu người dùng. |
| Phát hiện | 20 mục gồm 3 P0, 9 P1, 6 P2 và 2 P3. |

### Điều đã kiểm chứng

- Mock chấp nhận đăng nhập lần thứ hai cùng kênh. Tài khoản Student bị chặn đọc ngân hàng câu hỏi, nhưng service mock trả đề cương ngoài lớp và nhật ký hệ thống. Tạo chủ đề trùng thứ tự cũng được chấp nhận. [Kết quả mock](evidence/mock-results.json)
- Cùng tiến trình mock, tiếp tục làm bài giữ cùng attempt, revision cũ không ghi đè, nộp lặp trả cùng biên nhận và sửa sau nộp bị chặn. Các kết quả này không xác nhận đồng thời nhiều client. [Kết quả mock](evidence/mock-results.json)
- Mã hiện tại chặn sửa bỏ hết CLO và chặn xóa đề cương đang áp dụng. Các phát hiện ở bản rà trước được kiểm tra lại theo mã hiện tại, thay vì tái sử dụng số dòng hoặc kết luận cũ. [Ma trận UC](UC-MATRIX.md)

## Hồ sơ đầu ra

- [Phạm vi, tài liệu, actor và mô hình nghiệp vụ](requirements.md)
- [Ma trận UC dễ đọc](UC-MATRIX.md) · [Ma trận chi tiết CSV](traceability.csv) · [Danh mục BR và UC tham chiếu](business-rules.csv)
- [Kiểm kê route](coverage.csv) · [Kiểm kê tệp và component](inventory.csv) · [Rà theo từng nhóm màn hình và checklist](screens.md)
- [Luồng AS-IS, TO-BE và QA](journeys.md) · [Ma trận trùng lặp](overlap-matrix.md)
- [20 phát hiện và tiêu chí nghiệm thu](FINDINGS.md) · [Backlog P0–P3](backlog.md)
- [Điểm, phép đo và giới hạn](metrics.md) · [Bằng chứng HTTP](evidence/http.txt) · [Bằng chứng mock](evidence/mock-results.json)

Audit đánh giá worktree tại thời điểm kiểm tra, dựa trên HEAD f7698d5 và các thay đổi source đã có. Lượt này chỉ ghi vào .ux-audit/. Đề xuất chờ phê duyệt trước khi triển khai.
