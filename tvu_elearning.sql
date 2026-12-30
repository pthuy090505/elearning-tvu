-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 30, 2026 at 10:40 AM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.0.30

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `tvu_elearning`
--

-- --------------------------------------------------------

--
-- Table structure for table `courses`
--

CREATE TABLE `courses` (
  `id` int(11) NOT NULL,
  `name` varchar(200) NOT NULL,
  `schedule` varchar(120) DEFAULT 'Thứ 2 (Ca 1-2)',
  `room` varchar(50) DEFAULT 'B11.104',
  `lecturer_id` int(11) DEFAULT NULL,
  `lecturer_name` varchar(150) DEFAULT 'ThS. Lê Văn A',
  `enroll_mode` varchar(80) DEFAULT 'Tự ghi danh',
  `student_count` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `deadline` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `courses`
--

INSERT INTO `courses` (`id`, `name`, `schedule`, `room`, `lecturer_id`, `lecturer_name`, `enroll_mode`, `student_count`, `created_at`, `deadline`) VALUES
(7, 'Lập Trình Web', 'Thứ 2 ( Tiết 1 - 5 )', 'B11.101', 2, 'ThS. Lê Văn A', 'Tự ghi danh', 1, '2026-12-23 09:18:06', '2026-12-23 17:00:00'),
(8, 'Tương Tác Người Máy', 'Thứ 3 ( Tiết 1 - 5 )', 'B11.102', 2, 'ThS. Lê Văn A', 'Tự ghi danh', 1, '2026-12-23 09:18:56', '2026-12-22 16:18:00'),
(9, 'Công Nghệ Phần Mềm', 'Thứ 4 ( Tiết 1 - 5 )', 'B11.103', 6, 'Nguyễn Thị B', 'Tự ghi danh', 1, '2026-12-23 09:22:38', '2026-12-31 16:22:00'),
(10, 'Tiếng Việt Thực Hành', 'Thứ 5 ( Tiết 1 - 5 )', 'B11.104', 6, 'Nguyễn Thị B', 'Tự ghi danh', 0, '2026-12-23 09:23:20', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `departments`
--

CREATE TABLE `departments` (
  `id` int(11) NOT NULL,
  `name` varchar(200) NOT NULL,
  `major_count` int(11) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `departments`
--

INSERT INTO `departments` (`id`, `name`, `major_count`) VALUES
(1, 'Khoa Kỹ thuật & Công nghệ', 4),
(2, 'Khoa Quản trị Kinh doanh', 3);

-- --------------------------------------------------------

--
-- Table structure for table `enrollments`
--

CREATE TABLE `enrollments` (
  `id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `course_id` int(11) NOT NULL,
  `enrolled_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `enrollments`
--

INSERT INTO `enrollments` (`id`, `student_id`, `course_id`, `enrolled_at`) VALUES
(6, 3, 8, '2026-12-23 09:50:39'),
(7, 3, 9, '2026-12-23 09:51:25'),
(8, 3, 7, '2026-12-23 09:52:01');

-- --------------------------------------------------------

--
-- Table structure for table `grades`
--

CREATE TABLE `grades` (
  `id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `course_id` int(11) NOT NULL,
  `score` decimal(4,2) NOT NULL,
  `feedback` text DEFAULT NULL,
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `grades`
--

INSERT INTO `grades` (`id`, `student_id`, `course_id`, `score`, `feedback`, `updated_at`) VALUES
(1, 3, 7, 10.00, '', '2026-12-23 09:52:52'),
(2, 3, 8, 7.00, '', '2026-12-23 09:52:57');

-- --------------------------------------------------------

--
-- Table structure for table `materials`
--

CREATE TABLE `materials` (
  `id` int(11) NOT NULL,
  `course_id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `kind` enum('document','video') NOT NULL DEFAULT 'document',
  `file_name` varchar(255) DEFAULT '',
  `stored_file` varchar(255) DEFAULT '',
  `mime_type` varchar(120) DEFAULT '',
  `content` text DEFAULT NULL,
  `url` varchar(500) DEFAULT '',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `materials`
--

INSERT INTO `materials` (`id`, `course_id`, `title`, `kind`, `file_name`, `stored_file`, `mime_type`, `content`, `url`, `created_at`) VALUES
(6, 7, 'Hướng dẫn lập trình', 'document', '0_MOT_SO_QUY_DINH_CHUNG 2026.doc', 'uploads/materials/f_6b2b923f6dc264.64573516_0_MOT_SO_QUY_DINH_CHUNG_2026.doc', 'application/msword', '', '', '2026-12-23 09:19:59'),
(7, 8, 'Hướng dẫn tương tác với người máy', 'document', '0_MOT_SO_QUY_DINH_CHUNG 2026.doc', 'uploads/materials/f_6b2b92759328c9.93898482_0_MOT_SO_QUY_DINH_CHUNG_2026.doc', 'application/msword', '', '', '2026-12-23 09:20:53'),
(8, 9, 'Thực hành trên máy', 'document', '0_MOT_SO_QUY_DINH_CHUNG 2026.doc', 'uploads/materials/f_6b2b932b1d37d4.65806831_0_MOT_SO_QUY_DINH_CHUNG_2026.doc', 'application/msword', '', '', '2026-12-23 09:23:55'),
(9, 10, 'Từ vựng Tiếng Việt cơ bản', 'document', '0_MOT_SO_QUY_DINH_CHUNG 2026.doc', 'uploads/materials/f_6b2b9345b8e799.71742440_0_MOT_SO_QUY_DINH_CHUNG_2026.doc', 'application/msword', '', '', '2026-12-23 09:24:21');

-- --------------------------------------------------------

--
-- Table structure for table `settings`
--

CREATE TABLE `settings` (
  `k` varchar(50) NOT NULL,
  `v` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `settings`
--

INSERT INTO `settings` (`k`, `v`) VALUES
('grading_scale', '10'),
('theme', 'blue');

-- --------------------------------------------------------

--
-- Table structure for table `submissions`
--

CREATE TABLE `submissions` (
  `id` int(11) NOT NULL,
  `student_id` int(11) NOT NULL,
  `course_id` int(11) NOT NULL,
  `note` text DEFAULT NULL,
  `file_name` varchar(255) DEFAULT '',
  `stored_file` varchar(255) DEFAULT '',
  `submitted_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_late` tinyint(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `submissions`
--

INSERT INTO `submissions` (`id`, `student_id`, `course_id`, `note`, `file_name`, `stored_file`, `submitted_at`, `is_late`) VALUES
(3, 3, 8, '', '0_MOT_SO_QUY_DINH_CHUNG 2026.doc', 'uploads/submissions/f_6b2b997f09cee4.95708913_0_MOT_SO_QUY_DINH_CHUNG_2026.doc', '2026-12-23 09:50:55', 1),
(4, 3, 8, '', '0_MOT_SO_QUY_DINH_CHUNG 2026.doc', 'uploads/submissions/f_6b2b99a7ef94d9.54552579_0_MOT_SO_QUY_DINH_CHUNG_2026.doc', '2026-12-23 09:51:35', 1),
(5, 3, 7, '', '0_MOT_SO_QUY_DINH_CHUNG 2026.doc', 'uploads/submissions/f_6b2b99ca882e76.96307053_0_MOT_SO_QUY_DINH_CHUNG_2026.doc', '2026-12-23 09:52:10', 0);

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `full_name` varchar(150) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role` enum('admin','lecturer','student') NOT NULL DEFAULT 'student',
  `department_id` int(11) DEFAULT NULL,
  `dob` varchar(30) DEFAULT '09/05/2005',
  `class_name` varchar(50) DEFAULT 'DA23TTD',
  `major` varchar(150) DEFAULT 'Công nghệ Thông tin & Kỹ thuật Phần mềm',
  `address` varchar(255) DEFAULT 'Số 126 Nguyễn Thiện Thành, TP. Trà Vinh',
  `avatar` varchar(255) DEFAULT '',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `reset_code` varchar(10) DEFAULT NULL,
  `reset_exp` datetime DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `full_name`, `email`, `password_hash`, `role`, `department_id`, `dob`, `class_name`, `major`, `address`, `avatar`, `created_at`, `reset_code`, `reset_exp`) VALUES
(1, 'Quản trị viên TVU', 'admin@tvu.edu.vn', '$2y$10$HcubZY4kt4UpIShNbERaj.ArlhFlH7OlQmJIKyRUP7VNh.kVBb0PW', 'admin', NULL, '09/05/2005', 'DA23TTD', 'Công nghệ Thông tin & Kỹ thuật Phần mềm', 'Số 126 Nguyễn Thiện Thành, TP. Trà Vinh', '', '2026-12-23 06:15:40', NULL, NULL),
(2, 'ThS. Lê Văn A', 'lva@tvu.edu.vn', '$2y$10$01qF2ougXy9pSyw1xHn7feg31xhc0R.5FsnYUGca4VZHH.Q0QCZ7C', 'lecturer', 1, '', '', '01245678', 'Khoa Kỹ Thuật & Công Nghệ', '', '2026-12-23 06:15:41', NULL, NULL),
(3, 'Huỳnh Thị Phương Thùy', '110123183@st.tvu.edu.vn', '$2y$10$pLZa2vppXy0hsL4f6zl9ROgk2wV7j6hPzF3oMHv6eUfX0CWqlxMV2', 'student', 1, '09/05/2005', 'DA23TTD', 'Công nghệ Thông tin & Kỹ thuật Phần mềm', 'Số 126 Nguyễn Thiện Thành, TP. Trà Vinh', '', '2026-12-23 06:15:41', '681919', '2026-12-23 11:19:42'),
(4, 'Nguyễn Văn Minh', '110123301@st.tvu.edu.vn', '$2y$10$j77KbVBUntqR/BVXW23kyuD8Ac8eZCEo1XqhHqwEURf.QpqPOoWbG', 'student', 1, '09/05/2005', 'DA23TTD', 'Công nghệ Thông tin & Kỹ thuật Phần mềm', 'Số 126 Nguyễn Thiện Thành, TP. Trà Vinh', '', '2026-12-23 06:43:25', NULL, NULL),
(5, 'Phạm Thị Lan', '110123302@st.tvu.edu.vn', '$2y$10$Ws1IOWMb..5oTo5lkQGZ2O1v6FsWhYZ/F5tkAyM0dmMV0Q/8plBeW', 'student', 1, '09/05/2005', 'DA23TTD', 'Công nghệ Thông tin & Kỹ thuật Phần mềm', 'Số 126 Nguyễn Thiện Thành, TP. Trà Vinh', '', '2026-12-23 06:43:25', NULL, NULL),
(6, 'Nguyễn Thị B', 'ntb@tvu.edu.vn', '$2y$10$Fg.ybjSQEH.OJ5V/e.0cj.LaSDnHCUVbrU0D1oHew1OxhhxblwM7e', 'lecturer', 1, '09/05/2005', 'DA23TTD', 'Công nghệ Thông tin & Kỹ thuật Phần mềm', 'Số 126 Nguyễn Thiện Thành, TP. Trà Vinh', 'uploads/avatars/f_6b2b7414309529.95686516_hinh-nen-hoa-tulip-cute-cho-laptop-1.png', '2026-12-23 06:45:01', NULL, NULL);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `courses`
--
ALTER TABLE `courses`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_courses_lecturer` (`lecturer_id`);

--
-- Indexes for table `departments`
--
ALTER TABLE `departments`
  ADD PRIMARY KEY (`id`);

--
-- Indexes for table `enrollments`
--
ALTER TABLE `enrollments`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_student_course` (`student_id`,`course_id`),
  ADD KEY `fk_enroll_course` (`course_id`);

--
-- Indexes for table `grades`
--
ALTER TABLE `grades`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `uq_grade_student_course` (`student_id`,`course_id`),
  ADD KEY `fk_grade_course` (`course_id`);

--
-- Indexes for table `materials`
--
ALTER TABLE `materials`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_materials_course` (`course_id`);

--
-- Indexes for table `settings`
--
ALTER TABLE `settings`
  ADD PRIMARY KEY (`k`);

--
-- Indexes for table `submissions`
--
ALTER TABLE `submissions`
  ADD PRIMARY KEY (`id`),
  ADD KEY `fk_sub_student` (`student_id`),
  ADD KEY `fk_sub_course` (`course_id`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`),
  ADD KEY `fk_users_department` (`department_id`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `courses`
--
ALTER TABLE `courses`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT for table `departments`
--
ALTER TABLE `departments`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `enrollments`
--
ALTER TABLE `enrollments`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `grades`
--
ALTER TABLE `grades`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=3;

--
-- AUTO_INCREMENT for table `materials`
--
ALTER TABLE `materials`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=10;

--
-- AUTO_INCREMENT for table `submissions`
--
ALTER TABLE `submissions`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=6;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=7;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `courses`
--
ALTER TABLE `courses`
  ADD CONSTRAINT `fk_courses_lecturer` FOREIGN KEY (`lecturer_id`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `enrollments`
--
ALTER TABLE `enrollments`
  ADD CONSTRAINT `fk_enroll_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_enroll_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `grades`
--
ALTER TABLE `grades`
  ADD CONSTRAINT `fk_grade_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_grade_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `materials`
--
ALTER TABLE `materials`
  ADD CONSTRAINT `fk_materials_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `submissions`
--
ALTER TABLE `submissions`
  ADD CONSTRAINT `fk_sub_course` FOREIGN KEY (`course_id`) REFERENCES `courses` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `fk_sub_student` FOREIGN KEY (`student_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `users`
--
ALTER TABLE `users`
  ADD CONSTRAINT `fk_users_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
