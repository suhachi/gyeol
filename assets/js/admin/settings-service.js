/**
 * 사이트 전역 설정 서비스 레이어 (Phase F7 · FN-FUT-F7-01)
 * ---------------------------------------------------------------------------
 * - Firestore `siteSettings/main` 단일 문서
 * - 권한: 조회는 공개(true) · 저장(생성/수정/삭제)은 owner(최고관리자) 전용
 *   (firestore.rules 에서도 create/update/delete 는 isOwner() + 필수 필드 검증)
 * - 필드: businessName(상호명), ceoName(대표자명), businessRegistrationNumber(사업자등록번호),
 *         phone(대표전화), email(이메일), kakaoChannelUrl(카카오 채널 URL),
 *         bannerEnabled(공지 배너 활성화), bannerText(배너 문구), bannerLink(배너 링크)
 * - 저장 성공 시 auditLogs 에 best-effort 감사 로그 1건 기록
 */

import { db } from "../firebase/firebase-client.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { recordAuditLog } from "./audit-service.js";

export const SITE_SETTINGS_COLLECTION = "siteSettings";
export const SITE_SETTINGS_DOC_ID = "main";
export const SITE_SETTINGS_DOC_PATH = "siteSettings/main";

/**
 * 기본 설정값 (문서가 아직 없을 때 폼 초기값 · 초기 시딩 값으로 사용)
 * - 사업자등록번호 기본값: 553-17-00098 (2026-12-17 정정 반영)
 * - 업무 메일: 결 전용 계정 gyeol.cleaning@gmail.com
 */
export const DEFAULT_SITE_SETTINGS = {
  businessName: "청소전문가의모임 -결-",
  ceoName: "석경선 / 공동대표 배종수",
  businessRegistrationNumber: "553-17-00098",
  phone: "010-9880-6415",
  email: "gyeol.cleaning@gmail.com",
  kakaoChannelUrl: "https://open.kakao.com/o/sKZT1Wpi",
  bannerEnabled: false,
  bannerText: "",
  bannerLink: ""
};

export const SETTINGS_FIELD_KEYS = Object.keys(DEFAULT_SITE_SETTINGS);

function toTrimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * 사이트 설정 관리 권한 (owner 전용)
 * @param {{ role?: string } | null} adminUser
 * @returns {boolean}
 */
export function canManageSettings(adminUser) {
  return Boolean(adminUser) && adminUser.role === "owner";
}

function assertOwner(adminUser) {
  if (!canManageSettings(adminUser)) {
    throw new Error("사이트 설정은 owner(최고관리자) 전용입니다.");
  }
}

export function isValidBusinessNumber(value) {
  return /^\d{3}-\d{2}-\d{5}$/.test(toTrimmedString(value));
}

export function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toTrimmedString(value));
}

export function isValidHttpUrl(value) {
  return /^https?:\/\/\S+$/i.test(toTrimmedString(value));
}

export function isValidBannerLink(value) {
  const link = toTrimmedString(value);
  if (!link) return true;
  return link.startsWith("/") || /^https?:\/\/\S+$/i.test(link);
}

/**
 * 입력값 검증 — 오류 메시지 배열 반환 (빈 배열이면 통과)
 * @param {Object} settings
 * @returns {string[]}
 */
export function validateSettingsInput(settings = {}) {
  const errors = [];
  const businessName = toTrimmedString(settings.businessName);
  const ceoName = toTrimmedString(settings.ceoName);
  const registrationNumber = toTrimmedString(settings.businessRegistrationNumber);
  const phone = toTrimmedString(settings.phone);
  const email = toTrimmedString(settings.email);
  const kakaoChannelUrl = toTrimmedString(settings.kakaoChannelUrl);
  const bannerText = toTrimmedString(settings.bannerText);
  const bannerLink = toTrimmedString(settings.bannerLink);

  if (!businessName) errors.push("상호명을 입력해 주세요.");
  else if (businessName.length > 100) errors.push("상호명은 100자 이하로 입력해 주세요.");

  if (!ceoName) errors.push("대표자명을 입력해 주세요.");
  else if (ceoName.length > 100) errors.push("대표자명은 100자 이하로 입력해 주세요.");

  if (!registrationNumber) errors.push("사업자등록번호를 입력해 주세요.");
  else if (!isValidBusinessNumber(registrationNumber)) {
    errors.push("사업자등록번호는 000-00-00000 형식으로 입력해 주세요.");
  }

  if (!phone) errors.push("대표전화를 입력해 주세요.");
  else if (phone.length > 30) errors.push("대표전화는 30자 이하로 입력해 주세요.");

  if (!email) errors.push("이메일을 입력해 주세요.");
  else if (!isValidEmail(email)) errors.push("이메일 형식이 올바르지 않습니다.");

  if (!kakaoChannelUrl) errors.push("카카오 채널 URL을 입력해 주세요.");
  else if (!isValidHttpUrl(kakaoChannelUrl)) {
    errors.push("카카오 채널 URL은 http:// 또는 https://로 시작해야 합니다.");
  }

  if (typeof settings.bannerEnabled !== "boolean") {
    errors.push("공지 배너 활성화 값이 올바르지 않습니다.");
  }
  if (settings.bannerText !== undefined && settings.bannerText !== null && typeof settings.bannerText !== "string") {
    errors.push("공지 배너 문구는 문자열이어야 합니다.");
  }
  if (settings.bannerLink !== undefined && settings.bannerLink !== null && typeof settings.bannerLink !== "string") {
    errors.push("공지 배너 링크는 문자열이어야 합니다.");
  }
  if (settings.bannerEnabled === true && !bannerText) {
    errors.push("공지 배너를 활성화하면 배너 문구를 입력해 주세요.");
  }
  if (bannerText.length > 200) errors.push("공지 배너 문구는 200자 이하로 입력해 주세요.");
  if (bannerLink && !isValidBannerLink(bannerLink)) {
    errors.push("공지 배너 링크는 /로 시작하는 내부 경로 또는 http(s):// 주소여야 합니다.");
  }
  if (bannerLink.length > 300) errors.push("공지 배너 링크는 300자 이하로 입력해 주세요.");

  return errors;
}

/**
 * Firestore 저장용 정규화 페이로드 (메타 필드 제외 · firestore.rules 필수 필드 9개)
 * @param {Object} settings
 */
export function buildSettingsPayload(settings = {}) {
  return {
    businessName: toTrimmedString(settings.businessName),
    ceoName: toTrimmedString(settings.ceoName),
    businessRegistrationNumber: toTrimmedString(settings.businessRegistrationNumber),
    phone: toTrimmedString(settings.phone),
    email: toTrimmedString(settings.email),
    kakaoChannelUrl: toTrimmedString(settings.kakaoChannelUrl),
    bannerEnabled: settings.bannerEnabled === true,
    bannerText: toTrimmedString(settings.bannerText),
    bannerLink: toTrimmedString(settings.bannerLink)
  };
}

/**
 * 문서 원본 → 폼 표시용 설정값 (누락 필드는 기본값으로 보완)
 * @param {Object|null} raw
 */
export function normalizeSiteSettings(raw) {
  const merged = { ...DEFAULT_SITE_SETTINGS };
  if (!raw || typeof raw !== "object") return merged;
  SETTINGS_FIELD_KEYS.forEach((key) => {
    const value = raw[key];
    if (key === "bannerEnabled") {
      if (typeof value === "boolean") merged[key] = value;
    } else if (typeof value === "string") {
      merged[key] = value;
    }
  });
  return merged;
}

/**
 * siteSettings/main 문서 원본 조회 (없으면 null)
 * @returns {Promise<Object|null>}
 */
export async function getSiteSettings() {
  const snap = await getDoc(doc(db, SITE_SETTINGS_COLLECTION, SITE_SETTINGS_DOC_ID));
  const exists = typeof snap.exists === "function" ? snap.exists() : Boolean(snap.exists);
  if (!exists) return null;
  return { id: snap.id, ...snap.data() };
}

/**
 * siteSettings/main 문서 + 기본값 병합 결과
 * @returns {Promise<{ settings: Object, exists: boolean, raw: Object|null }>}
 */
export async function getSiteSettingsWithDefaults() {
  const raw = await getSiteSettings();
  return {
    settings: normalizeSiteSettings(raw),
    exists: Boolean(raw),
    raw
  };
}

/**
 * 사이트 전역 설정 저장 (owner 전용 · siteSettings/main 단일 문서 upsert)
 * @param {Object} settingsData
 * @param {{ uid: string, email?: string, role: string }} adminUser
 * @returns {Promise<Object>} 저장한 설정 페이로드
 */
export async function saveSiteSettings(settingsData, adminUser) {
  assertOwner(adminUser);
  const errors = validateSettingsInput(settingsData);
  if (errors.length > 0) {
    throw new Error(errors.join(" "));
  }

  const settingsRef = doc(db, SITE_SETTINGS_COLLECTION, SITE_SETTINGS_DOC_ID);
  const existingSnap = await getDoc(settingsRef);
  const exists = typeof existingSnap.exists === "function" ? existingSnap.exists() : Boolean(existingSnap.exists);

  const normalized = buildSettingsPayload(settingsData);
  const payload = {
    ...normalized,
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid
  };
  if (!exists) {
    payload.createdAt = serverTimestamp();
    payload.createdBy = adminUser.uid;
  }

  await setDoc(settingsRef, payload, { merge: true });

  // best-effort 감사 로그 (실패해도 본 저장은 이미 완료)
  await recordAuditLog({
    targetType: "siteSettings",
    targetId: SITE_SETTINGS_DOC_ID,
    targetLabel: "사이트 전역 설정",
    action: "update",
    summary: `사이트 전역 설정 저장 (상호명: ${normalized.businessName}, 공지 배너: ${normalized.bannerEnabled ? "활성" : "비활성"})`
  }, adminUser);

  return normalized;
}
