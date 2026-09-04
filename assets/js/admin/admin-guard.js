import { auth, db } from "../firebase/firebase-client.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ALLOWED_ROLES = ["owner", "editor", "viewer"];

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
