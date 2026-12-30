<?php
$DB_HOST = '127.0.0.1';
$DB_NAME = 'tvu_elearning';
$DB_USER = 'root';
$DB_PASS = '';

try {
    $rootPdo = new PDO("mysql:host={$DB_HOST};charset=utf8mb4", $DB_USER, $DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);
    $rootPdo->exec("CREATE DATABASE IF NOT EXISTS `{$DB_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");

    $pdo = new PDO("mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4", $DB_USER, $DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'message' => 'Lỗi kết nối MySQL: ' . $e->getMessage()], JSON_UNESCAPED_UNICODE);
    exit;
}

function q(string $sql, array $params = []): PDOStatement {
    global $pdo;
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return $stmt;
}

$pdo->exec("
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'lecturer', 'student') NOT NULL DEFAULT 'student',
  dob VARCHAR(30) DEFAULT '09/05/2005',
  class_name VARCHAR(50) DEFAULT 'DA23TTD',
  major VARCHAR(150) DEFAULT 'Công nghệ Thông tin & Kỹ thuật Phần mềm',
  address VARCHAR(255) DEFAULT 'Số 126 Nguyễn Thiện Thành, TP. Trà Vinh',
  avatar VARCHAR(255) DEFAULT '',
  reset_code VARCHAR(10) NULL,
  reset_exp DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS courses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  schedule VARCHAR(120) DEFAULT 'Thứ 2 (Ca 1-2)',
  room VARCHAR(50) DEFAULT 'B11.104',
  lecturer_id INT NULL,
  lecturer_name VARCHAR(150) DEFAULT 'ThS. Lê Văn A',
  enroll_mode VARCHAR(80) DEFAULT 'Tự ghi danh',
  student_count INT NOT NULL DEFAULT 0,
  deadline DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_courses_lecturer FOREIGN KEY (lecturer_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS enrollments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  course_id INT NOT NULL,
  enrolled_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_student_course (student_id, course_id),
  CONSTRAINT fk_enroll_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_enroll_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS materials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  course_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  kind ENUM('document', 'video') NOT NULL DEFAULT 'document',
  file_name VARCHAR(255) DEFAULT '',
  stored_file VARCHAR(255) DEFAULT '',
  mime_type VARCHAR(120) DEFAULT '',
  content TEXT,
  url VARCHAR(500) DEFAULT '',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_materials_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS submissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  course_id INT NOT NULL,
  note TEXT,
  file_name VARCHAR(255) DEFAULT '',
  stored_file VARCHAR(255) DEFAULT '',
  is_late TINYINT(1) NOT NULL DEFAULT 0,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sub_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_sub_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS grades (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  course_id INT NOT NULL,
  score DECIMAL(4,2) NOT NULL,
  feedback TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_grade_student_course (student_id, course_id),
  CONSTRAINT fk_grade_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_grade_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(200) NOT NULL,
  major_count INT NOT NULL DEFAULT 1
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS settings (
  k VARCHAR(50) PRIMARY KEY,
  v VARCHAR(255) NOT NULL
) ENGINE=InnoDB;
");

// Tự động nâng cấp các cột mới cho database đã có sẵn
if (!q("SHOW COLUMNS FROM users LIKE 'reset_code'")->fetch()) {
    $pdo->exec("ALTER TABLE users ADD COLUMN reset_code VARCHAR(10) NULL, ADD COLUMN reset_exp DATETIME NULL");
}
if (!q("SHOW COLUMNS FROM courses LIKE 'deadline'")->fetch()) {
    $pdo->exec("ALTER TABLE courses ADD COLUMN deadline DATETIME NULL");
}
if (!q("SHOW COLUMNS FROM submissions LIKE 'is_late'")->fetch()) {
    $pdo->exec("ALTER TABLE submissions ADD COLUMN is_late TINYINT(1) NOT NULL DEFAULT 0");
}

if ((int)q("SELECT COUNT(*) FROM users")->fetchColumn() === 0) {
    q("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'admin')", [
        'Quản trị viên TVU', 'admin@tvu.edu.vn', password_hash('admin123', PASSWORD_DEFAULT)
    ]);
    q("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'lecturer')", [
        'ThS. Lê Văn A', 'lva@tvu.edu.vn', password_hash('123456', PASSWORD_DEFAULT)
    ]);
    $lecturerId = (int)$pdo->lastInsertId();

    q("INSERT INTO users (full_name, email, password_hash, role, dob, class_name, major, address) VALUES (?, ?, ?, 'student', ?, ?, ?, ?)", [
        'Huỳnh Thị Phương Thùy', '110123183@st.tvu.edu.vn', password_hash('110123183', PASSWORD_DEFAULT),
        '09/05/2005', 'DA23TTD', 'Công nghệ Thông tin & Kỹ thuật Phần mềm', 'Số 126 Nguyễn Thiện Thành, TP. Trà Vinh'
    ]);
    $studentId = (int)$pdo->lastInsertId();

    q("INSERT INTO courses (name, schedule, room, lecturer_id, lecturer_name, enroll_mode, student_count, deadline) VALUES (?, ?, ?, ?, ?, 'Tự ghi danh', 1, ?)", [
        'Phát triển ứng dụng Web (ASP.NET Core)', 'Thứ 2 (Ca 1-2)', 'B11.104', $lecturerId, 'ThS. Lê Văn A',
        date('Y-m-d H:i:s', strtotime('+7 days'))
    ]);
    $c1 = (int)$pdo->lastInsertId();

    q("INSERT INTO courses (name, schedule, room, lecturer_id, lecturer_name, enroll_mode, student_count, deadline) VALUES (?, ?, ?, ?, ?, 'Tự ghi danh', 0, ?)", [
        'Xây dựng phần mềm hướng đối tượng', 'Thứ 4 (Ca 3-4)', 'B11.202', $lecturerId, 'ThS. Lê Văn A',
        date('Y-m-d H:i:s', strtotime('+14 days'))
    ]);
    $c2 = (int)$pdo->lastInsertId();

    q("INSERT IGNORE INTO enrollments (student_id, course_id) VALUES (?, ?)", [$studentId, $c1]);

    q("INSERT INTO materials (course_id, title, kind, file_name, mime_type, content, url) VALUES (?, ?, 'document', ?, 'text/plain;charset=utf-8', ?, '')", [
        $c1, 'Slide Chương 1 - Tổng quan ASP.NET Core', 'Chuong1_TongQuan_ASPNET.txt',
        'Nội dung tóm tắt Chương 1: Kiến trúc MVC, Routing, Dependency Injection và Middleware trong ASP.NET Core.'
    ]);
    q("INSERT INTO materials (course_id, title, kind, file_name, mime_type, content, url) VALUES (?, ?, 'video', '', '', ?, ?)", [
        $c1, 'Video bài giảng: Khởi tạo dự án Web API',
        'Video hướng dẫn cấu trúc thư mục và chạy ứng dụng mẫu.',
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    ]);
    q("INSERT INTO materials (course_id, title, kind, file_name, mime_type, content, url) VALUES (?, ?, 'document', ?, 'text/plain;charset=utf-8', ?, '')", [
        $c2, 'Tài liệu thực hành UML & OOP cơ bản', 'ThucHanh_OOP_UML.txt',
        'Bài tập thực hành về Class, Inheritance, Polymorphism và biểu đồ Use Case / Class.'
    ]);
}

if ((int)q("SELECT COUNT(*) FROM departments")->fetchColumn() === 0) {
    q("INSERT INTO departments (name, major_count) VALUES ('Khoa Kỹ thuật & Công nghệ', 4), ('Khoa Quản trị Kinh doanh', 3)");
}

q("INSERT IGNORE INTO settings (k, v) VALUES ('theme', 'blue'), ('grading_scale', '10')");
