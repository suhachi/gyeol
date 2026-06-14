import { auth, db } from '../firebase/firebase-client.js';
import { signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const loginForm = document.getElementById('loginForm');
const errorMessage = document.getElementById('errorMessage');

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    try {
        errorMessage.textContent = '';
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;

        // Check if user is an admin
        const adminDocRef = doc(db, 'adminUsers', user.uid);
        const adminDoc = await getDoc(adminDocRef);

        if (adminDoc.exists()) {
            const adminData = adminDoc.data();
            const allowedRoles = ["owner", "editor", "viewer"];
            
            if (!adminData.active || !allowedRoles.includes(adminData.role)) {
                await signOut(auth);
                errorMessage.textContent = '관리자 권한이 유효하지 않습니다.';
                return;
            }

            // User is admin, redirect to dashboard
            window.location.href = '/admin/';
        } else {
            // User is not an admin
            await signOut(auth);
            errorMessage.textContent = '관리자 권한이 없습니다.';
        }
    } catch (error) {
        console.error("Login error:", error);
        errorMessage.textContent = '로그인에 실패했습니다. 이메일과 비밀번호를 확인해주세요.';
    }
});
