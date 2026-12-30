function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (!sidebar) return;
    const isClosed = sidebar.classList.contains('-translate-x-full');
    sidebar.classList.toggle('-translate-x-full', !isClosed);
    if (overlay) overlay.classList.toggle('hidden', !isClosed);
}

function setCurrentUser(user) { sessionStorage.setItem('tvu_current_user', JSON.stringify(user)); }
function getCurrentUser() {
    try {
        const p = JSON.parse(sessionStorage.getItem('tvu_current_user') || 'null');
        return p && p.email && p.role ? p : null;
    } catch { return null; }
}
function renderUserGreeting(user) {
    const el = document.getElementById('user-greeting');
    if (el && user) el.textContent = `Xin chào, ${user.name || user.email}`;
}

async function handleLogin(event) {
    if (event) event.preventDefault();
    const role = document.getElementById('login-role')?.value || 'student';
    const email = document.getElementById('login-email')?.value.trim() || '';
    const password = document.getElementById('login-password')?.value || '';
    if (!email || !password) return showToast('Vui lòng nhập đầy đủ email/MSSV và mật khẩu!', 'warning');

    try {
        const res = await apiPost('login', { role, email, password });
        setCurrentUser(res.user);
        applySettings(res.settings);
        showToast('Đăng nhập thành công!', 'success');
        setTimeout(() => {
            if (res.user.role === 'admin') window.location.href = 'admin.html';
            else if (res.user.role === 'lecturer') window.location.href = 'lecturer.html';
            else window.location.href = 'student.html';
        }, 250);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function requireRole(expectedRole) {
    try {
        const res = await apiGet('me');
        if (expectedRole && res.user.role !== expectedRole) {
            showToast('Bạn không có quyền truy cập phân hệ này!', 'error');
            setTimeout(() => window.location.href = 'index.html', 600);
            return null;
        }
        setCurrentUser(res.user);
        applySettings(res.settings);
        renderUserGreeting(res.user);
        return res.user;
    } catch {
        sessionStorage.removeItem('tvu_current_user');
        window.location.href = 'index.html';
        return null;
    }
}

async function logout() {
    try { await apiPost('logout'); } catch {}
    sessionStorage.removeItem('tvu_current_user');
    window.location.href = 'index.html';
}
