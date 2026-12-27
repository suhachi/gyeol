/**
 * 대시보드 운영 현황 서비스 (Phase F7 · #view-overview)
 * ---------------------------------------------------------------------------
 * - 실제 Firestore 컬렉션 카운트를 집계한다.
 *     · cases        — 전체 수 / 공개(published) 수 / 공개 승인(published + publicApproved) 수
 *     · faqs         — 전체 수 / 공개(published) 수
 *     · pricingCards — 전체 수 / 공개(published) 수
 *     · inquiries    — 전체 수 / 미확인(신규 new) 수
 *     · auditLogs    — 최근 활동 로그(최신순)
 * - 조회 권한: 관리자(viewer 이상). 각 항목은 독립적으로 실패를 격리해
 *   한 컬렉션이 실패해도 나머지 카운트는 정상 표시한다.
 */

import { db } from "../firebase/firebase-client.js";
import {
  collection,
  getDocs
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { listAuditLogs } from "./audit-service.js";

export const OVERVIEW_COLLECTIONS = {
  cases: "cases",
  faqs: "faqs",
  pricingCards: "pricingCards",
  inquiries: "inquiries"
};

export const OVERVIEW_RECENT_LOG_COUNT = 5;
export const OVERVIEW_AUDIT_FETCH_LIMIT = 200;

/**
 * 작업사례 문서 목록 집계
 * - approved: 공개 페이지 노출 조건(status == "published" AND publicApproved == true)
 * @param {Array<Object>} docs
 */
export function summarizeCaseDocs(docs) {
  const list = Array.isArray(docs) ? docs : [];
  return {
    total: list.length,
    published: list.filter((item) => item && item.status === "published").length,
    approved: list.filter((item) => item && item.status === "published" && item.publicApproved === true).length
  };
}

/**
 * FAQ / 가격 카드 문서 목록 집계
 * @param {Array<Object>} docs
 */
export function summarizeContentDocs(docs) {
  const list = Array.isArray(docs) ? docs : [];
  return {
    total: list.length,
    published: list.filter((item) => item && item.status === "published").length
  };
}

/**
 * 온라인 문의 문서 목록 집계 (Phase F8)
 * - new: 아직 확인하지 않은 신규 문의 수 (대시보드 '미확인 문의' 카드)
 * @param {Array<Object>} docs
 */
export function summarizeInquiryDocs(docs) {
  const list = Array.isArray(docs) ? docs : [];
  return {
    total: list.length,
    new: list.filter((item) => item && item.status === "new").length,
    contacted: list.filter((item) => item && item.status === "contacted").length,
    quoted: list.filter((item) => item && item.status === "quoted").length,
    closed: list.filter((item) => item && item.status === "closed").length
  };
}

async function fetchCollectionDocs(collectionName) {
  const snap = await getDocs(collection(db, collectionName));
  const docs = snap && Array.isArray(snap.docs) ? snap.docs : [];
  return docs.map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }));
}

/**
 * 대시보드 운영 현황 통계 조회 (실패 항목은 errors 배열에 기록)
 * @returns {Promise<{ cases: Object, faqs: Object, pricingCards: Object, inquiries: Object, recentLogs: Array<Object>, auditTotal: number, errors: string[], fetchedAt: number }>}
 */
export async function fetchOverviewStats() {
  const errors = [];
  let cases = { total: 0, published: 0, approved: 0 };
  let faqs = { total: 0, published: 0 };
  let pricingCards = { total: 0, published: 0 };
  let inquiries = { total: 0, new: 0, contacted: 0, quoted: 0, closed: 0 };
  let recentLogs = [];
  let auditTotal = 0;

  const results = await Promise.allSettled([
    fetchCollectionDocs(OVERVIEW_COLLECTIONS.cases),
    fetchCollectionDocs(OVERVIEW_COLLECTIONS.faqs),
    fetchCollectionDocs(OVERVIEW_COLLECTIONS.pricingCards),
    fetchCollectionDocs(OVERVIEW_COLLECTIONS.inquiries),
    listAuditLogs({ maxItems: OVERVIEW_AUDIT_FETCH_LIMIT })
  ]);

  if (results[0].status === "fulfilled") {
    cases = summarizeCaseDocs(results[0].value);
  } else {
    errors.push("작업사례 현황을 불러오지 못했습니다.");
  }

  if (results[1].status === "fulfilled") {
    faqs = summarizeContentDocs(results[1].value);
  } else {
    errors.push("FAQ 현황을 불러오지 못했습니다.");
  }

  if (results[2].status === "fulfilled") {
    pricingCards = summarizeContentDocs(results[2].value);
  } else {
    errors.push("가격 카드 현황을 불러오지 못했습니다.");
  }

  if (results[3].status === "fulfilled") {
    inquiries = summarizeInquiryDocs(results[3].value);
  } else {
    errors.push("문의 현황을 불러오지 못했습니다.");
  }

  if (results[4].status === "fulfilled") {
    const logs = Array.isArray(results[4].value) ? results[4].value : [];
    auditTotal = logs.length;
    recentLogs = logs.slice(0, OVERVIEW_RECENT_LOG_COUNT);
  } else {
    errors.push("최근 활동 로그를 불러오지 못했습니다.");
  }

  return {
    cases,
    faqs,
    pricingCards,
    inquiries,
    recentLogs,
    auditTotal,
    errors,
    fetchedAt: Date.now()
  };
}
