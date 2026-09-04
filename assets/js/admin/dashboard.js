import { auth, db } from '../firebase/firebase-client.js';
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const loadingOverlay = document.getElementById('loadingOverlay');
const dashboardContent = document.getElementById('dashboardContent');
const logoutBtn = document.getElementById('logoutBtn');

onAuthStateChanged(auth, async (user) => {
    if (user) {
        try {
            // Check admin authorization
            const adminDocRef = doc(db, 'adminUsers', user.uid);
            const adminDoc = await getDoc(adminDocRef);
            
            if (adminDoc.exists()) {
                const adminData = adminDoc.data();
                const allowedRoles = ["owner", "editor", "viewer"];
                
                if (!adminData.active || !allowedRoles.includes(adminData.role)) {
                    await signOut(auth);
                    window.location.href = '/admin/login/';
                    return;
                }

                // Authorized
                const adminEmail = document.getElementById('adminEmail');
                const adminRole = document.getElementById('adminRole');
                if (adminEmail) adminEmail.textContent = user.email || '-';
                if (adminRole) adminRole.textContent = adminData.role || '-';

                if (loadingOverlay) loadingOverlay.classList.add('is-hidden');
                if (dashboardContent) dashboardContent.classList.remove('is-hidden');
            } else {
                // Not authorized
                await signOut(auth);
                window.location.href = '/admin/login/';
            }
        } catch (error) {
            console.error("Authorization error:", error);
            window.location.href = '/admin/login/';
        }
    } else {
        // Not logged in
        window.location.href = '/admin/login/';
    }
});

if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
        try {
            await signOut(auth);
            window.location.href = '/admin/login/';
        } catch (error) {
            console.error("Logout error:", error);
        }
    });
}
