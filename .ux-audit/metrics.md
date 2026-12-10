# Phép đo, checklist và phạm vi xác minh

- Nguồn thử local là http://127.0.0.1:3000/, Vite dev. HEAD f7698d5 với worktree đang sửa trước audit. Node 22.22.0. TypeScript kiểm tra bằng npx tsc --noEmit, mã thoát 0.
- Kiểm tra HTTP 9 URL chọn theo landing, auth, demo, vai trò và một đường động. Cả 9 trả 200 từ SPA. Một HTTP 200 chỉ xác nhận HTML shell được phục vụ. Không suy ra route khớp, render thành công, quyền hoặc thao tác.
- Host browser và native pipe không khả dụng. Không có phiên Chrome/Edge để đăng nhập, kiểm thử viewport hoặc chụp ảnh. Desktop, mobile web, Android, keyboard, screen reader, contrast, focus trap và reflow đang chờ kiểm thử.
- Dữ liệu mock chạy bằng Vite SSR với quét dependency tắt. Test độc lập tiến trình, dùng fixture. Kết quả không thay đổi dữ liệu demo đang mở. 14 ca, 3 sai lệch mục tiêu, 11 có ít nhất một hành vi mục tiêu quan sát được. E-NOTIFY chỉ xác nhận gọi lặp trong một tài khoản, E-LOCK chưa chứng minh chặn khi sổ khóa. [Kết quả thô](evidence/mock-results.json)
- Bundle hiện có trong dist có chunk JS lớn nhất 924.025 byte chưa nén. Đây là số liệu artifact cục bộ, không phải số byte một route luôn tải hoặc chỉ số tốc độ. Route lazy-load có trong AppRouter. Chưa đo LCP, INP, CLS, tải đồng thời hay p95 autosave. Mục tiêu tham chiếu cho Core Web Vitals ở p75 là LCP ≤2,5 giây, INP ≤200 ms và CLS ≤0,1. Các NFR tải của dự án cần môi trường riêng theo Report 3. [Google Core Web Vitals](https://web.dev/articles/defining-core-web-vitals-thresholds)
- Chưa có analytics hoặc phản hồi người dùng được cung cấp. Chưa có SUS/SEQ/CSAT. Khi có môi trường, lấy mẫu 360/390/768/1024/1440 px, bổ sung 320 px và zoom 200%. SRS đặt vùng hỗ trợ Web 360–1920 px. Đánh giá WCAG 2.2 AA áp dụng, ghi rõ ngoại lệ reflow cho dữ liệu cần hai chiều và kiểm tra bàn phím, focus, contrast, kích thước đích nhấn. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Chấm điểm theo bằng chứng

Điểm tĩnh theo thang 0–4 của skill. 0 là chưa dùng được theo mục tiêu, 1 có trở ngại lớn, 2 còn ma sát, 3 vấn đề nhỏ, 4 chưa thấy vấn đề đáng kể trong phạm vi đã rà. N/A loại khỏi mẫu số. Điểm là nhận định chuyên gia, chưa phải benchmark hay điểm người dùng.

| Góc nhìn | Điểm tĩnh | Căn cứ |
| --- | ---: | --- |
| Business Analyst | 2/4 | Luồng và BR có dấu vết rộng. Phiên, quyền, chủ đề và định dạng nhập còn sai lệch; 104 UC được truy vết. |
| UX Designer | 2/4 | Bảng, typography, shell đã chia sẻ nhiều cấu phần. Kiến trúc điều hướng, recovery, thuật ngữ và mật độ vẫn cần chỉnh. Visual runtime N/A. |
| Product Manager | 2/4 | Demo thể hiện đủ chuỗi công việc ở mức khái niệm. Bản triển khai thật bị chặn bởi 3 P0; dashboard/Google thực thiếu hành vi. |
| QA Engineer | 1/4 | Có ca mock riêng lẻ và tsc. Thiếu bộ browser xuyên vai trò, dữ liệu backend, giao dịch đồng thời và đo NFR. |

### Rubric UX chuyên gia

| Chiều | Điểm | Căn cứ |
| --- | ---: | --- |
| Trùng chức năng | 3 | Giữ shortcut theo context, alias/demo cần định vị. |
| Tiết kiệm thông tin | 2 | Bỏ lặp topbar và chủ đề, còn mô tả và KPI dễ lẫn nghĩa. |
| Tải nhận thức | 2 | Builder có bước, phân tích còn nhiều lớp lọc/định nghĩa. |
| Kiến trúc thông tin | 2 | Nhóm theo vai trò, có đường alias không chọn đúng tác vụ. |
| Điều hướng | 2 | Có nút về và menu, cần kiểm deep link và giữ trạng thái. |
| Hiệu suất thao tác | 2 | Nhiều luồng có preview, chưa ổn khi gián đoạn hoặc lỗi. |
| Phân cấp thị giác | 2 | Token và H1 chung trong mã. Chưa được quan sát tại viewport thực. |
| Nhất quán | 2 | Thành phần dùng chung lẫn local styles. |
| UX writing | 2 | Có thông báo theo thao tác và nhãn còn sai nghĩa/không đồng nhất. |
| Accessibility | N/A | Có rủi ro alt và focus cần thử. Chưa kiểm WCAG tương ứng. |
| Responsive | N/A | Có cấu hình, chưa đo reflow hoặc chồng nút. |
| Feedback và phục hồi | 1 | Mock theo tab, loader có đường lỗi thiếu retry. |
| Khả năng tìm chức năng | 2 | Menu phân module, tìm toàn cục phụ thuộc khám phá shortcut. |
| Chức năng thừa | 2 | Legacy admin/demo cần kiểm phạm vi, lối tắt trong lớp có ích. |

Chỉ số UX tĩnh **50/100**, từ 24/48 ở 12/14 chiều, trọng số bằng nhau. Không tính SLA, cảm nhận người dùng và hai chiều chưa kiểm chứng.
