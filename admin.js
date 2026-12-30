let adminState = {
  users: [],
  departments: [],
  courses: [],
  courseCount: 0,
  settings: { theme: 'blue', grading_scale: '10' }
};

function notify(msg, type = 'info') {
  if (typeof showToast === 'function') showToast(msg, type);
  else alert(msg);
}

function switchAdminTab(tab) {
  document.querySelectorAll('.admin-tab').forEach(el => el.classList.add('hidden'));
  document.getElementById(`tab-${tab}`)?.classList.remove('hidden');

  document.querySelectorAll('.admin-nav').forEach(btn => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('bg-blue-50', active);
    btn.classList.toggle('text-blue-700', active);
    btn.classList.toggle('text-slate-600', !active);
  });
}

async function loadAdminData() {
  try {
    const res = await apiGet('admin_overview');
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không tải được dữ liệu quản trị.', 'error');
      return;
    }
    adminState.users = Array.isArray(res.users) ? res.users : [];
    adminState.departments = Array.isArray(res.departments) ? res.departments : [];
    adminState.courseCount = Number(res.course_count || 0);

    try {
      const cRes = await apiGet('lecturer_overview');
      if (cRes && cRes.ok && Array.isArray(cRes.courses)) {
        adminState.courses = cRes.courses;
        adminState.courseCount = cRes.courses.length;
      } else {
        adminState.courses = [];
      }
    } catch (_) {
      adminState.courses = [];
    }

    if (res.settings) {
      adminState.settings = res.settings;
      if (typeof applySettings === 'function') applySettings(res.settings);
      document.getElementById('settingTheme').value = res.settings.theme || 'blue';
      document.getElementById('settingScale').value = res.settings.grading_scale || '10';
    }
    renderAdminStats();
    renderDeptDropdownOptions();
    renderUsersTable();
    renderDepartmentsTable();
    renderAdminCoursesTable();
  } catch (err) {
    notify('Lỗi tải dữ liệu: ' + err.message, 'error');
  }
}

function renderAdminStats() {
  const students = adminState.users.filter(u => u.role === 'student').length;
  const lecturers = adminState.users.filter(u => u.role === 'lecturer').length;
  document.getElementById('statStudents').textContent = students;
  document.getElementById('statLecturers').textContent = lecturers;
  document.getElementById('statCourses').textContent = adminState.courseCount;
  document.getElementById('statDepartments').textContent = adminState.departments.length;
}

function renderDeptDropdownOptions() {
  const sel = document.getElementById('newUserDept');
  if (!sel) return;
  sel.innerHTML = `<option value="">-- Chưa phân khoa --</option>` +
    adminState.departments.map(d => `<option value="${Number(d.id)}">${escapeHtml(d.name || '')}</option>`).join('');
}

function renderUsersTable() {
  const tbody = document.getElementById('usersTableBody');
  const q = (document.getElementById('userSearchInput')?.value || '').trim().toLowerCase();
  const roleFilter = document.getElementById('userRoleFilter')?.value || 'all';

  const filtered = adminState.users.filter(u => {
    const matchRole = roleFilter === 'all' || u.role === roleFilter;
    if (!matchRole) return false;
    if (!q) return true;
    const text = `${u.name || ''} ${u.email || ''} ${u.department_name || ''}`.toLowerCase();
    return text.includes(q);
  });

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-8 text-center text-slate-400">Không tìm thấy tài khoản phù hợp.</td></tr>`;
    return;
  }

  const roleBadge = {
    admin: '<span class="px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 text-xs font-bold">Quản trị viên (Duy nhất)</span>',
    lecturer: '<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">Giảng viên</span>',
    student: '<span class="px-2.5 py-1 rounded-full bg-blue-100 text-blue-700 text-xs font-bold">Sinh viên</span>'
  };

  tbody.innerHTML = filtered.map(u => {
    const isAdmin = u.role === 'admin';
    const deptCell = isAdmin
      ? '<span class="text-xs text-slate-400">Toàn hệ thống</span>'
      : `<select onchange="assignDepartment(${Number(u.id)}, this.value)" class="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-blue-500">
          <option value="">-- Chưa phân khoa --</option>
          ${adminState.departments.map(d =>
            `<option value="${Number(d.id)}" ${Number(u.department_id) === Number(d.id) ? 'selected' : ''}>${escapeHtml(d.name || '')}</option>`
          ).join('')}
        </select>`;

    return `
      <tr class="hover:bg-slate-50">
        <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(u.name || '')}</td>
        <td class="px-4 py-3 text-slate-600">${escapeHtml(u.email || '')}</td>
        <td class="px-4 py-3">${roleBadge[u.role] || escapeHtml(u.role)}</td>
        <td class="px-4 py-3">${deptCell}</td>
        <td class="px-4 py-3 text-right">
          ${isAdmin
            ? '<span class="text-xs font-semibold text-slate-400">Được bảo vệ</span>'
            : `<button onclick="deleteUser(${Number(u.id)})" class="px-3 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition">Xóa</button>`
          }
        </td>
      </tr>
    `;
  }).join('');
}

async function assignDepartment(user_id, deptVal) {
  const department_id = deptVal ? Number(deptVal) : null;
  try {
    const res = await apiPost('admin_assign_department', { user_id, department_id });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không cập nhật được Khoa.', 'error');
      return;
    }
    notify(res.message || 'Đã cập nhật Khoa / Bộ môn!', 'success');
    await loadAdminData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function openCreateUserModal() {
  document.getElementById('newUserName').value = '';
  document.getElementById('newUserEmail').value = '';
  document.getElementById('newUserRole').value = 'student';
  renderDeptDropdownOptions();
  document.getElementById('createUserModal').classList.remove('hidden');
}

function closeCreateUserModal() {
  document.getElementById('createUserModal').classList.add('hidden');
}

async function handleCreateUser(e) {
  e.preventDefault();
  const name = document.getElementById('newUserName').value.trim();
  const email = document.getElementById('newUserEmail').value.trim();
  const role = document.getElementById('newUserRole').value;
  const deptVal = document.getElementById('newUserDept').value;
  const department_id = deptVal ? Number(deptVal) : null;

  if (role === 'admin') {
    notify('Không thể tạo thêm tài khoản Quản trị viên.', 'error');
    return;
  }

  try {
    const res = await apiPost('admin_save_user', { name, email, role, department_id });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không tạo được tài khoản.', 'error');
      return;
    }
    closeCreateUserModal();
    notify(res.message || 'Đã tạo tài khoản thành công.', 'success');
    await loadAdminData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

async function deleteUser(id) {
  if (!confirm('Bạn chắc chắn muốn xóa tài khoản này?')) return;
  try {
    const res = await apiPost('admin_delete_user', { id });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không thể xóa tài khoản.', 'error');
      return;
    }
    notify(res.message || 'Đã xóa tài khoản.', 'success');
    await loadAdminData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function renderDepartmentsTable() {
  const tbody = document.getElementById('departmentsTableBody');
  if (adminState.departments.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" class="px-4 py-8 text-center text-slate-400">Chưa có khoa/bộ môn nào.</td></tr>`;
    return;
  }
  tbody.innerHTML = adminState.departments.map(d => `
    <tr class="hover:bg-slate-50">
      <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(d.name || '')}</td>
      <td class="px-4 py-3 text-slate-600">${Number(d.major_count || 1)} ngành</td>
      <td class="px-4 py-3 text-right">
        <button onclick="deleteDepartment(${Number(d.id)})" class="px-3 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition">Xóa</button>
      </td>
    </tr>
  `).join('');
}

async function handleAddDepartment(e) {
  e.preventDefault();
  const name = document.getElementById('deptNameInput').value.trim();
  const major_count = parseInt(document.getElementById('deptCodeInput').value, 10) || 1;
  try {
    const res = await apiPost('save_department', { name, major_count });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không thêm được khoa/bộ môn.', 'error');
      return;
    }
    document.getElementById('deptNameInput').value = '';
    document.getElementById('deptCodeInput').value = '';
    notify(res.message || 'Đã thêm khoa/bộ môn.', 'success');
    await loadAdminData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

async function deleteDepartment(id) {
  if (!confirm('Xóa khoa/bộ môn này?')) return;
  try {
    const res = await apiPost('delete_department', { id });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không thể xóa khoa/bộ môn.', 'error');
      return;
    }
    notify(res.message || 'Đã xóa khoa/bộ môn.', 'success');
    await loadAdminData();
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

function renderAdminCoursesTable() {
  const tbody = document.getElementById('adminCoursesTableBody');
  if (adminState.courses.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="px-4 py-8 text-center text-slate-400">Chưa có học phần nào.</td></tr>`;
    return;
  }
  tbody.innerHTML = adminState.courses.map(c => `
    <tr class="hover:bg-slate-50">
      <td class="px-4 py-3 font-semibold text-slate-800">${escapeHtml(c.name || '')}</td>
      <td class="px-4 py-3 text-slate-600">${escapeHtml(c.lecturer_name || '—')}</td>
      <td class="px-4 py-3 text-slate-600">${escapeHtml(c.schedule || '—')}</td>
      <td class="px-4 py-3 text-slate-600">${escapeHtml(c.room || '—')}</td>
      <td class="px-4 py-3 text-slate-600 text-xs">${c.deadline && typeof formatDeadlineVi === 'function' ? formatDeadlineVi(c.deadline) : (c.deadline || '—')}</td>
      <td class="px-4 py-3 text-center font-bold text-blue-700">${Number(c.student_count || 0)}</td>
    </tr>
  `).join('');
}

async function handleSaveSettings(e) {
  e.preventDefault();
  const theme = document.getElementById('settingTheme').value;
  const grading_scale = document.getElementById('settingScale').value;
  try {
    const res = await apiPost('save_settings', { theme, grading_scale });
    if (!res || !res.ok) {
      notify(res?.message || res?.error || 'Không lưu được cài đặt.', 'error');
      return;
    }
    if (typeof applySettings === 'function') applySettings({ theme, grading_scale });
    notify(res.message || 'Đã lưu cài đặt hệ thống.', 'success');
  } catch (err) {
    notify('Lỗi kết nối: ' + err.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const user = await requireRole('admin');
  if (!user) return;
  if (typeof renderUserGreeting === 'function') renderUserGreeting(user);
  await loadAdminData();
});
