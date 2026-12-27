import { requireAdmin, logoutAdmin, applyNavRoleVisibility } from './admin-guard.js';

const ROLE_META = {
    owner: {
        label: 'Owner (최고관리자)',
        badgeClass: 'status-owner',
        desc: '전체 메뉴 조회 및 관리 권한이 부여되어 있습니다.'
    },
    editor: {
        label: 'Editor (작성자)',
        badgeClass: 'status-info',
        desc: '작업사례 등록·수정 및 미디어·FAQ 관리 권한이 부여되어 있습니다.'
    },
    viewer: {
        label: 'Viewer (조회자)',
        badgeClass: 'status-next',
        desc: '대시보드와 작업사례 조회 권한이 부여되어 있습니다.'
    }
};

document.addEventListener('DOMContentLoaded', async () => {
    const loadingOverlay = document.getElementById('loadingOverlay');
    const adminShell = document.getElementById('adminShell');
    const logoutBtn = document.getElementById('logoutBtn');
    const adminEmail = document.getElementById('adminEmail');
    const adminRole = document.getElementById('adminRole');
    const adminDisplayName = document.getElementById('adminDisplayName');
    const adminDetailEmail = document.getElementById('adminDetailEmail');
    const adminDetailRoleBadge = document.getElementById('adminDetailRoleBadge');
    const adminDetailRoleDesc = document.getElementById('adminDetailRoleDesc');

    try {
        // 1. Check admin authentication and role permissions
        const adminUser = await requireAdmin();

        // 2. Populate admin details
        if (adminEmail) adminEmail.textContent = adminUser.email || '-';
        if (adminRole) adminRole.textContent = adminUser.role || '-';
        if (adminDisplayName) adminDisplayName.textContent = adminUser.displayName || adminUser.email || '-';

        // 2-1. 대시보드 본문 카드 동적 바인딩 (T0-4: 하드코딩 제거)
        if (adminDetailEmail) adminDetailEmail.textContent = adminUser.email || '-';

        const roleMeta = ROLE_META[adminUser.role];
        if (adminDetailRoleBadge) {
            adminDetailRoleBadge.textContent = roleMeta ? roleMeta.label : (adminUser.role || '-');
            adminDetailRoleBadge.className = 'status-badge ' + (roleMeta ? roleMeta.badgeClass : 'status-next');
        }
        if (adminDetailRoleDesc) {
            adminDetailRoleDesc.textContent = roleMeta ? roleMeta.desc : '권한 정보를 확인할 수 없습니다.';
        }

        // 3. Apply role-based visibility to nav items (all admin pages share the same rule)
        // owner: all menus
        // editor: dashboard, cases, media, faq
        // viewer: dashboard, cases (read-only)
        applyNavRoleVisibility(adminUser);

        // 4. Setup placeholder tab navigation
        const menuButtons = document.querySelectorAll('.admin-nav-item[data-target-view]');
        const viewPanels = document.querySelectorAll('.admin-view-panel');
        const viewTitle = document.getElementById('adminCurrentViewTitle');

        menuButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                const targetViewId = btn.getAttribute('data-target-view');
                const menuLabel = btn.querySelector('.admin-nav-label')?.textContent || '대시보드';

                // update active state in nav
                menuButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                // switch panels
                viewPanels.forEach(panel => {
                    if (panel.id === targetViewId) {
                        panel.classList.remove('is-hidden');
                    } else {
                        panel.classList.add('is-hidden');
                    }
                });

                if (viewTitle) {
                    viewTitle.textContent = menuLabel;
                }
            });
        });

        // 5. Mobile sidebar toggle
        const sidebarToggle = document.getElementById('sidebarToggle');
        const adminSidebar = document.getElementById('adminSidebar');
        if (sidebarToggle && adminSidebar) {
            sidebarToggle.addEventListener('click', () => {
                adminSidebar.classList.toggle('is-open');
            });
        }

        // 6. Reveal authenticated dashboard shell
        if (loadingOverlay) loadingOverlay.classList.add('is-hidden');
        if (adminShell) adminShell.classList.remove('is-hidden');

    } catch (err) {
        console.error('[Dashboard Init Error]', err);
    }

    // 7. Bind logout
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            await logoutAdmin();
        });
    }
});
