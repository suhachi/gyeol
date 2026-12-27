/**
 * 감사 로그 서비스 레이어 (Phase F7 · 운영 감사로그)
 * ---------------------------------------------------------------------------
 * - Firestore `auditLogs` 컬렉션 (firestore.rules 동기화)
 *     · 읽기 : viewer 이상 (isViewer)
 *     · 생성 : editor 이상 (isEditor) · actorUid == request.auth.uid 검증
 *     · 수정/삭제 : 전면 거부 (기록 불변성)
 * - recordAuditLog 는 best-effort 유틸 — 어떤 실패도 던지지 않는다.
 *   (감사 로그 기록 실패가 본 저장 로직을 깨뜨리지 않도록 설계)
 * - targetType : case | faq | pricingCard | siteSettings | seed | inquiry
 * - action     : create | update | delete | hide | reorder | seed
 */

import { db } from "../firebase/firebase-client.js";
import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const AUDIT_LOGS_COLLECTION = "auditLogs";

export const AUDIT_TARGET_TYPES = ["case", "faq", "pricingCard", "siteSettings", "seed", "inquiry"];
export const AUDIT_TARGET_LABELS = {
  case: "작업사례",
  faq: "FAQ",
  pricingCard: "가격 카드",
  siteSettings: "사이트 설정",
  seed: "초기 시딩",
  inquiry: "문의"
};

export const AUDIT_ACTIONS = ["create", "update", "delete", "hide", "reorder", "seed"];
export const AUDIT_ACTION_LABELS = {
  create: "등록",
  update: "수정",
  delete: "삭제",
  hide: "숨김",
  reorder: "순서변경",
  seed: "초기 시딩"
};

export const AUDIT_LOG_FETCH_LIMIT = 200;
export const AUDIT_SUMMARY_MAX_LENGTH = 500;

function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function truncateText(value, maxLength) {
  const text = toTrimmedString(value);
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength);
}

/**
 * 감사 로그 조회 권한 (viewer 이상 — firestore.rules isViewer() 와 동일)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canViewAuditLogs(adminUser) {
  return Boolean(adminUser)
    && (adminUser.role === "owner" || adminUser.role === "editor" || adminUser.role === "viewer");
}

/**
 * 감사 로그 기록 권한 (editor 이상 — firestore.rules isEditor() 와 동일)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canWriteAuditLogs(adminUser) {
  return Boolean(adminUser) && (adminUser.role === "owner" || adminUser.role === "editor");
}

export function isValidAuditTargetType(targetType) {
  return AUDIT_TARGET_TYPES.includes(targetType);
}

export function isValidAuditAction(action) {
  return AUDIT_ACTIONS.includes(action);
}

export function getAuditTargetLabel(targetType) {
  return AUDIT_TARGET_LABELS[targetType] || targetType || "-";
}

export function getAuditActionLabel(action) {
  return AUDIT_ACTION_LABELS[action] || action || "-";
}

/**
 * 감사 로그 입력값 검증 — 오류 메시지 배열 반환 (빈 배열이면 통과)
 * @param {Object} entry
 * @param {{ uid?: string, role?: string } | null} adminUser
 * @returns {string[]}
 */
export function validateAuditEntry(entry = {}, adminUser) {
  const errors = [];
  if (!canWriteAuditLogs(adminUser)) {
    errors.push("감사 로그 작성 권한이 없습니다.");
  }
  if (typeof (adminUser && adminUser.uid) !== "string" || !adminUser.uid) {
    errors.push("작성자 UID가 없습니다.");
  }
  if (!isValidAuditTargetType(entry.targetType)) {
    errors.push("감사 로그 대상 유형이 올바르지 않습니다.");
  }
  if (!isValidAuditAction(entry.action)) {
    errors.push("감사 로그 액션 값이 올바르지 않습니다.");
  }
  if (!toTrimmedString(entry.summary)) {
    errors.push("감사 로그 요약을 입력해 주세요.");
  }
  return errors;
}

/**
 * Firestore 저장용 정규화 페이로드 (firestore.rules validAuditLogPayload 와 동일 규칙)
 * @param {Object} entry
 * @param {{ uid: string, email?: string, role: string }} adminUser
 */
export function buildAuditPayload(entry = {}, adminUser = {}) {
  return {
    actorUid: typeof adminUser.uid === "string" ? adminUser.uid : "",
    actorEmail: typeof adminUser.email === "string" ? adminUser.email.trim() : "",
    actorRole: typeof adminUser.role === "string" ? adminUser.role : "",
    targetType: entry.targetType,
    targetId: truncateText(entry.targetId, 200),
    targetLabel: truncateText(entry.targetLabel, 200),
    action: entry.action,
    summary: truncateText(entry.summary, AUDIT_SUMMARY_MAX_LENGTH),
    createdAt: serverTimestamp()
  };
}

/**
 * 감사 로그 1건 기록 (best-effort · 절대 throw 하지 않음)
 * - 권한 없음(viewer 등) · 잘못된 입력 · 네트워크 실패 모두 null 반환
 * @param {Object} entry
 * @param {{ uid: string, email?: string, role: string }} adminUser
 * @returns {Promise<string|null>} 생성된 로그 문서 ID (실패 시 null)
 */
export async function recordAuditLog(entry, adminUser) {
  try {
    const errors = validateAuditEntry(entry, adminUser);
    if (errors.length > 0) {
      console.warn("[audit-service] 감사 로그 기록 건너뜀:", errors.join(" "));
      return null;
    }
    const docRef = await addDoc(
      collection(db, AUDIT_LOGS_COLLECTION),
      buildAuditPayload(entry, adminUser)
    );
    return docRef && docRef.id ? docRef.id : null;
  } catch (err) {
    // best-effort: 감사 로그 실패는 본 저장에 영향을 주지 않는다.
    console.warn("[audit-service] 감사 로그 기록 실패(무시):", err && err.message ? err.message : err);
    return null;
  }
}

/**
 * Timestamp | Date | number | ISO 문자열 → epoch ms
 */
export function auditTimeMillis(value) {
  if (!value) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value.toMillis === "function") {
    try {
      return value.toMillis();
    } catch (err) {
      // 아래 폴백 계속
    }
  }
  if (typeof value.toDate === "function") {
    try {
      return value.toDate().getTime();
    } catch (err) {
      // 아래 폴백 계속
    }
  }
  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof value === "string") {
    const t = Date.parse(value);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof value.seconds === "number") {
    return value.seconds * 1000;
  }
  return 0;
}

/**
 * 최신순 비교자 (createdAt 내림차순 → id 내림차순)
 */
export function compareAuditOrder(a, b) {
  const diff = auditTimeMillis(b && b.createdAt) - auditTimeMillis(a && a.createdAt);
  if (diff !== 0) return diff;
  return String((b && b.id) || "").localeCompare(String((a && a.id) || ""));
}

/**
 * 대상 유형 / 액션 필터 (순수 함수 · "all" 이면 통과)
 * @param {Array<Object>} logs
 * @param {{ targetType?: string, action?: string }} filters
 * @returns {Array<Object>}
 */
export function filterAuditLogs(logs, filters = {}) {
  const list = Array.isArray(logs) ? logs : [];
  const targetType = toTrimmedString(filters.targetType) || "all";
  const action = toTrimmedString(filters.action) || "all";
  return list.filter((log) => {
    if (!log) return false;
    if (targetType !== "all" && log.targetType !== targetType) return false;
    if (action !== "all" && log.action !== action) return false;
    return true;
  });
}

/**
 * 감사 로그 목록 조회 (최신순 · 대상유형/액션 필터)
 * - 1차: orderBy(createdAt desc) + limit(maxItems)
 * - 실패(인덱스/네트워크 등) 시 전체 조회 후 클라이언트 정렬 폴백
 * - 필터는 조회 결과(최신 maxItems건)에 클라이언트에서 적용한다.
 * @param {{ targetType?: string, action?: string, maxItems?: number }} options
 * @returns {Promise<Array<Object>>}
 */
export async function listAuditLogs(options = {}) {
  const requested = Number(options.maxItems);
  const maxItems = Number.isFinite(requested) && requested > 0
    ? Math.trunc(requested)
    : AUDIT_LOG_FETCH_LIMIT;

  const logsRef = collection(db, AUDIT_LOGS_COLLECTION);
  let items = [];

  try {
    const q = query(logsRef, orderBy("createdAt", "desc"), limit(maxItems));
    const snap = await getDocs(q);
    items = snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  } catch (err) {
    console.warn("[audit-service] 정렬 쿼리 실패 — 클라이언트 정렬 폴백:", err && err.message ? err.message : err);
    const snap = await getDocs(logsRef);
    items = snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  }

  const sorted = items.slice().sort(compareAuditOrder).slice(0, maxItems);
  return filterAuditLogs(sorted, options);
}

/**
 * 최근 활동 로그 N건 (대시보드 현황 요약 카드용)
 * @param {number} maxItems
 * @returns {Promise<Array<Object>>}
 */
export async function getRecentAuditLogs(maxItems = 5) {
  return listAuditLogs({ maxItems });
}

/**
 * 감사 로그 시각 표기 (YYYY-MM-DD HH:mm, 로컬 시간 기준)
 */
export function formatAuditTimestamp(value) {
  const ms = auditTimeMillis(value);
  if (!ms) return "-";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "-";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
