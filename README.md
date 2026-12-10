# 🎓 Velica — Modern Academic Assessment & Learning System
> **Frontend Đồ Án Tốt Nghiệp (DATN) / Kỹ Thuật Phần Mềm**  
> Hệ thống Khảo thí Trực tuyến, Quản lý Học tập Chuẩn đầu ra (CLO/Bloom) & Chấm thi Tự luận theo Tiêu chí Rubrics Hiện đại.

---

## 📌 Giới Thiệu Tổng Quan
**Velica** là nền tảng khảo thí và quản lý đào tạo học thuật toàn diện được thiết kế theo chuẩn giao diện SaaS hiện đại (Ant Design 5 + Untitled UI Design System). Hệ thống hỗ trợ chu trình đào tạo khép kín từ khâu ban hành **Đề cương môn học (Syllabus)**, ánh xạ **Chuẩn đầu ra (CLO/PLO)**, biên soạn **Ngân hàng câu hỏi đa dạng**, tạo lập **Đề thi ma trận**, **Giám sát thi chống gian lận (Proctoring)**, **Tự động chấm trắc nghiệm & Chấm tự luận theo Rubrics**, đến giải quyết **Đơn phúc khảo điểm bài thi**.

---

## 🛠️ Công Nghệ & Thư Viện Sử Dụng
- **Core:** [React 18](https://react.dev/) + [TypeScript 5](https://www.typescriptlang.org/)
- **Build Tool:** [Vite 6](https://vitejs.dev/)
- **UI Framework & Design System:** [Ant Design 5.24](https://ant.design/) + CSS Variables Token System
- **Icons:** [Lucide React](https://lucide.dev/) + [@ant-design/icons](https://ant.design/components/icon)
- **Routing:** [React Router 6](https://reactrouter.com/)
- **Data Visualization & Charts:** [Recharts 3](https://recharts.org/)
- **Data Management & State:** Mock Service dùng dữ liệu mẫu trong bộ nhớ của tab đang mở. Tải lại trang sẽ kết thúc phiên demo.

Giao diện gọi các service trong `src/api/services`. Khi tích hợp backend, thay các lời gọi mock ở lớp service bằng API thật và ánh xạ lỗi theo hợp đồng trong `src/api/ERROR_CONTRACT.md`.

Đặt `VITE_ENABLE_DEMO_UI=false` trước khi build để ẩn trang demo, đăng nhập Google mô phỏng và thông báo hiển thị OTP mẫu. Cấu hình này chỉ điều khiển giao diện. Nguồn dữ liệu của bản build vẫn là mock cho đến khi các service được nối với backend.

---
