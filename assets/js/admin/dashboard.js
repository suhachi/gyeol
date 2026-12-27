import { requireAdmin, logoutAdmin, applyNavRoleVisibility } from './admin-guard.js';
import { initMediaManager } from './media-manager.js';
import { initFaqManager } from './faqs-manager.js';
import { initPricingManager } from './pricing-manager.js';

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

    let currentAdmin = null;
    let mediaManager = null;
    let faqManager = null;
    let pricingManager = null;

    try {
        // 1. Check admin authentication and role permissions
        const adminUser = await requireAdmin();
        currentAdmin = adminUser;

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

        // 4. View tab navigation (RBAC 숨김 메뉴는 활성화하지 않음)
        const menuButtons = Array.from(document.querySelectorAll('.admin-nav-item[data-target-view]'));
        const viewPanels = Array.from(document.querySelectorAll('.admin-view-panel'));
        const viewTitle = document.getElementById('adminCurrentViewTitle');

        function openMediaView() {
            if (!currentAdmin) return;
            if (!mediaManager) {
                mediaManager = initMediaManager({ adminUser: currentAdmin });
            }
            mediaManager.refresh();
        }

        // Phase F6: FAQ CMS — editor 이상만 접근
        function openFaqView() {
            if (!currentAdmin) return;
            if (currentAdmin.role !== 'owner' && currentAdmin.role !== 'editor') return;
            if (!faqManager) {
                faqManager = initFaqManager({ adminUser: currentAdmin });
            }
            faqManager.refresh();
        }

        // Phase F6: 가격 카드 CMS — owner 전용
        function openPricingView() {
            if (!currentAdmin || currentAdmin.role !== 'owner') return;
            if (!pricingManager) {
                pricingManager = initPricingManager({ adminUser: currentAdmin });
            }
            pricingManager.refresh();
        }

        function activateView(btn, options = {}) {
            if (!btn || btn.classList.contains('is-hidden')) return false;
            const targetViewId = btn.getAttribute('data-target-view');
            if (!targetViewId) return false;

            menuButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            viewPanels.forEach(panel => {
                panel.classList.toggle('is-hidden', panel.id !== targetViewId);
            });

            const menuLabel = btn.querySelector('.admin-nav-label')?.textContent || '대시보드';
            if (viewTitle) viewTitle.textContent = menuLabel;

            if (targetViewId === 'view-media') {
                openMediaView();
            } else if (targetViewId === 'view-faq') {
                openFaqView();
            } else if (targetViewId === 'view-pricing') {
                openPricingView();
            }

            if (!options.skipHash) {
                const href = btn.getAttribute('href');
                if (href && href.startsWith('#') && window.location.hash !== href) {
                    try {
                        window.history.replaceState(null, '', href);
                    } catch (err) {
                        // 일부 환경에서 replaceState 가 막혀도 탭 전환은 유지
                    }
                }
            }
            return true;
        }

        menuButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.preventDefault();
                activateView(btn);
            });
        });

        // 외부 링크(/admin/#media 등) 해시 진입 시 해당 뷰 활성화
        function activateViewByHash() {
            const hash = window.location.hash;
            if (!hash) return;
            const hashBtn = menuButtons.find(b => b.getAttribute('href') === hash);
            if (hashBtn) activateView(hashBtn, { skipHash: true });
        }
        activateViewByHash();
        window.addEventListener('hashchange', activateViewByHash);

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
