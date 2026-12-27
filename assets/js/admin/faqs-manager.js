/**
 * FAQ CMS 관리자 화면 (Phase F6 · FN-FUT-F6-01)
 * ---------------------------------------------------------------------------
 * - 대시보드 #view-faq 패널에서 동작
 * - editor 이상: 목록 조회 · 카테고리/상태 필터 · 등록/수정 · 순서 변경 · 상태 변경
 * - owner 전용: 물리 삭제 버튼 노출 (규칙상 삭제도 owner 전용)
 * - 모든 동적 문자열은 escapeHtml() 경유
 */

import {
  listFaqs,
  createFaq,
  updateFaq,
  setFaqStatus,
  deleteFaq,
  applyFaqSortOrders,
  computeReorderPlan,
  validateFaqInput,
  canManageFaqs,
  canDeleteFaqs,
  isValidFaqStatus,
  normalizeSortOrder,
  compareFaqOrder,
  FAQ_STATUS_LABELS
} from "./faqs-service.js";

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

/**
 * 다음 기본 sortOrder (현재 목록의 최댓값 + 1)
 */
export function nextFaqSortOrder(items) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return 0;
  const max = list.reduce((acc, item) => Math.max(acc, normalizeSortOrder(item?.sortOrder)), 0);
  return max + 1;
}

/**
 * FAQ 관리 뷰 초기화
 * @param {{ adminUser: { uid: string, role: string, email?: string } }} options
 * @returns {{ refresh: () => Promise<void> }}
 */
export function initFaqManager({ adminUser } = {}) {
  const els = {
    accessDenied: document.getElementById("faqAccessDenied"),
    body: document.getElementById("faqManagerBody"),
    categoryFilter: document.getElementById("faqCategoryFilter"),
    statusFilter: document.getElementById("faqStatusFilter"),
    newBtn: document.getElementById("btnNewFaq"),
    refreshBtn: document.getElementById("btnRefreshFaqs"),
    alert: document.getElementById("faqAlert"),
    formWrap: document.getElementById("faqFormWrap"),
    formTitle: document.getElementById("faqFormTitle"),
    form: document.getElementById("faqForm"),
    id: document.getElementById("faqId"),
    category: document.getElementById("faqCategory"),
    sortOrder: document.getElementById("faqSortOrder"),
    question: document.getElementById("faqQuestion"),
    answer: document.getElementById("faqAnswer"),
    status: document.getElementById("faqStatus"),
    submitBtn: document.getElementById("faqSubmitBtn"),
    cancelBtn: document.getElementById("faqCancelBtn"),
    tableBody: document.getElementById("faqsTableBody"),
    emptyState: document.getElementById("faqsEmptyState"),
    emptyTitle: document.getElementById("faqsEmptyTitle"),
    emptyDesc: document.getElementById("faqsEmptyDesc")
  };

  let allFaqs = [];
  let loading = false;
  let initialized = false;

  if (!canManageFaqs(adminUser)) {
    if (els.accessDenied) els.accessDenied.classList.remove("is-hidden");
    if (els.body) els.body.classList.add("is-hidden");
    return { refresh: async () => {} };
  }

  bindEvents();

  return { refresh };

  function bindEvents() {
    if (initialized) return;
    initialized = true;

    if (els.categoryFilter) els.categoryFilter.addEventListener("change", renderTable);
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
    setLoadingRow("FAQ 목록을 불러오는 중입니다...");

    try {
      const items = await listFaqs();
      allFaqs = (Array.isArray(items) ? items : []).slice().sort(compareFaqOrder);
      renderCategoryFilter();
      renderTable();
    } catch (err) {
      console.error("[Faq Manager Load Error]", err);
      setLoadingRow("목록을 불러오는 중 오류가 발생했습니다.");
      showAlert("FAQ 목록을 불러오지 못했습니다: " + (err && err.message ? err.message : err));
    } finally {
      loading = false;
    }
  }

  function renderCategoryFilter() {
    if (!els.categoryFilter) return;
    const previous = els.categoryFilter.value || "all";
    const categories = [];
    allFaqs.forEach((item) => {
      const category = typeof item.category === "string" ? item.category.trim() : "";
      if (category && !categories.includes(category)) categories.push(category);
    });
    const options = [
      `<option value="all">전체 카테고리</option>`,
      ...categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`)
    ];
    els.categoryFilter.innerHTML = options.join("");
    if (previous !== "all" && categories.includes(previous)) {
      els.categoryFilter.value = previous;
    } else {
      els.categoryFilter.value = "all";
    }
  }

  function getFilteredFaqs() {
    const categoryValue = els.categoryFilter ? els.categoryFilter.value : "all";
    const statusValue = els.statusFilter ? els.statusFilter.value : "all";
    return allFaqs.filter((item) => {
      if (categoryValue !== "all" && (item.category || "").trim() !== categoryValue) return false;
      if (statusValue !== "all" && item.status !== statusValue) return false;
      return true;
    });
  }

  function renderTable() {
    if (!els.tableBody) return;
    const filtered = getFilteredFaqs();

    if (filtered.length === 0) {
      els.tableBody.innerHTML = "";
      if (els.emptyState) els.emptyState.classList.remove("is-hidden");
      if (els.emptyTitle) {
        els.emptyTitle.textContent = allFaqs.length === 0
          ? "등록된 FAQ가 없습니다."
          : "선택한 조건에 맞는 FAQ가 없습니다.";
      }
      if (els.emptyDesc) {
        els.emptyDesc.textContent = allFaqs.length === 0
          ? "첫 FAQ를 등록해 보세요. 등록 전까지 /faq/ 는 기본 정적 FAQ를 그대로 보여줍니다."
          : "다른 카테고리나 상태를 선택해 보세요.";
      }
      return;
    }

    if (els.emptyState) els.emptyState.classList.add("is-hidden");
    const isOwner = canDeleteFaqs(adminUser);

    els.tableBody.innerHTML = filtered.map((item) => {
      const status = isValidFaqStatus(item.status) ? item.status : "draft";
      const statusClass = status === "published"
        ? "status-success"
        : (status === "hidden" ? "status-warning" : "status-next");
      const statusLabel = FAQ_STATUS_LABELS[status] || status;
      const answer = typeof item.answer === "string" ? item.answer.replace(/\s+/g, " ").trim() : "";
      const answerPreview = answer.length > 70 ? answer.slice(0, 70) + "…" : answer;

      let actions = `<button type="button" class="btn-action-edit" data-faq-action="edit" data-faq-id="${escapeHtml(item.id)}">수정</button>`;
      if (status !== "hidden") {
        actions += `<button type="button" class="btn-action-hide" data-faq-action="hide" data-faq-id="${escapeHtml(item.id)}">숨김</button>`;
      }
      if (isOwner) {
        actions += `<button type="button" class="btn-action-delete" data-faq-action="delete" data-faq-id="${escapeHtml(item.id)}">삭제</button>`;
      }

      return `
        <tr data-faq-id="${escapeHtml(item.id)}">
          <td class="admin-crud-order-cell">
            <span class="admin-crud-order-value">${normalizeSortOrder(item.sortOrder)}</span>
            <span class="admin-crud-order-btns">
              <button type="button" class="btn-action-order" data-faq-action="up" data-faq-id="${escapeHtml(item.id)}" title="위로 이동" aria-label="위로 이동">▲</button>
              <button type="button" class="btn-action-order" data-faq-action="down" data-faq-id="${escapeHtml(item.id)}" title="아래로 이동" aria-label="아래로 이동">▼</button>
            </span>
          </td>
          <td><span class="service-badge">${escapeHtml(item.category || "-")}</span></td>
          <td class="admin-crud-main-cell">
            <strong class="admin-crud-title">${escapeHtml(item.question || "")}</strong>
            <span class="admin-crud-subtext">${escapeHtml(answerPreview)}</span>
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
      ? target.closest("button[data-faq-action]")
      : null;
    if (!btn) return;

    const action = btn.getAttribute("data-faq-action");
    const id = btn.getAttribute("data-faq-id");
    const item = allFaqs.find((faq) => faq.id === id);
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
      if (!confirm(`'${item.question || "FAQ"}' 항목을 숨김 처리하시겠습니까?\n숨김 처리 즉시 /faq/ 에서 내려갑니다.`)) return;
      try {
        btn.disabled = true;
        await setFaqStatus(id, "hidden", adminUser);
        showAlert("FAQ를 숨김 처리했습니다.", "success");
        await refresh({ hideAlert: false });
      } catch (err) {
        showAlert("숨김 처리에 실패했습니다: " + (err && err.message ? err.message : err));
        btn.disabled = false;
      }
      return;
    }

    if (action === "delete") {
      if (!canDeleteFaqs(adminUser)) {
        showAlert("FAQ 삭제는 owner(최고관리자)만 할 수 있습니다.");
        return;
      }
      if (!confirm(`'${item.question || "FAQ"}' 항목을 완전히 삭제하시겠습니까?\n삭제한 FAQ는 되돌릴 수 없습니다.`)) return;
      try {
        btn.disabled = true;
        await deleteFaq(id, adminUser);
        if (els.id && els.id.value === id) closeForm();
        showAlert("FAQ를 삭제했습니다.", "success");
        await refresh({ hideAlert: false });
      } catch (err) {
        showAlert("삭제에 실패했습니다: " + (err && err.message ? err.message : err));
        btn.disabled = false;
      }
    }
  }

  async function moveItem(id, direction) {
    const plan = computeReorderPlan(allFaqs, id, direction);
    if (plan.length === 0) return;
    try {
      await applyFaqSortOrders(plan, adminUser);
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
      if (els.formTitle) els.formTitle.textContent = "FAQ 수정";
      if (els.submitBtn) els.submitBtn.textContent = "수정 저장";
      if (els.question) els.question.value = item.question || "";
      if (els.answer) els.answer.value = item.answer || "";
      if (els.category) els.category.value = item.category || "";
      if (els.sortOrder) els.sortOrder.value = String(normalizeSortOrder(item.sortOrder));
      if (els.status) els.status.value = isValidFaqStatus(item.status) ? item.status : "draft";
    } else {
      if (els.formTitle) els.formTitle.textContent = "새 FAQ 등록";
      if (els.submitBtn) els.submitBtn.textContent = "FAQ 등록";
      const activeCategory = els.categoryFilter ? els.categoryFilter.value : "all";
      if (els.category) els.category.value = activeCategory && activeCategory !== "all" ? activeCategory : "";
      if (els.sortOrder) els.sortOrder.value = String(nextFaqSortOrder(allFaqs));
      if (els.status) els.status.value = "draft";
    }

    if (els.formWrap) {
      els.formWrap.classList.remove("is-hidden");
      if (typeof els.formWrap.scrollIntoView === "function") {
        els.formWrap.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    }
    if (els.question && typeof els.question.focus === "function") els.question.focus();
  }

  function closeForm() {
    if (els.formWrap) els.formWrap.classList.add("is-hidden");
    if (els.form) els.form.reset();
    if (els.id) els.id.value = "";
  }

  async function onSubmit(event) {
    event.preventDefault();
    hideAlert();

    const faqId = els.id ? els.id.value.trim() : "";
    const data = {
      question: els.question ? els.question.value : "",
      answer: els.answer ? els.answer.value : "",
      category: els.category ? els.category.value : "",
      sortOrder: els.sortOrder ? els.sortOrder.value : "0",
      status: els.status ? els.status.value : "draft"
    };

    const errors = validateFaqInput(data);
    if (errors.length > 0) {
      showAlert(errors.join(" "));
      return;
    }

    if (els.submitBtn) els.submitBtn.disabled = true;
    try {
      if (faqId) {
        await updateFaq(faqId, data, adminUser);
        showAlert("FAQ를 수정했습니다.", "success");
      } else {
        await createFaq(data, adminUser);
        showAlert("새 FAQ를 등록했습니다.", "success");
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
      els.tableBody.innerHTML = `<tr><td colspan="6" class="text-center py-4">${escapeHtml(message)}</td></tr>`;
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
