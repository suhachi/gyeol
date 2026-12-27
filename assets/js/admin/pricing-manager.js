/**
 * 가격 카드 CMS 관리자 화면 (Phase F6 · FN-FUT-F6-02)
 * ---------------------------------------------------------------------------
 * - 대시보드 #view-pricing 패널에서 동작 (owner 전용)
 * - owner: 목록 조회 · 그룹/상태 필터 · 등록/수정 · 순서 변경 · 숨김 · 삭제
 * - non-owner(editor/viewer): 접근 안내만 표시하고 동작하지 않음 (서비스 레이어에서도 차단)
 * - 모든 동적 문자열은 escapeHtml() 경유
 */

import {
  listPricingCards,
  createPricingCard,
  updatePricingCard,
  setPricingCardStatus,
  deletePricingCard,
  applyPricingSortOrders,
  computePricingReorderPlan,
  validatePricingInput,
  canManagePricing,
  isValidPricingStatus,
  normalizeSortOrder,
  comparePricingOrder,
  PRICING_STATUS_LABELS
} from "./pricing-service.js";

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDate(value) {
  if (!value) return "-";
  if (typeof value.toDate === "function") {
    try {
      return value.toDate().toLocaleDateString("ko-KR");
    } catch (err) {
      return "-";
    }
  }
  if (value instanceof Date) return value.toLocaleDateString("ko-KR");
  return "-";
}

function truncateText(value, maxLength) {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "…";
}

/**
 * 다음 기본 sortOrder (현재 목록의 최댓값 + 1)
 */
export function nextPricingSortOrder(items) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return 0;
  const max = list.reduce((acc, item) => Math.max(acc, normalizeSortOrder(item?.sortOrder)), 0);
  return max + 1;
}

/**
 * 가격 카드 관리 뷰 초기화
 * @param {{ adminUser: { uid: string, role: string, email?: string } }} options
 * @returns {{ refresh: () => Promise<void> }}
 */
export function initPricingManager({ adminUser } = {}) {
  const els = {
    accessDenied: document.getElementById("pricingAccessDenied"),
    body: document.getElementById("pricingManagerBody"),
    groupFilter: document.getElementById("pricingGroupFilter"),
    statusFilter: document.getElementById("pricingStatusFilter"),
    newBtn: document.getElementById("btnNewPricing"),
    refreshBtn: document.getElementById("btnRefreshPricing"),
    alert: document.getElementById("pricingAlert"),
    formWrap: document.getElementById("pricingFormWrap"),
    formTitle: document.getElementById("pricingFormTitle"),
    form: document.getElementById("pricingForm"),
    id: document.getElementById("pricingId"),
    group: document.getElementById("pricingGroup"),
    title: document.getElementById("pricingTitle"),
    priceText: document.getElementById("pricingPriceText"),
    basicScope: document.getElementById("pricingBasicScope"),
    extraScope: document.getElementById("pricingExtraScope"),
    sortOrder: document.getElementById("pricingSortOrder"),
    status: document.getElementById("pricingStatus"),
    submitBtn: document.getElementById("pricingSubmitBtn"),
    cancelBtn: document.getElementById("pricingCancelBtn"),
    tableBody: document.getElementById("pricingTableBody"),
    emptyState: document.getElementById("pricingEmptyState"),
    emptyTitle: document.getElementById("pricingEmptyTitle"),
    emptyDesc: document.getElementById("pricingEmptyDesc")
  };

  let allCards = [];
  let loading = false;
  let initialized = false;

  if (!canManagePricing(adminUser)) {
    if (els.accessDenied) els.accessDenied.classList.remove("is-hidden");
    if (els.body) els.body.classList.add("is-hidden");
    return { refresh: async () => {} };
  }

  bindEvents();

  return { refresh };

  function bindEvents() {
    if (initialized) return;
    initialized = true;

    if (els.groupFilter) els.groupFilter.addEventListener("change", renderTable);
    if (els.statusFilter) els.statusFilter.addEventListener("change", renderTable);
    if (els.newBtn) els.newBtn.addEventListener("click", () => openForm("new"));
    if (els.refreshBtn) els.refreshBtn.addEventListener("click", () => { hideAlert(); refresh(); });
    if (els.cancelBtn) els.cancelBtn.addEventListener("click", closeForm);
    if (els.form) els.form.addEventListener("submit", onSubmit);
    if (els.tableBody) els.tableBody.addEventListener("click", onTableClick);
  }

  async function refresh(options = {}) {
    if (loading) return;
    loading = true;
    if (options.hideAlert !== false) hideAlert();
    setLoadingRow("가격 카드 목록을 불러오는 중입니다...");

    try {
      const items = await listPricingCards(adminUser);
      allCards = (Array.isArray(items) ? items : []).slice().sort(comparePricingOrder);
      renderGroupFilter();
      renderTable();
    } catch (err) {
      console.error("[Pricing Manager Load Error]", err);
      setLoadingRow("목록을 불러오는 중 오류가 발생했습니다.");
      showAlert("가격 카드 목록을 불러오지 못했습니다: " + (err && err.message ? err.message : err));
    } finally {
      loading = false;
    }
  }

  function renderGroupFilter() {
    if (!els.groupFilter) return;
    const previous = els.groupFilter.value || "all";
    const groups = [];
    allCards.forEach((item) => {
      const group = typeof item.group === "string" ? item.group.trim() : "";
      if (group && !groups.includes(group)) groups.push(group);
    });
    const options = [
      `<option value="all">전체 그룹</option>`,
      ...groups.map((group) => `<option value="${escapeHtml(group)}">${escapeHtml(group)}</option>`)
    ];
    els.groupFilter.innerHTML = options.join("");
    if (previous !== "all" && groups.includes(previous)) {
      els.groupFilter.value = previous;
    } else {
      els.groupFilter.value = "all";
    }
  }

  function getFilteredCards() {
    const groupValue = els.groupFilter ? els.groupFilter.value : "all";
    const statusValue = els.statusFilter ? els.statusFilter.value : "all";
    return allCards.filter((item) => {
      if (groupValue !== "all" && (item.group || "").trim() !== groupValue) return false;
      if (statusValue !== "all" && item.status !== statusValue) return false;
      return true;
    });
  }

  function renderTable() {
    if (!els.tableBody) return;
    const filtered = getFilteredCards();

    if (filtered.length === 0) {
      els.tableBody.innerHTML = "";
      if (els.emptyState) els.emptyState.classList.remove("is-hidden");
      if (els.emptyTitle) {
        els.emptyTitle.textContent = allCards.length === 0
          ? "등록된 가격 카드가 없습니다."
          : "선택한 조건에 맞는 가격 카드가 없습니다.";
      }
      if (els.emptyDesc) {
        els.emptyDesc.textContent = allCards.length === 0
          ? "첫 가격 카드를 등록해 보세요. 등록 전까지 /pricing/ 는 기본 정적 가격표를 그대로 보여줍니다."
          : "다른 그룹이나 상태를 선택해 보세요.";
      }
      return;
    }

    if (els.emptyState) els.emptyState.classList.add("is-hidden");

    els.tableBody.innerHTML = filtered.map((item) => {
      const status = isValidPricingStatus(item.status) ? item.status : "draft";
      const statusClass = status === "published"
        ? "status-success"
        : (status === "hidden" ? "status-warning" : "status-next");
      const statusLabel = PRICING_STATUS_LABELS[status] || status;

      let actions = `<button type="button" class="btn-action-edit" data-pricing-action="edit" data-pricing-id="${escapeHtml(item.id)}">수정</button>`;
      if (status !== "hidden") {
        actions += `<button type="button" class="btn-action-hide" data-pricing-action="hide" data-pricing-id="${escapeHtml(item.id)}">숨김</button>`;
      }
      actions += `<button type="button" class="btn-action-delete" data-pricing-action="delete" data-pricing-id="${escapeHtml(item.id)}">삭제</button>`;

      return `
        <tr data-pricing-id="${escapeHtml(item.id)}">
          <td class="admin-crud-order-cell">
            <span class="admin-crud-order-value">${normalizeSortOrder(item.sortOrder)}</span>
            <span class="admin-crud-order-btns">
              <button type="button" class="btn-action-order" data-pricing-action="up" data-pricing-id="${escapeHtml(item.id)}" title="위로 이동" aria-label="위로 이동">▲</button>
              <button type="button" class="btn-action-order" data-pricing-action="down" data-pricing-id="${escapeHtml(item.id)}" title="아래로 이동" aria-label="아래로 이동">▼</button>
            </span>
          </td>
          <td><span class="service-badge">${escapeHtml(item.group || "-")}</span></td>
          <td class="admin-crud-main-cell">
            <strong class="admin-crud-title">${escapeHtml(item.title || "")}</strong>
            <span class="admin-crud-subtext">${escapeHtml(truncateText(item.priceText || "", 40))}</span>
          </td>
          <td class="admin-crud-main-cell">
            <span class="admin-crud-subtext">${escapeHtml(truncateText(item.basicScope || "", 50)) || "-"}</span>
          </td>
          <td class="admin-crud-main-cell">
            <span class="admin-crud-subtext">${escapeHtml(truncateText(item.extraScope || "", 50)) || "-"}</span>
          </td>
          <td><span class="status-badge ${statusClass}">${escapeHtml(statusLabel)}</span></td>
          <td class="admin-crud-date">${escapeHtml(formatDate(item.updatedAt || item.createdAt))}</td>
          <td class="admin-table-actions">${actions}</td>
        </tr>
      `;
    }).join("");
  }

  async function onTableClick(event) {
    const target = event && event.target;
    const btn = target && typeof target.closest === "function"
      ? target.closest("button[data-pricing-action]")
      : null;
    if (!btn) return;

    const action = btn.getAttribute("data-pricing-action");
    const id = btn.getAttribute("data-pricing-id");
    const item = allCards.find((card) => card.id === id);
    if (!item) return;

    if (action === "edit") {
      openForm("edit", item);
      return;
    }

    if (action === "up" || action === "down") {
      btn.disabled = true;
      await moveItem(id, action);
      return;
    }

    if (action === "hide") {
      if (!confirm(`'${item.title || "가격 카드"}' 항목을 숨김 처리하시겠습니까?\n숨김 처리 즉시 /pricing/ 에서 내려갑니다.`)) return;
      try {
        btn.disabled = true;
        await setPricingCardStatus(id, "hidden", adminUser);
        showAlert("가격 카드를 숨김 처리했습니다.", "success");
        await refresh({ hideAlert: false });
      } catch (err) {
        showAlert("숨김 처리에 실패했습니다: " + (err && err.message ? err.message : err));
        btn.disabled = false;
      }
      return;
    }

    if (action === "delete") {
      if (!confirm(`'${item.title || "가격 카드"}' 항목을 완전히 삭제하시겠습니까?\n삭제한 가격 카드는 되돌릴 수 없습니다.`)) return;
      try {
        btn.disabled = true;
        await deletePricingCard(id, adminUser);
        if (els.id && els.id.value === id) closeForm();
        showAlert("가격 카드를 삭제했습니다.", "success");
        await refresh({ hideAlert: false });
      } catch (err) {
        showAlert("삭제에 실패했습니다: " + (err && err.message ? err.message : err));
        btn.disabled = false;
      }
    }
  }

  async function moveItem(id, direction) {
    const plan = computePricingReorderPlan(allCards, id, direction);
    if (plan.length === 0) return;
    try {
      await applyPricingSortOrders(plan, adminUser);
      await refresh();
    } catch (err) {
      showAlert("순서 변경에 실패했습니다: " + (err && err.message ? err.message : err));
    }
  }

  function openForm(mode, item) {
    if (!els.form) return;
    hideAlert();
    els.form.reset();
    const isEdit = mode === "edit" && item;
    if (els.id) els.id.value = isEdit ? item.id : "";

    if (isEdit) {
      if (els.formTitle) els.formTitle.textContent = "가격 카드 수정";
      if (els.submitBtn) els.submitBtn.textContent = "수정 저장";
      if (els.group) els.group.value = item.group || "";
      if (els.title) els.title.value = item.title || "";
      if (els.priceText) els.priceText.value = item.priceText || "";
      if (els.basicScope) els.basicScope.value = item.basicScope || "";
      if (els.extraScope) els.extraScope.value = item.extraScope || "";
      if (els.sortOrder) els.sortOrder.value = String(normalizeSortOrder(item.sortOrder));
      if (els.status) els.status.value = isValidPricingStatus(item.status) ? item.status : "draft";
    } else {
      if (els.formTitle) els.formTitle.textContent = "새 가격 카드 등록";
      if (els.submitBtn) els.submitBtn.textContent = "가격 카드 등록";
      const activeGroup = els.groupFilter ? els.groupFilter.value : "all";
      if (els.group) els.group.value = activeGroup && activeGroup !== "all" ? activeGroup : "";
      if (els.sortOrder) els.sortOrder.value = String(nextPricingSortOrder(allCards));
      if (els.status) els.status.value = "draft";
    }

    if (els.formWrap) {
      els.formWrap.classList.remove("is-hidden");
      if (typeof els.formWrap.scrollIntoView === "function") {
        els.formWrap.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
    if (els.group && typeof els.group.focus === "function") els.group.focus();
  }

  function closeForm() {
    if (els.formWrap) els.formWrap.classList.add("is-hidden");
    if (els.form) els.form.reset();
    if (els.id) els.id.value = "";
  }

  async function onSubmit(event) {
    event.preventDefault();
    hideAlert();

    const cardId = els.id ? els.id.value.trim() : "";
    const data = {
      group: els.group ? els.group.value : "",
      title: els.title ? els.title.value : "",
      priceText: els.priceText ? els.priceText.value : "",
      basicScope: els.basicScope ? els.basicScope.value : "",
      extraScope: els.extraScope ? els.extraScope.value : "",
      sortOrder: els.sortOrder ? els.sortOrder.value : "0",
      status: els.status ? els.status.value : "draft"
    };

    const errors = validatePricingInput(data);
    if (errors.length > 0) {
      showAlert(errors.join(" "));
      return;
    }

    if (els.submitBtn) els.submitBtn.disabled = true;
    try {
      if (cardId) {
        await updatePricingCard(cardId, data, adminUser);
        showAlert("가격 카드를 수정했습니다.", "success");
      } else {
        await createPricingCard(data, adminUser);
        showAlert("새 가격 카드를 등록했습니다.", "success");
      }
      closeForm();
      await refresh({ hideAlert: false });
    } catch (err) {
      showAlert("저장에 실패했습니다: " + (err && err.message ? err.message : err));
    } finally {
      if (els.submitBtn) els.submitBtn.disabled = false;
    }
  }

  function setLoadingRow(message) {
    if (els.emptyState) els.emptyState.classList.add("is-hidden");
    if (els.tableBody) {
      els.tableBody.innerHTML = `<tr><td colspan="8" class="text-center py-4">${escapeHtml(message)}</td></tr>`;
    }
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
}
