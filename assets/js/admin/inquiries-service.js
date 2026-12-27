/**
 * 온라인 문의 관리 서비스 레이어 (Phase F8 · FN-FUT-F8-01)
 * ---------------------------------------------------------------------------
 * - Firestore `inquiries` 컬렉션 조회·수정·삭제 (생성은 공개 /contact/ 의 contact-public.js 담당)
 * - 권한: 조회 = viewer 이상, 상태·메모 수정 = editor 이상, 물리 삭제 = owner 전용
 * - 수정 가능 필드: status(new|contacted|quoted|closed), adminMemo(0~2000자)
 *   고객이 접수한 원문(name·phone·region·serviceType·message·privacyAgreed·createdAt)은 불변
 * - 서버(firestore.rules)와 동일한 검증을 클라이언트에서도 선행한다.
 * - 상태 변경·삭제 시 recordAuditLog(best-effort, 절대 throw 하지 않음) 훅을 호출한다.
 */

import { db } from "../firebase/firebase-client.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { recordAuditLog } from "./audit-service.js";

export const INQUIRIES_COLLECTION = "inquiries";
export const INQUIRY_STATUSES = ["new", "contacted", "quoted", "closed"];
export const INQUIRY_STATUS_LABELS = {
  new: "신규",
  contacted: "연락완료",
  quoted: "견적발송",
  closed: "종결"
};
export const INQUIRY_MEMO_MAX_LENGTH = 2000;

/**
 * 문의 조회 가능 여부 (viewer 이상 — firestore.rules isViewer 와 동일)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canViewInquiries(adminUser) {
  return Boolean(adminUser)
    && (adminUser.role === "owner" || adminUser.role === "editor" || adminUser.role === "viewer");
}

/**
 * 문의 상태·메모 수정 가능 여부 (editor 이상 — firestore.rules isEditor 와 동일)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canManageInquiries(adminUser) {
  return Boolean(adminUser) && (adminUser.role === "owner" || adminUser.role === "editor");
}

/**
 * 문의 물리 삭제 가능 여부 (owner 전용 — firestore.rules isOwner 와 동일)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canDeleteInquiries(adminUser) {
  return Boolean(adminUser) && adminUser.role === "owner";
}

export function isValidInquiryStatus(status) {
  return INQUIRY_STATUSES.includes(status);
}

export function getInquiryStatusLabel(status) {
  return INQUIRY_STATUS_LABELS[status] || status || "-";
}

function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Timestamp | Date | number | ISO 문자열 → epoch ms
 */
export function inquiryTimeMillis(value) {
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
export function compareInquiryOrder(a, b) {
  const diff = inquiryTimeMillis(b && b.createdAt) - inquiryTimeMillis(a && a.createdAt);
  if (diff !== 0) return diff;
  return String((b && b.id) || "").localeCompare(String((a && a.id) || ""));
}

/**
 * 문의 상태별 건수 집계
 * @param {Array<Object>} items
 * @returns {{ total: number, new: number, contacted: number, quoted: number, closed: number }}
 */
export function countInquiriesByStatus(items) {
  const list = Array.isArray(items) ? items : [];
  const counts = { total: list.length, new: 0, contacted: 0, quoted: 0, closed: 0 };
  list.forEach((item) => {
    if (item && INQUIRY_STATUSES.includes(item.status)) {
      counts[item.status] += 1;
    }
  });
  return counts;
}

/**
 * 상태·검색어 필터 (순수 함수)
 * - status: "all" 이면 상태 무시
 * - search: 성함/상호·연락처(숫자만 비교)·지역/평수·서비스 유형·문의 내용·관리자 메모 부분 일치(대소문자 무시)
 * @param {Array<Object>} items
 * @param {{ status?: string, search?: string }} filters
 * @returns {Array<Object>}
 */
export function filterInquiries(items, filters = {}) {
  const list = Array.isArray(items) ? items : [];
  const status = toTrimmedString(filters.status) || "all";
  const rawQuery = toTrimmedString(filters.search).toLowerCase();
  const queryDigits = rawQuery.replace(/[^0-9]/g, "");

  return list.filter((item) => {
    if (!item) return false;
    if (status !== "all" && item.status !== status) return false;
    if (!rawQuery) return true;

    const fields = [
      item.name,
      item.phone,
      item.region,
      item.serviceType,
      item.message,
      item.adminMemo
    ].map((value) => (typeof value === "string" ? value.toLowerCase() : ""));

    if (fields.some((text) => text.includes(rawQuery))) return true;

    if (queryDigits.length >= 2) {
      const phoneDigits = typeof item.phone === "string" ? item.phone.replace(/[^0-9]/g, "") : "";
      if (phoneDigits.includes(queryDigits)) return true;
    }
    return false;
  });
}

/**
 * 수정 입력값 검증 — 오류 메시지 배열 반환 (빈 배열이면 통과)
 * @param {{ status?: string, adminMemo?: string }} update
 * @returns {string[]}
 */
export function validateInquiryUpdate(update = {}) {
  const errors = [];
  if (!isValidInquiryStatus(update.status)) {
    errors.push("문의 상태 값이 올바르지 않습니다.");
  }
  if (update.adminMemo !== undefined && update.adminMemo !== null && typeof update.adminMemo !== "string") {
    errors.push("관리자 메모는 문자로 입력해 주세요.");
  } else if (typeof update.adminMemo === "string" && update.adminMemo.trim().length > INQUIRY_MEMO_MAX_LENGTH) {
    errors.push(`관리자 메모는 ${INQUIRY_MEMO_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  return errors;
}

/**
 * Firestore 수정용 페이로드 (rules validInquiryUpdatePayload 와 동일 규칙)
 * @param {{ status: string, adminMemo?: string }} update
 * @param {{ uid: string, role: string }} adminUser
 */
export function buildInquiryUpdatePayload(update = {}, adminUser = {}) {
  return {
    status: update.status,
    adminMemo: typeof update.adminMemo === "string" ? update.adminMemo.trim() : "",
    updatedAt: serverTimestamp(),
    updatedBy: typeof adminUser.uid === "string" ? adminUser.uid : ""
  };
}

/**
 * 문의 전체 목록 조회 (최신순)
 * - 1차: orderBy(createdAt desc) — 단일 필드 인덱스(자동)
 * - 실패(네트워크/권한 등) 시 전체 조회 후 클라이언트 정렬 폴백
 * @returns {Promise<Array<Object>>}
 */
export async function listInquiries() {
  const inquiriesRef = collection(db, INQUIRIES_COLLECTION);
  let items = [];
  try {
    const q = query(inquiriesRef, orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    items = snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  } catch (err) {
    console.warn("[inquiries-service] 정렬 쿼리 실패 — 클라이언트 정렬 폴백:", err && err.message ? err.message : err);
    const snap = await getDocs(inquiriesRef);
    items = snap.docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
  }
  return items.slice().sort(compareInquiryOrder);
}

/**
 * 단건 조회
 * @param {string} inquiryId
 * @returns {Promise<Object|null>}
 */
export async function getInquiryById(inquiryId) {
  if (!inquiryId) return null;
  const snap = await getDoc(doc(db, INQUIRIES_COLLECTION, inquiryId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * 문의 상태·관리자 메모 저장 (editor 이상)
 * @param {string} inquiryId
 * @param {{ status: string, adminMemo?: string }} update
 * @param {{ uid: string, role: string, email?: string }} adminUser
 * @param {{ inquiryLabel?: string }} options
 */
export async function updateInquiry(inquiryId, update, adminUser, options = {}) {
  if (!canManageInquiries(adminUser)) {
    throw new Error("문의 관리는 editor(작성자) 이상 권한이 필요합니다.");
  }
  if (!inquiryId) {
    throw new Error("수정할 문의를 찾을 수 없습니다.");
  }
  const errors = validateInquiryUpdate(update);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }

  const payload = buildInquiryUpdatePayload(update, adminUser);
  await updateDoc(doc(db, INQUIRIES_COLLECTION, inquiryId), payload);

  // Phase F8: 감사 로그 (best-effort — 실패해도 본 저장에 영향 없음)
  const label = toTrimmedString(options.inquiryLabel) || inquiryId;
  await recordAuditLog({
    targetType: "inquiry",
    targetId: inquiryId,
    targetLabel: label,
    action: "update",
    summary: `문의 '${label}' 처리 저장 (상태: ${getInquiryStatusLabel(payload.status)})`
  }, adminUser);
}

/**
 * 문의 물리 삭제 (owner 전용)
 * @param {string} inquiryId
 * @param {{ uid: string, role: string, email?: string }} adminUser
 * @param {string} [inquiryLabel]
 */
export async function deleteInquiry(inquiryId, adminUser, inquiryLabel) {
  if (!canDeleteInquiries(adminUser)) {
    throw new Error("문의 삭제는 owner(최고관리자)만 할 수 있습니다.");
  }
  if (!inquiryId) {
    throw new Error("삭제할 문의를 찾을 수 없습니다.");
  }
  await deleteDoc(doc(db, INQUIRIES_COLLECTION, inquiryId));

  // Phase F8: 감사 로그 (best-effort)
  const label = toTrimmedString(inquiryLabel) || inquiryId;
  await recordAuditLog({
    targetType: "inquiry",
    targetId: inquiryId,
    targetLabel: label,
    action: "delete",
    summary: `문의 '${label}' 삭제`
  }, adminUser);
}
