/**
 * 대시보드 운영 현황 매니저 (Phase F7 · #view-overview)
 * ---------------------------------------------------------------------------
 * - dashboard.js 가 initOverviewManager({ adminUser }) 로 초기화하고
 *   대시보드 뷰 활성화/시딩 완료 시 refresh() 를 호출한다.
 * - 모든 표시 문자열은 textContent 로만 반영한다 (XSS 안전).
 */

import { fetchOverviewStats } from "./overview-service.js";
import {
  getAuditTargetLabel,
  getAuditActionLabel,
  formatAuditTimestamp
} from "./audit-service.js";

function setText(el, value) {
  if (el) el.textContent = value === null || value === undefined ? "-" : String(value);
}

/**
 * 대시보드 운영 현황 초기화
 * @param {{ adminUser?: { uid: string, role: string } }} options
 * @returns {{ refresh: () => Promise<void> }}
 */
export function initOverviewManager({ adminUser } = {}) {
  const els = {
    root: document.getElementById("view-overview"),
    refreshBtn: document.getElementById("btnRefreshOverview"),
    casesTotal: document.getElementById("overviewCasesTotal"),
    casesApproved: document.getElementById("overviewCasesApproved"),
    faqsTotal: document.getElementById("overviewFaqsTotal"),
    faqsPublished: document.getElementById("overviewFaqsPublished"),
    pricingTotal: document.getElementById("overviewPricingTotal"),
    pricingPublished: document.getElementById("overviewPricingPublished"),
    inquiriesNew: document.getElementById("overviewInquiriesNew"),
    inquiriesTotal: document.getElementById("overviewInquiriesTotal"),
    auditCount: document.getElementById("overviewAuditCount"),
    auditLatest: document.getElementById("overviewAuditLatest"),
    recentLogs: document.getElementById("overviewRecentLogs"),
    error: document.getElementById("overviewError")
  };

  let loading = false;
  let bound = false;

  if (!els.root) return { refresh: async () => {} };

  if (els.refreshBtn && !bound) {
    bound = true;
    els.refreshBtn.addEventListener("click", () => {
      refresh();
    });
  }

  return { refresh };

  async function refresh() {
    if (loading) return;
    loading = true;
    if (els.refreshBtn) els.refreshBtn.disabled = true;
    try {
      const stats = await fetchOverviewStats();
      render(stats);
    } catch (err) {
      console.warn("[overview-manager] 현황 조회 실패:", err && err.message ? err.message : err);
      showError("운영 현황을 불러오지 못했습니다.");
    } finally {
      loading = false;
      if (els.refreshBtn) els.refreshBtn.disabled = false;
    }
  }

  function render(stats) {
    const cases = (stats && stats.cases) || { total: 0, approved: 0 };
    const faqs = (stats && stats.faqs) || { total: 0, published: 0 };
    const pricing = (stats && stats.pricingCards) || { total: 0, published: 0 };
    const inquiries = (stats && stats.inquiries) || { total: 0, new: 0 };
    const recentLogs = Array.isArray(stats && stats.recentLogs) ? stats.recentLogs : [];

    setText(els.casesTotal, cases.total);
    setText(els.casesApproved, cases.approved);
    setText(els.faqsTotal, faqs.total);
    setText(els.faqsPublished, faqs.published);
    setText(els.pricingTotal, pricing.total);
    setText(els.pricingPublished, pricing.published);
    setText(els.inquiriesNew, inquiries.new !== undefined ? inquiries.new : 0);
    setText(els.inquiriesTotal, inquiries.total !== undefined ? inquiries.total : 0);
    setText(els.auditCount, stats && stats.auditTotal !== undefined ? stats.auditTotal : recentLogs.length);

    if (recentLogs.length > 0) {
      const latest = recentLogs[0];
      setText(els.auditLatest, latest.summary || "-");
    } else {
      setText(els.auditLatest, "기록 없음");
    }

    renderRecentLogs(recentLogs);

    const errors = Array.isArray(stats && stats.errors) ? stats.errors : [];
    if (errors.length > 0) {
      showError(errors.join(" "));
    } else {
      hideError();
    }
  }

  function renderRecentLogs(logs) {
    if (!els.recentLogs) return;
    els.recentLogs.textContent = "";

    if (!logs || logs.length === 0) {
      const empty = document.createElement("li");
      empty.className = "admin-overview-log-empty";
      empty.textContent = "아직 기록된 활동 로그가 없습니다.";
      els.recentLogs.appendChild(empty);
      return;
    }

    logs.forEach((log) => {
      const item = document.createElement("li");
      item.className = "admin-overview-log-item";

      const badge = document.createElement("span");
      badge.className = "service-badge";
      badge.textContent = getAuditTargetLabel(log.targetType);

      const action = document.createElement("span");
      action.className = "status-badge audit-action-" + String(log.action || "update");
      action.textContent = getAuditActionLabel(log.action);

      const summary = document.createElement("span");
      summary.className = "admin-overview-log-summary";
      summary.textContent = log.summary || "-";

      const meta = document.createElement("span");
      meta.className = "admin-overview-log-meta";
      const actor = log.actorEmail || log.actorUid || "-";
      meta.textContent = `${actor} · ${formatAuditTimestamp(log.createdAt)}`;

      item.appendChild(badge);
      item.appendChild(action);
      item.appendChild(summary);
      item.appendChild(meta);
      els.recentLogs.appendChild(item);
    });
  }

  function showError(message) {
    if (!els.error) return;
    els.error.textContent = message;
    els.error.classList.remove("is-hidden");
  }

  function hideError() {
    if (!els.error) return;
    els.error.classList.add("is-hidden");
    els.error.textContent = "";
  }
}
