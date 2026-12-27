import { requireAdmin, logoutAdmin, applyNavRoleVisibility } from './admin-guard.js';
import {
    createCase,
    updateCase,
    getCaseById,
    isValidSlug,
    checkSlugExists,
    generateCaseId,
    canChangePublicApproval
} from './cases-service.js';
import { initCasesMediaUploader } from './cases-media.js';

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
    let isFormReady = false;
    let isEditMode = false;
    let caseDocId = null;        // Storage 경로 cases/{caseId}/... 와 일치시킬 문서 ID
    let mediaUploader = null;    // Phase F4 현장 사진 업로더
    let canApprovePublic = false; // Phase F5 공개 승인(publicApproved) 변경 권한 (owner 전용)

    try {
        // 1. Authenticate & verify permission
        currentAdmin = await requireAdmin();

        if (adminEmail) adminEmail.textContent = currentAdmin.email || '-';
        if (adminRole) adminRole.textContent = currentAdmin.role || '-';
        if (adminDisplayName) adminDisplayName.textContent = currentAdmin.displayName || currentAdmin.email || '-';

        // 1-1. 역할별 사이드바 메뉴 가시성 (모든 관리자 페이지 공통 규칙)
        applyNavRoleVisibility(currentAdmin);

        // 1-2. Phase F5: 공개 승인 변경은 owner 만 허용
        canApprovePublic = canChangePublicApproval(currentAdmin);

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

        // 3. Determine Create vs Edit mode
        // 수정 페이지는 pathname 또는 #caseNotFoundState 유무로 판별
        // (id 파라미터 유무만으로 판별하면 /admin/cases/edit/ 무id 접근이 등록 모드로 흘러가는 문제가 생김)
        const urlParams = new URLSearchParams(window.location.search);
        const isEditPage = /\/admin\/cases\/edit\/?$/i.test(window.location.pathname) || Boolean(caseNotFoundState);
        isEditMode = isEditPage;

        if (isEditPage) {
            editCaseId = urlParams.get('id');

            if (!editCaseId) {
                // T0-3: /admin/cases/edit/ 를 id 없이 진입하면 등록 모드로 흐르지 않고 안내 표시
                showNotFoundState(
                    '수정할 작업사례가 선택되지 않았습니다.',
                    '수정할 작업사례 ID가 없습니다. 목록에서 수정할 작업사례를 선택해 주세요.'
                );
            } else {
                // Edit Mode
                existingCase = await getCaseById(editCaseId);
                if (!existingCase) {
                    showNotFoundState();
                } else {
                    caseDocId = editCaseId;
                    populateForm(existingCase);
                    // Phase F4: 현장 사진 업로더 초기화 (기존 이미지 복원)
                    mediaUploader = initCasesMediaUploader({ caseId: caseDocId, existingCase });
                    isFormReady = true;
                }
            }
        } else {
            // Create Mode (/admin/cases/new/)
            // 사진을 먼저 업로드할 수 있도록 문서 ID를 미리 생성해 Storage 경로와 일치시킴
            caseDocId = generateCaseId();
            mediaUploader = initCasesMediaUploader({ caseId: caseDocId, existingCase: null });
            isFormReady = true;
        }

        // 4. 공개 승인(publicApproved) 권한별 UI 상태 반영
        applyPublicApprovalPermission();

        // 5. Reveal UI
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
    if (isFormReady && caseForm) {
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
            // Phase F5: owner 만 publicApproved 를 변경할 수 있다 (그 외 역할은 기존 값 유지/신규는 false)
            const publicApprovedInput = document.getElementById('publicApproved')?.checked || false;
            const publicApproved = canApprovePublic
                ? publicApprovedInput
                : (isEditMode ? Boolean(existingCase?.publicApproved) : false);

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

            // 2-1. Phase F4: 사진 압축/업로드가 진행 중이거나 실패한 항목이 있으면 저장 차단
            if (mediaUploader) {
                const mediaBlockReason = mediaUploader.getBlockingReason();
                if (mediaBlockReason) {
                    showAlert(mediaBlockReason);
                    return;
                }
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

                // Phase F5: owner 가 공개 승인을 변경한 경우에만 payload 에 포함
                // (editor 는 publicApproved 를 전달하지 않아 기존 값이 보존된다)
                if (canApprovePublic) {
                    caseData.publicApproved = publicApproved;
                }

                // Phase F4: 현장 사진 메타데이터 + imageStatus(ready/deferred)
                if (mediaUploader) {
                    Object.assign(caseData, mediaUploader.getPayload());
                }

                if (isEditMode && editCaseId) {
                    // T0-3: 기존 publishedAt 보존 — 이미 발행된 글을 수정할 때 발행일이 현재 시각으로 덮어쓰이지 않도록 전달
                    // (cases-service.js updateCase: status가 published이고 publishedAt이 없을 때만 serverTimestamp() 설정)
                    caseData.publishedAt = existingCase?.publishedAt || null;

                    // Update
                    await updateCase(editCaseId, caseData, currentAdmin);
                    await flushMediaPendingDeletes();
                    alert('작업사례가 성공적으로 수정되었습니다.');
                } else {
                    // Create — 사진 업로드 경로(cases/{caseId}/...)와 문서 ID 일치
                    caseData.caseId = caseDocId;
                    await createCase(caseData, currentAdmin);
                    await flushMediaPendingDeletes();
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
     * 저장 성공 후, 화면에서 제거된 기존 이미지의 Storage 객체를 삭제
     */
    async function flushMediaPendingDeletes() {
        if (!mediaUploader) return;
        try {
            const result = await mediaUploader.flushPendingDeletes();
            if (result && result.failed && result.failed.length > 0) {
                console.warn('[Cases Form] 일부 삭제 대상 Storage 객체를 지우지 못했습니다:', result.failed);
            }
        } catch (err) {
            console.warn('[Cases Form] flushPendingDeletes error:', err);
        }
    }

    /**
     * Hide form and show not-found / missing-id guidance box
     */
    function showNotFoundState(title, desc) {
        if (caseFormContainer) caseFormContainer.classList.add('is-hidden');
        if (caseNotFoundState) caseNotFoundState.classList.remove('is-hidden');

        const titleEl = document.getElementById('caseNotFoundTitle');
        const descEl = document.getElementById('caseNotFoundDesc');
        if (titleEl && title) titleEl.textContent = title;
        if (descEl && desc) descEl.textContent = desc;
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

        // Phase F5: 공개 승인(publicApproved) 상태 표시
        const chkApproved = document.getElementById('publicApproved');
        if (chkApproved) chkApproved.checked = Boolean(data.publicApproved);
    }

    /**
     * Phase F5: 공개 승인 토글 권한별 UI 제한
     * - owner: 편집 가능
     * - editor: 기존 값 표시만 가능한 읽기 전용(비활성)
     */
    function applyPublicApprovalPermission() {
        const chkApproved = document.getElementById('publicApproved');
        const helpEl = document.getElementById('publicApprovedHelp');
        const labelEl = document.getElementById('publicApprovedLabel');

        if (!chkApproved) return;

        if (canApprovePublic) {
            chkApproved.disabled = false;
            chkApproved.removeAttribute('aria-disabled');
            if (labelEl) labelEl.classList.remove('is-readonly');
            if (helpEl) {
                helpEl.textContent = '게시 상태가 "공개(published)"이면서 공개 승인이 켜진 사례만 웹사이트 /cases/ 에 노출됩니다. 공개 승인은 최고관리자(owner)만 변경할 수 있습니다.';
            }
        } else {
            chkApproved.disabled = true;
            chkApproved.setAttribute('aria-disabled', 'true');
            if (labelEl) labelEl.classList.add('is-readonly');
            if (helpEl) {
                helpEl.textContent = '공개 승인 변경은 최고관리자(owner)만 할 수 있습니다. 현재 승인 상태는 읽기 전용으로 표시되며 저장해도 그대로 유지됩니다.';
            }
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
