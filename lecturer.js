let lectState = {
  user: null,
  courses: [],
  materials: [],
  submissions: [],
  students: [],
  gradesMap: {},
  settings: { theme: 'blue', grading_scale: '10' }
};

function notify(msg, type = 'info') {
  if (typeof showToast === 'function') showToast(msg, type);
  else alert(msg);
}

function getNameInitials(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'GV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function applyProfileAvatar(user) {
  const key = `tvu_avatar_${user?.id || user?.email || 'lecturer'}`;
  const saved = localStorage.getItem(key) || user?.avatar || '';
  const img = document.getElementById('profileAvatarImg');
  const fb = document.getElementById('profileAvatarFallback');
  if (!img || !fb) return;

  fb.textContent = getNameInitials(user?.name);
  if (saved) {
    img.src = saved;
    img.classList.remove('hidden');
    fb.classList.add('hidden');
  } else {
    img.classList.add('hidden');
    fb.classList.remove('hidden');
  }
}

function handleAvatarChange(input) {
  const file = input?.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    notify('Vui lòng chọn file hình ảnh.', 'warning');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const key = `tvu_avatar_${lectState.user?.id || lectState.user?.email || 'lecturer'}`;
    localStorage.setItem(key, reader.result);
    applyProfileAvatar(lectState.user);
    notify('Đã cập nhật ảnh đại diện.', 'success');
  };
  reader.readAsDataURL(file);
}

function switchLecturerTab(tab) {
  document.querySelectorAll('.lect-tab').forEach(el => el.classList.add('hidden'));
  document.getElementById(`tab-${tab}`)?.classList.remove('hidden');

  document.querySelectorAll('.lect-nav').forEach(btn => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('bg-blue-50', active);
    btn.classList.toggle('text-blue-700', active);
    btn.classList.toggle('text-slate-600', !active);
  });
}

async function loadLecturerData() {
  try {
    const res = await apiGet('lecturer_overview');
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không tải được dữ liệu giảng viên.', 'error');
      return;
    }
    lectState.courses = Array.isArray(res.courses) ? res.courses : [];
    const courseNameMap = {};
    lectState.courses.forEach(c => { courseNameMap[c.id] = c.name || ''; });

    if (Array.isArray(res.materials)) {
      lectState.materials = res.materials;
    } else if (res.materials && typeof res.materials === 'object') {
      lectState.materials = Object.values(res.materials).flat().map(m => ({
        ...m,
        course_name: m.course_name || courseNameMap[m.course_id] || ''
      }));
    } else {
      lectState.materials = [];
    }

    lectState.submissions = Array.isArray(res.submissions) ? res.submissions : [];
    lectState.students = Array.isArray(res.students) ? res.students : [];
    lectState.gradesMap = (res.grades && typeof res.grades === 'object' && !Array.isArray(res.grades)) ? res.grades : {};

    if (res.user) {
      lectState.user = res.user;
      if (typeof renderUserGreeting === 'function') renderUserGreeting(res.user);
    }
    if (res.settings && typeof applySettings === 'function') {
      lectState.settings = res.settings;
      applySettings(res.settings);
    }
    renderLecturerStats();
    renderCoursesTable();
    renderMaterialCourseOptions();
    renderMaterialsList();
    renderSubmissionsTable();
    renderGradebookTable();
    renderProfile();
  } catch (err) {
    notify('Lỗi tải dữ liệu: ' + err.message, 'error');
  }
}

function renderLecturerStats() {
  const gradedCount = Object.keys(lectState.gradesMap).length;
  document.getElementById('statCourses').textContent = `${lectState.courses.length} lớp`;
  document.getElementById('statMaterials').textContent = `${lectState.materials.length} mục`;
  document.getElementById('statSubmissions').textContent = `${lectState.submissions.length} bài`;
  document.getElementById('statGraded').textContent = `${gradedCount} điểm`;
}

function toDatetimeLocalValue(sqlDate) {
  if (!sqlDate) return '';
  return String(sqlDate).replace(' ', 'T').slice(0, 16);
}

function renderCoursesTable() {
  const tbody = document.getElementById('coursesTableBody');
  if (lectState.courses.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">Bạn chưa tạo học phần nào.</td></tr>`;
    return;
  }

  tbody.innerHTML = lectState.courses.map(c => {
    const cname = c.name || '';
    const deadlineText = c.deadline
      ? (typeof formatDeadlineVi === 'function' ? formatDeadlineVi(c.deadline) : c.deadline)
      : 'Chưa đặt';
    const past = c.deadline && typeof isPastDeadline === 'function' && isPastDeadline(c.deadline);
    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-bold text-slate-800">${escapeHtml(cname)}</td>
        <td class="px-4 py-3 text-slate-600">${escapeHtml(c.schedule || '')}</td>
        <td class="px-4 py-3 text-slate-600">${escapeHtml(c.room || '')}</td>
        <td class="px-4 py-3 text-xs">
          <span class="${past ? 'text-red-600 font-bold' : 'text-slate-600'}">${escapeHtml(deadlineText)}</span>
          <button onclick="openDeadlineModal(${Number(c.id)}, '${escapeHtml(cname).replace(/'/g, "\\'")}', '${escapeHtml(c.deadline || '')}')" class="ml-2 text-blue-600 hover:underline font-semibold">Sửa</button>
        </td>
        <td class="px-4 py-3 text-center font-bold text-slate-700">${Number(c.student_count || 0)}</td>
        <td class="px-4 py-3 text-right">
          <button onclick="deleteCourse(${Number(c.id)})" class="px-3 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition">Xóa</button>
        </td>
      </tr>
    `;
  }).join('');
}

function openCourseModal() {
  document.getElementById('courseTitleInput').value = '';
  document.getElementById('courseScheduleInput').value = '';
  document.getElementById('courseRoomInput').value = '';
  document.getElementById('courseDeadlineInput').value = '';
  document.getElementById('courseModal').classList.remove('hidden');
}

function closeCourseModal() {
  document.getElementById('courseModal').classList.add('hidden');
}

async function handleCreateCourse(e) {
  e.preventDefault();
  const name = document.getElementById('courseTitleInput').value.trim();
  const schedule = document.getElementById('courseScheduleInput').value.trim();
  const room = document.getElementById('courseRoomInput').value.trim();
  const deadline = document.getElementById('courseDeadlineInput').value || null;

  try {
    const res = await apiPost('save_course', { name, schedule, room, deadline });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không tạo được học phần.', 'error');
      return;
    }
    closeCourseModal();
    notify(res.message || 'Đã thêm học phần mới.', 'success');
    await loadLecturerData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function openDeadlineModal(courseId, courseName, currentDeadline) {
  document.getElementById('editDeadlineCourseId').value = courseId;
  document.getElementById('editDeadlineCourseName').textContent = courseName;
  document.getElementById('editDeadlineValue').value = toDatetimeLocalValue(currentDeadline);
  document.getElementById('deadlineModal').classList.remove('hidden');
}

function closeDeadlineModal() {
  document.getElementById('deadlineModal').classList.add('hidden');
}

async function saveCourseDeadline() {
  const id = Number(document.getElementById('editDeadlineCourseId').value);
  const deadline = document.getElementById('editDeadlineValue').value || null;
  try {
    const res = await apiPost('update_course_deadline', { id, deadline });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không cập nhật được hạn nộp.', 'error');
      return;
    }
    closeDeadlineModal();
    notify(res.message || 'Đã cập nhật hạn nộp bài.', 'success');
    await loadLecturerData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

async function clearCourseDeadline() {
  document.getElementById('editDeadlineValue').value = '';
  await saveCourseDeadline();
}

async function deleteCourse(id) {
  if (!confirm('Xóa học phần này (cùng học liệu/bài nộp liên quan)?')) return;
  try {
    const res = await apiPost('delete_course', { id });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không thể xóa học phần.', 'error');
      return;
    }
    notify(res.message || 'Đã xóa học phần.', 'success');
    await loadLecturerData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function renderMaterialCourseOptions() {
  const select = document.getElementById('matCourseSelect');
  if (lectState.courses.length === 0) {
    select.innerHTML = `<option value="">-- Chưa có học phần --</option>`;
    return;
  }
  select.innerHTML = lectState.courses
    .map(c => `<option value="${Number(c.id)}">${escapeHtml(c.name || '')}</option>`)
    .join('');
}

function renderMaterialsList() {
  const container = document.getElementById('materialsList');
  if (lectState.materials.length === 0) {
    container.innerHTML = `<div class="bg-white rounded-2xl p-6 text-center text-slate-400 border border-slate-200">Chưa có học liệu nào được đăng.</div>`;
    return;
  }
  container.innerHTML = lectState.materials.map(m => {
    const href = m.stored_file ? m.stored_file : (m.url || '#');
    const kindLabel = m.kind === 'video' ? 'Video' : 'Tài liệu';
    return `
      <div class="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex items-center justify-between gap-4">
        <div>
          <p class="font-bold text-slate-800">${escapeHtml(m.title || '')}</p>
          <p class="text-xs text-slate-500 mt-0.5">Môn: ${escapeHtml(m.course_name || '')} • Loại: ${kindLabel}</p>
        </div>
        <div class="flex items-center gap-2">
          ${href !== '#' ? `<a href="${escapeHtml(href)}" target="_blank" class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold">Mở</a>` : ''}
          <button onclick="deleteMaterial(${Number(m.id)})" class="px-3 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold">Xóa</button>
        </div>
      </div>
    `;
  }).join('');
}

async function handleUploadMaterial(e) {
  e.preventDefault();
  const course_id = document.getElementById('matCourseSelect').value;
  if (!course_id) {
    notify('Vui lòng tạo học phần trước khi đăng học liệu.', 'warning');
    return;
  }
  const typeVal = document.getElementById('matTypeSelect').value;
  const kind = typeVal === 'video' ? 'video' : 'document';
  const fd = new FormData();
  fd.append('course_id', course_id);
  fd.append('title', document.getElementById('matTitleInput').value.trim());
  fd.append('kind', kind);
  fd.append('url', document.getElementById('matUrlInput').value.trim());
  const file = document.getElementById('matFileInput').files[0];
  if (file) fd.append('file', file);

  try {
    const res = await apiUpload('upload_material', fd);
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Đăng học liệu thất bại.', 'error');
      return;
    }
    e.target.reset();
    notify(res.message || 'Đã đăng học liệu thành công.', 'success');
    await loadLecturerData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

async function deleteMaterial(id) {
  if (!confirm('Xóa học liệu này?')) return;
  try {
    const res = await apiPost('delete_material', { id });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không thể xóa học liệu.', 'error');
      return;
    }
    notify(res.message || 'Đã xóa học liệu.', 'success');
    await loadLecturerData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function renderSubmissionsTable() {
  const tbody = document.getElementById('submissionsTableBody');
  const q = (document.getElementById('gradingSearchInput')?.value || '').trim().toLowerCase();

  const filtered = lectState.submissions.filter(s => {
    if (!q) return true;
    const text = `${s.student_name || ''} ${s.student_email || ''} ${s.course_name || ''} ${s.note || ''}`.toLowerCase();
    return text.includes(q);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">Chưa có bài nộp nào phù hợp.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(s => {
    const key = `${s.student_id}_${s.course_id}`;
    const grade = lectState.gradesMap[key] || (s.score !== null && s.score !== undefined ? { score: s.score, feedback: s.feedback || '' } : null);
    const isLate = Number(s.is_late || 0) === 1;
    const statusBadge = isLate
      ? '<span class="badge-late">Nộp muộn</span>'
      : '<span class="badge-ontime">Đúng hạn</span>';
    const fileLink = s.stored_file
      ? `<a href="${escapeHtml(s.stored_file)}" target="_blank" class="text-blue-600 hover:underline font-semibold text-xs">${escapeHtml(s.file_name || 'Tải bài')}</a>`
      : `<span class="text-xs text-slate-500">${escapeHtml(s.note || 'Không có file')}</span>`;

    return `
      <tr class="hover:bg-slate-50 align-top">
        <td class="px-4 py-3">
          <div class="font-bold text-slate-800">${escapeHtml(s.student_name || '')}</div>
          <div class="text-xs text-slate-500">${escapeHtml(s.student_email || '')}</div>
        </td>
        <td class="px-4 py-3 font-medium text-slate-700">${escapeHtml(s.course_name || '')}</td>
        <td class="px-4 py-3">
          ${fileLink}
          <div class="text-[11px] text-slate-400 mt-0.5">${escapeHtml(s.submitted_at || '')}</div>
        </td>
        <td class="px-4 py-3">${statusBadge}</td>
        <td class="px-4 py-3 space-y-1.5 min-w-[190px]">
          <input id="score_${s.course_id}_${s.student_id}" type="number" step="0.1" min="0" max="10" value="${grade ? escapeHtml(String(grade.score)) : ''}" placeholder="Điểm (0-10)" class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs" />
          <input id="fb_${s.course_id}_${s.student_id}" type="text" value="${grade ? escapeHtml(grade.feedback || '') : ''}" placeholder="Nhận xét..." class="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs" />
        </td>
        <td class="px-4 py-3 text-right">
          <button onclick="saveGrade(${Number(s.course_id)}, ${Number(s.student_id)})" class="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">Lưu điểm</button>
        </td>
      </tr>
    `;
  }).join('');
}

async function saveGrade(course_id, student_id) {
  const scoreVal = document.getElementById(`score_${course_id}_${student_id}`)?.value;
  const feedback = document.getElementById(`fb_${course_id}_${student_id}`)?.value.trim() || '';
  if (scoreVal === '' || scoreVal === undefined) {
    notify('Vui lòng nhập điểm trước khi lưu.', 'warning');
    return;
  }
  try {
    const res = await apiPost('save_grade', {
      course_id,
      student_id,
      score: Number(scoreVal),
      feedback
    });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không thể lưu điểm.', 'error');
      return;
    }
    notify(res.message || 'Đã lưu điểm thành công.', 'success');
    await loadLecturerData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function renderGradebookTable() {
  const tbody = document.getElementById('gradebookTableBody');
  const q = (document.getElementById('gradebookSearchInput')?.value || '').trim().toLowerCase();
  const scale = lectState.settings?.grading_scale || '10';

  const seen = new Set();
  const rows = [];
  lectState.submissions.forEach(s => {
    const key = `${s.student_id}_${s.course_id}`;
    const g = lectState.gradesMap[key];
    if (!g || seen.has(key)) return;
    seen.add(key);
    rows.push({
      student_name: s.student_name || '',
      student_email: s.student_email || '',
      course_name: s.course_name || '',
      score: g.score,
      feedback: g.feedback || ''
    });
  });

  const filtered = rows.filter(g => {
    if (!q) return true;
    const text = `${g.student_name} ${g.student_email} ${g.course_name}`.toLowerCase();
    return text.includes(q);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">Chưa có điểm nào phù hợp.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map(g => {
    const displayScore = typeof formatScoreByScale === 'function'
      ? formatScoreByScale(g.score, scale)
      : g.score;
    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-bold text-slate-800">${escapeHtml(g.student_name)}</td>
        <td class="px-4 py-3 text-slate-600">${escapeHtml(g.student_email)}</td>
        <td class="px-4 py-3 text-slate-700">${escapeHtml(g.course_name)}</td>
        <td class="px-4 py-3 font-extrabold text-blue-700">${escapeHtml(String(displayScore))}</td>
        <td class="px-4 py-3 text-slate-600 text-xs">${escapeHtml(g.feedback || '—')}</td>
      </tr>
    `;
  }).join('');
}

function exportGradesCsv() {
  window.location.href = 'api.php?action=export_grades_csv';
  notify('Đang tải file bảng điểm CSV...', 'info');
}

function renderProfile() {
  const u = lectState.user || {};
  document.getElementById('profileName').textContent = u.name || '—';
  document.getElementById('profileEmailSub').textContent = u.email || '—';
  document.getElementById('profileEmail').textContent = u.email || '—';
  document.getElementById('profilePhone').textContent = u.phone || u.major || 'Chưa cập nhật';
  document.getElementById('profileBio').textContent = u.bio || u.address || 'Chưa cập nhật thông tin giới thiệu.';
  document.getElementById('profileQuickStat').textContent =
    `${lectState.courses.length} học phần • ${lectState.submissions.length} bài nộp`;
  applyProfileAvatar(u);
}

function openEditProfileModal() {
  const u = lectState.user || {};
  document.getElementById('editProfileName').value = u.name || '';
  document.getElementById('editProfilePhone').value = u.phone || u.major || '';
  document.getElementById('editProfileBio').value = u.bio || u.address || '';
  document.getElementById('editProfileModal').classList.remove('hidden');
}

function closeEditProfileModal() {
  document.getElementById('editProfileModal').classList.add('hidden');
}

async function handleUpdateProfile(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById('editProfileName').value.trim(),
    major: document.getElementById('editProfilePhone').value.trim(),
    address: document.getElementById('editProfileBio').value.trim()
  };
  try {
    const res = await apiPost('update_profile', payload);
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không cập nhật được hồ sơ.', 'error');
      return;
    }
    closeEditProfileModal();
    notify(res.message || 'Đã cập nhật hồ sơ cá nhân.', 'success');
    await loadLecturerData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function openChangePasswordModal() {
  document.getElementById('oldPasswordInput').value = '';
  document.getElementById('newPasswordInput').value = '';
  document.getElementById('confirmPasswordInput').value = '';
  document.getElementById('changePasswordModal').classList.remove('hidden');
}

function closeChangePasswordModal() {
  document.getElementById('changePasswordModal').classList.add('hidden');
}

async function handleChangePassword(e) {
  e.preventDefault();
  const old_password = document.getElementById('oldPasswordInput').value;
  const new_password = document.getElementById('newPasswordInput').value;
  const confirm_password = document.getElementById('confirmPasswordInput').value;
  if (new_password !== confirm_password) {
    notify('Mật khẩu xác nhận không khớp.', 'warning');
    return;
  }
  try {
    const res = await apiPost('change_password', { old_password, new_password });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Đổi mật khẩu thất bại.', 'error');
      return;
    }
    closeChangePasswordModal();
    notify(res.message || 'Đổi mật khẩu thành công.', 'success');
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireRole('lecturer');
  if (!user) return;
  lectState.user = user;
  if (typeof renderUserGreeting === 'function') renderUserGreeting(user);
  await loadLecturerData();
});
