/**
 * 초기 데이터 시딩 서비스 (Phase F7 · 운영 초기 시딩)
 * ---------------------------------------------------------------------------
 * - 기존 홈페이지의 정적 콘텐츠를 Firestore 로 옮기는 owner 전용 원클릭 도구
 *     · siteSettings/main        — 기본 사이트 전역 설정 1건
 *     · faqs                     — 정적 FAQ 7건 (/faq/ JSON-LD·화면과 동일 문구)
 *     · pricingCards             — 정적 가격 카드 7건 (/pricing/ 화면과 동일 문구)
 * - 모든 문서는 고정 문서 ID 로 생성하며, 이미 존재하는 문서는 절대 덮어쓰지 않고
 *   건너뛴다(skip · idempotent). 몇 번을 실행해도 안전하다.
 * - 실행 결과는 auditLogs 에 best-effort 감사 로그 1건으로 기록한다.
 */

import { db } from "../firebase/firebase-client.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { recordAuditLog } from "./audit-service.js";
import {
  SITE_SETTINGS_COLLECTION,
  SITE_SETTINGS_DOC_ID,
  DEFAULT_SITE_SETTINGS
} from "./settings-service.js";

export const SEED_COLLECTIONS = {
  siteSettings: SITE_SETTINGS_COLLECTION,
  faqs: "faqs",
  pricingCards: "pricingCards"
};

/** 정적 /faq/index.html JSON-LD 7문항과 동일한 초기 FAQ 데이터 */
export const SEED_FAQS = [
  {
    id: "seed-faq-estimate-change",
    data: {
      category: "견적 및 추가금",
      question: "견적 금액이 현장에서 바뀌기도 하나요?",
      answer: "기본적으로 사전에 안내된 범위 내에서는 금액이 변동되지 않습니다. 단, 현장 도착 시 사전에 전달받은 내용(평수, 짐의 양, 오염도 등)과 크게 다르거나, 고객님이 현장에서 추가 작업을 요청하실 경우 비용이 발생할 수 있습니다. 이 경우에도 작업 전 반드시 사전 안내와 동의를 거칩니다.",
      sortOrder: 1,
      status: "published"
    }
  },
  {
    id: "seed-faq-payment",
    data: {
      category: "견적 및 추가금",
      question: "결제는 언제 어떻게 하나요?",
      answer: "결제는 모든 작업이 끝나고 현장 검수 완료 후 전액 후불로 진행됩니다. 계좌이체, 카드 결제(사전 협의 필요), 현금 영수증 발급 모두 가능합니다.",
      sortOrder: 2,
      status: "published"
    }
  },
  {
    id: "seed-faq-exterior-window",
    data: {
      category: "작업 범위",
      question: "외창(바깥 유리창) 청소도 해주시나요?",
      answer: "일반 입주/이사 청소의 경우 안전상의 이유로 외부와 맞닿은 외창은 기본 범위에서 제외됩니다. (실내 방충망과 창틀은 포함됩니다.) 외창 청소가 별도로 필요하신 경우 장비 및 안전 여부 확인 후 별도 협의를 통해 진행 가능합니다.",
      sortOrder: 3,
      status: "published"
    }
  },
  {
    id: "seed-faq-appliances",
    data: {
      category: "작업 범위",
      question: "가전제품 내부 청소도 포함되나요?",
      answer: "기본적으로 가전제품(에어컨, 세탁기, 냉장고 등)의 외부 표면 닦기까지만 기본 범위에 포함됩니다. 완전 분해 세척이나 내부 딥클리닝이 필요한 경우 별도의 비용이 발생하며 미리 예약해주셔야 합니다.",
      sortOrder: 4,
      status: "published"
    }
  },
  {
    id: "seed-faq-with-belongings",
    data: {
      category: "작업 범위",
      question: "집에 짐이 있는 상태에서도 청소가 가능한가요?",
      answer: "네, 가능합니다. 이를 거주청소라고 부릅니다. 다만 짐이 없는 빈집(입주/이사) 상태보다는 작업 시간이 더 소요되고 옮겨가며 청소해야 하므로 비용이 약간 상승합니다. 고가품이나 무거운 가전 뒤쪽은 파손 위험으로 작업이 제한될 수 있습니다.",
      sortOrder: 5,
      status: "published"
    }
  },
  {
    id: "seed-faq-duration",
    data: {
      category: "작업 및 검수",
      question: "작업 시간은 얼마나 걸리나요?",
      answer: "평수와 오염도에 따라 다르지만, 일반적인 30평대 아파트 기준 약 4시간 ~ 6시간 정도 소요됩니다. 투입되는 인원 수에 따라 변동될 수 있습니다.",
      sortOrder: 6,
      status: "published"
    }
  },
  {
    id: "seed-faq-inspection-as",
    data: {
      category: "작업 및 검수",
      question: "작업 후 검수와 A/S는 어떻게 되나요?",
      answer: "작업 완료 약 1시간 전에 고객님께 연락을 드리며, 가급적 현장에서 함께 작업 구역을 검수하는 것을 원칙으로 합니다. 미흡한 부분이 발견되면 현장에서 즉시 보완해 드립니다.",
      sortOrder: 7,
      status: "published"
    }
  }
];

/** 정적 /pricing/index.html 가격 카드 7개와 동일한 초기 가격 카드 데이터 */
export const SEED_PRICING_CARDS = [
  {
    id: "seed-pricing-move-in",
    data: {
      group: "주거공간",
      title: "입주·이사청소",
      priceText: "평당 12,000원 ~ 15,000원",
      basicScope: "방/거실/주방/욕실/실내창틀 정리",
      extraScope: "곰팡이, 외창, 끈끈이 제거, 고오염",
      sortOrder: 1,
      status: "published"
    }
  },
  {
    id: "seed-pricing-living",
    data: {
      group: "주거공간",
      title: "거주청소",
      priceText: "평당 14,000원 ~ 16,000원",
      basicScope: "생활 오염 및 찌든 때 중심 정리",
      extraScope: "무거운 짐 이동, 반려동물 털/냄새",
      sortOrder: 2,
      status: "published"
    }
  },
  {
    id: "seed-pricing-living-regular",
    data: {
      group: "주거공간",
      title: "거주 정기청소",
      priceText: "월/주기별 맞춤 견적",
      basicScope: "일상 생활공간 청결 유지 관리",
      extraScope: "냉장고 정리, 가사도우미 업무",
      sortOrder: 3,
      status: "published"
    }
  },
  {
    id: "seed-pricing-interior-post-construction",
    data: {
      group: "공사·상업공간",
      title: "인테리어/준공청소",
      priceText: "평당 15,000원 내외",
      basicScope: "공사 분진, 시멘트, 잔해물 제거",
      extraScope: "대형 폐기물, 고착화된 오염 물질",
      sortOrder: 4,
      status: "published"
    }
  },
  {
    id: "seed-pricing-office",
    data: {
      group: "공사·상업공간",
      title: "사무실 대청소",
      priceText: "평당 14,500원 기준",
      basicScope: "바닥, 파티션, 탕비실, 내부 유리",
      extraScope: "마루광택기 왁스 코팅, 시스템에어컨",
      sortOrder: 5,
      status: "published"
    }
  },
  {
    id: "seed-pricing-store",
    data: {
      group: "공사·상업공간",
      title: "상가·식당·매장",
      priceText: "평당 15,000원 ~ 17,000원",
      basicScope: "홀, 1층 쇼윈도, 화장실 오염 세척",
      extraScope: "주방 튀김기/후드 찌든 기름때",
      sortOrder: 6,
      status: "published"
    }
  },
  {
    id: "seed-pricing-hospital",
    data: {
      group: "공사·상업공간",
      title: "병원·특수 정기청소",
      priceText: "규모/주기별 맞춤 견적",
      basicScope: "마감 후 살균 소독 및 바닥 세척",
      extraScope: "법정 의무 방역, 바닥 왁스 재시공",
      sortOrder: 7,
      status: "published"
    }
  }
];

/**
 * 초기 시딩 실행 권한 (owner 전용)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canRunInitialSeed(adminUser) {
  return Boolean(adminUser) && adminUser.role === "owner";
}

/**
 * 시딩 매니페스트 (문서 ID 고정 · 순서 고정)
 * @returns {Array<{ collection: string, id: string, label: string, data: Object }>}
 */
export function getSeedManifest() {
  return [
    {
      collection: SEED_COLLECTIONS.siteSettings,
      id: SITE_SETTINGS_DOC_ID,
      label: "사이트 전역 설정",
      data: { ...DEFAULT_SITE_SETTINGS }
    },
    ...SEED_FAQS.map((item) => ({
      collection: SEED_COLLECTIONS.faqs,
      id: item.id,
      label: "FAQ",
      data: { ...item.data }
    })),
    ...SEED_PRICING_CARDS.map((item) => ({
      collection: SEED_COLLECTIONS.pricingCards,
      id: item.id,
      label: "가격 카드",
      data: { ...item.data }
    }))
  ];
}

/**
 * 시딩 결과 집계 (컬렉션별 생성 수)
 * @param {Array<{ collection: string }>} entries
 */
function countByCollection(entries) {
  const counts = {};
  entries.forEach((entry) => {
    const key = entry.collection;
    counts[key] = (counts[key] || 0) + 1;
  });
  return counts;
}

/**
 * 시딩 결과 한 줄 요약 문자열
 * @param {{ created: Array, skipped: Array, failed: Array }} result
 */
export function summarizeSeedResult(result = {}) {
  const created = Array.isArray(result.created) ? result.created : [];
  const skipped = Array.isArray(result.skipped) ? result.skipped : [];
  const failed = Array.isArray(result.failed) ? result.failed : [];
  const counts = countByCollection(created);
  const createdParts = [
    `사이트 설정 ${counts[SEED_COLLECTIONS.siteSettings] || 0}`,
    `FAQ ${counts[SEED_COLLECTIONS.faqs] || 0}`,
    `가격 카드 ${counts[SEED_COLLECTIONS.pricingCards] || 0}`
  ].join(", ");
  return `초기 데이터 시딩 — 생성 ${created.length}건(${createdParts}), 건너뜀 ${skipped.length}건, 실패 ${failed.length}건`;
}

/**
 * 초기 데이터 시딩 실행 (owner 전용 · 멱등)
 * - 문서 ID 가 이미 존재하면 덮어쓰지 않고 skipped 로 집계한다.
 * - 한 항목이 실패해도 나머지 항목은 계속 진행하며 failed 에 사유를 남긴다.
 * @param {{ uid: string, email?: string, role: string }} adminUser
 * @param {{ skipAudit?: boolean }} options
 * @returns {Promise<{ total: number, created: Array, skipped: Array, failed: Array }>}
 */
export async function runInitialSeed(adminUser, options = {}) {
  if (!canRunInitialSeed(adminUser)) {
    throw new Error("초기 데이터 시딩은 owner(최고관리자) 전용입니다.");
  }

  const manifest = getSeedManifest();
  const result = {
    total: manifest.length,
    created: [],
    skipped: [],
    failed: []
  };

  for (const item of manifest) {
    const entry = { collection: item.collection, id: item.id, label: item.label };
    try {
      const docRef = doc(db, item.collection, item.id);
      const snap = await getDoc(docRef);
      const exists = typeof snap.exists === "function" ? snap.exists() : Boolean(snap.exists);
      if (exists) {
        result.skipped.push(entry);
        continue;
      }
      await setDoc(docRef, {
        ...item.data,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: adminUser.uid,
        updatedBy: adminUser.uid
      });
      result.created.push(entry);
    } catch (err) {
      result.failed.push({
        ...entry,
        error: err && err.message ? err.message : String(err)
      });
    }
  }

  if (!options.skipAudit) {
    await recordAuditLog({
      targetType: "seed",
      targetId: "initial-seed",
      targetLabel: "초기 데이터 시딩",
      action: "seed",
      summary: summarizeSeedResult(result)
    }, adminUser);
  }

  return result;
}
