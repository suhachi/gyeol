import { requireAdmin, logoutAdmin, applyNavRoleVisibility } from './admin-guard.js';
import { listCases, hideCase } from './cases-service.js';

document.addEventListener('DOMContentLoaded', async () => {
    const loadingOverlay = document.getElementById('loadingOverlay');
    const adminShell = document.getElementById('adminShell');
    const logoutBtn = document.getElementById('logoutBtn');
    const adminEmail = document.getElementById('adminEmail');
    const adminRole = document.getElementById('adminRole');
    const adminDisplayName = document.getElementById('adminDisplayName');
    const casesTableBody = document.getElementById('casesTableBody');
    const emptyCasesState = document.getElementById('emptyCasesState');
    const statusFilter = document.getElementById('statusFilter');
    const btnNewCase = document.getElementById('btnNewCase');
    const sidebarToggle = document.getElementById('sidebarToggle');
    const adminSidebar = document.getElementById('adminSidebar');

    let currentAdmin = null;
    let allCases = [];

    try {
        // 1. Authenticate & verify permission
        currentAdmin = await requireAdmin();

        if (adminEmail) adminEmail.textContent = currentAdmin.email || '-';
        if (adminRole) adminRole.textContent = currentAdmin.role || '-';
        if (adminDisplayName) adminDisplayName.textContent = currentAdmin.displayName || currentAdmin.email || '-';

        // 1-1. 역할별 사이드바 메뉴 가시성 (모든 관리자 페이지 공통 규칙)
        applyNavRoleVisibility(currentAdmin);

        // 2. Restrict UI for viewer
        if (currentAdmin.role === 'viewer') {
            if (btnNewCase) {
                btnNewCase.classList.add('is-hidden');
            }
        }

        // 3. Mobile sidebar toggle
        if (sidebarToggle && adminSidebar) {
            sidebarToggle.addEventListener('click', () => {
                adminSidebar.classList.toggle('is-open');
            });
        }

        // 4. Load cases list
        await loadCases();

        // 5. Status filter handler
        if (statusFilter) {
            statusFilter.addEventListener('change', () => {
                renderTable(allCases);
            });
        }

        // 6. Reveal UI
        if (loadingOverlay) loadingOverlay.classList.add('is-hidden');
        if (adminShell) adminShell.classList.remove('is-hidden');

    } catch (err) {
        console.error('[Cases List Init Error]', err);
    }

    // Bind logout
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await logoutAdmin();
        });
    }

    /**
     * Fetch and render cases
     */
    async function loadCases() {
        try {
            allCases = await listCases();
            renderTable(allCases);
        } catch (err) {
            console.error('[Load Cases Error]', err);
            if (casesTableBody) {
                casesTableBody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-danger">목록을 불러오는 중 오류가 발생했습니다. (${err.message})</td></tr>`;
            }
        }
    }

    /**
     * Render filtered cases to table
     */
    function renderTable(items) {
        if (!casesTableBody) return;

        const filterValue = statusFilter ? statusFilter.value : 'all';

        let filtered = items;
        if (filterValue === 'featured') {
            filtered = items.filter(item => item.isFeatured === true);
        } else if (filterValue !== 'all') {
            filtered = items.filter(item => item.status === filterValue);
        }

        if (filtered.length === 0) {
            casesTableBody.innerHTML = '';
            if (emptyCasesState) emptyCasesState.classList.remove('is-hidden');
            return;
        }

        if (emptyCasesState) emptyCasesState.classList.add('is-hidden');

        casesTableBody.innerHTML = filtered.map(item => {
            const dateStr = item.updatedAt?.toDate
                ? item.updatedAt.toDate().toLocaleDateString('ko-KR')
                : (item.createdAt?.toDate ? item.createdAt.toDate().toLocaleDateString('ko-KR') : '-');

            const statusClass = item.status === 'published'
                ? 'status-success'
                : (item.status === 'hidden' ? 'status-warning' : 'status-next');

            const statusLabel = item.status === 'published'
                ? '공개'
                : (item.status === 'hidden' ? '숨김' : '임시저장');

            const featuredBadge = item.isFeatured
                ? '<span class="badge-featured">대표</span>'
                : '<span class="text-muted">-</span>';

            const author = item.createdBy ? `${item.createdBy.substring(0, 6)}...` : '-';
            const location = `${item.region || ''} ${item.district || ''}`.trim() || '-';

            // Buttons based on role
            let actionButtons = '';
            if (currentAdmin && currentAdmin.role !== 'viewer') {
                actionButtons += `<a href="/admin/cases/edit/?id=${item.id}" class="btn-action-edit">수정</a> `;
                if (item.status !== 'hidden') {
                    actionButtons += `<button type="button" class="btn-action-hide" data-case-id="${item.id}" data-case-title="${escapeHtml(item.title)}">숨김</button>`;
                }
            } else {
                actionButtons = '<span class="text-muted">조회 전용</span>';
            }

            return `
                <tr>
                    <td>
                        <strong class="case-title">${escapeHtml(item.title)}</strong>
                        <div class="case-slug text-muted">/${escapeHtml(item.slug || '')}</div>
                    </td>
                    <td>${escapeHtml(location)}</td>
                    <td><span class="service-badge">${escapeHtml(item.serviceLabel || item.serviceType || '-')}</span></td>
                    <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
                    <td class="text-center">${featuredBadge}</td>
                    <td>${dateStr}</td>
                    <td><span class="text-muted" title="${escapeHtml(item.createdBy || '')}">${author}</span></td>
                    <td class="admin-table-actions">${actionButtons}</td>
                </tr>
            `;
        }).join('');

        // Bind hide buttons
        const hideButtons = casesTableBody.querySelectorAll('.btn-action-hide');
        hideButtons.forEach(btn => {
            btn.addEventListener('click', async () => {
                const caseId = btn.getAttribute('data-case-id');
                const caseTitle = btn.getAttribute('data-case-title');
                if (confirm(`'${caseTitle}' 작업사례를 숨김 처리하시겠습니까?`)) {
                    try {
                        btn.disabled = true;
                        await hideCase(caseId, currentAdmin);
                        await loadCases();
                    } catch (err) {
                        alert('숨김 처리에 실패했습니다: ' + err.message);
                        btn.disabled = false;
                    }
                }
            });
        });
    }

    function escapeHtml(str) {
        if (!str) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
});
