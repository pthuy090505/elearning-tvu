# Website Học Trực Tuyến (E-Learning Mini) Quản Lý Khóa Học

Đồ án chuyên ngành ngành Công nghệ Thông tin – Trường Đại học Trà Vinh (TVU).

## Thông tin sinh viên
- **Họ và tên:** Huỳnh Thị Phương Thuỳ
- **MSSV:** 110123183
- **Lớp:** DA23TTD
- **GVHD:** ThS. Trần Văn Nam
- **Đơn vị:** Trường Kỹ thuật và Công nghệ – Khoa Công nghệ Thông tin, Trường Đại học Trà Vinh
- **Thời gian:** Vĩnh Long, năm 2026

## Công nghệ sử dụng
- **Frontend:** HTML5, Tailwind CSS, JavaScript (ES6+), Fetch API, Toast UI
- **Backend:** PHP 8+ (JSON API, PDO Prepared Statements, Session, bcrypt)
- **Cơ sở dữ liệu:** MySQL / MariaDB (`tvu_elearning` – 8 bảng: `users`, `departments`, `settings`, `courses`, `enrollments`, `materials`, `submissions`, `grades`)
- **Bảo mật:** Phân quyền 3 tầng (Admin / Giảng viên / Sinh viên), chống SQL Injection & XSS, bảo vệ thư mục tải lên (`uploads/.htaccess`), khôi phục mật khẩu bằng mã OTP 6 số

## Cấu trúc thư mục chính
- `index.html` – Trang chủ / đăng nhập
- `admin.html`, `admin.js` – Giao diện và xử lý chức năng Quản trị viên
- `lecturer.html`, `lecturer.js` – Giao diện và xử lý chức năng Giảng viên
- `student.html`, `student.js` – Giao diện và xử lý chức năng Sinh viên
- `auth.js`, `bulk-upload.js`, `storage.js`, `style.css` – Xử lý xác thực, nhập CSV hàng loạt và giao diện
- `api.php`, `db.php` – API xử lý nghiệp vụ và kết nối cơ sở dữ liệu
- `tvu_elearning.sql`, `database.sql` – Tập tin cơ sở dữ liệu MySQL
- `uploads/` – Chứa ảnh đại diện (`avatars/`), học liệu (`materials/`), bài nộp (`submissions/`) và `.htaccess`
- `sinhvien.csv` – Dữ liệu mẫu nhập sinh viên hàng loạt
- `BAOCAODOANCHUYENNGANH_110123183_HuynhThiPhuongThuy.docx` – Báo cáo đồ án
- `BAOCAODOANCHUYENNGANH_110123183_HuynhThiPhuongThuy.pptx` – Slide thuyết trình
- `Poster.pdf` – Poster giới thiệu đề tài

## Hướng dẫn cài đặt và chạy trên máy cục bộ (XAMPP)
1. Cài đặt **XAMPP** và khởi động hai dịch vụ **Apache** và **MySQL**.
2. Sao chép thư mục mã nguồn vào đường dẫn:
   `C:\xampp\htdocs\elearning_tvu\`
3. Mở **phpMyAdmin** (`http://localhost/phpmyadmin/` hoặc `http://localhost:8080/phpmyadmin/` tùy cổng Apache).
4. Tạo cơ sở dữ liệu mới tên `tvu_elearning` (bảng mã `utf8mb4_unicode_ci`).
5. Chọn tab **Import** → chọn file `tvu_elearning.sql` → bấm **Go / Import**.
6. Kiểm tra thông tin kết nối trong file `db.php` cho khớp với cấu hình MySQL trên máy (mặc định host `localhost`, user `root`, password rỗng).
7. Mở trình duyệt và truy cập:
   `http://localhost:8080/elearning_tvu/index.html` (đổi `8080` nếu XAMPP dùng cổng khác, ví dụ `80`).
