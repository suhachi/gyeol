import { requireAdmin, logoutAdmin } from './admin-guard.js';

document.addEventListener('DOMContentLoaded', async () => {
    const loadingOverlay = document.getElementById('loadingOverlay');
    const adminShell = document.getElementById('adminShell');
    const logoutBtn = document.getElementById('logoutBtn');
    const adminEmail = document.getElementById('adminEmail');
    const adminRole = document.getElementById('adminRole');
    const adminDisplayName = document.getElementById('adminDisplayName');

    try {
        // 1. Check admin authentication and role permissions
        const adminUser = await requireAdmin();

        // 2. Populate admin details
        if (adminEmail) adminEmail.textContent = adminUser.email || '-';
        if (adminRole) adminRole.textContent = adminUser.role || '-';
        if (adminDisplayName) adminDisplayName.textContent = adminUser.displayName || adminUser.email || '-';

        // 3. Apply role-based visibility to nav items
        // owner: all menus
        // editor: dashboard, cases, media, faq
        // viewer: dashboard only
        const navItems = document.querySelectorAll('.admin-nav-item[data-min-role]');
        navItems.forEach(item => {
            const minRole = item.getAttribute('data-min-role');
            if (adminUser.role === 'owner') {
                // owner sees everything
                item.classList.remove('is-hidden');
            } else if (adminUser.role === 'editor') {
                if (minRole === 'owner') {
                    item.classList.add('is-hidden');
                } else {
                    item.classList.remove('is-hidden');
                }
            } else if (adminUser.role === 'viewer') {
                if (minRole === 'owner' || minRole === 'editor') {
                    item.classList.add('is-hidden');
                } else {
                    item.classList.remove('is-hidden');
                }
            }
        });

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
