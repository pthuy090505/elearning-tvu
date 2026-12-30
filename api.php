<?php
session_start();
require_once 'db.php';

$action = $_GET['action'] ?? '';
if ($action !== 'export_grades_csv') {
    header('Content-Type: application/json; charset=utf-8');
}

$rawBody = file_get_contents('php://input');
$input = json_decode($rawBody, true);
if (!is_array($input)) {
    $input = $_POST;
}

function respond(array $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function getSettingsMap(): array {
    $rows = q("SELECT k, v FROM settings")->fetchAll();
    $map = ['theme' => 'blue', 'grading_scale' => '10'];
    foreach ($rows as $r) {
        $map[$r['k']] = $r['v'];
    }
    return $map;
}

function formatUserRow(array $u): array {
    return [
        'id' => (int)$u['id'],
        'name' => $u['full_name'],
        'email' => $u['email'],
        'role' => $u['role'],
        'department_id' => isset($u['department_id']) && $u['department_id'] !== null ? (int)$u['department_id'] : null,
        'dob' => $u['dob'] ?? '',
        'class_name' => $u['class_name'] ?? '',
        'major' => $u['major'] ?? '',
        'address' => $u['address'] ?? '',
        'avatar' => $u['avatar'] ?? '',
    ];
}

function normalizeDatetimeInput(?string $raw): ?string {
    $val = trim((string)$raw);
    if ($val === '') return null;
    $val = str_replace('T', ' ', $val);
    if (strlen($val) === 16) $val .= ':00';
    $ts = strtotime($val);
    return $ts ? date('Y-m-d H:i:s', $ts) : null;
}

function requireAuth(array $allowedRoles = []): array {
    if (empty($_SESSION['user']['id'])) {
        respond(['ok' => false, 'message' => 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!'], 401);
    }
    $u = q("SELECT * FROM users WHERE id = ? LIMIT 1", [(int)$_SESSION['user']['id']])->fetch();
    if (!$u) {
        session_destroy();
        respond(['ok' => false, 'message' => 'Tài khoản không tồn tại!'], 401);
    }
    if (!empty($allowedRoles) && !in_array($u['role'], $allowedRoles, true)) {
        respond(['ok' => false, 'message' => 'Bạn không có quyền thực hiện thao tác này!'], 403);
    }
    return $u;
}

function assertCourseAccess(array $me, int $courseId): void {
    if ($courseId <= 0) {
        respond(['ok' => false, 'message' => 'Học phần không hợp lệ!'], 400);
    }
    if ($me['role'] === 'admin') return;
    $ownerId = q("SELECT lecturer_id FROM courses WHERE id = ? LIMIT 1", [$courseId])->fetchColumn();
    if ($ownerId === false || (int)$ownerId !== (int)$me['id']) {
        respond(['ok' => false, 'message' => 'Bạn không có quyền thao tác trên học phần của giảng viên khác!'], 403);
    }
}

function saveUploadedFile(string $field, string $subDir, array $blockedExts = ['php', 'phtml', 'phar', 'htaccess', 'exe', 'sh']): ?array {
    if (empty($_FILES[$field]) || $_FILES[$field]['error'] !== UPLOAD_ERR_OK) return null;
    $origName = basename($_FILES[$field]['name']);
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    if (in_array($ext, $blockedExts, true)) {
        respond(['ok' => false, 'message' => 'Định dạng tệp không được phép tải lên!'], 400);
    }
    $dir = __DIR__ . '/uploads/' . $subDir;
    if (!is_dir($dir)) mkdir($dir, 0775, true);
    $safeBase = preg_replace('/[^A-Za-z0-9._-]/', '_', $origName);
    $storedName = uniqid('f_', true) . '_' . $safeBase;
    $dest = $dir . '/' . $storedName;
    if (!move_uploaded_file($_FILES[$field]['tmp_name'], $dest)) {
        respond(['ok' => false, 'message' => 'Không thể lưu tệp lên máy chủ!'], 500);
    }
    return [
        'file_name' => $origName,
        'stored_file' => 'uploads/' . $subDir . '/' . $storedName,
        'mime_type' => $_FILES[$field]['type'] ?: 'application/octet-stream',
    ];
}

function normalizeEmailAndPass(string $raw, string $role): array {
    $cleaned = strtolower(trim($raw));
    if ($role === 'student') {
        $email = str_contains($cleaned, '@') ? $cleaned : ($cleaned . '@st.tvu.edu.vn');
        $mssv = explode('@', $email)[0];
        return [$email, $mssv];
    }
    $email = str_contains($cleaned, '@') ? $cleaned : ($cleaned . '@tvu.edu.vn');
    return [$email, '123456'];
}

// ==================== AUTH & HỒ SƠ CÁ NHÂN ====================

if ($action === 'settings') {
    respond(['ok' => true, 'settings' => getSettingsMap()]);
}

if ($action === 'login') {
    $rawEmail = strtolower(trim($input['email'] ?? ''));
    $password = (string)($input['password'] ?? '');
    $role = trim($input['role'] ?? '');

    if ($rawEmail === '' || $password === '') {
        respond(['ok' => false, 'message' => 'Vui lòng nhập đầy đủ email và mật khẩu!'], 400);
    }
    $emailLookup = ($role === 'student' && !str_contains($rawEmail, '@')) ? $rawEmail . '@st.tvu.edu.vn' : $rawEmail;
    $user = q("SELECT * FROM users WHERE LOWER(email) = ? LIMIT 1", [$emailLookup])->fetch();
    if (!$user || !password_verify($password, $user['password_hash'])) {
        respond(['ok' => false, 'message' => 'Sai email/MSSV hoặc mật khẩu!'], 401);
    }
    if ($role !== '' && $user['role'] !== $role) {
        respond(['ok' => false, 'message' => 'Tài khoản không thuộc vai trò đã chọn!'], 403);
    }
    $formatted = formatUserRow($user);
    $_SESSION['user'] = $formatted;
    respond(['ok' => true, 'user' => $formatted, 'settings' => getSettingsMap()]);
}

if ($action === 'request_reset_code') {
    $rawEmail = strtolower(trim($input['email'] ?? ''));
    if ($rawEmail === '') respond(['ok' => false, 'message' => 'Vui lòng nhập email hoặc MSSV!'], 400);

    $user = q("SELECT id, email, role FROM users WHERE LOWER(email) = ? LIMIT 1", [$rawEmail])->fetch();
    if (!$user && !str_contains($rawEmail, '@')) {
        $user = q("SELECT id, email, role FROM users WHERE LOWER(email) = ? LIMIT 1", [$rawEmail . '@st.tvu.edu.vn'])->fetch();
    }
    if (!$user) respond(['ok' => false, 'message' => 'Không tìm thấy tài khoản với email / MSSV này!'], 404);
    if ($user['role'] === 'admin') {
        respond(['ok' => false, 'message' => 'Tài khoản Quản trị viên duy nhất không hỗ trợ đặt lại qua chức năng này!'], 403);
    }

    $code = (string)random_int(100000, 999999);
    $exp = date('Y-m-d H:i:s', time() + 600);
    q("UPDATE users SET reset_code = ?, reset_exp = ? WHERE id = ?", [$code, $exp, (int)$user['id']]);
    respond(['ok' => true, 'email' => $user['email'], 'demo_code' => $code, 'message' => "Đã tạo mã OTP cho {$user['email']}."]);
}

if ($action === 'reset_password') {
    $rawEmail = strtolower(trim($input['email'] ?? ''));
    $code = trim($input['code'] ?? '');
    $newPass = (string)($input['new_password'] ?? '');
    if ($rawEmail === '' || $code === '' || strlen($newPass) < 6) {
        respond(['ok' => false, 'message' => 'Vui lòng nhập đủ mã OTP và mật khẩu mới (tối thiểu 6 ký tự)!'], 400);
    }

    $user = q("SELECT id, email, role, reset_code, reset_exp FROM users WHERE LOWER(email) = ? LIMIT 1", [$rawEmail])->fetch();
    if (!$user && !str_contains($rawEmail, '@')) {
        $user = q("SELECT id, email, role, reset_code, reset_exp FROM users WHERE LOWER(email) = ? LIMIT 1", [$rawEmail . '@st.tvu.edu.vn'])->fetch();
    }
    if (!$user || $user['role'] === 'admin') respond(['ok' => false, 'message' => 'Tài khoản không hợp lệ!'], 400);
    if (empty($user['reset_code']) || $user['reset_code'] !== $code) respond(['ok' => false, 'message' => 'Mã xác nhận không chính xác!'], 400);
    if (strtotime($user['reset_exp']) < time()) respond(['ok' => false, 'message' => 'Mã xác nhận đã hết hạn!'], 400);

    q("UPDATE users SET password_hash = ?, reset_code = NULL, reset_exp = NULL WHERE id = ?", [
        password_hash($newPass, PASSWORD_DEFAULT), (int)$user['id']
    ]);
    respond(['ok' => true, 'message' => 'Đổi mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.']);
}

if ($action === 'update_profile') {
    $me = requireAuth();
    $name = trim($input['name'] ?? '');
    $dob = trim($input['dob'] ?? '');
    $className = trim($input['class_name'] ?? '');
    $major = trim($input['major'] ?? '');
    $address = trim($input['address'] ?? '');
    if ($name === '') respond(['ok' => false, 'message' => 'Họ và tên không được để trống!'], 400);

    q("UPDATE users SET full_name = ?, dob = ?, class_name = ?, major = ?, address = ? WHERE id = ?", [
        $name, $dob, $className, $major, $address, (int)$me['id']
    ]);
    $updated = q("SELECT * FROM users WHERE id = ? LIMIT 1", [(int)$me['id']])->fetch();
    $_SESSION['user'] = formatUserRow($updated);
    respond(['ok' => true, 'user' => $_SESSION['user'], 'message' => 'Đã cập nhật hồ sơ cá nhân!']);
}

if ($action === 'change_password') {
    $me = requireAuth();
    $oldPass = (string)($input['old_password'] ?? '');
    $newPass = (string)($input['new_password'] ?? '');
    if (!password_verify($oldPass, $me['password_hash'])) {
        respond(['ok' => false, 'message' => 'Mật khẩu hiện tại không đúng!'], 400);
    }
    if (strlen($newPass) < 6) {
        respond(['ok' => false, 'message' => 'Mật khẩu mới phải có tối thiểu 6 ký tự!'], 400);
    }
    q("UPDATE users SET password_hash = ? WHERE id = ?", [password_hash($newPass, PASSWORD_DEFAULT), (int)$me['id']]);
    respond(['ok' => true, 'message' => 'Đổi mật khẩu thành công!']);
}

if ($action === 'logout') {
    $_SESSION = [];
    session_destroy();
    respond(['ok' => true]);
}

if ($action === 'me') {
    $u = requireAuth();
    $_SESSION['user'] = formatUserRow($u);
    respond(['ok' => true, 'user' => $_SESSION['user'], 'settings' => getSettingsMap()]);
}

if ($action === 'update_avatar') {
    $u = requireAuth();
    $file = saveUploadedFile('avatar', 'avatars');
    if (!$file) respond(['ok' => false, 'message' => 'Vui lòng chọn tệp ảnh hợp lệ!'], 400);
    q("UPDATE users SET avatar = ? WHERE id = ?", [$file['stored_file'], $u['id']]);
    $_SESSION['user']['avatar'] = $file['stored_file'];
    respond(['ok' => true, 'avatar' => $file['stored_file'], 'message' => 'Đã cập nhật ảnh đại diện!']);
}

// ==================== ADMIN ====================

if ($action === 'admin_overview') {
    requireAuth(['admin']);
    $users = array_map(function ($u) {
        $row = formatUserRow($u);
        $row['department_name'] = $u['department_name'] ?? '';
        return $row;
    }, q("
        SELECT u.*, d.name AS department_name
        FROM users u
        LEFT JOIN departments d ON d.id = u.department_id
        ORDER BY FIELD(u.role,'admin','lecturer','student'), u.id ASC
    ")->fetchAll());
    $departments = q("SELECT * FROM departments ORDER BY id ASC")->fetchAll();
    $courseCount = (int)q("SELECT COUNT(*) FROM courses")->fetchColumn();
    respond(['ok' => true, 'users' => $users, 'departments' => $departments, 'course_count' => $courseCount, 'settings' => getSettingsMap()]);
}

if ($action === 'admin_save_user') {
    requireAuth(['admin']);
    $editId = (int)($input['id'] ?? 0);
    $name = trim($input['name'] ?? '');
    $rawEmail = trim($input['email'] ?? '');
    $role = trim($input['role'] ?? 'student');
    $deptId = !empty($input['department_id']) ? (int)$input['department_id'] : null;
    if ($name === '' || $rawEmail === '') respond(['ok' => false, 'message' => 'Vui lòng nhập đầy đủ họ tên và email / MSSV!'], 400);

    if ($editId > 0) {
        $existing = q("SELECT id, role FROM users WHERE id = ? LIMIT 1", [$editId])->fetch();
        if (!$existing) respond(['ok' => false, 'message' => 'Không tìm thấy tài khoản cần sửa!'], 404);
        if ($existing['role'] === 'admin') {
            $role = 'admin';
            $deptId = null;
        } elseif (!in_array($role, ['lecturer', 'student'], true)) {
            respond(['ok' => false, 'message' => 'Hệ thống chỉ cho phép duy nhất 1 tài khoản Quản trị viên!'], 403);
        }
        [$email] = normalizeEmailAndPass($rawEmail, $role);
        $dup = q("SELECT id FROM users WHERE LOWER(email) = ? AND id != ? LIMIT 1", [$email, $editId])->fetch();
        if ($dup) respond(['ok' => false, 'message' => 'Email này đã thuộc về tài khoản khác!'], 409);
        q("UPDATE users SET full_name = ?, email = ?, role = ?, department_id = ? WHERE id = ?", [$name, $email, $role, $deptId, $editId]);
        respond(['ok' => true, 'message' => "Đã cập nhật tài khoản {$email}!"]);
    } else {
        if ($role === 'admin') respond(['ok' => false, 'message' => 'Hệ thống chỉ cho phép duy nhất 1 tài khoản Quản trị viên!'], 403);
        if (!in_array($role, ['lecturer', 'student'], true)) $role = 'student';
        [$email, $defaultPass] = normalizeEmailAndPass($rawEmail, $role);
        $dup = q("SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1", [$email])->fetch();
        if ($dup) respond(['ok' => false, 'message' => 'Tài khoản này đã tồn tại trên hệ thống!'], 409);
        q("INSERT INTO users (full_name, email, password_hash, role, department_id) VALUES (?, ?, ?, ?, ?)", [
            $name, $email, password_hash($defaultPass, PASSWORD_DEFAULT), $role, $deptId
        ]);
        respond(['ok' => true, 'message' => "Đã tạo {$email} (mật khẩu mặc định: {$defaultPass})"]);
    }
}

if ($action === 'admin_delete_user') {
    $me = requireAuth(['admin']);
    $id = (int)($input['id'] ?? 0);
    $target = q("SELECT role FROM users WHERE id = ? LIMIT 1", [$id])->fetch();
    if (!$target) respond(['ok' => false, 'message' => 'Tài khoản không tồn tại!'], 404);
    if ($target['role'] === 'admin' || $id === (int)$me['id']) {
        respond(['ok' => false, 'message' => 'Không thể xóa tài khoản Quản trị viên duy nhất!'], 403);
    }
    q("DELETE FROM users WHERE id = ?", [$id]);
    respond(['ok' => true, 'message' => 'Đã xóa tài khoản!']);
}

if ($action === 'admin_assign_department') {
    requireAuth(['admin']);
    $userId = (int)($input['user_id'] ?? 0);
    $deptId = !empty($input['department_id']) ? (int)$input['department_id'] : null;
    if ($userId <= 0) respond(['ok' => false, 'message' => 'Tài khoản không hợp lệ!'], 400);
    q("UPDATE users SET department_id = ? WHERE id = ?", [$deptId, $userId]);
    respond(['ok' => true, 'message' => 'Đã cập nhật Khoa / Bộ môn!']);
}

if ($action === 'admin_bulk_upload') {
    requireAuth(['admin']);
    $rows = $input['students'] ?? [];
    if (!is_array($rows) || empty($rows)) respond(['ok' => false, 'message' => 'Danh sách sinh viên trống!'], 400);
    $added = 0; $skipped = 0;
    foreach ($rows as $row) {
        $name = trim($row['name'] ?? '');
        $raw = trim($row['email'] ?? '');
        if ($name === '' || $raw === '') { $skipped++; continue; }
        [$email, $pass] = normalizeEmailAndPass($raw, 'student');
        if (q("SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1", [$email])->fetch()) { $skipped++; continue; }
        q("INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, 'student')", [
            $name, $email, password_hash($pass, PASSWORD_DEFAULT)
        ]);
        $added++;
    }
    respond(['ok' => true, 'added' => $added, 'skipped' => $skipped]);
}

if ($action === 'save_department') {
    requireAuth(['admin']);
    $name = trim($input['name'] ?? '');
    $majors = max(1, (int)($input['major_count'] ?? 1));
    if ($name === '') respond(['ok' => false, 'message' => 'Vui lòng nhập tên Khoa/Viện!'], 400);
    q("INSERT INTO departments (name, major_count) VALUES (?, ?)", [$name, $majors]);
    respond(['ok' => true, 'message' => 'Đã thêm Khoa/Viện!']);
}

if ($action === 'delete_department') {
    requireAuth(['admin']);
    q("DELETE FROM departments WHERE id = ?", [(int)($input['id'] ?? 0)]);
    respond(['ok' => true, 'message' => 'Đã xóa Khoa/Viện!']);
}

if ($action === 'save_settings') {
    requireAuth(['admin']);
    if (isset($input['theme']) && in_array($input['theme'], ['blue', 'emerald', 'violet'], true)) {
        q("INSERT INTO settings (k, v) VALUES ('theme', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)", [$input['theme']]);
    }
    if (isset($input['grading_scale']) && in_array((string)$input['grading_scale'], ['10', '4'], true)) {
        q("INSERT INTO settings (k, v) VALUES ('grading_scale', ?) ON DUPLICATE KEY UPDATE v = VALUES(v)", [(string)$input['grading_scale']]);
    }
    respond(['ok' => true, 'settings' => getSettingsMap(), 'message' => 'Đã lưu cấu hình hệ thống!']);
}

if ($action === 'backup') {
    requireAuth(['admin']);
    respond([
        'ok' => true,
        'backup' => [
            'exported_at' => date('c'),
            'settings' => getSettingsMap(),
            'departments' => q("SELECT name, major_count FROM departments")->fetchAll(),
            'users' => q("SELECT full_name, email, role, department_id, dob, class_name, major, address FROM users")->fetchAll(),
            'courses' => q("SELECT name, schedule, room, lecturer_name, enroll_mode, deadline FROM courses")->fetchAll(),
        ]
    ]);
}

if ($action === 'restore') {
    requireAuth(['admin']);
    $backup = $input['backup'] ?? $input;
    if (!is_array($backup)) respond(['ok' => false, 'message' => 'Tệp sao lưu không hợp lệ!'], 400);
    if (!empty($backup['settings']) && is_array($backup['settings'])) {
        foreach ($backup['settings'] as $k => $v) {
            if (in_array($k, ['theme', 'grading_scale'], true)) {
                q("INSERT INTO settings (k, v) VALUES (?, ?) ON DUPLICATE KEY UPDATE v = VALUES(v)", [$k, (string)$v]);
            }
        }
    }
    if (!empty($backup['departments']) && is_array($backup['departments'])) {
        foreach ($backup['departments'] as $d) {
            if (!empty($d['name']) && !q("SELECT id FROM departments WHERE name = ? LIMIT 1", [$d['name']])->fetch()) {
                q("INSERT INTO departments (name, major_count) VALUES (?, ?)", [$d['name'], (int)($d['major_count'] ?? 1)]);
            }
        }
    }
    if (!empty($backup['users']) && is_array($backup['users'])) {
        foreach ($backup['users'] as $u) {
            if (empty($u['email']) || empty($u['full_name'])) continue;
            $role = in_array($u['role'] ?? '', ['lecturer', 'student'], true) ? $u['role'] : 'student';
            [$email, $pass] = normalizeEmailAndPass($u['email'], $role);
            if (!q("SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1", [$email])->fetch()) {
                q("INSERT INTO users (full_name, email, password_hash, role, department_id) VALUES (?, ?, ?, ?, ?)", [
                    $u['full_name'], $email, password_hash($pass, PASSWORD_DEFAULT), $role, $u['department_id'] ?? null
                ]);
            }
        }
    }
    respond(['ok' => true, 'message' => 'Phục hồi dữ liệu thành công!']);
}

// ==================== LECTURER ====================

if ($action === 'lecturer_overview') {
    $me = requireAuth(['lecturer', 'admin']);
    $courses = $me['role'] === 'admin'
        ? q("SELECT c.*, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count FROM courses c ORDER BY c.id ASC")->fetchAll()
        : q("SELECT c.*, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count FROM courses c WHERE c.lecturer_id = ? ORDER BY c.id ASC", [(int)$me['id']])->fetchAll();

    $courseIds = array_map(fn($c) => (int)$c['id'], $courses);
    $materialsByCourse = []; $submissions = []; $students = []; $gradesMap = [];

    if (!empty($courseIds)) {
        $ph = implode(',', array_fill(0, count($courseIds), '?'));
        foreach (q("SELECT * FROM materials WHERE course_id IN ({$ph}) ORDER BY id DESC", $courseIds)->fetchAll() as $m) {
            $m['date'] = date('d/m/Y', strtotime($m['created_at']));
            $materialsByCourse[(int)$m['course_id']][] = $m;
        }
        $submissions = q("
            SELECT s.id, s.student_id, s.course_id, s.note, s.file_name, s.stored_file, s.is_late, s.submitted_at,
                   u.full_name AS student_name, u.email AS student_email,
                   c.name AS course_name, c.deadline AS course_deadline,
                   g.score, g.feedback
            FROM submissions s
            JOIN users u ON u.id = s.student_id
            JOIN courses c ON c.id = s.course_id
            LEFT JOIN grades g ON g.student_id = s.student_id AND g.course_id = s.course_id
            WHERE s.course_id IN ({$ph})
            ORDER BY s.submitted_at DESC
        ", $courseIds)->fetchAll();

        $students = array_map('formatUserRow', q("
            SELECT DISTINCT u.* FROM users u
            JOIN enrollments e ON e.student_id = u.id
            WHERE u.role = 'student' AND e.course_id IN ({$ph})
            ORDER BY u.email ASC
        ", $courseIds)->fetchAll());

        foreach (q("SELECT student_id, course_id, score, feedback FROM grades WHERE course_id IN ({$ph})", $courseIds)->fetchAll() as $g) {
            $gradesMap[$g['student_id'] . '_' . $g['course_id']] = ['score' => (float)$g['score'], 'feedback' => $g['feedback'] ?? ''];
        }
    }

    respond([
        'ok' => true, 'user' => formatUserRow($me), 'courses' => $courses,
        'materials' => $materialsByCourse, 'submissions' => $submissions,
        'students' => $students, 'grades' => $gradesMap, 'settings' => getSettingsMap(),
    ]);
}

if ($action === 'save_course') {
    $me = requireAuth(['lecturer', 'admin']);
    $name = trim($input['name'] ?? '');
    $schedule = trim($input['schedule'] ?? '') ?: 'Thứ 3 (Ca 1-2)';
    $room = trim($input['room'] ?? '') ?: 'B11.104';
    $deadline = normalizeDatetimeInput($input['deadline'] ?? '');
    if ($name === '') respond(['ok' => false, 'message' => 'Vui lòng nhập tên môn học!'], 400);

    q("INSERT INTO courses (name, schedule, room, lecturer_id, lecturer_name, enroll_mode, student_count, deadline) VALUES (?, ?, ?, ?, ?, 'Tự ghi danh', 0, ?)", [
        $name, $schedule, $room, (int)$me['id'], $me['full_name'], $deadline
    ]);
    respond(['ok' => true, 'message' => 'Thêm học phần thành công!']);
}

if ($action === 'update_course_deadline') {
    $me = requireAuth(['lecturer', 'admin']);
    $id = (int)($input['id'] ?? 0);
    assertCourseAccess($me, $id);
    $deadline = normalizeDatetimeInput($input['deadline'] ?? '');
    q("UPDATE courses SET deadline = ? WHERE id = ?", [$deadline, $id]);
    respond(['ok' => true, 'message' => 'Đã cập nhật hạn nộp bài!']);
}

if ($action === 'delete_course') {
    $me = requireAuth(['lecturer', 'admin']);
    $id = (int)($input['id'] ?? 0);
    assertCourseAccess($me, $id);
    q("DELETE FROM courses WHERE id = ?", [$id]);
    respond(['ok' => true, 'message' => 'Đã xóa học phần!']);
}

if ($action === 'upload_material') {
    $me = requireAuth(['lecturer', 'admin']);
    $courseId = (int)($_POST['course_id'] ?? 0);
    assertCourseAccess($me, $courseId);
    $kind = ($_POST['kind'] ?? 'document') === 'video' ? 'video' : 'document';
    $title = trim($_POST['title'] ?? '');
    $content = trim($_POST['content'] ?? '');
    $url = trim($_POST['url'] ?? '');
    if ($title === '') respond(['ok' => false, 'message' => 'Vui lòng nhập tiêu đề học liệu!'], 400);

    $uploaded = saveUploadedFile('file', 'materials');
    if ($kind === 'video' && !$uploaded && $url === '') respond(['ok' => false, 'message' => 'Vui lòng nhập link video hoặc chọn tệp video!'], 400);
    if ($kind === 'document' && !$uploaded && $content === '') respond(['ok' => false, 'message' => 'Vui lòng chọn file gốc hoặc nhập nội dung bài giảng!'], 400);

    q("INSERT INTO materials (course_id, title, kind, file_name, stored_file, mime_type, content, url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
        $courseId, $title, $kind, $uploaded['file_name'] ?? '', $uploaded['stored_file'] ?? '', $uploaded['mime_type'] ?? '', $content, $url
    ]);
    respond(['ok' => true, 'message' => 'Đã tải lên học liệu thành công!']);
}

if ($action === 'delete_material') {
    $me = requireAuth(['lecturer', 'admin']);
    $id = (int)($input['id'] ?? 0);
    $mat = q("SELECT course_id, stored_file FROM materials WHERE id = ?", [$id])->fetch();
    if (!$mat) respond(['ok' => false, 'message' => 'Không tìm thấy học liệu!'], 404);
    assertCourseAccess($me, (int)$mat['course_id']);
    if (!empty($mat['stored_file']) && is_file(__DIR__ . '/' . $mat['stored_file'])) @unlink(__DIR__ . '/' . $mat['stored_file']);
    q("DELETE FROM materials WHERE id = ?", [$id]);
    respond(['ok' => true, 'message' => 'Đã xóa học liệu!']);
}

if ($action === 'save_grade') {
    $me = requireAuth(['lecturer', 'admin']);
    $studentId = (int)($input['student_id'] ?? 0);
    $courseId = (int)($input['course_id'] ?? 0);
    assertCourseAccess($me, $courseId);
    $scoreRaw = $input['score'] ?? '';
    $feedback = trim($input['feedback'] ?? '');
    if ($studentId <= 0 || $scoreRaw === '' || !is_numeric($scoreRaw)) respond(['ok' => false, 'message' => 'Vui lòng nhập điểm hợp lệ!'], 400);
    $score = (float)$scoreRaw;
    if ($score < 0 || $score > 10) respond(['ok' => false, 'message' => 'Điểm phải nằm trong khoảng từ 0 đến 10!'], 400);

    q("INSERT INTO grades (student_id, course_id, score, feedback) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE score = VALUES(score), feedback = VALUES(feedback)", [
        $studentId, $courseId, $score, $feedback
    ]);
    respond(['ok' => true, 'message' => 'Đã lưu điểm và lời phê!']);
}

if ($action === 'export_grades_csv') {
    $me = requireAuth(['lecturer', 'admin']);
    $scale = getSettingsMap()['grading_scale'] ?? '10';
    $sql = "SELECT u.email, u.full_name, c.name AS course_name, g.score, g.feedback
            FROM enrollments e
            JOIN users u ON u.id = e.student_id
            JOIN courses c ON c.id = e.course_id
            LEFT JOIN grades g ON g.student_id = e.student_id AND g.course_id = e.course_id";
    $rows = $me['role'] === 'admin'
        ? q($sql . " ORDER BY u.email ASC, c.id ASC")->fetchAll()
        : q($sql . " WHERE c.lecturer_id = ? ORDER BY u.email ASC, c.id ASC", [(int)$me['id']])->fetchAll();

    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="SoDiem_TVU_' . date('Y-m-d') . '.csv"');
    echo "\xEF\xBB\xBF";
    $out = fopen('php://output', 'w');
    fputcsv($out, ['MSSV', 'Họ và tên', 'Học phần', "Điểm (Thang {$scale})", 'Nhận xét / Lời phê']);
    foreach ($rows as $r) {
        $scoreDisplay = $r['score'] !== null ? ($scale === '4' ? number_format((float)$r['score'] * 0.4, 2) : number_format((float)$r['score'], 1)) : 'Chưa chấm';
        fputcsv($out, [explode('@', $r['email'])[0], $r['full_name'], $r['course_name'], $scoreDisplay, $r['feedback'] ?? '']);
    }
    fclose($out);
    exit;
}

// ==================== STUDENT ====================

if ($action === 'student_overview') {
    $me = requireAuth(['student']);
    $sid = (int)$me['id'];

    $enrolledIds = array_map('intval', q("SELECT course_id FROM enrollments WHERE student_id = ?", [$sid])->fetchAll(PDO::FETCH_COLUMN));
    $courses = q("SELECT c.*, (SELECT COUNT(*) FROM enrollments e WHERE e.course_id = c.id) AS student_count FROM courses c ORDER BY c.id ASC")->fetchAll();
    $submittedCourseIds = array_map('intval', q("SELECT DISTINCT course_id FROM submissions WHERE student_id = ?", [$sid])->fetchAll(PDO::FETCH_COLUMN));
    $gradesByCourse = [];
    foreach (q("SELECT course_id, score, feedback FROM grades WHERE student_id = ?", [$sid])->fetchAll() as $g) {
        $gradesByCourse[(int)$g['course_id']] = ['score' => (float)$g['score'], 'feedback' => $g['feedback'] ?? ''];
    }

    foreach ($courses as &$c) {
        $cid = (int)$c['id'];
        $c['is_enrolled'] = in_array($cid, $enrolledIds, true);
        $hasSubmitted = in_array($cid, $submittedCourseIds, true);
        $g = $gradesByCourse[$cid] ?? null;
        if ($g !== null) {
            $c['status_state'] = 'graded'; $c['status_label'] = 'Đã có điểm'; $c['score'] = $g['score']; $c['feedback'] = $g['feedback'] ?: 'Đã hoàn tất chấm điểm.';
        } elseif ($hasSubmitted) {
            $c['status_state'] = 'pending'; $c['status_label'] = 'Chờ chấm điểm'; $c['score'] = null; $c['feedback'] = 'Đã nộp bài, đang chờ giảng viên chấm điểm.';
        } else {
            $c['status_state'] = 'not_submitted'; $c['status_label'] = 'Chưa nộp bài'; $c['score'] = null; $c['feedback'] = 'Chưa nộp bài tập lớn cho học phần này.';
        }
    }
    unset($c);

    $materialsByCourse = [];
    if (!empty($enrolledIds)) {
        $ph = implode(',', array_fill(0, count($enrolledIds), '?'));
        foreach (q("SELECT * FROM materials WHERE course_id IN ({$ph}) ORDER BY id DESC", $enrolledIds)->fetchAll() as $m) {
            $m['date'] = date('d/m/Y', strtotime($m['created_at']));
            $materialsByCourse[(int)$m['course_id']][] = $m;
        }
    }

    $submissions = q("SELECT s.*, c.name AS course_name FROM submissions s JOIN courses c ON c.id = s.course_id WHERE s.student_id = ? ORDER BY s.submitted_at DESC", [$sid])->fetchAll();
    respond(['ok' => true, 'user' => formatUserRow($me), 'courses' => $courses, 'materials' => $materialsByCourse, 'submissions' => $submissions, 'settings' => getSettingsMap()]);
}

if ($action === 'toggle_enroll') {
    $me = requireAuth(['student']);
    $sid = (int)$me['id'];
    $courseId = (int)($input['course_id'] ?? 0);
    if ($courseId <= 0) respond(['ok' => false, 'message' => 'Khóa học không hợp lệ!'], 400);

    if (q("SELECT id FROM enrollments WHERE student_id = ? AND course_id = ?", [$sid, $courseId])->fetch()) {
        q("DELETE FROM enrollments WHERE student_id = ? AND course_id = ?", [$sid, $courseId]);
        $enrolled = false; $msg = 'Đã hủy ghi danh học phần.';
    } else {
        q("INSERT INTO enrollments (student_id, course_id) VALUES (?, ?)", [$sid, $courseId]);
        $enrolled = true; $msg = 'Ghi danh học phần thành công!';
    }
    q("UPDATE courses SET student_count = (SELECT COUNT(*) FROM enrollments WHERE course_id = ?) WHERE id = ?", [$courseId, $courseId]);
    respond(['ok' => true, 'enrolled' => $enrolled, 'message' => $msg]);
}

if ($action === 'submit_assignment') {
    $me = requireAuth(['student']);
    $sid = (int)$me['id'];
    $courseId = (int)($_POST['course_id'] ?? 0);
    $note = trim($_POST['note'] ?? '');
    $uploaded = saveUploadedFile('file', 'submissions');
    if ($courseId <= 0) respond(['ok' => false, 'message' => 'Vui lòng chọn học phần đã ghi danh!'], 400);
    if ($note === '' && !$uploaded) respond(['ok' => false, 'message' => 'Vui lòng nhập nội dung/link hoặc chọn tệp đính kèm!'], 400);

    $deadline = q("SELECT deadline FROM courses WHERE id = ? LIMIT 1", [$courseId])->fetchColumn();
    $isLate = ($deadline && strtotime($deadline) < time()) ? 1 : 0;

    q("INSERT INTO submissions (student_id, course_id, note, file_name, stored_file, is_late) VALUES (?, ?, ?, ?, ?, ?)", [
        $sid, $courseId, $note, $uploaded['file_name'] ?? '', $uploaded['stored_file'] ?? '', $isLate
    ]);
    $msg = $isLate ? 'Đã nộp bài (trạng thái: Nộp muộn)!' : 'Nộp bài đúng hạn thành công!';
    respond(['ok' => true, 'is_late' => (bool)$isLate, 'message' => $msg]);
}

respond(['ok' => false, 'message' => 'Action không hợp lệ!'], 404);
