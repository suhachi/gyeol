/**
 * 결(GYEOL) V7 프론트엔드 리빌딩 시안 — 공통 스크립트 (의존성 없음)
 * ---------------------------------------------------------------------------
 * 1) 모바일 GNB 토글
 * 2) 작업사례 목록(시안 C) 정적 필터 — cases-public.js 와 동일한 DOM 훅 사용
 *    · #casesFilterPanel / #casesServiceFilter / #casesRegionFilter / #casesResultCount
 *    · #publicCasesList / #casesEmptyState / #casesEmptyTitle / #casesEmptyDesc / #casesResetFilterBtn
 * 3) ?live=1 로 열면 기존 공개 모듈(assets/js/cases-public.js)을 그대로 불러와
 *    Firestore 공개 사례 연동 상태를 확인한다. (기본 시안 화면은 정적 예시 카드 유지)
 */
(function () {
  "use strict";

  var doc = document;
  var scriptEl = doc.currentScript;

  /* -----------------------------------------------------------------------
   * 1. 모바일 GNB
   * --------------------------------------------------------------------- */
  var toggle = doc.querySelector(".nav-toggle");
  var nav = doc.getElementById("siteNav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.classList.toggle("is-active", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "메뉴 닫기" : "메뉴 열기");
    });
    nav.addEventListener("click", function (event) {
      var link = event.target && event.target.closest ? event.target.closest("a") : null;
      if (!link || window.innerWidth > 960) return;
      nav.classList.remove("is-open");
      toggle.classList.remove("is-active");
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "메뉴 열기");
    });
  }

  /* -----------------------------------------------------------------------
   * 2. 작업사례 — ?live=1 이면 기존 cases-public.js 연동 모드
   * --------------------------------------------------------------------- */
  var params = new URLSearchParams(window.location.search);
  var listEl = doc.getElementById("publicCasesList");
  var liveMode = params.get("live") === "1" && !!listEl;

  if (liveMode) {
    doc.body.setAttribute("data-cases-page", "list");
    var baseHref = scriptEl && scriptEl.src ? scriptEl.src : window.location.href;
    var moduleUrl = new URL("../../../assets/js/cases-public.js", baseHref).href;
    import(moduleUrl).catch(function (err) {
      console.error("[v7] cases-public.js 모듈 로드 실패:", err);
    });
    return;
  }

  /* -----------------------------------------------------------------------
   * 3. 시안 C — 정적 예시 카드 필터
   * --------------------------------------------------------------------- */
  var panel = doc.getElementById("casesFilterPanel");
  if (!listEl || !panel) return;

  var state = { serviceType: "", region: "" };
  var cards = Array.prototype.slice.call(listEl.querySelectorAll(".case-card"));
  var countEl = doc.getElementById("casesResultCount");
  var emptyState = doc.getElementById("casesEmptyState");
  var emptyTitle = doc.getElementById("casesEmptyTitle");
  var emptyDesc = doc.getElementById("casesEmptyDesc");
  var resetBtn = doc.getElementById("casesResetFilterBtn");

  function applyFilter() {
    var shown = 0;
    cards.forEach(function (card) {
      var serviceType = card.getAttribute("data-service-type") || "";
      var region = card.getAttribute("data-region") || "";
      var visible =
        (!state.serviceType || serviceType === state.serviceType) &&
        (!state.region || region === state.region);
      card.classList.toggle("is-filtered-out", !visible);
      if (visible) shown += 1;
    });

    var tabs = panel.querySelectorAll(".case-filter-tab");
    Array.prototype.forEach.call(tabs, function (tab) {
      var type = tab.getAttribute("data-filter-type");
      var value = tab.getAttribute("data-filter-value") || "";
      var active = type === "serviceType" ? state.serviceType === value
        : type === "region" ? state.region === value : false;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", active ? "true" : "false");
    });

    if (countEl) {
      countEl.textContent = "전체 " + cards.length + "건 중 " + shown + "건 표시";
    }
    if (emptyState) {
      emptyState.classList.toggle("is-hidden", shown !== 0);
    }
    if (shown === 0) {
      if (emptyTitle) emptyTitle.textContent = "선택한 조건에 맞는 작업사례가 없습니다.";
      if (emptyDesc) emptyDesc.textContent = "다른 서비스 유형이나 지역을 선택해 보세요.";
      if (resetBtn) resetBtn.classList.remove("is-hidden");
    }
  }

  panel.addEventListener("click", function (event) {
    var tab = event.target && event.target.closest ? event.target.closest(".case-filter-tab") : null;
    if (!tab) return;
    var type = tab.getAttribute("data-filter-type");
    if (type !== "serviceType" && type !== "region") return;
    state[type] = tab.getAttribute("data-filter-value") || "";
    applyFilter();
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      state.serviceType = "";
      state.region = "";
      applyFilter();
    });
  }

  applyFilter();
})();
