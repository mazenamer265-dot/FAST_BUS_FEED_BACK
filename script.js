const STORAGE_KEYS = {
    OPTIONS: 'fastbus_options_v1',
    REVIEWS: 'fastbus_reviews_v1',
    ADMIN_PASS: 'fastbus_admin_pass_v1'
};

const DEFAULT_PASSWORD = 'Amer1975';

const DEFAULT_OPTIONS = {
    roles: ['طالب', 'ولي أمر', 'عضو هيئة تدريس'],
    colleges: ['حاسبات ومعلومات', 'هندسة', 'تجارة', 'إدارة أعمال', 'علاج طبيعي', 'تمريض'],
    years: ['الفرقة الأولى', 'الفرقة الثانية', 'الفرقة الثالثة', 'الفرقة الرابعة', 'غير محدد'],
    subscriptions: ['يومي', 'أسبوعي', 'شهري', 'ترم كامل'],
    routes: ['محطة الرمل', 'سيدي جابر', 'شارع ٤٥', 'الكيلو ٢١', 'المندرة']
};

const RATING_TEXT = {
    1: '1/5 — غير مرضٍ',
    2: '2/5 — يحتاج تحسين',
    3: '3/5 — مقبول',
    4: '4/5 — جيد جداً',
    5: '5/5 — ممتاز'
};

let ratings = {
    supervisor: 0,
    punctuality: 0,
    bus: 0
};

let adminLoggedIn = false;

function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (m) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    }[m]));
}

function getOptions() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.OPTIONS);
        if (!raw) return structuredClone(DEFAULT_OPTIONS);
        const parsed = JSON.parse(raw);
        return { ...structuredClone(DEFAULT_OPTIONS), ...parsed };
    } catch (_) {
        return structuredClone(DEFAULT_OPTIONS);
    }
}

function saveOptions(opts) {
    localStorage.setItem(STORAGE_KEYS.OPTIONS, JSON.stringify(opts));
}

function getReviews() {
    try {
        const raw = localStorage.getItem(STORAGE_KEYS.REVIEWS);
        const parsed = JSON.parse(raw || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
        return [];
    }
}

function saveReviews(list) {
    localStorage.setItem(STORAGE_KEYS.REVIEWS, JSON.stringify(list));
}

function getAdminPassword() {
    return localStorage.getItem(STORAGE_KEYS.ADMIN_PASS) || DEFAULT_PASSWORD;
}

function setAdminPassword(newPass) {
    localStorage.setItem(STORAGE_KEYS.ADMIN_PASS, newPass);
}

function populateSelect(id, items) {
    const el = document.getElementById(id);
    if (!el) return;
    el.innerHTML = items
        .map((item) => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`)
        .join('');
}

function refreshAllDropdowns() {
    const opts = getOptions();
    populateSelect('fb-role', opts.roles);
    populateSelect('fb-college', opts.colleges);
    populateSelect('fb-year', opts.years);
    populateSelect('fb-subscription', opts.subscriptions);
    populateSelect('fb-route', opts.routes);

    const filterRoute = document.getElementById('admin-filter-route');
    if (filterRoute) {
        const prev = filterRoute.value || 'all';
        filterRoute.innerHTML = '<option value="all">كل الخطوط</option>' +
            opts.routes.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('');
        filterRoute.value = opts.routes.includes(prev) ? prev : 'all';
    }
}

function setStarRating(group, value) {
    const num = Number(value) || 0;
    ratings[group] = num;

    document.querySelectorAll(`.stars-row[data-target="${group}"] .star-btn`).forEach((btn) => {
        const btnVal = Number(btn.getAttribute('data-val'));
        btn.classList.toggle('active', btnVal <= num);
    });

    const label = document.getElementById(`label-${group}`);
    if (label) {
        label.textContent = num ? RATING_TEXT[num] : 'اختر من 1 إلى 5 نجوم';
    }
}

function showMsg(elId, text, isError = false) {
    const box = document.getElementById(elId);
    if (!box) return;
    box.textContent = text;
    box.className = `msg-box ${isError ? 'err' : 'ok'}`;
}

function hideMsg(elId) {
    const box = document.getElementById(elId);
    if (!box) return;
    box.textContent = '';
    box.className = 'msg-box hidden';
}

function switchMainTab(tab) {
    const isForm = tab === 'form';
    document.getElementById('page-form')?.classList.toggle('hidden', !isForm);
    document.getElementById('page-admin')?.classList.toggle('hidden', isForm);
    document.getElementById('tab-form-btn')?.classList.toggle('active', isForm);
    document.getElementById('tab-admin-btn')?.classList.toggle('active', !isForm);

    if (!isForm && adminLoggedIn) {
        renderAdminDashboard();
    }
}

function switchAdminSubtab(sub) {
    ['reviews', 'lists', 'settings'].forEach((name) => {
        document.getElementById(`sub-${name}`)?.classList.toggle('hidden', name !== sub);
    });
    document.querySelectorAll('.subtab-btn').forEach((btn) => {
        btn.classList.toggle('active', btn.getAttribute('data-sub') === sub);
    });

    if (sub === 'lists') renderOptionsEditor();
    if (sub === 'reviews') renderAdminDashboard();
}

function handleFeedbackSubmit(e) {
    e.preventDefault();
    hideMsg('fb-message');

    if (!ratings.supervisor || !ratings.punctuality || !ratings.bus) {
        showMsg('fb-message', 'يرجى اختيار التقييم بالنجوم في الأقسام الثلاثة قبل الإرسال.', true);
        return;
    }

    const entry = {
        id: Date.now(),
        role: document.getElementById('fb-role').value,
        name: document.getElementById('fb-name').value.trim(),
        phone: document.getElementById('fb-phone').value.trim(),
        college: document.getElementById('fb-college').value,
        year: document.getElementById('fb-year').value,
        subscription: document.getElementById('fb-subscription').value,
        route: document.getElementById('fb-route').value,
        supervisorRating: ratings.supervisor,
        supervisorNote: document.getElementById('note-supervisor').value.trim(),
        punctualityRating: ratings.punctuality,
        punctualityNote: document.getElementById('note-punctuality').value.trim(),
        busRating: ratings.bus,
        busNote: document.getElementById('note-bus').value.trim(),
        createdAt: new Date().toISOString()
    };

    const list = getReviews();
    list.unshift(entry);
    saveReviews(list);

    document.getElementById('feedback-form').reset();
    setStarRating('supervisor', 0);
    setStarRating('punctuality', 0);
    setStarRating('bus', 0);
    showMsg('fb-message', 'شكراً لك! تم تسجيل تقييمك بنجاح في FAST BUS.', false);
}

function handleAdminLogin(e) {
    e.preventDefault();
    hideMsg('admin-login-msg');

    const input = document.getElementById('admin-pass-input').value;
    if (input === getAdminPassword()) {
        adminLoggedIn = true;
        document.getElementById('admin-pass-input').value = '';
        document.getElementById('admin-login-card')?.classList.add('hidden');
        document.getElementById('admin-dashboard')?.classList.remove('hidden');
        renderAdminDashboard();
        renderOptionsEditor();
    } else {
        showMsg('admin-login-msg', 'كلمة المرور غير صحيحة.', true);
    }
}

function handleAdminLogout() {
    adminLoggedIn = false;
    document.getElementById('admin-dashboard')?.classList.add('hidden');
    document.getElementById('admin-login-card')?.classList.remove('hidden');
}

function renderAdminDashboard() {
    const reviews = getReviews();
    const total = reviews.length;

    const avg = (key) => {
        if (!total) return '0.0';
        const sum = reviews.reduce((acc, r) => acc + (Number(r[key]) || 0), 0);
        return (sum / total).toFixed(1);
    };

    document.getElementById('stat-total').textContent = String(total);
    document.getElementById('stat-supervisor').textContent = `${avg('supervisorRating')} ★`;
    document.getElementById('stat-punctuality').textContent = `${avg('punctualityRating')} ★`;
    document.getElementById('stat-bus').textContent = `${avg('busRating')} ★`;

    const routeFilter = document.getElementById('admin-filter-route')?.value || 'all';
    const filtered = routeFilter === 'all'
        ? reviews
        : reviews.filter((r) => r.route === routeFilter);

    const listEl = document.getElementById('admin-reviews-list');
    if (!listEl) return;

    if (!filtered.length) {
        listEl.innerHTML = '<div class="empty-state">لا توجد تقييمات مسجلة حالياً.</div>';
        return;
    }

    listEl.innerHTML = filtered.map((r) => {
        const dt = r.createdAt
            ? new Date(r.createdAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })
            : '';

        return `
            <article class="review-item">
                <div class="review-top">
                    <div>
                        <div class="review-name">${escapeHtml(r.name)} (${escapeHtml(r.role)})</div>
                        <div class="review-meta">
                            ${escapeHtml(r.phone)} • ${escapeHtml(r.college)} • ${escapeHtml(r.year)} • ${escapeHtml(r.subscription)} • <strong>${escapeHtml(r.route)}</strong>
                            ${dt ? ` • ${escapeHtml(dt)}` : ''}
                        </div>
                    </div>
                    <button type="button" class="btn-danger-outline small" onclick="deleteReview(${r.id})">حذف</button>
                </div>

                <div class="review-ratings">
                    <div class="mini-rate">
                        <strong>مشرف الخط: ${escapeHtml(r.supervisorRating)}/5 ★</strong>
                        <p>${escapeHtml(r.supervisorNote || 'بدون ملاحظات')}</p>
                    </div>
                    <div class="mini-rate">
                        <strong>المواعيد: ${escapeHtml(r.punctualityRating)}/5 ★</strong>
                        <p>${escapeHtml(r.punctualityNote || 'بدون ملاحظات')}</p>
                    </div>
                    <div class="mini-rate">
                        <strong>الباصات: ${escapeHtml(r.busRating)}/5 ★</strong>
                        <p>${escapeHtml(r.busNote || 'بدون ملاحظات')}</p>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function deleteReview(id) {
    if (!confirm('متأكد إنك عايز تحذف التقييم ده؟')) return;
    const updated = getReviews().filter((r) => r.id !== id);
    saveReviews(updated);
    renderAdminDashboard();
}

function renderOptionsEditor() {
    const key = document.getElementById('list-selector')?.value || 'roles';
    const opts = getOptions();
    const items = opts[key] || [];
    const container = document.getElementById('options-list');
    if (!container) return;

    if (!items.length) {
        container.innerHTML = '<div class="empty-state">لا توجد عناصر في هذه القائمة.</div>';
        return;
    }

    container.innerHTML = items.map((item, idx) => `
        <div class="option-item">
            <span>${escapeHtml(item)}</span>
            <div class="option-actions">
                <button type="button" class="btn-edit" onclick="editOption('${key}', ${idx})">تعديل</button>
                <button type="button" class="btn-danger-outline small" onclick="deleteOption('${key}', ${idx})">حذف</button>
            </div>
        </div>
    `).join('');
}

function handleAddOption(e) {
    e.preventDefault();
    const key = document.getElementById('list-selector').value;
    const input = document.getElementById('new-option-input');
    const val = input.value.trim();
    if (!val) return;

    const opts = getOptions();
    if (!opts[key]) opts[key] = [];
    if (!opts[key].includes(val)) {
        opts[key].push(val);
        saveOptions(opts);
        refreshAllDropdowns();
        renderOptionsEditor();
    }
    input.value = '';
}

function editOption(key, idx) {
    const opts = getOptions();
    const current = opts[key]?.[idx];
    if (current === undefined) return;
    const updated = prompt('تعديل اسم الخيار:', current);
    if (updated === null) return;
    const trimmed = updated.trim();
    if (!trimmed) return;

    opts[key][idx] = trimmed;
    saveOptions(opts);
    refreshAllDropdowns();
    renderOptionsEditor();
}

function deleteOption(key, idx) {
    const opts = getOptions();
    if (!opts[key] || opts[key].length <= 1) {
        alert('يجب ترك خيار واحد على الأقل في القائمة.');
        return;
    }
    if (!confirm(`هل تريد حذف "${opts[key][idx]}" من القائمة؟`)) return;
    opts[key].splice(idx, 1);
    saveOptions(opts);
    refreshAllDropdowns();
    renderOptionsEditor();
}

function handleChangePassword(e) {
    e.preventDefault();
    hideMsg('pass-msg');

    const current = document.getElementById('current-pass').value;
    const next = document.getElementById('new-pass').value;
    const confirmPass = document.getElementById('confirm-pass').value;

    if (current !== getAdminPassword()) {
        showMsg('pass-msg', 'كلمة المرور الحالية غير صحيحة.', true);
        return;
    }
    if (next.length < 4) {
        showMsg('pass-msg', 'كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل.', true);
        return;
    }
    if (next !== confirmPass) {
        showMsg('pass-msg', 'كلمتا المرور غير متطابقتين.', true);
        return;
    }

    setAdminPassword(next);
    document.getElementById('change-pass-form').reset();
    showMsg('pass-msg', 'تم تحديث كلمة المرور بنجاح.', false);
}

window.deleteReview = deleteReview;
window.editOption = editOption;
window.deleteOption = deleteOption;

document.addEventListener('DOMContentLoaded', () => {
    refreshAllDropdowns();

    document.getElementById('tab-form-btn')?.addEventListener('click', () => switchMainTab('form'));
    document.getElementById('tab-admin-btn')?.addEventListener('click', () => switchMainTab('admin'));

    document.querySelectorAll('.stars-row').forEach((row) => {
        const group = row.getAttribute('data-target');
        row.querySelectorAll('.star-btn').forEach((btn) => {
            btn.addEventListener('click', () => setStarRating(group, btn.getAttribute('data-val')));
        });
    });

    document.getElementById('feedback-form')?.addEventListener('submit', handleFeedbackSubmit);
    document.getElementById('admin-login-form')?.addEventListener('submit', handleAdminLogin);
    document.getElementById('admin-logout-btn')?.addEventListener('click', handleAdminLogout);

    document.querySelectorAll('.subtab-btn').forEach((btn) => {
        btn.addEventListener('click', () => switchAdminSubtab(btn.getAttribute('data-sub')));
    });

    document.getElementById('admin-filter-route')?.addEventListener('change', renderAdminDashboard);
    document.getElementById('clear-all-btn')?.addEventListener('click', () => {
        if (!confirm('متأكد إنك عايز تمسح كل التقييمات نهائياً؟')) return;
        saveReviews([]);
        renderAdminDashboard();
    });

    document.getElementById('list-selector')?.addEventListener('change', renderOptionsEditor);
    document.getElementById('add-option-form')?.addEventListener('submit', handleAddOption);
    document.getElementById('change-pass-form')?.addEventListener('submit', handleChangePassword);
});