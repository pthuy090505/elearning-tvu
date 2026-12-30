let studState = {
  user: null,
  courses: [],
  materials: {},
  submissions: [],
  settings: { theme: 'blue', grading_scale: '10' }
};

function notify(msg, type = 'info') {
  if (typeof showToast === 'function') showToast(msg, type);
  else alert(msg);
}

function getNameInitials(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function applyProfileAvatar(user) {
  const key = `tvu_avatar_${user?.id || user?.email || 'student'}`;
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
    const key = `tvu_avatar_${studState.user?.id || studState.user?.email || 'student'}`;
    localStorage.setItem(key, reader.result);
    applyProfileAvatar(studState.user);
    notify('Đã cập nhật ảnh đại diện.', 'success');
  };
  reader.readAsDataURL(file);
}

function switchStudentTab(tab) {
  document.querySelectorAll('.stud-tab').forEach(el => el.classList.add('hidden'));
  document.getElementById(`tab-${tab}`)?.classList.remove('hidden');

  document.querySelectorAll('.stud-nav').forEach(btn => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('bg-blue-50', active);
    btn.classList.toggle('text-blue-700', active);
    btn.classList.toggle('text-slate-600', !active);
  });
}

async function loadStudentData() {
  try {
    const res = await apiGet('student_overview');
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không tải được dữ liệu sinh viên.', 'error');
      return;
    }
    studState.courses = Array.isArray(res.courses) ? res.courses : [];
    studState.materials = (res.materials && typeof res.materials === 'object') ? res.materials : {};
    studState.submissions = Array.isArray(res.submissions) ? res.submissions : [];
    if (res.user) {
      studState.user = res.user;
      if (typeof renderUserGreeting === 'function') renderUserGreeting(res.user);
    }
    if (res.settings && typeof applySettings === 'function') {
      studState.settings = res.settings;
      applySettings(res.settings);
    }
    renderStudentStats();
    renderStudentCourses();
    renderSubmissionOptions();
    renderStudentSubmissions();
    renderStudentGrades();
    renderProfile();
  } catch (err) {
    notify('Lỗi tải dữ liệu: ' + err.message, 'error');
  }
}

function renderStudentStats() {
  const enrolledCount = studState.courses.filter(c => Boolean(c.is_enrolled)).length;
  const gradedCount = studState.courses.filter(c => c.status_state === 'graded').length;
  document.getElementById('statEnrolled').textContent = `${enrolledCount} lớp`;
  document.getElementById('statSubmitted').textContent = `${studState.submissions.length} bài`;
  document.getElementById('statGraded').textContent = `${gradedCount} môn`;
}

function renderStudentCourses() {
  const grid = document.getElementById('studentCoursesGrid');
  const q = (document.getElementById('courseSearchInput')?.value || '').trim().toLowerCase();
  const filter = document.getElementById('courseEnrollFilter')?.value || 'all';

  const filtered = studState.courses.filter(c => {
    const isEnrolled = Boolean(c.is_enrolled);
    if (filter === 'enrolled' && !isEnrolled) return false;
    if (filter === 'available' && isEnrolled) return false;
    if (!q) return true;
    const text = `${c.name || ''} ${c.lecturer_name || ''} ${c.room || ''}`.toLowerCase();
    return text.includes(q);
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="md:col-span-2 bg-white rounded-2xl p-8 text-center text-slate-400 border border-slate-200">Không tìm thấy học phần phù hợp.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(c => {
    const isEnrolled = Boolean(c.is_enrolled);
    const materials = Array.isArray(studState.materials[c.id]) ? studState.materials[c.id] : [];
    const deadlineText = c.deadline
      ? (typeof formatDeadlineVi === 'function' ? formatDeadlineVi(c.deadline) : c.deadline)
      : 'Không giới hạn';
    const past = c.deadline && typeof isPastDeadline === 'function' && isPastDeadline(c.deadline);

    return `
      <div class="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm card-hover flex flex-col justify-between gap-4">
        <div class="space-y-2">
          <div class="flex items-start justify-between gap-2">
            <h3 class="font-extrabold text-slate-800 text-base">${escapeHtml(c.name || 'Học phần')}</h3>
            ${isEnrolled
              ? '<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">Đã ghi danh</span>'
              : '<span class="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">Chưa ghi danh</span>'
            }
          </div>
          <p class="text-xs text-slate-500">GV: <strong class="text-slate-700">${escapeHtml(c.lecturer_name || '—')}</strong></p>
          <p class="text-xs text-slate-500">${escapeHtml(c.schedule || '—')} • Phòng: ${escapeHtml(c.room || '—')}</p>
          <p class="text-xs ${past ? 'text-red-600 font-bold' : 'text-slate-500'}">Hạn nộp: ${escapeHtml(deadlineText)}</p>

          ${isEnrolled && materials.length > 0 ? `
            <div class="pt-2 border-t border-slate-100 space-y-1">
              <p class="text-[11px] font-bold text-slate-400 uppercase">Học liệu</p>
              ${materials.map(m => {
                const href = m.stored_file ? m.stored_file : (m.url || '#');
                return `<a href="${escapeHtml(href)}" target="_blank" class="block text-xs text-blue-600 hover:underline truncate">${escapeHtml(m.title || 'Tài liệu')}</a>`;
              }).join('')}
            </div>
          ` : ''}
        </div>

        <div class="pt-2 flex gap-2">
          ${isEnrolled
            ? `<button onclick="switchStudentTab('submissions')" class="flex-1 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition">Đi tới nộp bài →</button>
               <button onclick="enrollCourse(${Number(c.id)})" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-600 hover:text-red-600 text-xs font-bold transition">Hủy</button>`
            : `<button onclick="enrollCourse(${Number(c.id)})" class="w-full py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">Ghi danh học phần</button>`
          }
        </div>
      </div>
    `;
  }).join('');
}

async function enrollCourse(course_id) {
  try {
    const res = await apiPost('toggle_enroll', { course_id });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Thao tác ghi danh thất bại.', 'error');
      return;
    }
    notify(res.message || 'Cập nhật ghi danh thành công!', 'success');
    await loadStudentData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function renderSubmissionOptions() {
  const select = document.getElementById('subCourseSelect');
  const enrolled = studState.courses.filter(c => Boolean(c.is_enrolled));
  if (enrolled.length === 0) {
    select.innerHTML = `<option value="">-- Bạn chưa ghi danh học phần nào --</option>`;
    return;
  }
  select.innerHTML = enrolled
    .map(c => `<option value="${Number(c.id)}">${escapeHtml(c.name || '')}</option>`)
    .join('');
}

async function handleSubmitAssignment(e) {
  e.preventDefault();
  const course_id = document.getElementById('subCourseSelect').value;
  if (!course_id) {
    notify('Vui lòng ghi danh ít nhất 1 học phần trước khi nộp bài.', 'warning');
    return;
  }
  const fd = new FormData();
  fd.append('course_id', course_id);
  fd.append('note', document.getElementById('subNoteInput').value.trim());
  const file = document.getElementById('subFileInput').files[0];
  if (file) fd.append('file', file);

  try {
    const res = await apiUpload('submit_assignment', fd);
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Nộp bài thất bại.', 'error');
      return;
    }
    e.target.reset();
    notify(res.message || 'Nộp bài thành công!', 'success');
    await loadStudentData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function renderStudentSubmissions() {
  const tbody = document.getElementById('studentSubmissionsBody');
  if (studState.submissions.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" class="px-4 py-8 text-center text-slate-400">Bạn chưa nộp bài nào.</td></tr>`;
    return;
  }
  tbody.innerHTML = studState.submissions.map(s => {
    const isLate = Number(s.is_late || 0) === 1;
    const badge = isLate
      ? '<span class="badge-late">Nộp muộn</span>'
      : '<span class="badge-ontime">Đúng hạn</span>';
    const fileHtml = s.stored_file
      ? `<a href="${escapeHtml(s.stored_file)}" target="_blank" class="text-blue-600 hover:underline font-semibold text-xs">${escapeHtml(s.file_name || 'Xem file')}</a>`
      : '';
    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-bold text-slate-800">${escapeHtml(s.course_name || '')}</td>
        <td class="px-4 py-3">
          ${fileHtml}
          <div class="text-xs text-slate-500">${escapeHtml(s.note || '')}</div>
        </td>
        <td class="px-4 py-3 text-xs text-slate-600">${escapeHtml(s.submitted_at || '')}</td>
        <td class="px-4 py-3">${badge}</td>
      </tr>
    `;
  }).join('');
}

function renderStudentGrades() {
  const tbody = document.getElementById('studentGradesBody');
  const scale = studState.settings?.grading_scale || '10';
  const graded = studState.courses.filter(c => c.status_state === 'graded');
  if (graded.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" class="px-4 py-8 text-center text-slate-400">Chưa có điểm nào được công bố.</td></tr>`;
    return;
  }
  tbody.innerHTML = graded.map(g => {
    const displayScore = typeof formatScoreByScale === 'function'
      ? formatScoreByScale(g.score, scale)
      : g.score;
    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-bold text-slate-800">${escapeHtml(g.name || '')}</td>
        <td class="px-4 py-3 font-extrabold text-blue-700">${escapeHtml(String(displayScore))}</td>
        <td class="px-4 py-3 text-slate-600 text-xs">${escapeHtml(g.feedback || '—')}</td>
      </tr>
    `;
  }).join('');
}

function renderProfile() {
  const u = studState.user || {};
  const mssv = u.mssv || (u.email ? u.email.split('@')[0] : '—');
  const enrolledCount = studState.courses.filter(c => Boolean(c.is_enrolled)).length;

  document.getElementById('profileName').textContent = u.name || '—';
  document.getElementById('profileEmailSub').textContent = u.email || '—';
  document.getElementById('profileEmail').textContent = u.email || '—';
  document.getElementById('profileMssv').textContent = mssv;
  document.getElementById('profilePhone').textContent = u.phone || u.class_name || 'Chưa cập nhật';
  document.getElementById('profileBio').textContent = u.bio || u.major || 'Chưa cập nhật thông tin giới thiệu.';
  document.getElementById('profileQuickStat').textContent =
    `${enrolledCount} lớp đã ghi danh • ${studState.submissions.length} bài đã nộp`;
  applyProfileAvatar(u);
}

function openEditProfileModal() {
  const u = studState.user || {};
  document.getElementById('editProfileName').value = u.name || '';
  document.getElementById('editProfilePhone').value = u.phone || u.class_name || '';
  document.getElementById('editProfileBio').value = u.bio || u.major || '';
  document.getElementById('editProfileModal').classList.remove('hidden');
}

function closeEditProfileModal() {
  document.getElementById('editProfileModal').classList.add('hidden');
}

async function handleUpdateProfile(e) {
  e.preventDefault();
  const payload = {
    name: document.getElementById('editProfileName').value.trim(),
    class_name: document.getElementById('editProfilePhone').value.trim(),
    major: document.getElementById('editProfileBio').value.trim()
  };
  try {
    const res = await apiPost('update_profile', payload);
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không cập nhật được hồ sơ.', 'error');
      return;
    }
    closeEditProfileModal();
    notify(res.message || 'Đã cập nhật hồ sơ cá nhân.', 'success');
    await loadStudentData();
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
  const user = await requireRole('student');
  if (!user) return;
  studState.user = user;
  if (typeof renderUserGreeting === 'function') renderUserGreeting(user);
  await loadStudentData();
});
