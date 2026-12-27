/**
 * 공개 FAQ 페이지 모듈 (Phase F6 · FN-FUT-F6-01)
 * ---------------------------------------------------------------------------
 * - 공개 페이지(/faq/)에서만 사용하는 읽기 전용 ES Module
 * - Firebase 는 App + Firestore 만 동적으로 로드한다 (Auth/Storage 미로드)
 * - SEO 보존 원칙:
 *   1) /faq/index.html 의 정적 HTML 과 FAQPage JSON-LD 는 그대로 유지한다.
 *   2) Firestore `faqs` 에서 status == "published" 문서를 조회해 1건 이상일 때만
 *      화면 아코디언과 FAQPage JSON-LD 를 최신 데이터로 동기화한다.
 *   3) 0건이거나 네트워크/권한 오류 시에는 기존 정적 HTML·JSON-LD 를 그대로 둔다(폴백).
 * - DB 에서 읽은 모든 문자열은 escapeHtml() 로 이스케이프해 렌더링한다 (XSS 방지)
 */

export const FAQS_COLLECTION = "faqs";
export const PUBLIC_FAQ_STATUS = "published";

/**
 * 공개 페이지 전용 Firebase 설정 (firebase-client.js 와 동일 프로젝트)
 */
const PUBLIC_FIREBASE_CONFIG = {
  apiKey: "AIzaSyDsC0u0fFlkvxA62nY5s4G2kqFllRetLys",
  authDomain: "gyeol-c8bd8.firebaseapp.com",
  projectId: "gyeol-c8bd8",
  storageBucket: "gyeol-c8bd8.firebasestorage.app",
  messagingSenderId: "1086595106486",
  appId: "1:1086595106486:web:bb1bb65dfda79a76094817"
};

const FIREBASE_APP_URL = "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
const FIREBASE_FIRESTORE_URL = "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ---------------------------------------------------------------------------
 * 순수 유틸 (문자열 정규화 · 이스케이프)
 * ------------------------------------------------------------------------- */

export function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

/* ---------------------------------------------------------------------------
 * 정규화 · 정렬 · 그룹
 * ------------------------------------------------------------------------- */

/**
 * Firestore 문서 원본 → 공개 렌더링용 안전 객체로 정규화
 * (question/answer 가 비어 있으면 null)
 */
export function normalizeFaq(raw) {
  if (!raw || typeof raw !== "object") return null;
  const question = toTrimmedString(raw.question);
  const answer = toTrimmedString(raw.answer);
  if (!question || !answer) return null;

  const sortNum = Number(raw.sortOrder);
  return {
    id: toTrimmedString(raw.id),
    question,
    answer,
    category: toTrimmedString(raw.category) || "기타",
    sortOrder: Number.isFinite(sortNum) ? Math.trunc(sortNum) : 0,
    status: toTrimmedString(raw.status)
  };
}

export function isPublicFaq(item) {
  return Boolean(item) && item.status === PUBLIC_FAQ_STATUS;
}

/**
 * 정렬: sortOrder 오름차순 → id 오름차순
 */
export function sortFaqs(list) {
  if (!Array.isArray(list)) return [];
  return list.slice().sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

/**
 * 공개 문서 목록 정규화: status == published 이고 질문/답변이 있는 항목만, 정렬 포함
 */
export function normalizePublicFaqs(rawList) {
  const arr = Array.isArray(rawList) ? rawList : [];
  return sortFaqs(arr.map(normalizeFaq).filter(Boolean).filter(isPublicFaq));
}

/**
 * 카테고리별 그룹화 — 정렬된 목록에서 카테고리가 처음 나타난 순서를 유지
 * @returns {Array<{ category: string, items: Array<Object> }>}
 */
export function groupFaqs(items) {
  const list = Array.isArray(items) ? items : [];
  const groups = [];
  const map = new Map();
  list.forEach((item) => {
    const key = item.category || "기타";
    if (!map.has(key)) {
      const group = { category: key, items: [] };
      map.set(key, group);
      groups.push(group);
    }
    map.get(key).items.push(item);
  });
  return groups;
}

/* ---------------------------------------------------------------------------
 * 렌더링 (HTML 문자열 · FAQPage JSON-LD)
 * ------------------------------------------------------------------------- */

function renderAnswerParagraphs(answer) {
  const lines = String(answer || "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  if (lines.length === 0) return "";
  return lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("");
}

export function renderFaqItem(item) {
  if (!item) return "";
  return `<div class="faq-item">
                        <button type="button" class="faq-question" aria-expanded="false">${escapeHtml(item.question)}</button>
                        <div class="faq-answer">${renderAnswerParagraphs(item.answer)}</div>
                    </div>`;
}

/**
 * FAQ 목록 HTML (카테고리 제목 + 아코디언 항목)
 * - 기존 정적 /faq/ 마크업 구조(.faq-list > .faq-category + .faq-item)를 그대로 따른다.
 */
export function renderFaqList(items) {
  const sorted = sortFaqs(items);
  if (sorted.length === 0) return "";
  return groupFaqs(sorted).map((group) => {
    const heading = `<h3 class="faq-category">${escapeHtml(group.category)}</h3>`;
    const body = group.items.map(renderFaqItem).join("\n                    ");
    return `${heading}\n                    ${body}`;
  }).join("\n                    ");
}

/**
 * FAQPage 구조화 데이터(JSON-LD 객체)
 */
export function buildFaqPageJsonLd(items) {
  const sorted = sortFaqs(items);
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": sorted.map((item) => ({
      "@type": "Question",
      "name": item.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": item.answer
      }
    }))
  };
}

/**
 * JSON-LD 직렬화 — </script> 조기 종료 방지를 위해 '<' 를 \u003c 로 이스케이프
 */
export function serializeJsonLd(data) {
  return JSON.stringify(data, null, 2).replace(/</g, "\\u003c");
}

/**
 * 컨테이너 DOM 과 JSON-LD 를 동적 데이터로 갱신
 * - 1건 미만이면 아무것도 하지 않고 false 반환 (정적 HTML 유지)
 */
export function applyPublicFaqs({ container, jsonLdScript, items } = {}) {
  if (!container) return false;
  const list = sortFaqs((Array.isArray(items) ? items : []).map(normalizeFaq).filter(Boolean).filter(isPublicFaq));
  if (list.length === 0) return false;

  container.innerHTML = renderFaqList(list);
  container.setAttribute("data-faq-source", "firestore");
  container.setAttribute("data-faq-dynamic", "true");

  if (jsonLdScript) {
    jsonLdScript.textContent = serializeJsonLd(buildFaqPageJsonLd(list));
  }
  return true;
}

/* ---------------------------------------------------------------------------
 * 아코디언 (이벤트 위임) — 동적으로 교체된 .faq-item 도 동작하도록
 * ------------------------------------------------------------------------- */

export function bindFaqAccordion(container) {
  if (!container || typeof container.addEventListener !== "function") return;
  container.addEventListener("click", (event) => {
    const target = event && event.target;
    const btn = target && typeof target.closest === "function"
      ? target.closest(".faq-question")
      : null;
    if (!btn) return;
    if (typeof container.contains === "function" && !container.contains(btn)) return;
    const item = btn.closest(".faq-item");
    if (!item) return;

    const isActive = item.classList.contains("active");
    const allItems = container.querySelectorAll(".faq-item");
    allItems.forEach((other) => {
      other.classList.remove("active");
      const question = other.querySelector(".faq-question");
      if (question) question.setAttribute("aria-expanded", "false");
    });

    if (!isActive) {
      item.classList.add("active");
      btn.setAttribute("aria-expanded", "true");
    }
  });
}

/* ---------------------------------------------------------------------------
 * Firestore 읽기 (공개 조건 강제 + 인덱스/오류 폴백)
 * ------------------------------------------------------------------------- */

let cachedDb = null;
let firebaseModulesPromise = null;

async function loadFirebaseModules() {
  if (!firebaseModulesPromise) {
    firebaseModulesPromise = (async () => {
      const appModule = await import(FIREBASE_APP_URL);
      const firestoreModule = await import(FIREBASE_FIRESTORE_URL);
      return { appModule, firestoreModule };
    })().catch((err) => {
      firebaseModulesPromise = null;
      throw err;
    });
  }
  return firebaseModulesPromise;
}

async function getPublicDb() {
  if (cachedDb) return cachedDb;
  const { appModule, firestoreModule } = await loadFirebaseModules();
  const app = appModule.initializeApp(PUBLIC_FIREBASE_CONFIG);
  cachedDb = firestoreModule.getFirestore(app);
  return cachedDb;
}

async function getFirestoreApi() {
  const { firestoreModule } = await loadFirebaseModules();
  return firestoreModule;
}

/**
 * 공개 FAQ 조회
 * 1차: where(status == "published") + orderBy(sortOrder asc) → 복합 인덱스 사용
 * 2차 폴백: where(status == "published") 만으로 조회 후 클라이언트 정렬
 * (둘 다 실패하면 오류를 던져 호출자가 정적 HTML 을 유지)
 */
export async function fetchPublicFaqs(db, fsApi) {
  const { collection, query, where, orderBy, getDocs } = fsApi;
  const faqsRef = collection(db, FAQS_COLLECTION);

  try {
    const orderedQuery = query(
      faqsRef,
      where("status", "==", PUBLIC_FAQ_STATUS),
      orderBy("sortOrder", "asc")
    );
    const snap = await getDocs(orderedQuery);
    return mapPublicFaqDocs(snap);
  } catch (err) {
    console.warn("[faq-public] 정렬 쿼리 실패 — 클라이언트 정렬 폴백으로 전환:", err && err.message ? err.message : err);
  }

  const fallbackQuery = query(faqsRef, where("status", "==", PUBLIC_FAQ_STATUS));
  const fallbackSnap = await getDocs(fallbackQuery);
  return mapPublicFaqDocs(fallbackSnap);
}

function mapPublicFaqDocs(snap) {
  const docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
  return normalizePublicFaqs(
    docs.map((docSnap) => Object.assign({ id: docSnap.id }, docSnap.data() || {}))
  );
}

function findFaqJsonLdScript() {
  if (typeof document === "undefined") return null;
  const byId = typeof document.getElementById === "function" ? document.getElementById("faqJsonLd") : null;
  if (byId) return byId;
  if (typeof document.querySelectorAll !== "function") return null;
  const scripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (let i = 0; i < scripts.length; i += 1) {
    const script = scripts[i];
    try {
      const parsed = JSON.parse(script.textContent || "");
      if (parsed && parsed["@type"] === "FAQPage") return script;
    } catch (err) {
      // JSON-LD 파싱 실패는 무시하고 다음 스크립트 확인
    }
  }
  return null;
}

/* ---------------------------------------------------------------------------
 * DOM 초기화
 * ------------------------------------------------------------------------- */

export async function initPublicFaq() {
  if (typeof document === "undefined") return false;
  const container = document.getElementById("faqList");
  if (!container) return false;

  try {
    const db = await getPublicDb();
    const fsApi = await getFirestoreApi();
    const items = await fetchPublicFaqs(db, fsApi);
    if (!Array.isArray(items) || items.length === 0) {
      // 공개 FAQ 데이터가 아직 없으면 기존 정적 HTML·JSON-LD 그대로 유지
      // (정적 아코디언은 main.js 가 담당하므로 여기서 위임 핸들러를 붙이지 않는다)
      return false;
    }
    const applied = applyPublicFaqs({
      container,
      jsonLdScript: findFaqJsonLdScript(),
      items
    });
    if (applied && container.getAttribute("data-faq-accordion-bound") !== "true") {
      bindFaqAccordion(container);
      container.setAttribute("data-faq-accordion-bound", "true");
    }
    return applied;
  } catch (err) {
    console.warn("[faq-public] FAQ 조회 실패 — 정적 HTML 유지:", err && err.message ? err.message : err);
    return false;
  }
}

export function bootstrapPublicFaq() {
  if (typeof document === "undefined" || !document.body) return Promise.resolve(false);
  return initPublicFaq();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bootstrapPublicFaq();
    });
  } else {
    bootstrapPublicFaq();
  }
}
