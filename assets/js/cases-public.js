/**
 * 공개 작업사례 프론트엔드 모듈 (Phase F5 · FN-FUT-F5-03 / FN-FUT-F5-04)
 * ---------------------------------------------------------------------------
 * - 공개 페이지(/cases/, /cases/detail/)에서만 사용하는 읽기 전용 ES Module
 * - Firebase 는 App + Firestore 만 동적으로 로드한다 (Auth/Storage 미로드)
 * - Firestore 보안 규칙의 공개 조건(status == "published" && publicApproved == true)을
 *   쿼리 조건으로도 그대로 강제하고, 응답 문서를 한 번 더 클라이언트에서 검증한다
 * - DB/URL 로 들어온 모든 문자열은 escapeHtml() 로 이스케이프해 렌더링한다 (XSS 방지)
 * - DOM 과 무관한 순수 함수(필터·정렬·렌더 문자열)는 모두 export 되어 단위 테스트 가능
 */

export const CASES_COLLECTION = "cases";
export const CASES_LIST_PATH = "/cases/";
export const CASES_DETAIL_PATH = "/cases/detail/";
export const SITE_ORIGIN = "https://gyeol-c8bd8.web.app";
export const PUBLIC_CASE_STATUS = "published";

/**
 * 공개 페이지 전용 Firebase 설정 (firebase-client.js 와 동일 프로젝트)
 * - 공개 페이지는 관리자 모듈(firebase-client.js)을 import 하지 않고,
 *   읽기 전용 Firestore 만 최소한으로 초기화한다.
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

/**
 * 서비스 유형별 플레이스홀더 테마/아이콘 (커버 이미지가 없을 때 사용)
 */
const SERVICE_VISUALS = {
  "move-in": { theme: "residential", icon: "🏠" },
  "post-renovation": { theme: "office", icon: "🏗️" },
  "office": { theme: "office", icon: "🏢" },
  "store": { theme: "commercial", icon: "🏪" },
  "cafe-restaurant": { theme: "commercial", icon: "🍽️" },
  "floor-care": { theme: "office", icon: "✨" },
  "hood": { theme: "commercial", icon: "🍳" },
  "exterior-window": { theme: "window", icon: "🪟" },
  "screen-net": { theme: "window", icon: "🪟" },
  "high-contamination": { theme: "hospital", icon: "🧪" }
};

/**
 * 상세 페이지 5개 스펙 리스트 정의
 */
export const SPEC_SECTIONS = [
  { key: "workPoints", title: "작업 포인트", icon: "🧹" },
  { key: "scopeIncluded", title: "기본 작업범위", icon: "✅" },
  { key: "discussionItems", title: "별도 협의 항목", icon: "💬" },
  { key: "inspectionPoints", title: "검수 포인트", icon: "🔍" },
  { key: "customerBenefit", title: "고객 체감 효과", icon: "✨" }
];

/* ---------------------------------------------------------------------------
 * 순수 유틸 (문자열·이미지·날짜 정규화)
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

export function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function toStringList(value) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * 이미지 URL 프로토콜 제한 (https/http 만 허용 — javascript: 등 차단)
 */
export function safeImageUrl(url) {
  const value = toTrimmedString(url);
  if (!value) return "";
  if (/^https:\/\//i.test(value) || /^http:\/\//i.test(value)) return value;
  return "";
}

export function normalizeImageItem(item) {
  if (!item || typeof item !== "object") return null;
  const url = safeImageUrl(item.url);
  if (!url) return null;
  return {
    url,
    path: toTrimmedString(item.path),
    alt: toTrimmedString(item.alt),
    caption: toTrimmedString(item.caption)
  };
}

export function normalizeImageList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeImageItem).filter(Boolean);
}

export function toTimestampMillis(value) {
  if (!value) return 0;
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === "string") {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (value instanceof Date) {
    const time = value.getTime();
    return Number.isNaN(time) ? 0 : time;
  }
  if (typeof value.toMillis === "function") {
    try {
      const millis = value.toMillis();
      return Number.isFinite(millis) ? millis : 0;
    } catch (err) {
      return 0;
    }
  }
  if (typeof value.seconds === "number") {
    return value.seconds * 1000;
  }
  return 0;
}

export function formatDateLabel(millis) {
  if (!millis || !Number.isFinite(millis)) return "";
  const date = new Date(millis);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}.${month}.${day}`;
}

/**
 * 공개 이중 게이트 판정 (status == "published" AND publicApproved == true)
 */
export function isPublicCase(raw) {
  if (!raw || typeof raw !== "object") return false;
  return raw.status === PUBLIC_CASE_STATUS && raw.publicApproved === true;
}

/**
 * Firestore 문서 원본 → 공개 렌더링용 안전 객체로 정규화
 */
export function normalizePublicCase(raw) {
  if (!raw || typeof raw !== "object") return null;

  const region = toTrimmedString(raw.region);
  const district = toTrimmedString(raw.district);
  const serviceType = toTrimmedString(raw.serviceType);
  const publishedAtMs = toTimestampMillis(raw.publishedAt);

  return {
    id: toTrimmedString(raw.id),
    slug: toTrimmedString(raw.slug),
    title: toTrimmedString(raw.title),
    serviceType,
    serviceLabel: toTrimmedString(raw.serviceLabel) || serviceType,
    region,
    district,
    locationLabel: [region, district].filter(Boolean).join(" "),
    summary: toTrimmedString(raw.summary),
    content: toTrimmedString(raw.content),
    workPoints: toStringList(raw.workPoints),
    scopeIncluded: toStringList(raw.scopeIncluded),
    discussionItems: toStringList(raw.discussionItems),
    inspectionPoints: toStringList(raw.inspectionPoints),
    customerBenefit: toStringList(raw.customerBenefit),
    coverImage: normalizeImageItem(raw.coverImage),
    beforeImages: normalizeImageList(raw.beforeImages),
    afterImages: normalizeImageList(raw.afterImages),
    galleryImages: normalizeImageList(raw.galleryImages),
    isFeatured: raw.isFeatured === true,
    sortOrder: Number.isFinite(Number(raw.sortOrder)) ? Number(raw.sortOrder) : 0,
    status: toTrimmedString(raw.status),
    publicApproved: raw.publicApproved === true,
    publishedAtMs,
    publishedAtLabel: formatDateLabel(publishedAtMs)
  };
}

export function getServiceVisual(serviceType) {
  return SERVICE_VISUALS[serviceType] || { theme: "residential", icon: "🧼" };
}

export function buildDetailUrl(slug) {
  const value = toTrimmedString(slug);
  if (!value) return CASES_LIST_PATH;
  return `${CASES_DETAIL_PATH}?slug=${encodeURIComponent(value)}`;
}

/**
 * location.search 문자열에서 slug 파라미터 추출 (URLSearchParams 미지원 환경 방어)
 */
export function parseSlugFromSearch(search) {
  const query = typeof search === "string" ? search.replace(/^\?/, "") : "";
  if (!query) return "";
  const parts = query.split("&");
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    const eqIndex = part.indexOf("=");
    const key = eqIndex >= 0 ? part.slice(0, eqIndex) : part;
    if (key !== "slug") continue;
    const rawValue = eqIndex >= 0 ? part.slice(eqIndex + 1) : "";
    const normalized = rawValue.replace(/\+/g, " ");
    try {
      return decodeURIComponent(normalized).trim().toLowerCase();
    } catch (err) {
      return normalized.trim().toLowerCase();
    }
  }
  return "";
}

/* ---------------------------------------------------------------------------
 * 정렬·필터
 * ------------------------------------------------------------------------- */

/**
 * 정렬: sortOrder 오름차순 → publishedAt 내림차순 → 제목 오름차순
 */
export function sortPublicCases(list) {
  if (!Array.isArray(list)) return [];
  return list.slice().sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    if (a.publishedAtMs !== b.publishedAtMs) return b.publishedAtMs - a.publishedAtMs;
    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}

/**
 * 필터: serviceType(서비스 유형 코드) / region(시·도) 동시 적용
 */
export function filterCases(list, filters = {}) {
  if (!Array.isArray(list)) return [];
  const serviceType = typeof filters.serviceType === "string" ? filters.serviceType : "";
  const region = typeof filters.region === "string" ? filters.region : "";
  return list.filter((item) => {
    if (serviceType && item.serviceType !== serviceType) return false;
    if (region && item.region !== region) return false;
    return true;
  });
}

/**
 * 현재 목록에 존재하는 서비스 유형·지역 필터 항목과 건수 산출
 */
export function getFilterOptions(list) {
  const source = Array.isArray(list) ? list : [];
  const serviceMap = new Map();
  const regionMap = new Map();

  source.forEach((item) => {
    if (item.serviceType) {
      if (!serviceMap.has(item.serviceType)) {
        serviceMap.set(item.serviceType, {
          value: item.serviceType,
          label: item.serviceLabel || item.serviceType,
          count: 0
        });
      }
      serviceMap.get(item.serviceType).count += 1;
    }
    if (item.region) {
      if (!regionMap.has(item.region)) {
        regionMap.set(item.region, { value: item.region, label: item.region, count: 0 });
      }
      regionMap.get(item.region).count += 1;
    }
  });

  const toSorted = (map) => Array.from(map.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.label.localeCompare(b.label);
  });

  return { services: toSorted(serviceMap), regions: toSorted(regionMap) };
}

/* ---------------------------------------------------------------------------
 * 렌더링 (HTML 문자열) — 모든 동적 값은 escapeHtml() 경유
 * ------------------------------------------------------------------------- */

export function renderFilterButtons(type, items, activeValue = "") {
  const list = Array.isArray(items) ? items : [];
  const total = list.reduce((sum, item) => sum + (Number(item.count) || 0), 0);
  const allActive = !activeValue;

  const allButton = `<button type="button" class="case-filter-tab${allActive ? " is-active" : ""}" data-filter-type="${escapeHtml(type)}" data-filter-value="" aria-pressed="${allActive ? "true" : "false"}">전체<span class="case-filter-count">${total}</span></button>`;

  const itemButtons = list.map((item) => {
    const value = toTrimmedString(item.value);
    const active = activeValue === value;
    const label = item.label || value;
    return `<button type="button" class="case-filter-tab${active ? " is-active" : ""}" data-filter-type="${escapeHtml(type)}" data-filter-value="${escapeHtml(value)}" aria-pressed="${active ? "true" : "false"}">${escapeHtml(label)}<span class="case-filter-count">${Number(item.count) || 0}</span></button>`;
  }).join("");

  return allButton + itemButtons;
}

export function renderCaseSkeletons(count = 6) {
  const parsed = Number(count);
  const total = Math.max(1, Math.min(12, Number.isFinite(parsed) ? Math.floor(parsed) : 6));
  let html = "";
  for (let i = 0; i < total; i += 1) {
    html += `
      <div class="case-card case-card-skeleton" aria-hidden="true">
        <div class="case-visual case-skeleton-block"></div>
        <div class="case-content">
          <div class="case-skeleton-line case-skeleton-line--short"></div>
          <div class="case-skeleton-line case-skeleton-line--title"></div>
          <div class="case-skeleton-line"></div>
          <div class="case-skeleton-line case-skeleton-line--medium"></div>
        </div>
      </div>`;
  }
  return html;
}

export function renderCaseCard(item) {
  if (!item) return "";
  const visual = getServiceVisual(item.serviceType);
  const href = escapeHtml(buildDetailUrl(item.slug));
  const title = escapeHtml(item.title);

  const visualHtml = item.coverImage
    ? `<img class="case-cover-img" src="${escapeHtml(item.coverImage.url)}" alt="${escapeHtml(item.coverImage.alt || item.title)}" loading="lazy" decoding="async">`
    : `<span class="case-visual-icon" aria-hidden="true">${visual.icon}</span><strong>${escapeHtml(item.serviceLabel || "작업사례")}</strong>`;

  const visualClass = item.coverImage
    ? `case-visual case-visual--photo ${visual.theme}`
    : `case-visual ${visual.theme}`;

  const meta = [];
  if (item.serviceLabel) {
    meta.push(`<span class="case-badge-service">${escapeHtml(item.serviceLabel)}</span>`);
  }
  if (item.locationLabel) {
    meta.push(`<span class="case-badge-region">${escapeHtml(item.locationLabel)}</span>`);
  }

  return `
    <article class="case-card" data-service-type="${escapeHtml(item.serviceType)}" data-region="${escapeHtml(item.region)}">
      <a class="case-card-link" href="${href}">
        <div class="${visualClass}">${visualHtml}</div>
        <div class="case-content">
          <div class="case-meta">${meta.join("")}</div>
          <h3>${title}</h3>
          <p class="case-summary">${escapeHtml(item.summary)}</p>
          <span class="case-more">자세히 보기 <span aria-hidden="true">→</span></span>
        </div>
      </a>
    </article>
  `;
}

export function buildComparisonPairs(beforeImages, afterImages) {
  const before = Array.isArray(beforeImages) ? beforeImages : [];
  const after = Array.isArray(afterImages) ? afterImages : [];
  const total = Math.max(before.length, after.length);
  const pairs = [];
  for (let i = 0; i < total; i += 1) {
    pairs.push({ index: i, before: before[i] || null, after: after[i] || null });
  }
  return pairs;
}

function renderBaFigure(image, kind, label) {
  const caption = image.caption || image.alt || "";
  return `<figure class="ba-figure ba-figure--${kind}">
      <span class="ba-label ba-label--${kind}">${label}</span>
      <img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt || label)}" loading="lazy" decoding="async">
      ${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""}
    </figure>`;
}

/**
 * Before/After 비교 섹션
 * - 양쪽 모두 있으면 1:1 쌍 비교 카드, 한쪽만 있으면 단일 목록으로 렌더링
 */
export function renderBeforeAfterSection(beforeImages, afterImages) {
  const before = Array.isArray(beforeImages) ? beforeImages : [];
  const after = Array.isArray(afterImages) ? afterImages : [];
  if (before.length === 0 && after.length === 0) return "";

  if (before.length > 0 && after.length > 0) {
    const pairs = buildComparisonPairs(before, after).map((pair) => {
      const beforeHtml = pair.before
        ? renderBaFigure(pair.before, "before", "Before")
        : `<figure class="ba-figure ba-figure--before"><span class="ba-label ba-label--before">Before</span><div class="ba-empty">Before 사진 없음</div></figure>`;
      const afterHtml = pair.after
        ? renderBaFigure(pair.after, "after", "After")
        : `<figure class="ba-figure ba-figure--after"><span class="ba-label ba-label--after">After</span><div class="ba-empty">After 사진 없음</div></figure>`;
      return `<div class="ba-compare-card"><div class="ba-pair">${beforeHtml}${afterHtml}</div></div>`;
    }).join("");

    return `<section class="case-detail-section" id="case-before-after">
        <h2 class="case-detail-section-title">Before / After 작업 전후 비교</h2>
        <div class="ba-compare-grid">${pairs}</div>
      </section>`;
  }

  const isBeforeOnly = before.length > 0;
  const list = isBeforeOnly ? before : after;
  const kind = isBeforeOnly ? "before" : "after";
  const label = isBeforeOnly ? "Before" : "After";
  const heading = isBeforeOnly ? "작업 전 (Before) 사진" : "작업 후 (After) 사진";
  const cards = list.map((image) => `<div class="ba-compare-card">${renderBaFigure(image, kind, label)}</div>`).join("");

  return `<section class="case-detail-section" id="case-before-after">
      <h2 class="case-detail-section-title">${heading}</h2>
      <div class="case-gallery-grid">${cards}</div>
    </section>`;
}

export function renderGallerySection(images) {
  const list = Array.isArray(images) ? images : [];
  if (list.length === 0) return "";

  const figures = list.map((image, index) => {
    const caption = image.caption || image.alt || "";
    return `<figure class="case-gallery-item">
        <img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt || `현장 사진 ${index + 1}`)}" loading="lazy" decoding="async">
        ${caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""}
      </figure>`;
  }).join("");

  return `<section class="case-detail-section" id="case-gallery">
      <h2 class="case-detail-section-title">현장 갤러리</h2>
      <div class="case-gallery-grid">${figures}</div>
    </section>`;
}

export function renderContentSection(content) {
  const text = toTrimmedString(content);
  if (!text) return "";
  const paragraphs = text.split(/\n+/).map((line) => line.trim()).filter((line) => line.length > 0);
  if (paragraphs.length === 0) return "";

  return `<section class="case-detail-section" id="case-content">
      <h2 class="case-detail-section-title">현장 이야기</h2>
      <div class="case-detail-content">${paragraphs.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}</div>
    </section>`;
}

export function renderSpecSection(item) {
  if (!item) return "";
  const cards = SPEC_SECTIONS.map((section) => {
    const lines = Array.isArray(item[section.key]) ? item[section.key] : [];
    if (lines.length === 0) return "";
    return `<div class="case-spec-card">
        <h3><span aria-hidden="true">${section.icon}</span>${escapeHtml(section.title)}</h3>
        <ul class="case-spec-list">${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}</ul>
      </div>`;
  }).filter(Boolean);

  if (cards.length === 0) return "";

  return `<section class="case-detail-section" id="case-spec">
      <h2 class="case-detail-section-title">작업 상세 스펙</h2>
      <div class="case-spec-grid">${cards.join("")}</div>
    </section>`;
}

export function renderDetailCta() {
  return `<section class="case-detail-cta" aria-label="견적 문의">
      <div class="cta-band">
        <h2>비슷한 공간의 견적이 궁금하신가요?</h2>
        <p>현장 사진을 카카오톡으로 보내주시면 작업 가능 여부와 예상 견적을 친절하게 안내해 드립니다.</p>
        <div class="case-cta-actions">
          <a href="/kakao" class="btn btn-cta-mint">카카오톡 사진견적</a>
          <a href="tel:01098806415" class="btn btn-cta-outline">전화 상담 010-9880-6415</a>
        </div>
      </div>
    </section>`;
}

/**
 * 상세 페이지 전체 HTML
 */
export function renderCaseDetail(item) {
  if (!item) return "";

  const visual = getServiceVisual(item.serviceType);
  const badges = [];
  if (item.serviceLabel) {
    badges.push(`<span class="case-detail-badge case-detail-badge--service">${escapeHtml(item.serviceLabel)}</span>`);
  }
  if (item.locationLabel) {
    badges.push(`<span class="case-detail-badge">${escapeHtml(item.locationLabel)}</span>`);
  }
  if (item.publishedAtLabel) {
    badges.push(`<span class="case-detail-badge case-detail-badge--date">${escapeHtml(item.publishedAtLabel)}</span>`);
  }

  const coverHtml = item.coverImage
    ? `<figure class="case-detail-cover">
        <img src="${escapeHtml(item.coverImage.url)}" alt="${escapeHtml(item.coverImage.alt || item.title)}" decoding="async">
        ${item.coverImage.caption ? `<figcaption>${escapeHtml(item.coverImage.caption)}</figcaption>` : ""}
      </figure>`
    : `<div class="case-visual case-detail-placeholder ${visual.theme}" aria-hidden="true">
        <span class="case-visual-icon">${visual.icon}</span>
        <strong>${escapeHtml(item.serviceLabel || "작업사례")}</strong>
      </div>`;

  return `
    <header class="case-detail-head">
      <p class="subpage-kicker">작업 사례</p>
      <div class="case-detail-badges">${badges.join("")}</div>
      <h1 class="case-detail-title">${escapeHtml(item.title)}</h1>
      <p class="case-detail-summary">${escapeHtml(item.summary)}</p>
    </header>
    ${coverHtml}
    ${renderBeforeAfterSection(item.beforeImages, item.afterImages)}
    ${renderContentSection(item.content)}
    ${renderGallerySection(item.galleryImages)}
    ${renderSpecSection(item)}
    ${renderDetailCta()}
  `;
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

function mapPublicCaseDocs(snap) {
  const docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
  return sortPublicCases(
    docs
      .map((docSnap) => normalizePublicCase(Object.assign({ id: docSnap.id }, docSnap.data() || {})))
      .filter((item) => item && isPublicCase(item))
  );
}

/**
 * 공개 목록 조회
 * 1차: status == published && publicApproved == true + orderBy(sortOrder asc, publishedAt desc)
 *      → firestore.indexes.json 의 복합 인덱스 사용
 * 2차 폴백: 동등 조건만 조회 후 클라이언트 정렬 (복합 인덱스 미생성/미배포 대비)
 */
export async function fetchPublicCases(db, fsApi) {
  const { collection, query, where, orderBy, getDocs } = fsApi;
  const casesRef = collection(db, CASES_COLLECTION);

  try {
    const orderedQuery = query(
      casesRef,
      where("status", "==", PUBLIC_CASE_STATUS),
      where("publicApproved", "==", true),
      orderBy("sortOrder", "asc"),
      orderBy("publishedAt", "desc")
    );
    const snap = await getDocs(orderedQuery);
    return mapPublicCaseDocs(snap);
  } catch (err) {
    console.warn("[cases-public] 정렬 쿼리 실패 — 클라이언트 정렬 폴백으로 전환:", err && err.message ? err.message : err);
  }

  const fallbackQuery = query(
    casesRef,
    where("status", "==", PUBLIC_CASE_STATUS),
    where("publicApproved", "==", true)
  );
  const fallbackSnap = await getDocs(fallbackQuery);
  return mapPublicCaseDocs(fallbackSnap);
}

/**
 * 공개 상세 단건 조회 (slug)
 * 1차: slug == && status == published && publicApproved == true + limit(1)
 * 2차 폴백: 공개 목록에서 slug 검색
 */
export async function fetchPublicCaseBySlug(db, slug, fsApi) {
  const normalizedSlug = toTrimmedString(slug).toLowerCase();
  if (!normalizedSlug) return null;

  const { collection, query, where, limit, getDocs } = fsApi;
  const casesRef = collection(db, CASES_COLLECTION);

  try {
    const detailQuery = query(
      casesRef,
      where("slug", "==", normalizedSlug),
      where("status", "==", PUBLIC_CASE_STATUS),
      where("publicApproved", "==", true),
      limit(1)
    );
    const snap = await getDocs(detailQuery);
    const docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
    if (docs.length === 0) return null;
    const item = normalizePublicCase(Object.assign({ id: docs[0].id }, docs[0].data() || {}));
    return item && isPublicCase(item) ? item : null;
  } catch (err) {
    console.warn("[cases-public] 단건 조회 실패 — 공개 목록 폴백으로 전환:", err && err.message ? err.message : err);
    const list = await fetchPublicCases(db, fsApi);
    return list.find((item) => item.slug === normalizedSlug) || null;
  }
}

/* ---------------------------------------------------------------------------
 * DOM 초기화 (목록 · 상세)
 * ------------------------------------------------------------------------- */

function toggleHidden(el, hidden) {
  if (!el || !el.classList) return;
  el.classList.toggle("is-hidden", Boolean(hidden));
}

export async function initPublicCaseList() {
  const listEl = document.getElementById("publicCasesList");
  if (!listEl) return;

  const filterPanelEl = document.getElementById("casesFilterPanel");
  const serviceFilterEl = document.getElementById("casesServiceFilter");
  const regionFilterEl = document.getElementById("casesRegionFilter");
  const resultCountEl = document.getElementById("casesResultCount");
  const emptyStateEl = document.getElementById("casesEmptyState");
  const emptyTitleEl = document.getElementById("casesEmptyTitle");
  const emptyDescEl = document.getElementById("casesEmptyDesc");
  const resetFilterBtn = document.getElementById("casesResetFilterBtn");
  const errorStateEl = document.getElementById("casesErrorState");
  const errorTitleEl = document.getElementById("casesErrorTitle");
  const errorMessageEl = document.getElementById("casesErrorMessage");
  const retryBtn = document.getElementById("casesRetryBtn");

  const state = { serviceType: "", region: "", items: [] };

  bindEvents();
  await loadCases();

  function bindEvents() {
    if (filterPanelEl) {
      filterPanelEl.addEventListener("click", (event) => {
        const target = event && event.target && typeof event.target.closest === "function"
          ? event.target.closest(".case-filter-tab")
          : null;
        if (!target) return;
        const type = target.getAttribute("data-filter-type");
        if (type !== "serviceType" && type !== "region") return;
        state[type] = target.getAttribute("data-filter-value") || "";
        renderFilters();
        renderList();
      });
    }
    if (resetFilterBtn) {
      resetFilterBtn.addEventListener("click", () => {
        state.serviceType = "";
        state.region = "";
        renderFilters();
        renderList();
      });
    }
    if (retryBtn) {
      retryBtn.addEventListener("click", () => {
        loadCases();
      });
    }
  }

  async function loadCases() {
    showLoading();
    try {
      const db = await getPublicDb();
      const fsApi = await getFirestoreApi();
      state.items = await fetchPublicCases(db, fsApi);
      renderFilters();
      renderList();
    } catch (err) {
      console.error("[cases-public] 목록 조회 실패:", err);
      showError("작업사례를 불러오지 못했습니다.", "네트워크 상태를 확인한 뒤 다시 시도해 주세요.");
    }
  }

  function showLoading() {
    listEl.innerHTML = renderCaseSkeletons(6);
    listEl.setAttribute("aria-busy", "true");
    toggleHidden(listEl, false);
    toggleHidden(filterPanelEl, true);
    toggleHidden(emptyStateEl, true);
    toggleHidden(errorStateEl, true);
    if (resultCountEl) resultCountEl.textContent = "";
  }

  function renderFilters() {
    const options = getFilterOptions(state.items);
    if (serviceFilterEl) {
      serviceFilterEl.innerHTML = renderFilterButtons("serviceType", options.services, state.serviceType);
    }
    if (regionFilterEl) {
      regionFilterEl.innerHTML = renderFilterButtons("region", options.regions, state.region);
    }
    toggleHidden(filterPanelEl, state.items.length === 0);
  }

  function renderList() {
    const filtered = filterCases(state.items, state);
    toggleHidden(errorStateEl, true);

    if (filtered.length === 0) {
      listEl.innerHTML = "";
      listEl.setAttribute("aria-busy", "false");
      toggleHidden(listEl, true);
      if (emptyStateEl) {
        toggleHidden(emptyStateEl, false);
        if (emptyTitleEl) {
          emptyTitleEl.textContent = state.items.length === 0
            ? "아직 공개된 작업사례가 준비 중입니다."
            : "선택한 조건에 맞는 작업사례가 없습니다.";
        }
        if (emptyDescEl) {
          emptyDescEl.textContent = state.items.length === 0
            ? "현장 작업 기록을 정리해 순차적으로 공개하고 있습니다. 사진으로 바로 견적을 문의하실 수도 있습니다."
            : "다른 서비스 유형이나 지역을 선택해 보세요.";
        }
        toggleHidden(resetFilterBtn, state.items.length === 0);
      }
    } else {
      listEl.innerHTML = filtered.map(renderCaseCard).join("");
      listEl.setAttribute("aria-busy", "false");
      toggleHidden(listEl, false);
      toggleHidden(emptyStateEl, true);
    }

    if (resultCountEl) {
      resultCountEl.textContent = state.items.length === 0
        ? ""
        : `전체 ${state.items.length}건 중 ${filtered.length}건 표시`;
    }
  }

  function showError(title, desc) {
    listEl.innerHTML = "";
    listEl.setAttribute("aria-busy", "false");
    toggleHidden(listEl, true);
    toggleHidden(filterPanelEl, true);
    toggleHidden(emptyStateEl, true);
    if (errorStateEl) {
      toggleHidden(errorStateEl, false);
    }
    if (errorTitleEl) errorTitleEl.textContent = title;
    if (errorMessageEl) errorMessageEl.textContent = desc;
    if (resultCountEl) resultCountEl.textContent = "";
  }
}

export async function initPublicCaseDetail() {
  const loadingEl = document.getElementById("caseDetailLoading");
  const stateEl = document.getElementById("caseDetailState");
  const stateTitleEl = document.getElementById("caseDetailStateTitle");
  const stateDescEl = document.getElementById("caseDetailStateDesc");
  const retryBtn = document.getElementById("caseDetailRetryBtn");
  const articleEl = document.getElementById("caseDetailArticle");
  const breadcrumbCurrentEl = document.getElementById("caseBreadcrumbCurrent");

  let slug = "";
  try {
    slug = parseSlugFromSearch(window.location.search);
  } catch (err) {
    slug = "";
  }

  if (retryBtn) {
    retryBtn.addEventListener("click", () => {
      loadDetail();
    });
  }

  if (!slug) {
    showState({
      title: "작업사례 주소가 올바르지 않습니다.",
      desc: "요청하신 주소에 작업사례 slug가 없습니다. 작업사례 목록에서 원하는 사례를 선택해 주세요.",
      canRetry: false
    });
    return;
  }

  await loadDetail();

  async function loadDetail() {
    toggleHidden(loadingEl, false);
    toggleHidden(stateEl, true);
    if (articleEl) {
      toggleHidden(articleEl, true);
      articleEl.innerHTML = "";
    }
    if (retryBtn) toggleHidden(retryBtn, true);

    try {
      const db = await getPublicDb();
      const fsApi = await getFirestoreApi();
      const item = await fetchPublicCaseBySlug(db, slug, fsApi);
      if (!item) {
        showState({
          title: "작업사례를 찾을 수 없습니다.",
          desc: "비공개 처리되었거나 존재하지 않는 작업사례입니다. 다른 작업사례를 확인해 주세요.",
          canRetry: false
        });
        return;
      }
      renderDetail(item);
    } catch (err) {
      console.error("[cases-public] 상세 조회 실패:", err);
      showState({
        title: "작업사례를 불러오지 못했습니다.",
        desc: "네트워크 상태를 확인한 뒤 다시 시도해 주세요.",
        canRetry: true
      });
    }
  }

  function renderDetail(item) {
    toggleHidden(loadingEl, true);
    toggleHidden(stateEl, true);
    if (articleEl) {
      articleEl.innerHTML = renderCaseDetail(item);
      toggleHidden(articleEl, false);
    }
    applyDetailMeta(item);
    if (breadcrumbCurrentEl) breadcrumbCurrentEl.textContent = item.title || "작업사례 상세";
  }

  function showState(options) {
    toggleHidden(loadingEl, true);
    if (articleEl) {
      toggleHidden(articleEl, true);
      articleEl.innerHTML = "";
    }
    if (stateEl) toggleHidden(stateEl, false);
    if (stateTitleEl) stateTitleEl.textContent = options.title || "";
    if (stateDescEl) stateDescEl.textContent = options.desc || "";
    if (retryBtn) toggleHidden(retryBtn, !options.canRetry);
  }

  function applyDetailMeta(item) {
    if (typeof document === "undefined") return;
    if (item.title) {
      document.title = `${item.title} | 작업사례 | 청소전문가의모임 -결-`;
    }
    if (typeof document.querySelector === "function" && item.summary) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc && typeof metaDesc.setAttribute === "function") {
        metaDesc.setAttribute("content", item.summary);
      }
    }
    if (typeof document.getElementById === "function" && item.slug) {
      const detailUrl = `${SITE_ORIGIN}${buildDetailUrl(item.slug)}`;
      const canonical = document.getElementById("caseDetailCanonical");
      if (canonical && typeof canonical.setAttribute === "function") {
        canonical.setAttribute("href", detailUrl);
      }
      if (typeof document.querySelector === "function") {
        const ogUrl = document.querySelector('meta[property="og:url"]');
        if (ogUrl && typeof ogUrl.setAttribute === "function") {
          ogUrl.setAttribute("content", detailUrl);
        }
      }
    }
  }
}

export function bootstrapPublicCases() {
  if (typeof document === "undefined" || !document.body) return Promise.resolve();
  const page = document.body.getAttribute("data-cases-page")
    || (document.getElementById("publicCasesList") ? "list" : (document.getElementById("caseDetailArticle") ? "detail" : ""));
  if (page === "list") return initPublicCaseList();
  if (page === "detail") return initPublicCaseDetail();
  return Promise.resolve();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bootstrapPublicCases();
    });
  } else {
    bootstrapPublicCases();
  }
}
