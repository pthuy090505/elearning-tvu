function handleBulkUpload() {
    const fileInput = document.getElementById('bulk-file-input');
    const file = fileInput?.files?.[0];

    if (!file) {
        alert('Vui lòng chọn tệp danh sách sinh viên (.csv) trước khi Import!');
        return;
    }

    const reader = new FileReader();
    reader.onload = async function (e) {
        const text = e.target.result || '';
        const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        if (lines.length === 0) {
            alert('Tệp không có dữ liệu!');
            return;
        }

        const students = [];
        lines.forEach(line => {
            const parts = line.split(/[,;|\t]/).map(p => p.trim());
            if (parts.length < 2) return;
            const [name, rawMssvOrEmail] = parts;
            const isHeader =
                (name.toLowerCase().includes('họ') || name.toLowerCase().includes('name')) &&
                (rawMssvOrEmail.toLowerCase().includes('mssv') ||
                 rawMssvOrEmail.toLowerCase().includes('email') ||
                 rawMssvOrEmail.toLowerCase().includes('mã'));
            if (!isHeader && name && rawMssvOrEmail) {
                students.push({ name, email: rawMssvOrEmail });
            }
        });

        if (students.length === 0) {
            alert('Không tìm thấy dòng dữ liệu sinh viên hợp lệ!');
            return;
        }

        try {
            const res = await apiPost('admin_bulk_upload', { students });
            if (fileInput) fileInput.value = '';
            if (typeof loadAdminData === 'function') await loadAdminData();
            alert(`Import hoàn tất!\n- Thêm mới thành công: ${res.added} tài khoản\n- Bỏ qua (trùng hoặc lỗi): ${res.skipped}`);
        } catch (err) {
            alert(err.message);
        }
    };
    reader.readAsText(file, 'UTF-8');
}
