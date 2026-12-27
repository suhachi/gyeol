import { auth, db } from "../firebase/firebase-client.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ALLOWED_ROLES = ["owner", "editor", "viewer"];

/**
 * 역할 서열 (높을수록 상위 권한)
 */
const ROLE_RANK = { viewer: 1, editor: 2, owner: 3 };

/**
 * 사이드바 메뉴 RBAC 가시성 일괄 적용
 * - owner: 전체 메뉴
 * - editor: data-min-role="owner" 메뉴 숨김
 * - viewer: data-min-role="viewer" 메뉴(대시보드·작업사례 조회)만 표시
 * 모든 관리자 페이지에서 동일 규칙을 사용하도록 공용 헬퍼로 통일.
 */
export function applyNavRoleVisibility(adminUser) {
  const userRank = ROLE_RANK[adminUser?.role] || 0;
  document.querySelectorAll('.admin-nav-item[data-min-role]').forEach(item => {
    const minRank = ROLE_RANK[item.getAttribute('data-min-role')] || 99;
    item.classList.toggle('is-hidden', userRank < minRank);
  });
}

export function requireAdmin() {
  return new Promise((resolve, reject) => {
    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.href = "/admin/login/";
        return;
      }

      try {
        const adminRef = doc(db, "adminUsers", user.uid);
        const adminSnap = await getDoc(adminRef);

        if (!adminSnap.exists()) {
          await signOut(auth);
          window.location.href = "/admin/login/";
          return;
        }

        const adminData = adminSnap.data();

        if (adminData.active !== true || !ALLOWED_ROLES.includes(adminData.role)) {
          await signOut(auth);
          window.location.href = "/admin/login/";
          return;
        }

        resolve({
          uid: user.uid,
          email: user.email,
          role: adminData.role,
          displayName: adminData.displayName || user.email,
          active: adminData.active
        });
      } catch (error) {
        console.error("[Admin Guard Error]", error.code || error.message);
        reject(error);
        window.location.href = "/admin/login/";
      }
    });
  });
}

export async function logoutAdmin() {
  await signOut(auth);
  window.location.href = "/admin/login/";
}
