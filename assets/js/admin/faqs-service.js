/**
 * FAQ CMS 서비스 레이어 (Phase F6 · FN-FUT-F6-01)
 * ---------------------------------------------------------------------------
 * - Firestore `faqs` 컬렉션 CRUD
 * - 권한: 조회/생성/수정 = editor 이상, 물리 삭제 = owner 전용
 * - 필수 필드: question, answer, category, sortOrder, status(draft|published|hidden)
 * - 서버(firestore.rules)와 동일한 검증을 클라이언트에서도 선행한다.
 */

import { db } from "../firebase/firebase-client.js";
import {
  collection,
  addDoc,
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

export const FAQS_COLLECTION = "faqs";
export const FAQ_STATUSES = ["draft", "published", "hidden"];
export const FAQ_STATUS_LABELS = {
  draft: "임시저장",
  published: "공개",
  hidden: "숨김"
};
export const FAQ_CATEGORY_SUGGESTIONS = ["견적 및 추가금", "작업 범위", "작업 및 검수"];

/**
 * FAQ 생성/수정 가능 여부 (editor 이상)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canManageFaqs(adminUser) {
  return Boolean(adminUser) && (adminUser.role === "owner" || adminUser.role === "editor");
}

/**
 * FAQ 물리 삭제 가능 여부 (owner 전용)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canDeleteFaqs(adminUser) {
  return Boolean(adminUser) && adminUser.role === "owner";
}

export function isValidFaqStatus(status) {
  return FAQ_STATUSES.includes(status);
}

function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeSortOrder(value) {
  if (value === "" || value === null || value === undefined) return 0;
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.trunc(num);
}

/**
 * 입력값 검증 — 오류 메시지 배열 반환 (빈 배열이면 통과)
 * @param {Object} faqData
 * @returns {string[]}
 */
export function validateFaqInput(faqData = {}) {
  const errors = [];
  if (!toTrimmedString(faqData.question)) errors.push("질문을 입력해 주세요.");
  if (!toTrimmedString(faqData.answer)) errors.push("답변을 입력해 주세요.");
  if (!toTrimmedString(faqData.category)) errors.push("카테고리를 입력해 주세요.");
  if (!isValidFaqStatus(faqData.status)) errors.push("상태 값이 올바르지 않습니다.");
  if (faqData.sortOrder !== undefined && faqData.sortOrder !== "" && faqData.sortOrder !== null) {
    const num = Number(faqData.sortOrder);
    if (!Number.isFinite(num)) errors.push("정렬 순서는 숫자여야 합니다.");
  }
  return errors;
}

/**
 * Firestore 저장용 정규화 페이로드 (메타 필드 제외)
 * @param {Object} faqData
 */
export function buildFaqPayload(faqData = {}) {
  return {
    question: toTrimmedString(faqData.question),
    answer: typeof faqData.answer === "string" ? faqData.answer.trim() : "",
    category: toTrimmedString(faqData.category),
    sortOrder: normalizeSortOrder(faqData.sortOrder),
    status: isValidFaqStatus(faqData.status) ? faqData.status : "draft"
  };
}

/**
 * FAQ 정렬 비교자: sortOrder 오름차순 → id 오름차순
 */
export function compareFaqOrder(a, b) {
  const aOrder = normalizeSortOrder(a?.sortOrder);
  const bOrder = normalizeSortOrder(b?.sortOrder);
  if (aOrder !== bOrder) return aOrder - bOrder;
  return String(a?.id || "").localeCompare(String(b?.id || ""));
}

/**
 * 목록 조회 (sortOrder 오름차순, 실패 시 클라이언트 정렬 폴백)
 * @returns {Promise<Array<Object>>}
 */
export async function listFaqs() {
  const faqsRef = collection(db, FAQS_COLLECTION);
  try {
    const q = query(faqsRef, orderBy("sortOrder", "asc"));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
      .sort(compareFaqOrder);
  } catch (err) {
    console.warn("[faqs-service] 정렬 쿼리 실패 — 클라이언트 정렬 폴백:", err && err.message ? err.message : err);
    const snap = await getDocs(faqsRef);
    return snap.docs
      .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
      .sort(compareFaqOrder);
  }
}

/**
 * 단건 조회
 * @param {string} faqId
 * @returns {Promise<Object|null>}
 */
export async function getFaqById(faqId) {
  if (!faqId) return null;
  const snap = await getDoc(doc(db, FAQS_COLLECTION, faqId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * 새 FAQ 등록 (editor 이상)
 * @param {Object} faqData
 * @param {{ uid: string, role: string }} adminUser
 * @returns {Promise<string>} 생성된 문서 ID
 */
export async function createFaq(faqData, adminUser) {
  if (!canManageFaqs(adminUser)) {
    throw new Error("FAQ 관리는 editor(작성자) 이상 권한이 필요합니다.");
  }
  const errors = validateFaqInput(faqData);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }
  const payload = {
    ...buildFaqPayload(faqData),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: adminUser.uid,
    updatedBy: adminUser.uid
  };
  const docRef = await addDoc(collection(db, FAQS_COLLECTION), payload);

  // Phase F7: 감사 로그 (best-effort — 실패해도 본 저장에 영향 없음)
  await recordAuditLog({
    targetType: "faq",
    targetId: docRef.id,
    targetLabel: payload.question,
    action: "create",
    summary: `FAQ '${payload.question}' 등록 (상태: ${payload.status})`
  }, adminUser);

  return docRef.id;
}

/**
 * FAQ 수정 (editor 이상)
 * @param {string} faqId
 * @param {Object} faqData
 * @param {{ uid: string, role: string }} adminUser
 */
export async function updateFaq(faqId, faqData, adminUser) {
  if (!canManageFaqs(adminUser)) {
    throw new Error("FAQ 관리는 editor(작성자) 이상 권한이 필요합니다.");
  }
  if (!faqId) {
    throw new Error("수정할 FAQ를 찾을 수 없습니다.");
  }
  const errors = validateFaqInput(faqData);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }
  await updateDoc(doc(db, FAQS_COLLECTION, faqId), {
    ...buildFaqPayload(faqData),
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  });

  // Phase F7: 감사 로그 (best-effort)
  const updatedPayload = buildFaqPayload(faqData);
  await recordAuditLog({
    targetType: "faq",
    targetId: faqId,
    targetLabel: updatedPayload.question,
    action: "update",
    summary: `FAQ '${updatedPayload.question}' 수정 (상태: ${updatedPayload.status})`
  }, adminUser);
}

/**
 * FAQ 상태만 변경 (숨김/공개 전환 등, editor 이상)
 * @param {string} faqId
 * @param {"draft"|"published"|"hidden"} status
 * @param {{ uid: string, role: string }} adminUser
 */
export async function setFaqStatus(faqId, status, adminUser) {
  if (!canManageFaqs(adminUser)) {
    throw new Error("FAQ 관리는 editor(작성자) 이상 권한이 필요합니다.");
  }
  if (!isValidFaqStatus(status)) {
    throw new Error("상태 값이 올바르지 않습니다.");
  }
  await updateDoc(doc(db, FAQS_COLLECTION, faqId), {
    status,
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  });

  // Phase F7: 감사 로그 (best-effort)
  const statusLabel = FAQ_STATUS_LABELS[status] || status;
  await recordAuditLog({
    targetType: "faq",
    targetId: faqId,
    targetLabel: faqId,
    action: status === "hidden" ? "hide" : "update",
    summary: status === "hidden" ? `FAQ 숨김 처리 (${statusLabel})` : `FAQ 상태 변경 → ${statusLabel}`
  }, adminUser);
}

/**
 * FAQ 물리 삭제 (owner 전용)
 * @param {string} faqId
 * @param {{ uid: string, role: string }} adminUser
 */
export async function deleteFaq(faqId, adminUser) {
  if (!canDeleteFaqs(adminUser)) {
    throw new Error("FAQ 삭제는 owner(최고관리자)만 할 수 있습니다.");
  }
  await deleteDoc(doc(db, FAQS_COLLECTION, faqId));

  // Phase F7: 감사 로그 (best-effort)
  await recordAuditLog({
    targetType: "faq",
    targetId: faqId,
    targetLabel: faqId,
    action: "delete",
    summary: "FAQ 삭제"
  }, adminUser);
}

/**
 * 순서 이동 계획 계산 (순수 함수)
 * - 정렬된 전체 목록에서 itemId 를 direction("up"|"down") 방향으로 한 칸 이동
 * - 이웃과 sortOrder 를 맞바꿈. 값이 같으면 전체에 0..n-1 을 재부여한 뒤 두 항목을 맞바꿈
 * - 실제로 값이 바뀌는 문서만 [{ id, sortOrder }] 로 반환
 * @param {Array<Object>} sortedItems
 * @param {string} itemId
 * @param {"up"|"down"} direction
 * @returns {Array<{ id: string, sortOrder: number }>}
 */
export function computeReorderPlan(sortedItems, itemId, direction) {
  const list = Array.isArray(sortedItems) ? sortedItems.slice() : [];
  const index = list.findIndex((item) => item && item.id === itemId);
  const delta = direction === "up" ? -1 : (direction === "down" ? 1 : 0);
  if (index < 0 || delta === 0) return [];
  const swapIndex = index + delta;
  if (swapIndex < 0 || swapIndex >= list.length) return [];

  const current = list[index];
  const neighbor = list[swapIndex];
  const currentOrder = normalizeSortOrder(current.sortOrder);
  const neighborOrder = normalizeSortOrder(neighbor.sortOrder);

  if (currentOrder !== neighborOrder) {
    return [
      { id: current.id, sortOrder: neighborOrder },
      { id: neighbor.id, sortOrder: currentOrder }
    ];
  }

  // sortOrder 가 같은 경우: 현재 목록 순서대로 0..n-1 재부여 후 두 항목을 맞바꿈
  const reindexed = list.map((item, i) => ({ id: item.id, sortOrder: i }));
  const tmp = reindexed[index].sortOrder;
  reindexed[index].sortOrder = reindexed[swapIndex].sortOrder;
  reindexed[swapIndex].sortOrder = tmp;

  return reindexed.filter((entry, i) => normalizeSortOrder(list[i].sortOrder) !== entry.sortOrder);
}

/**
 * 순서 변경 계획을 Firestore 에 일괄 반영 (editor 이상)
 * @param {Array<{ id: string, sortOrder: number }>} changes
 * @param {{ uid: string, role: string }} adminUser
 * @returns {Promise<number>} 갱신된 문서 수
 */
export async function applyFaqSortOrders(changes, adminUser) {
  if (!canManageFaqs(adminUser)) {
    throw new Error("FAQ 관리는 editor(작성자) 이상 권한이 필요합니다.");
  }
  const list = Array.isArray(changes) ? changes : [];
  for (const change of list) {
    if (!change || !change.id) continue;
    await updateDoc(doc(db, FAQS_COLLECTION, change.id), {
      sortOrder: normalizeSortOrder(change.sortOrder),
      updatedAt: serverTimestamp(),
      updatedBy: adminUser.uid
    });
  }

  // Phase F7: 감사 로그 — 순서 변경 묶음당 1건 (best-effort)
  if (list.length > 0) {
    await recordAuditLog({
      targetType: "faq",
      targetId: "faq-sort-order",
      targetLabel: "FAQ 정렬 순서",
      action: "reorder",
      summary: `FAQ 정렬 순서 변경 (${list.length}건)`
    }, adminUser);
  }

  return list.length;
}
