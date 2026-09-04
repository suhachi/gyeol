import { requireAdmin, logoutAdmin } from './admin-guard.js';
import {
    createCase,
    updateCase,
    getCaseById,
    isValidSlug,
    checkSlugExists
} from './cases-service.js';

document.addEventListener('DOMContentLoaded', async () => {
    const loadingOverlay = document.getElementById('loadingOverlay');
    const adminShell = document.getElementById('adminShell');
    const logoutBtn = document.getElementById('logoutBtn');
    const adminEmail = document.getElementById('adminEmail');
    const adminRole = document.getElementById('adminRole');
    const adminDisplayName = document.getElementById('adminDisplayName');
    const caseForm = document.getElementById('caseForm');
    const formAlert = document.getElementById('formAlert');
    const btnSubmitCase = document.getElementById('btnSubmitCase');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const adminSidebar = document.getElementById('adminSidebar');
    const caseNotFoundState = document.getElementById('caseNotFoundState');
    const caseFormContainer = document.getElementById('caseFormContainer');

    let currentAdmin = null;
    let editCaseId = null;
    let existingCase = null;

    try {
        // 1. Authenticate & verify permission
        currentAdmin = await requireAdmin();

        if (adminEmail) adminEmail.textContent = currentAdmin.email || '-';
        if (adminRole) adminRole.textContent = currentAdmin.role || '-';
        if (adminDisplayName) adminDisplayName.textContent = currentAdmin.displayName || currentAdmin.email || '-';

        // Viewer cannot create or edit
        if (currentAdmin.role === 'viewer') {
            alert('작업사례 등록/수정 권한이 없습니다. (읽기 전용)');
            window.location.href = '/admin/cases/';
            return;
        }

        // 2. Mobile sidebar toggle
        if (sidebarToggle && adminSidebar) {
            sidebarToggle.addEventListener('click', () => {
                adminSidebar.classList.toggle('is-open');
            });
        }

        // 3. Determine if Edit mode
        const urlParams = new URLSearchParams(window.location.search);
        editCaseId = urlParams.get('id');

        if (editCaseId) {
            // Edit Mode
            existingCase = await getCaseById(editCaseId);
            if (!existingCase) {
                if (loadingOverlay) loadingOverlay.classList.add('is-hidden');
                if (caseFormContainer) caseFormContainer.classList.add('is-hidden');
                if (caseNotFoundState) caseNotFoundState.classList.remove('is-hidden');
                if (adminShell) adminShell.classList.remove('is-hidden');
                return;
            }
            populateForm(existingCase);
        }

        // 4. Reveal Form UI
        if (loadingOverlay) loadingOverlay.classList.add('is-hidden');
        if (adminShell) adminShell.classList.remove('is-hidden');

    } catch (err) {
        console.error('[Cases Form Init Error]', err);
    }

    // Bind logout
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await logoutAdmin();
        });
    }

    // Form Submit Handler
    if (caseForm) {
        caseForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            hideAlert();

            const title = document.getElementById('caseTitle')?.value.trim();
            const slug = document.getElementById('caseSlug')?.value.trim().toLowerCase();
            const serviceType = document.getElementById('serviceType')?.value;
            const region = document.getElementById('caseRegion')?.value.trim();
            const district = document.getElementById('caseDistrict')?.value.trim();
            const summary = document.getElementById('caseSummary')?.value.trim();
            const content = document.getElementById('caseContent')?.value.trim();
            const status = document.getElementById('caseStatus')?.value;
            const isFeatured = document.getElementById('isFeatured')?.checked || false;
            const sortOrder = parseInt(document.getElementById('sortOrder')?.value || '0', 10);

            // Multiline string to array
            const workPoints = parseLines(document.getElementById('workPoints')?.value);
            const scopeIncluded = parseLines(document.getElementById('scopeIncluded')?.value);
            const discussionItems = parseLines(document.getElementById('discussionItems')?.value);
            const inspectionPoints = parseLines(document.getElementById('inspectionPoints')?.value);
            const customerBenefit = parseLines(document.getElementById('customerBenefit')?.value);

            // 1. Required fields check
            if (!title || !slug || !serviceType || !region || !district || !summary || !content || !status) {
                showAlert('모든 필수 항목(*)을 입력해 주세요.');
                return;
            }

            // 2. Slug format check (/^[a-z0-9-]+$/)
            if (!isValidSlug(slug)) {
                showAlert('Slug는 소문자 영문, 숫자, 하이픈(-)으로만 구성되어야 합니다.');
                return;
            }

            // 3. Slug duplicate check
            btnSubmitCase.disabled = true;
            btnSubmitCase.textContent = '검증 중...';

            try {
                const slugExists = await checkSlugExists(slug, editCaseId);
                if (slugExists) {
                    showAlert(`이미 사용 중인 Slug입니다: '${slug}'. 다른 고유값을 입력하세요.`);
                    btnSubmitCase.disabled = false;
                    btnSubmitCase.textContent = editCaseId ? '변경사항 저장' : '작업사례 저장';
                    return;
                }

                btnSubmitCase.textContent = '저장 중...';

                const caseData = {
                    title,
                    slug,
                    serviceType,
                    region,
                    district,
                    summary,
                    content,
                    workPoints,
                    scopeIncluded,
                    discussionItems,
                    inspectionPoints,
                    customerBenefit,
                    status,
                    isFeatured,
                    sortOrder
                };

                if (editCaseId) {
                    // Update
                    await updateCase(editCaseId, caseData, currentAdmin);
                    alert('작업사례가 성공적으로 수정되었습니다.');
                } else {
                    // Create
                    await createCase(caseData, currentAdmin);
                    alert('새 작업사례가 등록되었습니다.');
                }

                window.location.href = '/admin/cases/';

            } catch (err) {
                console.error('[Save Case Error]', err);
                showAlert('저장 처리 중 오류가 발생했습니다: ' + (err.message || err));
                btnSubmitCase.disabled = false;
                btnSubmitCase.textContent = editCaseId ? '변경사항 저장' : '작업사례 저장';
            }
        });
    }

    /**
     * Populate form fields in Edit mode
     */
    function populateForm(data) {
        setVal('caseTitle', data.title);
        setVal('caseSlug', data.slug);
        setVal('serviceType', data.serviceType);
        setVal('caseRegion', data.region);
        setVal('caseDistrict', data.district);
        setVal('caseSummary', data.summary);
        setVal('caseContent', data.content);
        setVal('caseStatus', data.status);
        setVal('sortOrder', data.sortOrder ?? 0);

        const chkFeatured = document.getElementById('isFeatured');
        if (chkFeatured) chkFeatured.checked = Boolean(data.isFeatured);

        setVal('workPoints', (data.workPoints || []).join('\n'));
        setVal('scopeIncluded', (data.scopeIncluded || []).join('\n'));
        setVal('discussionItems', (data.discussionItems || []).join('\n'));
        setVal('inspectionPoints', (data.inspectionPoints || []).join('\n'));
        setVal('customerBenefit', (data.customerBenefit || []).join('\n'));

        // Meta info
        const metaCreatedBy = document.getElementById('metaCreatedBy');
        const metaCreatedAt = document.getElementById('metaCreatedAt');
        const metaUpdatedAt = document.getElementById('metaUpdatedAt');

        if (metaCreatedBy) metaCreatedBy.textContent = data.createdBy || '-';
        if (metaCreatedAt) {
            metaCreatedAt.textContent = data.createdAt?.toDate ? data.createdAt.toDate().toLocaleString('ko-KR') : '-';
        }
        if (metaUpdatedAt) {
            metaUpdatedAt.textContent = data.updatedAt?.toDate ? data.updatedAt.toDate().toLocaleString('ko-KR') : '-';
        }
    }

    function setVal(id, val) {
        const el = document.getElementById(id);
        if (el && val !== undefined && val !== null) {
            el.value = val;
        }
    }

    function parseLines(str) {
        if (!str) return [];
        return str
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0);
    }

    function showAlert(msg) {
        if (!formAlert) return;
        formAlert.textContent = msg;
        formAlert.classList.remove('is-hidden');
        formAlert.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    function hideAlert() {
        if (!formAlert) return;
        formAlert.textContent = '';
        formAlert.classList.add('is-hidden');
    }
});
