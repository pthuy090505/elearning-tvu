async function apiGet(action, params = {}) {
    const qs = new URLSearchParams({ action, ...params }).toString();
    const res = await fetch(`api.php?${qs}`, { credentials: 'same-origin' });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.message || 'Lỗi kết nối máy chủ!');
    return data;
}

async function apiPost(action, payload = {}) {
    const res = await fetch(`api.php?action=${encodeURIComponent(action)}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.message || 'Thao tác thất bại!');
    return data;
}

async function apiUpload(action, formData) {
    const res = await fetch(`api.php?action=${encodeURIComponent(action)}`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData
    });
    const data = await res.json();
    if (!res.ok || !data.ok) throw new Error(data.message || 'Tải tệp thất bại!');
    return data;
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function showToast(message, type = 'success') {
    let box = document.getElementById('tvu-toast-container');
    if (!box) {
        box = document.createElement('div');
        box.id = 'tvu-toast-container';
        box.className = 'fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none';
        document.body.appendChild(box);
    }
    const palette = {
        success: 'bg-emerald-600 text-white border-emerald-500',
        error: 'bg-red-600 text-white border-red-500',
        warning: 'bg-amber-500 text-white border-amber-400',
        info: 'bg-blue-600 text-white border-blue-500'
    };
    const icons = {
        success: 'bi-check-circle-fill',
        error: 'bi-x-circle-fill',
        warning: 'bi-exclamation-triangle-fill',
        info: 'bi-info-circle-fill'
    };
    const t = document.createElement('div');
    t.className = `pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-2xl shadow-xl border text-xs sm:text-sm font-semibold fade-in ${palette[type] || palette.info}`;
    t.innerHTML = `<i class="bi ${icons[type] || icons.info} text-base mt-0.5 shrink-0"></i><span class="whitespace-pre-line flex-1">${escapeHtml(message)}</span>`;
    box.appendChild(t);
    setTimeout(() => {
        t.style.opacity = '0';
        t.style.transition = 'opacity 0.25s ease';
        setTimeout(() => t.remove(), 260);
    }, 3200);
}

function formatScoreByScale(score, scale = '10') {
    if (score === null || score === undefined || score === '') return 'Chưa chấm';
    const num = Number(score);
    if (isNaN(num)) return 'Chưa chấm';
    return String(scale) === '4' ? `${(num * 0.4).toFixed(2)} / 4.0` : `${num.toFixed(1)} / 10`;
}

function formatDeadlineVi(raw) {
    if (!raw) return 'Chưa đặt hạn nộp';
    const dt = new Date(String(raw).replace(' ', 'T'));
    if (isNaN(dt.getTime())) return String(raw);
    return dt.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
}

function isPastDeadline(raw) {
    if (!raw) return false;
    const dt = new Date(String(raw).replace(' ', 'T'));
    return !isNaN(dt.getTime()) && dt.getTime() < Date.now();
}

function applySettings(settings) {
    const theme = settings?.theme || localStorage.getItem('tvu_theme') || 'blue';
    if (settings?.theme) localStorage.setItem('tvu_theme', settings.theme);
    if (settings?.grading_scale) localStorage.setItem('tvu_scale', String(settings.grading_scale));

    const navbar = document.getElementById('navbar-theme');
    const sidebarHeader = document.getElementById('sidebar-header-theme');
    const map = {
        blue: { nav: 'bg-blue-700', side: 'bg-blue-800' },
        emerald: { nav: 'bg-emerald-700', side: 'bg-emerald-800' },
        violet: { nav: 'bg-violet-700', side: 'bg-violet-800' }
    };
    const cfg = map[theme] || map.blue;
    if (navbar) { navbar.classList.remove('bg-blue-700', 'bg-emerald-700', 'bg-violet-700'); navbar.classList.add(cfg.nav); }
    if (sidebarHeader) { sidebarHeader.classList.remove('bg-blue-800', 'bg-emerald-800', 'bg-violet-800'); sidebarHeader.classList.add(cfg.side); }
}

function setupAvatarUpload({ imgId, inputId, btnId, currentAvatar }) {
    const imgEl = document.getElementById(imgId);
    const inputEl = document.getElementById(inputId);
    const btnEl = document.getElementById(btnId);
    if (!imgEl || !inputEl || !btnEl) return;
    if (currentAvatar) imgEl.src = currentAvatar;

    btnEl.onclick = () => inputEl.click();
    inputEl.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const fd = new FormData();
            fd.append('avatar', file);
            const res = await apiUpload('update_avatar', fd);
            imgEl.src = `${res.avatar}?t=${Date.now()}`;
            showToast(res.message, 'success');
        } catch (err) {
            showToast(err.message, 'error');
        } finally {
            inputEl.value = '';
        }
    };
}

window.addEventListener('DOMContentLoaded', () => {
    applySettings();
    apiGet('settings').then(res => applySettings(res.settings)).catch(() => {});
});
