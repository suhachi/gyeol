/**
 * 가격 카드 CMS 서비스 레이어 (Phase F6 · FN-FUT-F6-02)
 * ---------------------------------------------------------------------------
 * - Firestore `pricingCards` 컬렉션 CRUD
 * - 권한: owner(최고관리자) 전용 — 목록 조회·생성·수정·삭제·순서 변경 모두 owner 검증
 *   (firestore.rules 에서도 create/update/delete 는 isOwner() 전용)
 * - 필수 필드: group, title, priceText, basicScope, extraScope, sortOrder, status(draft|published|hidden)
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

export const PRICING_COLLECTION = "pricingCards";
export const PRICING_STATUSES = ["draft", "published", "hidden"];
export const PRICING_STATUS_LABELS = {
  draft: "임시저장",
  published: "공개",
  hidden: "숨김"
};
export const PRICING_GROUP_SUGGESTIONS = ["주거공간", "공사·상업공간"];

/**
 * 가격 카드 관리 권한 (owner 전용)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canManagePricing(adminUser) {
  return Boolean(adminUser) && adminUser.role === "owner";
}

function assertOwner(adminUser) {
  if (!canManagePricing(adminUser)) {
    throw new Error("가격 카드 관리는 owner(최고관리자) 전용입니다.");
  }
}

export function isValidPricingStatus(status) {
  return PRICING_STATUSES.includes(status);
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
 * @param {Object} cardData
 * @returns {string[]}
 */
export function validatePricingInput(cardData = {}) {
  const errors = [];
  if (!toTrimmedString(cardData.group)) errors.push("그룹을 입력해 주세요.");
  if (!toTrimmedString(cardData.title)) errors.push("제목을 입력해 주세요.");
  if (!toTrimmedString(cardData.priceText)) errors.push("가격 표기를 입력해 주세요.");
  if (cardData.basicScope !== undefined && cardData.basicScope !== null && typeof cardData.basicScope !== "string") {
    errors.push("기본 범위는 문자열이어야 합니다.");
  }
  if (cardData.extraScope !== undefined && cardData.extraScope !== null && typeof cardData.extraScope !== "string") {
    errors.push("별도 협의는 문자열이어야 합니다.");
  }
  if (!isValidPricingStatus(cardData.status)) errors.push("상태 값이 올바르지 않습니다.");
  if (cardData.sortOrder !== undefined && cardData.sortOrder !== "" && cardData.sortOrder !== null) {
    const num = Number(cardData.sortOrder);
    if (!Number.isFinite(num)) errors.push("정렬 순서는 숫자여야 합니다.");
  }
  return errors;
}

/**
 * Firestore 저장용 정규화 페이로드 (메타 필드 제외)
 * @param {Object} cardData
 */
export function buildPricingPayload(cardData = {}) {
  return {
    group: toTrimmedString(cardData.group),
    title: toTrimmedString(cardData.title),
    priceText: toTrimmedString(cardData.priceText),
    basicScope: typeof cardData.basicScope === "string" ? cardData.basicScope.trim() : "",
    extraScope: typeof cardData.extraScope === "string" ? cardData.extraScope.trim() : "",
    sortOrder: normalizeSortOrder(cardData.sortOrder),
    status: isValidPricingStatus(cardData.status) ? cardData.status : "draft"
  };
}

/**
 * 가격 카드 정렬 비교자: sortOrder 오름차순 → id 오름차순
 */
export function comparePricingOrder(a, b) {
  const aOrder = normalizeSortOrder(a?.sortOrder);
  const bOrder = normalizeSortOrder(b?.sortOrder);
  if (aOrder !== bOrder) return aOrder - bOrder;
  return String(a?.id || "").localeCompare(String(b?.id || ""));
}

/**
 * 목록 조회 (owner 전용, sortOrder 오름차순, 실패 시 클라이언트 정렬 폴백)
 * @param {{ uid: string, role: string }} adminUser
 * @returns {Promise<Array<Object>>}
 */
export async function listPricingCards(adminUser) {
  assertOwner(adminUser);
  const cardsRef = collection(db, PRICING_COLLECTION);
  try {
    const q = query(cardsRef, orderBy("sortOrder", "asc"));
    const snap = await getDocs(q);
    return snap.docs
      .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
      .sort(comparePricingOrder);
  } catch (err) {
    console.warn("[pricing-service] 정렬 쿼리 실패 — 클라이언트 정렬 폴백:", err && err.message ? err.message : err);
    const snap = await getDocs(cardsRef);
    return snap.docs
      .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
      .sort(comparePricingOrder);
  }
}

/**
 * 단건 조회 (owner 전용)
 * @param {string} cardId
 * @param {{ uid: string, role: string }} adminUser
 * @returns {Promise<Object|null>}
 */
export async function getPricingCardById(cardId, adminUser) {
  assertOwner(adminUser);
  if (!cardId) return null;
  const snap = await getDoc(doc(db, PRICING_COLLECTION, cardId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * 새 가격 카드 등록 (owner 전용)
 * @param {Object} cardData
 * @param {{ uid: string, role: string }} adminUser
 * @returns {Promise<string>} 생성된 문서 ID
 */
export async function createPricingCard(cardData, adminUser) {
  assertOwner(adminUser);
  const errors = validatePricingInput(cardData);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }
  const payload = {
    ...buildPricingPayload(cardData),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: adminUser.uid,
    updatedBy: adminUser.uid
  };
  const docRef = await addDoc(collection(db, PRICING_COLLECTION), payload);

  // Phase F7: 감사 로그 (best-effort — 실패해도 본 저장에 영향 없음)
  await recordAuditLog({
    targetType: "pricingCard",
    targetId: docRef.id,
    targetLabel: payload.title,
    action: "create",
    summary: `가격 카드 '${payload.title}' 등록 (그룹: ${payload.group}, 상태: ${payload.status})`
  }, adminUser);

  return docRef.id;
}

/**
 * 가격 카드 수정 (owner 전용)
 * @param {string} cardId
 * @param {Object} cardData
 * @param {{ uid: string, role: string }} adminUser
 */
export async function updatePricingCard(cardId, cardData, adminUser) {
  assertOwner(adminUser);
  if (!cardId) {
    throw new Error("수정할 가격 카드를 찾을 수 없습니다.");
  }
  const errors = validatePricingInput(cardData);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }
  await updateDoc(doc(db, PRICING_COLLECTION, cardId), {
    ...buildPricingPayload(cardData),
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  });

  // Phase F7: 감사 로그 (best-effort)
  const updatedPayload = buildPricingPayload(cardData);
  await recordAuditLog({
    targetType: "pricingCard",
    targetId: cardId,
    targetLabel: updatedPayload.title,
    action: "update",
    summary: `가격 카드 '${updatedPayload.title}' 수정 (그룹: ${updatedPayload.group}, 상태: ${updatedPayload.status})`
  }, adminUser);
}

/**
 * 가격 카드 상태만 변경 (owner 전용)
 * @param {string} cardId
 * @param {"draft"|"published"|"hidden"} status
 * @param {{ uid: string, role: string }} adminUser
 */
export async function setPricingCardStatus(cardId, status, adminUser) {
  assertOwner(adminUser);
  if (!isValidPricingStatus(status)) {
    throw new Error("상태 값이 올바르지 않습니다.");
  }
  await updateDoc(doc(db, PRICING_COLLECTION, cardId), {
    status,
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  });

  // Phase F7: 감사 로그 (best-effort)
  const statusLabel = PRICING_STATUS_LABELS[status] || status;
  await recordAuditLog({
    targetType: "pricingCard",
    targetId: cardId,
    targetLabel: cardId,
    action: status === "hidden" ? "hide" : "update",
    summary: status === "hidden" ? `가격 카드 숨김 처리 (${statusLabel})` : `가격 카드 상태 변경 → ${statusLabel}`
  }, adminUser);
}

/**
 * 가격 카드 물리 삭제 (owner 전용)
 * @param {string} cardId
 * @param {{ uid: string, role: string }} adminUser
 */
export async function deletePricingCard(cardId, adminUser) {
  assertOwner(adminUser);
  await deleteDoc(doc(db, PRICING_COLLECTION, cardId));

  // Phase F7: 감사 로그 (best-effort)
  await recordAuditLog({
    targetType: "pricingCard",
    targetId: cardId,
    targetLabel: cardId,
    action: "delete",
    summary: "가격 카드 삭제"
  }, adminUser);
}

/**
 * 순서 이동 계획 계산 (순수 함수) — FAQs 의 computeReorderPlan 과 동일 규칙
 * @param {Array<Object>} sortedItems
 * @param {string} itemId
 * @param {"up"|"down"} direction
 * @returns {Array<{ id: string, sortOrder: number }>}
 */
export function computePricingReorderPlan(sortedItems, itemId, direction) {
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

  const reindexed = list.map((item, i) => ({ id: item.id, sortOrder: i }));
  const tmp = reindexed[index].sortOrder;
  reindexed[index].sortOrder = reindexed[swapIndex].sortOrder;
  reindexed[swapIndex].sortOrder = tmp;

  return reindexed.filter((entry, i) => normalizeSortOrder(list[i].sortOrder) !== entry.sortOrder);
}

/**
 * 순서 변경 계획을 Firestore 에 일괄 반영 (owner 전용)
 * @param {Array<{ id: string, sortOrder: number }>} changes
 * @param {{ uid: string, role: string }} adminUser
 * @returns {Promise<number>}
 */
export async function applyPricingSortOrders(changes, adminUser) {
  assertOwner(adminUser);
  const list = Array.isArray(changes) ? changes : [];
  for (const change of list) {
    if (!change || !change.id) continue;
    await updateDoc(doc(db, PRICING_COLLECTION, change.id), {
      sortOrder: normalizeSortOrder(change.sortOrder),
      updatedAt: serverTimestamp(),
      updatedBy: adminUser.uid
    });
  }

  // Phase F7: 감사 로그 — 순서 변경 묶음당 1건 (best-effort)
  if (list.length > 0) {
    await recordAuditLog({
      targetType: "pricingCard",
      targetId: "pricing-sort-order",
      targetLabel: "가격 카드 정렬 순서",
      action: "reorder",
      summary: `가격 카드 정렬 순서 변경 (${list.length}건)`
    }, adminUser);
  }

  return list.length;
}
