/**
 * 온라인 문의 관리자 화면 (Phase F8 · FN-FUT-F8-01)
 * ---------------------------------------------------------------------------
 * - 대시보드 #view-inquiries 패널에서 동작 (viewer 이상 조회 — firestore.rules isViewer)
 * - viewer: 목록·상세 조회 전용 (상태 변경·메모 저장·삭제 불가)
 * - editor 이상: 상태 변경(신규→연락완료→견적발송→종결) · 관리자 메모 저장
 * - owner: 문의 물리 삭제 버튼 노출 (규칙상 삭제도 owner 전용)
 * - 상태별 필터 · 검색 · 상세 모달 · 상태 변경/삭제 시 감사 로그 훅(서비스 레이어)
 * - 모든 동적 문자열은 escapeHtml() 경유 (XSS 방지)
 */

import {
  listInquiries,
  updateInquiry,
  deleteInquiry,
  filterInquiries,
  countInquiriesByStatus,
  validateInquiryUpdate,
  canViewInquiries,
  canManageInquiries,
  canDeleteInquiries,
  isValidInquiryStatus,
  getInquiryStatusLabel,
  compareInquiryOrder,
  inquiryTimeMillis,
  INQUIRY_STATUS_LABELS,
  INQUIRY_MEMO_MAX_LENGTH
} from "./inquiries-service.js";

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDateTime(value) {
  const ms = inquiryTimeMillis(value);
  if (!ms) return "-";
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return "-";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function statusBadgeClass(status) {
  if (status === "new") return "status-warning";
  if (status === "contacted") return "status-info";
  if (status === "quoted") return "status-owner";
  if (status === "closed") return "status-success";
  return "status-next";
}

function truncateText(value, maxLength) {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "…";
}

function buildTelHref(phone) {
  const digits = String(phone || "").replace(/[^0-9+]/g, "");
  return digits ? `tel:${digits}` : "";
}

/**
 * 문의 관리 뷰 초기화
 * @param {{ adminUser: { uid: string, role: string, email?: string } }} options
 * @returns {{ refresh: () => Promise<void> }}
 */
export function initInquiriesManager({ adminUser } = {}) {
  const els = {
    accessDenied: document.getElementById("inquiryAccessDenied"),
    body: document.getElementById("inquiryManagerBody"),
    statusFilter: document.getElementById("inquiryStatusFilter"),
    search: document.getElementById("inquirySearch"),
    refreshBtn: document.getElementById("btnRefreshInquiries"),
    stats: document.getElementById("inquiryStats"),
    alert: document.getElementById("inquiryAlert"),
    tableBody: document.getElementById("inquiriesTableBody"),
    emptyState: document.getElementById("inquiriesEmptyState"),
    emptyTitle: document.getElementById("inquiriesEmptyTitle"),
    emptyDesc: document.getElementById("inquiriesEmptyDesc"),
    modal: document.getElementById("inquiryDetailModal"),
    backdrop: document.getElementById("inquiryDetailBackdrop"),
    modalClose: document.getElementById("inquiryDetailClose"),
    detailTitle: document.getElementById("inquiryDetailTitle"),
    detailCreatedAt: document.getElementById("inquiryDetailCreatedAt"),
    detailName: document.getElementById("inquiryDetailName"),
    detailPhone: document.getElementById("inquiryDetailPhone"),
    detailRegion: document.getElementById("inquiryDetailRegion"),
    detailServiceType: document.getElementById("inquiryDetailServiceType"),
    detailMessage: document.getElementById("inquiryDetailMessage"),
    detailPrivacy: document.getElementById("inquiryDetailPrivacy"),
    detailStatus: document.getElementById("inquiryDetailStatus"),
    detailMemo: document.getElementById("inquiryDetailMemo"),
    detailReadonlyNote: document.getElementById("inquiryDetailReadonlyNote"),
    detailUpdatedAt: document.getElementById("inquiryDetailUpdatedAt"),
    detailUpdatedBy: document.getElementById("inquiryDetailUpdatedBy"),
    detailAlert: document.getElementById("inquiryDetailAlert"),
    saveBtn: document.getElementById("btnSaveInquiry"),
    closeBtn: document.getElementById("btnCloseInquiry"),
    deleteBtn: document.getElementById("btnDeleteInquiry")
  };

  const canManage = canManageInquiries(adminUser);
  const canDelete = canDeleteInquiries(adminUser);

  let allInquiries = [];
  let activeId = null;
  let loading = false;
  let pendingRefresh = false;
  let initialized = false;

  if (!canViewInquiries(adminUser)) {
    if (els.accessDenied) els.accessDenied.classList.remove("is-hidden");
    if (els.body) els.body.classList.add("is-hidden");
    return { refresh: async () => {} };
  }

  bindEvents();

  return { refresh };

  function bindEvents() {
    if (initialized) return;
    initialized = true;

    if (els.statusFilter) els.statusFilter.addEventListener("change", renderTable);
    if (els.search) els.search.addEventListener("input", renderTable);
    if (els.refreshBtn) els.refreshBtn.addEventListener("click", () => { hideAlert(); refresh(); });
    if (els.tableBody) els.tableBody.addEventListener("click", onTableClick);

    if (els.backdrop) els.backdrop.addEventListener("click", closeDetail);
    if (els.modalClose) els.modalClose.addEventListener("click", closeDetail);
    if (els.closeBtn) els.closeBtn.addEventListener("click", closeDetail);
    if (els.saveBtn) els.saveBtn.addEventListener("click", saveDetail);
    if (els.deleteBtn) els.deleteBtn.addEventListener("click", deleteDetail);
    if (typeof document !== "undefined" && document.addEventListener) {
      document.addEventListener("keydown", (event) => {
        if (event && event.key === "Escape" && els.modal && !els.modal.classList.contains("is-hidden")) {
          closeDetail();
        }
      });
    }
  }

  async function refresh(options = {}) {
    if (loading) {
      pendingRefresh = true;
      return;
    }
    loading = true;
    pendingRefresh = false;
    if (options.hideAlert !== false) hideAlert();
    setLoadingRow("문의 목록을 불러오는 중입니다...");

    try {
      const items = await listInquiries();
      allInquiries = (Array.isArray(items) ? items : []).slice().sort(compareInquiryOrder);
      renderTable();
      if (activeId && els.modal && !els.modal.classList.contains("is-hidden")) {
        const current = allInquiries.find((item) => item.id === activeId);
        if (current) {
          fillDetail(current, { keepAlert: true });
        } else {
          closeDetail();
        }
      }
    } catch (err) {
      console.error("[Inquiries Manager Load Error]", err);
      setLoadingRow("문의 목록을 불러오는 중 오류가 발생했습니다.");
      showAlert("문의 목록을 불러오지 못했습니다: " + (err && err.message ? err.message : err));
    } finally {
      loading = false;
      if (pendingRefresh) {
        pendingRefresh = false;
        refresh();
      }
    }
  }

  function getFilterState() {
    return {
      status: els.statusFilter ? els.statusFilter.value : "all",
      search: els.search ? els.search.value : ""
    };
  }

  function renderTable() {
    if (!els.tableBody) return;
    const counts = countInquiriesByStatus(allInquiries);
    if (els.stats) {
      els.stats.textContent = `전체 ${counts.total}건 · 신규 ${counts.new} · 연락완료 ${counts.contacted} · 견적발송 ${counts.quoted} · 종결 ${counts.closed}`;
    }

    const filters = getFilterState();
    const filtered = filterInquiries(allInquiries, filters);

    if (filtered.length === 0) {
      els.tableBody.innerHTML = "";
      if (els.emptyState) els.emptyState.classList.remove("is-hidden");
      const isFiltered = (filters.status && filters.status !== "all")
        || (filters.search && filters.search.trim().length > 0);
      if (els.emptyTitle) {
        els.emptyTitle.textContent = isFiltered
          ? "선택한 조건에 맞는 문의가 없습니다."
          : "접수된 문의가 없습니다.";
      }
      if (els.emptyDesc) {
        els.emptyDesc.textContent = isFiltered
          ? "다른 상태를 선택하거나 검색어를 지우고 다시 찾아보세요."
          : "홈페이지 /contact/ 에서 온라인 문의가 접수되면 이곳에 표시됩니다.";
      }
      return;
    }

    if (els.emptyState) els.emptyState.classList.add("is-hidden");

    els.tableBody.innerHTML = filtered.map((item) => {
      const status = isValidInquiryStatus(item.status) ? item.status : "new";
      const statusLabel = getInquiryStatusLabel(status);
      const hasMemo = typeof item.adminMemo === "string" && item.adminMemo.trim().length > 0;
      const memoBadge = hasMemo ? '<span class="admin-inquiry-memo-badge">메모</span>' : "";

      return `
        <tr data-inquiry-id="${escapeHtml(item.id)}">
          <td class="admin-crud-date">${escapeHtml(formatDateTime(item.createdAt))}</td>
          <td class="admin-crud-main-cell">
            <strong class="admin-crud-title">${escapeHtml(item.name || "-")}</strong>${memoBadge}
            <span class="admin-crud-subtext">${escapeHtml(truncateText(item.message || "", 50))}</span>
          </td>
          <td>${escapeHtml(item.phone || "-")}</td>
          <td>${escapeHtml(item.region || "-")}</td>
          <td><span class="service-badge">${escapeHtml(item.serviceType || "-")}</span></td>
          <td><span class="status-badge ${statusBadgeClass(status)}">${escapeHtml(statusLabel)}</span></td>
          <td class="admin-table-actions">
            <button type="button" class="btn-action-edit" data-inquiry-action="detail" data-inquiry-id="${escapeHtml(item.id)}">상세</button>
          </td>
        </tr>
      `;
    }).join("");
  }

  function onTableClick(event) {
    const target = event && event.target;
    const btn = target && typeof target.closest === "function"
      ? target.closest("button[data-inquiry-action]")
      : null;
    if (!btn) return;
    const action = btn.getAttribute("data-inquiry-action");
    const id = btn.getAttribute("data-inquiry-id");
    if (action === "detail") {
      openDetail(id);
    }
  }

  function findItem(id) {
    return allInquiries.find((item) => item.id === id) || null;
  }

  function openDetail(id) {
    const item = findItem(id);
    if (!item || !els.modal) {
      showAlert("문의 정보를 찾을 수 없습니다.");
      return;
    }
    activeId = id;
    fillDetail(item, { keepAlert: false });
    els.modal.classList.remove("is-hidden");
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.add("admin-modal-open");
    }
    if (els.modalClose && typeof els.modalClose.focus === "function") els.modalClose.focus();
  }

  function fillDetail(item, options = {}) {
    if (!item) return;
    const status = isValidInquiryStatus(item.status) ? item.status : "new";

    if (els.detailTitle) els.detailTitle.textContent = `문의 상세 — ${item.name || "고객 문의"}`;
    if (els.detailCreatedAt) els.detailCreatedAt.textContent = formatDateTime(item.createdAt);
    if (els.detailName) els.detailName.textContent = item.name || "-";
    if (els.detailPhone) {
      els.detailPhone.textContent = item.phone || "-";
      const href = buildTelHref(item.phone);
      if (href) {
        els.detailPhone.setAttribute("href", href);
      } else {
        els.detailPhone.removeAttribute("href");
      }
    }
    if (els.detailRegion) els.detailRegion.textContent = item.region || "-";
    if (els.detailServiceType) els.detailServiceType.textContent = item.serviceType || "-";
    if (els.detailMessage) els.detailMessage.textContent = item.message || "-";
    if (els.detailPrivacy) {
      els.detailPrivacy.textContent = item.privacyAgreed === true ? "동의함" : "미동의";
    }
    if (els.detailStatus) {
      els.detailStatus.value = status;
      els.detailStatus.disabled = !canManage;
    }
    if (els.detailMemo) {
      els.detailMemo.value = typeof item.adminMemo === "string" ? item.adminMemo : "";
      els.detailMemo.maxLength = INQUIRY_MEMO_MAX_LENGTH;
      els.detailMemo.readOnly = !canManage;
    }
    if (els.detailReadonlyNote) {
      els.detailReadonlyNote.classList.toggle("is-hidden", canManage);
    }
    if (els.saveBtn) {
      els.saveBtn.classList.toggle("is-hidden", !canManage);
    }
    if (els.deleteBtn) {
      els.deleteBtn.classList.toggle("is-hidden", !canDelete);
    }
    if (els.detailUpdatedAt) {
      els.detailUpdatedAt.textContent = item.updatedAt ? formatDateTime(item.updatedAt) : "수정 기록 없음";
    }
    if (els.detailUpdatedBy) {
      els.detailUpdatedBy.textContent = item.updatedBy ? `· ${item.updatedBy}` : "";
    }
    if (!options.keepAlert) hideModalAlert();
  }

  function closeDetail() {
    activeId = null;
    if (els.modal) els.modal.classList.add("is-hidden");
    if (typeof document !== "undefined" && document.body) {
      document.body.classList.remove("admin-modal-open");
    }
    hideModalAlert();
  }

  async function saveDetail() {
    if (!canManage) {
      showModalAlert("조회 전용 권한입니다. 상태 변경과 메모 저장은 editor 이상만 가능합니다.");
      return;
    }
    const item = findItem(activeId);
    if (!item) {
      showModalAlert("문의 정보를 찾을 수 없습니다.");
      return;
    }
    const status = els.detailStatus ? els.detailStatus.value : "";
    const adminMemo = els.detailMemo ? els.detailMemo.value : "";
    const errors = validateInquiryUpdate({ status, adminMemo });
    if (errors.length > 0) {
      showModalAlert(errors.join(" "));
      return;
    }

    const originalLabel = els.saveBtn ? els.saveBtn.textContent : "저장";
    if (els.saveBtn) {
      els.saveBtn.disabled = true;
      els.saveBtn.textContent = "저장 중...";
    }
    try {
      await updateInquiry(activeId, { status, adminMemo }, adminUser, { inquiryLabel: item.name || activeId });
      item.status = status;
      item.adminMemo = typeof adminMemo === "string" ? adminMemo.trim() : "";
      item.updatedAt = new Date().toISOString();
      item.updatedBy = adminUser && adminUser.uid ? adminUser.uid : item.updatedBy;
      renderTable();
      fillDetail(item, { keepAlert: true });
      showModalAlert("문의 처리 내용을 저장했습니다.", "success");
    } catch (err) {
      showModalAlert("저장에 실패했습니다: " + (err && err.message ? err.message : err));
    } finally {
      if (els.saveBtn) {
        els.saveBtn.disabled = false;
        els.saveBtn.textContent = originalLabel;
      }
    }
  }

  async function deleteDetail() {
    if (!canDelete) {
      showModalAlert("문의 삭제는 owner(최고관리자)만 할 수 있습니다.");
      return;
    }
    const item = findItem(activeId);
    if (!item) {
      showModalAlert("문의 정보를 찾을 수 없습니다.");
      return;
    }
    if (!confirm(`'${item.name || "고객 문의"}' 문의를 완전히 삭제하시겠습니까?\n삭제한 문의는 되돌릴 수 없습니다.`)) return;

    if (els.deleteBtn) els.deleteBtn.disabled = true;
    try {
      await deleteInquiry(activeId, adminUser, item.name || activeId);
      closeDetail();
      showAlert("문의를 삭제했습니다.", "success");
      await refresh({ hideAlert: false });
    } catch (err) {
      showModalAlert("삭제에 실패했습니다: " + (err && err.message ? err.message : err));
    } finally {
      if (els.deleteBtn) els.deleteBtn.disabled = false;
    }
  }

  function setLoadingRow(message) {
    if (els.emptyState) els.emptyState.classList.add("is-hidden");
    if (els.tableBody) {
      els.tableBody.innerHTML = `<tr><td colspan="7" class="text-center py-4">${escapeHtml(message)}</td></tr>`;
    }
    if (els.stats) els.stats.textContent = "";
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

  function showModalAlert(message, type = "error") {
    if (!els.detailAlert) return;
    els.detailAlert.textContent = message;
    els.detailAlert.classList.remove("is-hidden", "is-success");
    if (type === "success") els.detailAlert.classList.add("is-success");
  }

  function hideModalAlert() {
    if (!els.detailAlert) return;
    els.detailAlert.classList.add("is-hidden");
    els.detailAlert.classList.remove("is-success");
    els.detailAlert.textContent = "";
  }
}

/** 상태 필터 옵션 라벨 (정적 HTML 옵션과 서비스 상수의 정합성 검증용) */
export const INQUIRY_FILTER_OPTIONS = {
  statuses: INQUIRY_STATUS_LABELS
};
