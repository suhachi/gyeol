import { db } from "../firebase/firebase-client.js";
import {
  collection,
  addDoc,
  doc,
  setDoc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { recordAuditLog } from "./audit-service.js";

const CASES_COLLECTION = "cases";

/**
 * Service Types Mapping
 */
export const SERVICE_TYPE_MAP = {
  "move-in": "입주·이사청소",
  "post-renovation": "준공·인테리어 후 청소",
  "office": "사무실 대청소",
  "store": "상가·매장 청소",
  "cafe-restaurant": "카페·음식점 청소",
  "floor-care": "바닥 세척·왁스·박리",
  "hood": "후드·주방청소",
  "exterior-window": "외창·유리청소",
  "screen-net": "방충망 교체",
  "high-contamination": "고오염·특수현장"
};

/**
 * 현장 사진 슬롯 정의 (Phase F4)
 * - category: Firebase Storage 경로 구분자 (cases/{caseId}/{category}/{fileName})
 * - field: Firestore cases 문서 필드명
 * - multiple: false 면 단일 객체(coverImage), true 면 배열(이미지 목록)
 */
export const MEDIA_SLOTS = [
  { category: "cover", field: "coverImage", multiple: false, label: "대표 이미지 (커버)", shortLabel: "커버" },
  { category: "before", field: "beforeImages", multiple: true, label: "작업 전 (Before)", shortLabel: "Before" },
  { category: "after", field: "afterImages", multiple: true, label: "작업 후 (After)", shortLabel: "After" },
  { category: "gallery", field: "galleryImages", multiple: true, label: "추가 현장 사진 (갤러리)", shortLabel: "갤러리" }
];

/**
 * 새 작업사례 문서 ID 미리 생성 (Storage 경로와 Firestore 문서 ID 일치용)
 * - 신규 등록 폼에서 사진을 먼저 업로드한 뒤 같은 ID로 문서를 생성하기 위해 사용
 * @returns {string}
 */
export function generateCaseId() {
  return doc(collection(db, CASES_COLLECTION)).id;
}

/**
 * 공개 승인(publicApproved) 변경 권한 확인 (Phase F5)
 * - publicApproved 는 owner(최고관리자)만 변경할 수 있다.
 * - editor / viewer 는 읽기 전용이며, 서버(firestore.rules)에서도 동일하게 차단된다.
 * @param {Object} adminUser
 * @returns {boolean}
 */
export function canChangePublicApproval(adminUser) {
  return Boolean(adminUser) && adminUser.role === "owner";
}

/**
 * 이미지 메타데이터 정규화: { url, path, alt, caption }
 * @param {any} item
 * @returns {{url:string,path:string,alt:string,caption:string}|null}
 */
export function normalizeImageItem(item) {
  if (!item || typeof item !== "object") return null;
  const url = typeof item.url === "string" ? item.url.trim() : "";
  const path = typeof item.path === "string" ? item.path.trim() : "";
  if (!url || !path) return null;
  return {
    url,
    path,
    alt: typeof item.alt === "string" ? item.alt.trim() : "",
    caption: typeof item.caption === "string" ? item.caption.trim() : ""
  };
}

/**
 * 이미지 배열 정규화
 * @param {any} list
 * @returns {Array<{url:string,path:string,alt:string,caption:string}>}
 */
export function normalizeImageList(list) {
  if (!Array.isArray(list)) return [];
  return list.map(normalizeImageItem).filter(Boolean);
}

/**
 * 이미지 등록 여부에 따른 imageStatus 계산
 * - 이미지가 1장 이상이면 "ready", 없으면 "deferred"
 * @param {{coverImage?:any,beforeImages?:any[],afterImages?:any[],galleryImages?:any[]}} images
 * @returns {"ready"|"deferred"}
 */
export function deriveImageStatus(images = {}) {
  const coverImage = normalizeImageItem(images.coverImage);
  const beforeImages = normalizeImageList(images.beforeImages);
  const afterImages = normalizeImageList(images.afterImages);
  const galleryImages = normalizeImageList(images.galleryImages);
  const count = (coverImage ? 1 : 0) + beforeImages.length + afterImages.length + galleryImages.length;
  return count > 0 ? "ready" : "deferred";
}

/**
 * cases 문서에 저장할 이미지 필드 일괄 구성
 * @param {any} caseData
 */
function buildImagePayload(caseData = {}) {
  const coverImage = normalizeImageItem(caseData.coverImage);
  const beforeImages = normalizeImageList(caseData.beforeImages);
  const afterImages = normalizeImageList(caseData.afterImages);
  const galleryImages = normalizeImageList(caseData.galleryImages);
  const imageStatus = deriveImageStatus({ coverImage, beforeImages, afterImages, galleryImages });
  return { imageStatus, coverImage, beforeImages, afterImages, galleryImages };
}

/**
 * caseData 에 이미지 관련 필드가 포함되어 있는지 확인
 * @param {any} caseData
 */
function hasImageFields(caseData = {}) {
  return (
    caseData.coverImage !== undefined ||
    caseData.beforeImages !== undefined ||
    caseData.afterImages !== undefined ||
    caseData.galleryImages !== undefined ||
    caseData.imageStatus !== undefined
  );
}

/**
 * Slug Format Validation
 * Allowed: lowercase alphabet, numbers, hyphens only
 */
export function isValidSlug(slug) {
  if (!slug || typeof slug !== "string") return false;
  return /^[a-z0-9-]+$/.test(slug);
}

/**
 * Check if a slug already exists
 * @param {string} slug 
 * @param {string|null} excludeCaseId 
 * @returns {Promise<boolean>}
 */
export async function checkSlugExists(slug, excludeCaseId = null) {
  const casesRef = collection(db, CASES_COLLECTION);
  const q = query(casesRef, where("slug", "==", slug));
  const snap = await getDocs(q);

  if (snap.empty) return false;

  if (excludeCaseId) {
    // If excludeCaseId is provided, check if the matching document is another document
    const duplicate = snap.docs.find(d => d.id !== excludeCaseId);
    return Boolean(duplicate);
  }

  return true;
}

/**
 * List all cases ordered by updatedAt descending
 * (Falls back to client-side sort if composite index is pending)
 * @returns {Promise<Array>}
 */
export async function listCases() {
  const casesRef = collection(db, CASES_COLLECTION);
  try {
    const q = query(casesRef, orderBy("updatedAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map(docSnap => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
  } catch (err) {
    console.warn("[cases-service] Fallback to client sorting:", err.message);
    const snap = await getDocs(casesRef);
    const list = snap.docs.map(docSnap => ({
      id: docSnap.id,
      ...docSnap.data()
    }));
    list.sort((a, b) => {
      const aTime = a.updatedAt?.toMillis?.() || 0;
      const bTime = b.updatedAt?.toMillis?.() || 0;
      return bTime - aTime;
    });
    return list;
  }
}

/**
 * Get single case by ID
 * @param {string} caseId 
 * @returns {Promise<Object|null>}
 */
export async function getCaseById(caseId) {
  if (!caseId) return null;
  const docRef = doc(db, CASES_COLLECTION, caseId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return {
    id: snap.id,
    ...snap.data()
  };
}

/**
 * Create a new case
 * @param {Object} caseData 
 * @param {Object} adminUser 
 * @returns {Promise<string>} Created doc ID
 */
export async function createCase(caseData, adminUser) {
  const casesRef = collection(db, CASES_COLLECTION);
  const imagePayload = buildImagePayload(caseData);

  const payload = {
    title: caseData.title.trim(),
    slug: caseData.slug.trim(),
    serviceType: caseData.serviceType,
    serviceLabel: SERVICE_TYPE_MAP[caseData.serviceType] || caseData.serviceType,
    region: caseData.region.trim(),
    district: caseData.district.trim(),
    summary: caseData.summary.trim(),
    content: caseData.content.trim(),

    workPoints: Array.isArray(caseData.workPoints) ? caseData.workPoints : [],
    scopeIncluded: Array.isArray(caseData.scopeIncluded) ? caseData.scopeIncluded : [],
    discussionItems: Array.isArray(caseData.discussionItems) ? caseData.discussionItems : [],
    inspectionPoints: Array.isArray(caseData.inspectionPoints) ? caseData.inspectionPoints : [],
    customerBenefit: Array.isArray(caseData.customerBenefit) ? caseData.customerBenefit : [],

    status: caseData.status || "draft",
    isFeatured: Boolean(caseData.isFeatured),
    sortOrder: Number(caseData.sortOrder) || 0,

    // Phase F4: 현장 사진 메타데이터 ({ url, path, alt, caption }) · imageStatus(ready/deferred)
    imageStatus: imagePayload.imageStatus,
    coverImage: imagePayload.coverImage,
    beforeImages: imagePayload.beforeImages,
    afterImages: imagePayload.afterImages,
    galleryImages: imagePayload.galleryImages,

    // Phase F5: 공개 승인 이중 게이트 — owner 만 true 설정 가능, editor 는 항상 false 로 생성
    publicApproved: canChangePublicApproval(adminUser) && caseData.publicApproved === true,

    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    publishedAt: caseData.status === "published" ? serverTimestamp() : null,
    createdBy: adminUser.uid,
    updatedBy: adminUser.uid
  };

  // 폼에서 미리 생성한 문서 ID가 있으면 그 ID로 생성 (Storage 경로 cases/{caseId}/... 와 일치)
  const explicitCaseId = typeof caseData.caseId === "string" ? caseData.caseId.trim() : "";
  let newCaseId;
  if (explicitCaseId) {
    await setDoc(doc(db, CASES_COLLECTION, explicitCaseId), payload);
    newCaseId = explicitCaseId;
  } else {
    const docRef = await addDoc(casesRef, payload);
    newCaseId = docRef.id;
  }

  // Phase F7: 감사 로그 (best-effort — 실패해도 본 저장에 영향 없음)
  await recordAuditLog({
    targetType: "case",
    targetId: newCaseId,
    targetLabel: payload.title,
    action: "create",
    summary: `작업사례 '${payload.title}' 등록 (상태: ${payload.status})`
  }, adminUser);

  return newCaseId;
}

/**
 * Update an existing case
 * @param {string} caseId 
 * @param {Object} caseData 
 * @param {Object} adminUser 
 * @returns {Promise<void>}
 */
export async function updateCase(caseId, caseData, adminUser) {
  const docRef = doc(db, CASES_COLLECTION, caseId);

  const payload = {
    title: caseData.title.trim(),
    slug: caseData.slug.trim(),
    serviceType: caseData.serviceType,
    serviceLabel: SERVICE_TYPE_MAP[caseData.serviceType] || caseData.serviceType,
    region: caseData.region.trim(),
    district: caseData.district.trim(),
    summary: caseData.summary.trim(),
    content: caseData.content.trim(),

    workPoints: Array.isArray(caseData.workPoints) ? caseData.workPoints : [],
    scopeIncluded: Array.isArray(caseData.scopeIncluded) ? caseData.scopeIncluded : [],
    discussionItems: Array.isArray(caseData.discussionItems) ? caseData.discussionItems : [],
    inspectionPoints: Array.isArray(caseData.inspectionPoints) ? caseData.inspectionPoints : [],
    customerBenefit: Array.isArray(caseData.customerBenefit) ? caseData.customerBenefit : [],

    status: caseData.status || "draft",
    isFeatured: Boolean(caseData.isFeatured),
    sortOrder: Number(caseData.sortOrder) || 0,

    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  };

  // Phase F4: 이미지 필드가 전달된 경우에만 갱신 (기존 호출 호환 유지)
  if (hasImageFields(caseData)) {
    const imagePayload = buildImagePayload(caseData);
    payload.imageStatus = imagePayload.imageStatus;
    payload.coverImage = imagePayload.coverImage;
    payload.beforeImages = imagePayload.beforeImages;
    payload.afterImages = imagePayload.afterImages;
    payload.galleryImages = imagePayload.galleryImages;
  }

  // Phase F5: 공개 승인 변경은 owner 가 boolean 을 명시적으로 전달한 경우에만 반영
  // (editor 가 저장해도 publicApproved 는 payload 에 포함되지 않아 기존 값이 보존된다)
  if (canChangePublicApproval(adminUser) && typeof caseData.publicApproved === "boolean") {
    payload.publicApproved = caseData.publicApproved;
  }

  // If status becomes published and previously had no publishedAt, set it
  if (caseData.status === "published" && !caseData.publishedAt) {
    payload.publishedAt = serverTimestamp();
  }

  await updateDoc(docRef, payload);

  // Phase F7: 감사 로그 (best-effort)
  await recordAuditLog({
    targetType: "case",
    targetId: caseId,
    targetLabel: payload.title,
    action: "update",
    summary: `작업사례 '${payload.title}' 수정 (상태: ${payload.status})`
  }, adminUser);
}

/**
 * 공개 승인(publicApproved) 토글 — owner 전용 (Phase F5)
 * @param {string} caseId
 * @param {boolean} approved
 * @param {Object} adminUser
 * @returns {Promise<void>}
 */
export async function setPublicApproval(caseId, approved, adminUser) {
  if (!canChangePublicApproval(adminUser)) {
    throw new Error("공개 승인은 owner(최고관리자)만 변경할 수 있습니다.");
  }
  const docRef = doc(db, CASES_COLLECTION, caseId);
  await updateDoc(docRef, {
    publicApproved: approved === true,
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  });

  // Phase F7: 감사 로그 (best-effort)
  await recordAuditLog({
    targetType: "case",
    targetId: caseId,
    targetLabel: caseId,
    action: "update",
    summary: `작업사례 공개 승인 ${approved === true ? "설정" : "해제"}`
  }, adminUser);
}

/**
 * Hide case (status: "hidden")
 * @param {string} caseId 
 * @param {Object} adminUser 
 * @returns {Promise<void>}
 */
export async function hideCase(caseId, adminUser) {
  const docRef = doc(db, CASES_COLLECTION, caseId);
  await updateDoc(docRef, {
    status: "hidden",
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  });

  // Phase F7: 감사 로그 (best-effort)
  await recordAuditLog({
    targetType: "case",
    targetId: caseId,
    targetLabel: caseId,
    action: "hide",
    summary: "작업사례 숨김 처리"
  }, adminUser);
}

/**
 * 작업사례에서 이미지 1장 연결 해제 (미디어 관리 화면 정리용, Phase F4)
 * - Firestore 문서의 이미지 필드와 imageStatus 갱신
 * - Storage 객체 삭제는 호출 측(media-manager)에서 deleteStorageObject 로 별도 수행
 * @param {string} caseId
 * @param {"cover"|"before"|"after"|"gallery"} category
 * @param {string} imagePath
 * @param {Object} adminUser
 * @returns {Promise<{ removed: boolean, imageStatus: string }>}
 */
export async function removeImageFromCase(caseId, category, imagePath, adminUser) {
  const existing = await getCaseById(caseId);
  if (!existing) {
    throw new Error("작업사례를 찾을 수 없습니다.");
  }

  const slot = MEDIA_SLOTS.find((s) => s.category === category);
  if (!slot) {
    throw new Error("알 수 없는 사진 구분입니다: " + category);
  }

  const next = {
    coverImage: normalizeImageItem(existing.coverImage),
    beforeImages: normalizeImageList(existing.beforeImages),
    afterImages: normalizeImageList(existing.afterImages),
    galleryImages: normalizeImageList(existing.galleryImages)
  };

  let removed = false;
  if (slot.multiple) {
    const currentList = next[slot.field] || [];
    const filtered = currentList.filter((img) => img.path !== imagePath);
    removed = filtered.length !== currentList.length;
    next[slot.field] = filtered;
  } else if (next[slot.field] && next[slot.field].path === imagePath) {
    next[slot.field] = null;
    removed = true;
  }

  const imageStatus = deriveImageStatus(next);
  if (!removed) {
    return { removed: false, imageStatus };
  }

  await updateDoc(doc(db, CASES_COLLECTION, caseId), {
    coverImage: next.coverImage,
    beforeImages: next.beforeImages,
    afterImages: next.afterImages,
    galleryImages: next.galleryImages,
    imageStatus,
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  });

  return { removed: true, imageStatus };
}
