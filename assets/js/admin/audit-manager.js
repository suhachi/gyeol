/**
 * 감사 로그 관리자 화면 (Phase F7 · 운영 감사로그)
 * ---------------------------------------------------------------------------
 * - 대시보드 #view-audit 패널에서 동작 (viewer 이상 조회 — firestore.rules isViewer)
 * - 최신순 조회 · 대상 유형(targetType) / 액션(action) 필터
 * - 기록은 읽기 전용이다 (수정/삭제 버튼 없음 · rules 에서도 update/delete 전면 거부)
 * - 모든 동적 문자열은 escapeHtml() 경유
 */

import {
  listAuditLogs,
  canViewAuditLogs,
  getAuditTargetLabel,
  getAuditActionLabel,
  formatAuditTimestamp,
  AUDIT_TARGET_LABELS,
  AUDIT_ACTION_LABELS
} from "./audit-service.js";

function escapeHtml(value) {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncateText(value, maxLength) {
  const text = typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "…";
}

function roleLabel(role) {
  if (role === "owner") return "owner";
  if (role === "editor") return "editor";
  if (role === "viewer") return "viewer";
  return role || "-";
}

/**
 * 감사 로그 뷰 초기화
 * @param {{ adminUser: { uid: string, role: string, email?: string } }} options
 * @returns {{ refresh: () => Promise<void> }}
 */
export function initAuditManager({ adminUser } = {}) {
  const els = {
    accessDenied: document.getElementById("auditAccessDenied"),
    body: document.getElementById("auditManagerBody"),
    targetTypeFilter: document.getElementById("auditTargetTypeFilter"),
    actionFilter: document.getElementById("auditActionFilter"),
    refreshBtn: document.getElementById("btnRefreshAudit"),
    stats: document.getElementById("auditStats"),
    alert: document.getElementById("auditAlert"),
    tableBody: document.getElementById("auditTableBody"),
    emptyState: document.getElementById("auditEmptyState"),
    emptyTitle: document.getElementById("auditEmptyTitle"),
    emptyDesc: document.getElementById("auditEmptyDesc")
  };

  let allLogs = [];
  let loading = false;
  let pendingRefresh = false;
  let initialized = false;

  if (!canViewAuditLogs(adminUser)) {
    if (els.accessDenied) els.accessDenied.classList.remove("is-hidden");
    if (els.body) els.body.classList.add("is-hidden");
    return { refresh: async () => {} };
  }

  bindEvents();

  return { refresh };

  function bindEvents() {
    if (initialized) return;
    initialized = true;

    if (els.targetTypeFilter) {
      els.targetTypeFilter.addEventListener("change", () => {
        hideAlert();
        refresh();
      });
    }
    if (els.actionFilter) {
      els.actionFilter.addEventListener("change", () => {
        hideAlert();
        refresh();
      });
    }
    if (els.refreshBtn) {
      els.refreshBtn.addEventListener("click", () => {
        hideAlert();
        refresh();
      });
    }
  }

  async function refresh() {
    if (loading) {
      pendingRefresh = true;
      return;
    }
    loading = true;
    pendingRefresh = false;
    setLoadingRow("감사 로그를 불러오는 중입니다...");

    try {
      const items = await listAuditLogs({
        targetType: els.targetTypeFilter ? els.targetTypeFilter.value : "all",
        action: els.actionFilter ? els.actionFilter.value : "all"
      });
      allLogs = Array.isArray(items) ? items : [];
      renderTable();
    } catch (err) {
      console.error("[Audit Manager Load Error]", err);
      setLoadingRow("감사 로그를 불러오는 중 오류가 발생했습니다.");
      showAlert("감사 로그를 불러오지 못했습니다: " + (err && err.message ? err.message : err));
    } finally {
      loading = false;
      if (pendingRefresh) {
        pendingRefresh = false;
        refresh();
      }
    }
  }

  function renderTable() {
    if (!els.tableBody) return;

    if (els.stats) {
      els.stats.textContent = `표시 ${allLogs.length}건`;
    }

    if (allLogs.length === 0) {
      els.tableBody.innerHTML = "";
      if (els.emptyState) els.emptyState.classList.remove("is-hidden");
      const isFiltered = (els.targetTypeFilter && els.targetTypeFilter.value !== "all")
        || (els.actionFilter && els.actionFilter.value !== "all");
      if (els.emptyTitle) {
        els.emptyTitle.textContent = isFiltered ? "선택한 조건에 맞는 감사 로그가 없습니다." : "감사 로그가 없습니다.";
      }
      if (els.emptyDesc) {
        els.emptyDesc.textContent = isFiltered
          ? "다른 대상 유형이나 액션을 선택해 보세요."
          : "관리자 화면에서 사례·FAQ·가격 카드·설정을 변경하면 이곳에 자동으로 기록됩니다.";
      }
      return;
    }

    if (els.emptyState) els.emptyState.classList.add("is-hidden");

    els.tableBody.innerHTML = allLogs.map((log) => {
      const targetTypeLabel = getAuditTargetLabel(log.targetType);
      const actionLabel = getAuditActionLabel(log.action);
      const actionClass = "audit-action-" + escapeHtml(log.action || "update");
      const targetTitle = log.targetLabel || log.targetId || "-";
      const targetId = log.targetId && log.targetId !== targetTitle ? log.targetId : "";
      const actor = log.actorEmail || log.actorUid || "-";
      const actorMeta = log.actorEmail && log.actorUid ? log.actorUid : "";

      return `
        <tr data-audit-id="${escapeHtml(log.id)}" data-audit-target="${escapeHtml(log.targetType)}" data-audit-action="${escapeHtml(log.action)}">
          <td class="admin-crud-date">${escapeHtml(formatAuditTimestamp(log.createdAt))}</td>
          <td><span class="service-badge">${escapeHtml(targetTypeLabel)}</span></td>
          <td class="admin-crud-main-cell">
            <strong class="admin-crud-title">${escapeHtml(truncateText(targetTitle, 60))}</strong>
            ${targetId ? `<span class="admin-crud-subtext">${escapeHtml(targetId)}</span>` : ""}
          </td>
          <td><span class="status-badge ${actionClass}">${escapeHtml(actionLabel)}</span></td>
          <td class="admin-crud-main-cell audit-summary-cell">${escapeHtml(truncateText(log.summary || "", 120))}</td>
          <td class="admin-crud-main-cell">
            <span class="admin-crud-subtext">${escapeHtml(truncateText(actor, 60))}</span>
            <span class="admin-crud-subtext">${escapeHtml(roleLabel(log.actorRole))}${actorMeta ? " · " + escapeHtml(String(actorMeta).slice(0, 12)) : ""}</span>
          </td>
        </tr>
      `;
    }).join("");
  }

  function setLoadingRow(message) {
    if (els.emptyState) els.emptyState.classList.add("is-hidden");
    if (els.tableBody) {
      els.tableBody.innerHTML = `<tr><td colspan="6" class="text-center py-4">${escapeHtml(message)}</td></tr>`;
    }
    if (els.stats) els.stats.textContent = "";
  }

  function showAlert(message) {
    if (!els.alert) return;
    els.alert.textContent = message;
    els.alert.classList.remove("is-hidden", "is-success");
  }

  function hideAlert() {
    if (!els.alert) return;
    els.alert.classList.add("is-hidden");
    els.alert.classList.remove("is-success");
    els.alert.textContent = "";
  }
}

/** 필터 옵션 라벨 (정적 HTML 옵션과 서비스 상수의 정합성 검증용) */
export const AUDIT_FILTER_OPTIONS = {
  targetTypes: AUDIT_TARGET_LABELS,
  actions: AUDIT_ACTION_LABELS
};
