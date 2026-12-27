/**
 * 결(GYEOL) V7 공통 스크립트 — 운영 공개 페이지용 (의존성 없음)
 * ---------------------------------------------------------------------------
 * 1) 모바일 GNB 토글 (헤더 .nav-toggle · #siteNav)
 * 2) 정적 작업사례 필터 — body[data-v7-static-filter="true"] 인 화면에서만 동작
 *    (운영 /cases/ 는 기존 assets/js/cases-public.js 가 Firestore 공개 사례를
 *     렌더링하므로 이 스크립트는 필터에 관여하지 않는다.)
 * 3) 페이지 내부 링크(#...) 클릭 시 모바일 GNB 닫기
 *
 * ※ /admin/ 및 공개 연동 모듈(cases-public.js · pricing-public.js ·
 *    faq-public.js · contact-public.js)은 이 파일과 독립적으로 동작한다.
 */
(function () {
  "use strict";

  var doc = document;

  /* -----------------------------------------------------------------------
   * 1. 모바일 GNB
   * --------------------------------------------------------------------- */
  var toggle = doc.querySelector(".nav-toggle");
  var nav = doc.getElementById("siteNav");

  function closeNav() {
    if (!toggle || !nav) return;
    nav.classList.remove("is-open");
    toggle.classList.remove("is-active");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "메뉴 열기");
  }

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
      closeNav();
    });

    doc.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && nav.classList.contains("is-open")) {
        closeNav();
        toggle.focus();
      }
    });
  }

  /* -----------------------------------------------------------------------
   * 2. 정적 작업사례 필터 (옵션 — data-v7-static-filter="true" 인 화면 전용)
   * --------------------------------------------------------------------- */
  if (doc.body && doc.body.getAttribute("data-v7-static-filter") !== "true") return;

  var listEl = doc.getElementById("publicCasesList");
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

    if (countEl) countEl.textContent = "전체 " + cards.length + "건 중 " + shown + "건 표시";
    if (emptyState) emptyState.classList.toggle("is-hidden", shown !== 0);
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
