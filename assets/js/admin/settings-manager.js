/**
 * 사이트 전역 설정 관리자 화면 (Phase F7 · FN-FUT-F7-01)
 * ---------------------------------------------------------------------------
 * - 대시보드 #view-settings 패널에서 동작 (owner 전용)
 * - owner: siteSettings/main 조회·저장 + 「초기 데이터 시딩」 실행
 * - non-owner(editor/viewer): 접근 안내만 표시하고 동작하지 않음
 *   (서비스 레이어에서도 owner 검증)
 */

import {
  getSiteSettingsWithDefaults,
  saveSiteSettings,
  validateSettingsInput,
  canManageSettings,
  SITE_SETTINGS_DOC_PATH
} from "./settings-service.js";
import {
  runInitialSeed,
  canRunInitialSeed,
  getSeedManifest,
  summarizeSeedResult,
  SEED_FAQS,
  SEED_PRICING_CARDS
} from "./seed-service.js";
import { formatAuditTimestamp } from "./audit-service.js";

/**
 * 사이트 설정 관리 뷰 초기화
 * @param {{ adminUser: { uid: string, role: string, email?: string }, onSeeded?: (result: Object) => void }} options
 * @returns {{ refresh: () => Promise<void> }}
 */
export function initSettingsManager({ adminUser, onSeeded } = {}) {
  const els = {
    accessDenied: document.getElementById("settingsAccessDenied"),
    body: document.getElementById("settingsManagerBody"),
    alert: document.getElementById("settingsAlert"),
    form: document.getElementById("settingsForm"),
    businessName: document.getElementById("settingsBusinessName"),
    ceoName: document.getElementById("settingsCeoName"),
    businessRegistrationNumber: document.getElementById("settingsBusinessRegistrationNumber"),
    phone: document.getElementById("settingsPhone"),
    email: document.getElementById("settingsEmail"),
    kakaoChannelUrl: document.getElementById("settingsKakaoChannelUrl"),
    bannerEnabled: document.getElementById("settingsBannerEnabled"),
    bannerText: document.getElementById("settingsBannerText"),
    bannerLink: document.getElementById("settingsBannerLink"),
    submitBtn: document.getElementById("settingsSubmitBtn"),
    refreshBtn: document.getElementById("btnRefreshSettings"),
    metaUpdatedAt: document.getElementById("settingsMetaUpdatedAt"),
    metaUpdatedBy: document.getElementById("settingsMetaUpdatedBy"),
    seedBtn: document.getElementById("btnRunSeed"),
    seedAlert: document.getElementById("seedAlert"),
    seedResult: document.getElementById("seedResult")
  };

  let loading = false;
  let saving = false;
  let seeding = false;
  let initialized = false;

  if (!canManageSettings(adminUser)) {
    if (els.accessDenied) els.accessDenied.classList.remove("is-hidden");
    if (els.body) els.body.classList.add("is-hidden");
    return { refresh: async () => {} };
  }

  bindEvents();

  return { refresh };

  function bindEvents() {
    if (initialized) return;
    initialized = true;

    if (els.form) els.form.addEventListener("submit", onSubmit);
    if (els.refreshBtn) {
      els.refreshBtn.addEventListener("click", () => {
        hideAlert();
        refresh();
      });
    }
    if (els.seedBtn) els.seedBtn.addEventListener("click", onRunSeed);
  }

  async function refresh(options = {}) {
    if (loading) return;
    loading = true;
    if (options.hideAlert !== false) hideAlert();

    try {
      const { settings, exists, raw } = await getSiteSettingsWithDefaults();
      populateForm(settings);
      renderMeta(exists ? raw : null);
    } catch (err) {
      console.error("[Settings Manager Load Error]", err);
      showAlert("사이트 설정을 불러오지 못했습니다: " + (err && err.message ? err.message : err));
    } finally {
      loading = false;
    }
  }

  function populateForm(settings) {
    const data = settings || {};
    if (els.businessName) els.businessName.value = data.businessName || "";
    if (els.ceoName) els.ceoName.value = data.ceoName || "";
    if (els.businessRegistrationNumber) els.businessRegistrationNumber.value = data.businessRegistrationNumber || "";
    if (els.phone) els.phone.value = data.phone || "";
    if (els.email) els.email.value = data.email || "";
    if (els.kakaoChannelUrl) els.kakaoChannelUrl.value = data.kakaoChannelUrl || "";
    if (els.bannerEnabled) els.bannerEnabled.checked = data.bannerEnabled === true;
    if (els.bannerText) els.bannerText.value = data.bannerText || "";
    if (els.bannerLink) els.bannerLink.value = data.bannerLink || "";
  }

  function renderMeta(raw) {
    if (!raw) {
      if (els.metaUpdatedAt) els.metaUpdatedAt.textContent = "아직 저장된 적 없음 (기본값 표시 중)";
      if (els.metaUpdatedBy) els.metaUpdatedBy.textContent = "";
      return;
    }
    if (els.metaUpdatedAt) els.metaUpdatedAt.textContent = formatAuditTimestamp(raw.updatedAt || raw.createdAt);
    if (els.metaUpdatedBy) {
      els.metaUpdatedBy.textContent = raw.updatedBy ? `(작업자 UID: ${raw.updatedBy})` : "";
    }
  }

  function collectFormData() {
    return {
      businessName: els.businessName ? els.businessName.value : "",
      ceoName: els.ceoName ? els.ceoName.value : "",
      businessRegistrationNumber: els.businessRegistrationNumber ? els.businessRegistrationNumber.value : "",
      phone: els.phone ? els.phone.value : "",
      email: els.email ? els.email.value : "",
      kakaoChannelUrl: els.kakaoChannelUrl ? els.kakaoChannelUrl.value : "",
      bannerEnabled: Boolean(els.bannerEnabled && els.bannerEnabled.checked),
      bannerText: els.bannerText ? els.bannerText.value : "",
      bannerLink: els.bannerLink ? els.bannerLink.value : ""
    };
  }

  async function onSubmit(event) {
    if (event && typeof event.preventDefault === "function") event.preventDefault();
    hideAlert();

    const data = collectFormData();
    const errors = validateSettingsInput(data);
    if (errors.length > 0) {
      showAlert(errors.join(" "));
      return;
    }

    if (saving) return;
    saving = true;
    if (els.submitBtn) els.submitBtn.disabled = true;
    try {
      await saveSiteSettings(data, adminUser);
      showAlert("사이트 설정을 저장했습니다. (경로: " + SITE_SETTINGS_DOC_PATH + ")", "success");
      await refresh({ hideAlert: false });
    } catch (err) {
      showAlert("저장에 실패했습니다: " + (err && err.message ? err.message : err));
    } finally {
      saving = false;
      if (els.submitBtn) els.submitBtn.disabled = false;
    }
  }

  async function onRunSeed() {
    if (!canRunInitialSeed(adminUser)) {
      showSeedAlert("초기 데이터 시딩은 owner(최고관리자) 전용입니다.");
      return;
    }
    if (seeding) return;

    const manifest = getSeedManifest();
    const settingsCount = manifest.length - SEED_FAQS.length - SEED_PRICING_CARDS.length;
    const message = "초기 데이터 시딩을 실행하시겠습니까?\n"
      + `- 사이트 설정 ${settingsCount}건, FAQ ${SEED_FAQS.length}건, 가격 카드 ${SEED_PRICING_CARDS.length}건\n`
      + "이미 존재하는 문서 ID는 덮어쓰지 않고 건너뜁니다.";
    if (typeof confirm === "function" && !confirm(message)) return;

    seeding = true;
    if (els.seedBtn) els.seedBtn.disabled = true;
    hideSeedAlert();
    if (els.seedResult) {
      els.seedResult.classList.add("is-hidden");
      els.seedResult.textContent = "";
    }

    try {
      const result = await runInitialSeed(adminUser);
      const summary = summarizeSeedResult(result);
      renderSeedResult(result);
      showSeedAlert(summary, result.failed.length > 0 ? "error" : "success");
      await refresh({ hideAlert: false });
      if (typeof onSeeded === "function") onSeeded(result);
    } catch (err) {
      showSeedAlert("초기 데이터 시딩에 실패했습니다: " + (err && err.message ? err.message : err));
    } finally {
      seeding = false;
      if (els.seedBtn) els.seedBtn.disabled = false;
    }
  }

  function renderSeedResult(result) {
    if (!els.seedResult) return;
    const wrap = els.seedResult;
    wrap.textContent = "";
    wrap.classList.remove("is-hidden");

    const summary = document.createElement("p");
    summary.className = "admin-seed-summary";
    summary.textContent = summarizeSeedResult(result);
    wrap.appendChild(summary);

    appendSeedGroup(wrap, `생성 (${result.created.length}건)`, result.created, "admin-seed-created");
    appendSeedGroup(wrap, `건너뜀 · 이미 존재 (${result.skipped.length}건)`, result.skipped, "admin-seed-skipped");
    appendSeedGroup(wrap, `실패 (${result.failed.length}건)`, result.failed, "admin-seed-failed");
  }

  function appendSeedGroup(parent, title, items, className) {
    if (!items || items.length === 0) return;
    const group = document.createElement("div");
    group.className = "admin-seed-group " + className;

    const heading = document.createElement("strong");
    heading.className = "admin-seed-group-title";
    heading.textContent = title;
    group.appendChild(heading);

    const list = document.createElement("ul");
    list.className = "admin-seed-list";
    items.forEach((item) => {
      const li = document.createElement("li");
      li.className = "admin-seed-item";
      let text = `${getCollectionLabel(item.collection)} · ${item.id}`;
      if (item.error) text += ` — ${item.error}`;
      li.textContent = text;
      list.appendChild(li);
    });
    group.appendChild(list);
    parent.appendChild(group);
  }

  function getCollectionLabel(collectionName) {
    if (collectionName === "siteSettings") return "사이트 설정";
    if (collectionName === "faqs") return "FAQ";
    if (collectionName === "pricingCards") return "가격 카드";
    return collectionName || "-";
  }

  function showAlert(message, type = "error") {
    if (!els.alert) return;
    els.alert.textContent = message;
    els.alert.classList.remove("is-hidden", "is-success");
    if (type === "success") els.alert.classList.add("is-success");
  }

  function hideAlert() {
    if (!els.alert) return;
    els.alert.classList.add("is-hidden");
    els.alert.classList.remove("is-success");
    els.alert.textContent = "";
  }

  function showSeedAlert(message, type = "error") {
    if (!els.seedAlert) return;
    els.seedAlert.textContent = message;
    els.seedAlert.classList.remove("is-hidden", "is-success");
    if (type === "success") els.seedAlert.classList.add("is-success");
  }

  function hideSeedAlert() {
    if (!els.seedAlert) return;
    els.seedAlert.classList.add("is-hidden");
    els.seedAlert.classList.remove("is-success");
    els.seedAlert.textContent = "";
  }
}
