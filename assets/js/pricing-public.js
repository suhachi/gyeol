/**
 * 공개 가격 기준 페이지 모듈 (Phase F6 · FN-FUT-F6-02)
 * ---------------------------------------------------------------------------
 * - 공개 페이지(/pricing/)에서만 사용하는 읽기 전용 ES Module
 * - Firebase 는 App + Firestore 만 동적으로 로드한다 (Auth/Storage 미로드)
 * - SEO 보존 원칙:
 *   1) /pricing/index.html 의 정적 HTML(주거/공사·상업 기준가 카드)은 그대로 유지한다.
 *   2) Firestore `pricingCards` 에서 status == "published" 문서를 조회해 1건 이상일 때만
 *      #pricingCardsRoot 내부를 그룹별 섹션·카드로 최신화한다.
 *   3) 0건이거나 네트워크/권한 오류 시에는 기존 정적 HTML 을 그대로 둔다(폴백).
 * - DB 에서 읽은 모든 문자열은 escapeHtml() 로 이스케이프해 렌더링한다 (XSS 방지)
 */

export const PRICING_COLLECTION = "pricingCards";
export const PUBLIC_PRICING_STATUS = "published";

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
 * 순수 유틸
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
 * (group/title/priceText 가 비어 있으면 null)
 */
export function normalizePricingCard(raw) {
  if (!raw || typeof raw !== "object") return null;
  const group = toTrimmedString(raw.group);
  const title = toTrimmedString(raw.title);
  const priceText = toTrimmedString(raw.priceText);
  if (!group || !title || !priceText) return null;

  const sortNum = Number(raw.sortOrder);
  return {
    id: toTrimmedString(raw.id),
    group,
    title,
    priceText,
    basicScope: toTrimmedString(raw.basicScope),
    extraScope: toTrimmedString(raw.extraScope),
    sortOrder: Number.isFinite(sortNum) ? Math.trunc(sortNum) : 0,
    status: toTrimmedString(raw.status)
  };
}

export function isPublicPricingCard(item) {
  return Boolean(item) && item.status === PUBLIC_PRICING_STATUS;
}

/**
 * 정렬: sortOrder 오름차순 → id 오름차순
 */
export function sortPricingCards(list) {
  if (!Array.isArray(list)) return [];
  return list.slice().sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

/**
 * 공개 문서 목록 정규화: status == published 이고 필수값이 있는 항목만, 정렬 포함
 */
export function normalizePublicPricingCards(rawList) {
  const arr = Array.isArray(rawList) ? rawList : [];
  return sortPricingCards(arr.map(normalizePricingCard).filter(Boolean).filter(isPublicPricingCard));
}

/**
 * group 별 그룹화 — 정렬된 목록에서 그룹이 처음 나타난 순서를 유지
 * @returns {Array<{ group: string, items: Array<Object> }>}
 */
export function groupPricingCards(items) {
  const list = Array.isArray(items) ? items : [];
  const groups = [];
  const map = new Map();
  list.forEach((item) => {
    const key = item.group || "기타";
    if (!map.has(key)) {
      const group = { group: key, items: [] };
      map.set(key, group);
      groups.push(group);
    }
    map.get(key).items.push(item);
  });
  return groups;
}

/* ---------------------------------------------------------------------------
 * 렌더링 (HTML 문자열)
 * ------------------------------------------------------------------------- */

/**
 * 섹션 제목: 그룹명 뒤에 '청소 기준가' 를 붙인다 (이미 '기준가' 로 끝나면 그대로)
 */
export function buildPricingGroupHeading(group) {
  const text = toTrimmedString(group) || "가격 기준";
  if (/기준가\s*$/.test(text)) return text;
  return `${text} 청소 기준가`;
}

export function renderPriceCard(card) {
  if (!card) return "";
  const details = [];
  if (card.basicScope) {
    details.push(`<li><strong>기본:</strong> ${escapeHtml(card.basicScope)}</li>`);
  }
  if (card.extraScope) {
    details.push(`<li><strong>협의:</strong> ${escapeHtml(card.extraScope)}</li>`);
  }

  return `<div class="price-card">
                        <h3>${escapeHtml(card.title)}</h3>
                        <div class="price-amount">${escapeHtml(card.priceText)}</div>
                        <ul class="price-details">
                            ${details.join("\n                            ")}
                        </ul>
                    </div>`;
}

/**
 * 그룹별 섹션 HTML (기존 /pricing/ 섹션 구조 .subpage-section > .container > h2.section-title + .pricing-grid)
 * - 첫 번째 그룹은 bg-ivory, 이후 번갈아 적용 (정적 디자인과 동일한 리듬)
 */
export function renderPricingSections(items) {
  const sorted = sortPricingCards(items);
  if (sorted.length === 0) return "";
  return groupPricingCards(sorted).map((group, index) => {
    const sectionClass = index % 2 === 0 ? "subpage-section bg-ivory" : "subpage-section";
    return `<section class="${sectionClass}" data-pricing-group="${escapeHtml(group.group)}">
            <div class="container">
                <h2 class="section-title text-center">${escapeHtml(buildPricingGroupHeading(group.group))}</h2>
                <div class="pricing-grid">
                    ${group.items.map(renderPriceCard).join("\n                    ")}
                </div>
            </div>
        </section>`;
  }).join("\n        ");
}

/**
 * 컨테이너 DOM 을 동적 데이터로 갱신
 * - 1건 미만이면 아무것도 하지 않고 false 반환 (정적 HTML 유지)
 */
export function applyPublicPricingCards({ root, items } = {}) {
  if (!root) return false;
  const list = normalizePublicPricingCards(items);
  if (list.length === 0) return false;

  root.innerHTML = renderPricingSections(list);
  root.setAttribute("data-pricing-source", "firestore");
  return true;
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
 * 공개 가격 카드 조회
 * 1차: where(status == "published") + orderBy(sortOrder asc) → 복합 인덱스 사용
 * 2차 폴백: where(status == "published") 만으로 조회 후 클라이언트 정렬
 * (둘 다 실패하면 오류를 던져 호출자가 정적 HTML 을 유지)
 */
export async function fetchPublicPricingCards(db, fsApi) {
  const { collection, query, where, orderBy, getDocs } = fsApi;
  const cardsRef = collection(db, PRICING_COLLECTION);

  try {
    const orderedQuery = query(
      cardsRef,
      where("status", "==", PUBLIC_PRICING_STATUS),
      orderBy("sortOrder", "asc")
    );
    const snap = await getDocs(orderedQuery);
    return mapPublicPricingDocs(snap);
  } catch (err) {
    console.warn("[pricing-public] 정렬 쿼리 실패 — 클라이언트 정렬 폴백으로 전환:", err && err.message ? err.message : err);
  }

  const fallbackQuery = query(cardsRef, where("status", "==", PUBLIC_PRICING_STATUS));
  const fallbackSnap = await getDocs(fallbackQuery);
  return mapPublicPricingDocs(fallbackSnap);
}

function mapPublicPricingDocs(snap) {
  const docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
  return normalizePublicPricingCards(
    docs.map((docSnap) => Object.assign({ id: docSnap.id }, docSnap.data() || {}))
  );
}

/* ---------------------------------------------------------------------------
 * DOM 초기화
 * ------------------------------------------------------------------------- */

export async function initPublicPricing() {
  if (typeof document === "undefined") return false;
  const root = document.getElementById("pricingCardsRoot");
  if (!root) return false;

  try {
    const db = await getPublicDb();
    const fsApi = await getFirestoreApi();
    const items = await fetchPublicPricingCards(db, fsApi);
    if (!Array.isArray(items) || items.length === 0) {
      // 공개 가격 카드 데이터가 아직 없으면 기존 정적 HTML 그대로 유지
      return false;
    }
    return applyPublicPricingCards({ root, items });
  } catch (err) {
    console.warn("[pricing-public] 가격 카드 조회 실패 — 정적 HTML 유지:", err && err.message ? err.message : err);
    return false;
  }
}

export function bootstrapPublicPricing() {
  if (typeof document === "undefined" || !document.body) return Promise.resolve(false);
  return initPublicPricing();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bootstrapPublicPricing();
    });
  } else {
    bootstrapPublicPricing();
  }
}
