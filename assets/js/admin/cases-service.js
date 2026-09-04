import { db } from "../firebase/firebase-client.js";
import {
  collection,
  addDoc,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  query,
  where,
  orderBy,
  serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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

    // Image fields deferred to F4
    imageStatus: "deferred",
    coverImage: null,
    beforeImages: [],
    afterImages: [],
    galleryImages: [],

    // Public front integration deferred to F5
    publicApproved: false,

    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    publishedAt: caseData.status === "published" ? serverTimestamp() : null,
    createdBy: adminUser.uid,
    updatedBy: adminUser.uid
  };

  const docRef = await addDoc(casesRef, payload);
  return docRef.id;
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

  // If status becomes published and previously had no publishedAt, set it
  if (caseData.status === "published" && !caseData.publishedAt) {
    payload.publishedAt = serverTimestamp();
  }

  await updateDoc(docRef, payload);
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
}
