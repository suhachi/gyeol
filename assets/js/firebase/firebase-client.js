import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { getStorage } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyDsC0u0fFlkvxA62nY5s4G2kqFllRetLys",
  authDomain: "gyeol-c8bd8.firebaseapp.com",
  projectId: "gyeol-c8bd8",
  storageBucket: "gyeol-c8bd8.firebasestorage.app",
  messagingSenderId: "1086595106486",
  appId: "1:1086595106486:web:bb1bb65dfda79a76094817"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage };
