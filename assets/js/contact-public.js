/**
 * 공개 온라인 견적 문의 폼 모듈 (Phase F8 · FN-FUT-F8-01)
 * ---------------------------------------------------------------------------
 * - 공개 페이지(/contact/)에서만 사용하는 쓰기 전용 ES Module
 * - Firebase 는 App + Firestore 만 동적으로 로드한다 (Auth/Storage 미로드)
 * - 비로그인 고객이 `inquiries` 컬렉션에 문서 1건을 생성(addDoc)하는 것이 전부다.
 *   읽기(get/list)는 firestore.rules 에서 viewer 이상만 허용하므로 이 모듈은 아무것도 읽지 않는다.
 * - 전송 페이로드는 firestore.rules 의 validPublicInquiryPayload() 와 동일한 8개 필드·길이 규칙을 따른다.
 *     name(1~60) · phone(8~30) · region(1~60) · serviceType(1~40) · message(5~2000)
 *     status == "new" · privacyAgreed == true · createdAt == serverTimestamp()
 * - 전송 중 중복 제출 방지, 성공 시 접수 확인 패널, 실패(오프라인·Rules 미배포 등) 시
 *   전화/카카오톡 안내 폴백을 제공한다.
 */

export const INQUIRIES_COLLECTION = "inquiries";
export const PUBLIC_INQUIRY_STATUS = "new";

export const INQUIRY_FIELD_LIMITS = {
  name: { min: 1, max: 60 },
  phone: { min: 8, max: 30 },
  region: { min: 1, max: 60 },
  serviceType: { min: 1, max: 40 },
  message: { min: 5, max: 2000 }
};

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

function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

/* ---------------------------------------------------------------------------
 * 검증 · 페이로드 (순수 함수)
 * ------------------------------------------------------------------------- */

/**
 * 입력값 검증 — 오류 메시지 배열 반환 (빈 배열이면 통과)
 * firestore.rules validPublicInquiryPayload() 와 동일한 길이 제한을 사용한다.
 * @param {Object} data
 * @returns {string[]}
 */
export function validateInquiryInput(data = {}) {
  const errors = [];
  const name = toTrimmedString(data.name);
  const phone = toTrimmedString(data.phone);
  const region = toTrimmedString(data.region);
  const serviceType = toTrimmedString(data.serviceType);
  const message = toTrimmedString(data.message);

  if (name.length < INQUIRY_FIELD_LIMITS.name.min) {
    errors.push("성함/상호를 입력해 주세요.");
  } else if (name.length > INQUIRY_FIELD_LIMITS.name.max) {
    errors.push(`성함/상호는 ${INQUIRY_FIELD_LIMITS.name.max}자 이하로 입력해 주세요.`);
  }

  if (phone.length < INQUIRY_FIELD_LIMITS.phone.min) {
    errors.push(`연락처를 ${INQUIRY_FIELD_LIMITS.phone.min}자 이상 입력해 주세요.`);
  } else if (phone.length > INQUIRY_FIELD_LIMITS.phone.max) {
    errors.push(`연락처는 ${INQUIRY_FIELD_LIMITS.phone.max}자 이하로 입력해 주세요.`);
  }

  if (region.length < INQUIRY_FIELD_LIMITS.region.min) {
    errors.push("지역/평수를 입력해 주세요.");
  } else if (region.length > INQUIRY_FIELD_LIMITS.region.max) {
    errors.push(`지역/평수는 ${INQUIRY_FIELD_LIMITS.region.max}자 이하로 입력해 주세요.`);
  }

  if (serviceType.length < INQUIRY_FIELD_LIMITS.serviceType.min) {
    errors.push("서비스 유형을 선택해 주세요.");
  } else if (serviceType.length > INQUIRY_FIELD_LIMITS.serviceType.max) {
    errors.push(`서비스 유형은 ${INQUIRY_FIELD_LIMITS.serviceType.max}자 이하로 입력해 주세요.`);
  }

  if (message.length < INQUIRY_FIELD_LIMITS.message.min) {
    errors.push(`문의 내용을 ${INQUIRY_FIELD_LIMITS.message.min}자 이상 입력해 주세요.`);
  } else if (message.length > INQUIRY_FIELD_LIMITS.message.max) {
    errors.push(`문의 내용은 ${INQUIRY_FIELD_LIMITS.message.max}자 이하로 입력해 주세요.`);
  }

  if (data.privacyAgreed !== true) {
    errors.push("개인정보 수집·이용 동의가 필요합니다.");
  }

  return errors;
}

/**
 * Firestore 저장용 공개 문의 페이로드 (정확히 8개 필드)
 * - rules 의 keys().hasOnly([...]) 와 일치하도록 관리자 전용 필드는 넣지 않는다.
 * @param {Object} data
 * @param {{ serverTimestamp: () => any }} fsApi
 */
export function buildInquiryPayload(data = {}, fsApi) {
  if (!fsApi || typeof fsApi.serverTimestamp !== "function") {
    throw new Error("Firestore serverTimestamp 를 사용할 수 없습니다.");
  }
  return {
    name: toTrimmedString(data.name),
    phone: toTrimmedString(data.phone),
    region: toTrimmedString(data.region),
    serviceType: toTrimmedString(data.serviceType),
    message: toTrimmedString(data.message),
    status: PUBLIC_INQUIRY_STATUS,
    privacyAgreed: true,
    createdAt: fsApi.serverTimestamp()
  };
}

/* ---------------------------------------------------------------------------
 * Firestore 쓰기 (지연 로드 · 최초 제출 시에만 Firebase SDK 로드)
 * ------------------------------------------------------------------------- */

let firebaseModulesPromise = null;
let cachedDb = null;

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

async function getPublicContext() {
  const { appModule, firestoreModule } = await loadFirebaseModules();
  if (!cachedDb) {
    const existingApps = typeof appModule.getApps === "function" ? appModule.getApps() : [];
    const app = existingApps && existingApps.length > 0
      ? existingApps[0]
      : appModule.initializeApp(PUBLIC_FIREBASE_CONFIG);
    cachedDb = firestoreModule.getFirestore(app);
  }
  return { db: cachedDb, fsApi: firestoreModule };
}

/**
 * 주입된 Firestore API 로 문의 1건 생성 (테스트·검증용)
 * @param {Object} db
 * @param {Object} fsApi
 * @param {Object} data
 * @returns {Promise<string>} 생성된 문의 문서 ID
 */
export async function submitInquiryWithApi(db, fsApi, data = {}) {
  const errors = validateInquiryInput(data);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }
  const payload = buildInquiryPayload(data, fsApi);
  const docRef = await fsApi.addDoc(fsApi.collection(db, INQUIRIES_COLLECTION), payload);
  return docRef && docRef.id ? docRef.id : "";
}

/**
 * 공개 문의 접수 (Firebase App + Firestore 지연 로드)
 * @param {Object} data
 * @returns {Promise<string>} 생성된 문의 문서 ID
 */
export async function submitPublicInquiry(data = {}) {
  const errors = validateInquiryInput(data);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }
  const { db, fsApi } = await getPublicContext();
  return submitInquiryWithApi(db, fsApi, data);
}

/* ---------------------------------------------------------------------------
 * DOM 초기화 (폼 검증 · 중복 제출 방지 · 성공/실패 폴백)
 * ------------------------------------------------------------------------- */

const DEFAULT_SUCCESS_MESSAGE = "문의가 정상 접수되었습니다. 남겨주신 연락처로 확인 후 연락드리겠습니다.";
const DEFAULT_FAILURE_MESSAGE = "문의 접수에 실패했습니다. 잠시 후 다시 시도하거나 전화·카카오톡으로 문의해 주세요.";
const OFFLINE_MESSAGE = "현재 오프라인 상태로 온라인 접수가 어렵습니다. 전화 또는 카카오톡으로 문의해 주세요.";

export function initPublicContactForm() {
  if (typeof document === "undefined") return false;
  const form = document.getElementById("contactInquiryForm");
  if (!form) return false;

  const els = {
    name: document.getElementById("contactName"),
    phone: document.getElementById("contactPhone"),
    region: document.getElementById("contactRegion"),
    serviceType: document.getElementById("contactServiceType"),
    message: document.getElementById("contactMessage"),
    privacyAgreed: document.getElementById("contactPrivacyAgreed"),
    website: document.getElementById("contactWebsite"),
    alert: document.getElementById("contactFormAlert"),
    fallback: document.getElementById("contactFormFallback"),
    success: document.getElementById("contactFormSuccess"),
    submitBtn: document.getElementById("contactSubmitBtn")
  };

  const originalButtonLabel = els.submitBtn ? els.submitBtn.textContent : "";
  let submitting = false;

  form.addEventListener("submit", onSubmit);

  return true;

  function readFormData() {
    return {
      name: els.name ? els.name.value : "",
      phone: els.phone ? els.phone.value : "",
      region: els.region ? els.region.value : "",
      serviceType: els.serviceType ? els.serviceType.value : "",
      message: els.message ? els.message.value : "",
      privacyAgreed: Boolean(els.privacyAgreed && els.privacyAgreed.checked)
    };
  }

  function showAlert(message) {
    if (!els.alert) return;
    els.alert.textContent = message;
    els.alert.classList.remove("is-hidden");
  }

  function hideAlert() {
    if (!els.alert) return;
    els.alert.classList.add("is-hidden");
    els.alert.textContent = "";
  }

  function showFallback() {
    if (els.fallback) els.fallback.classList.remove("is-hidden");
  }

  function hideFallback() {
    if (els.fallback) els.fallback.classList.add("is-hidden");
  }

  function setSubmitting(value) {
    submitting = value;
    if (!els.submitBtn) return;
    els.submitBtn.disabled = value;
    els.submitBtn.textContent = value ? "접수 중..." : originalButtonLabel;
    if (value) {
      els.submitBtn.setAttribute("aria-busy", "true");
    } else {
      els.submitBtn.removeAttribute("aria-busy");
    }
  }

  function showSuccess() {
    hideAlert();
    hideFallback();
    form.classList.add("is-hidden");
    if (els.success) {
      els.success.classList.remove("is-hidden");
      if (typeof els.success.focus === "function") els.success.focus();
    }
  }

  function focusFirstInvalid(data) {
    const order = [
      [els.name, toTrimmedString(data.name).length >= INQUIRY_FIELD_LIMITS.name.min],
      [els.phone, toTrimmedString(data.phone).length >= INQUIRY_FIELD_LIMITS.phone.min],
      [els.region, toTrimmedString(data.region).length >= INQUIRY_FIELD_LIMITS.region.min],
      [els.serviceType, toTrimmedString(data.serviceType).length >= INQUIRY_FIELD_LIMITS.serviceType.min],
      [els.message, toTrimmedString(data.message).length >= INQUIRY_FIELD_LIMITS.message.min],
      [els.privacyAgreed, data.privacyAgreed === true]
    ];
    for (let i = 0; i < order.length; i += 1) {
      const el = order[i][0];
      if (el && !order[i][1]) {
        if (typeof el.focus === "function") el.focus();
        return;
      }
    }
  }

  async function onSubmit(event) {
    if (event && typeof event.preventDefault === "function") event.preventDefault();
    if (submitting) return;

    hideAlert();
    hideFallback();

    // 스팸 방지 허니팟: 사람이 보지 않는 필드가 채워지면 실제 저장 없이 접수된 것처럼 응답
    if (els.website && toTrimmedString(els.website.value).length > 0) {
      showSuccess();
      return;
    }

    const data = readFormData();
    const errors = validateInquiryInput(data);
    if (errors.length > 0) {
      showAlert(errors.join(" "));
      focusFirstInvalid(data);
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      showAlert(OFFLINE_MESSAGE);
      showFallback();
      return;
    }

    setSubmitting(true);
    try {
      await submitPublicInquiry(data);
      showSuccess();
    } catch (err) {
      console.warn("[contact-public] 문의 접수 실패 — 전화/카카오톡 폴백 안내:", err && err.message ? err.message : err);
      showAlert(DEFAULT_FAILURE_MESSAGE);
      showFallback();
    } finally {
      setSubmitting(false);
    }
  }
}

export function bootstrapPublicContact() {
  if (typeof document === "undefined" || !document.body) return Promise.resolve(false);
  const result = initPublicContactForm();
  return Promise.resolve(result);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      bootstrapPublicContact();
    });
  } else {
    bootstrapPublicContact();
  }
}
