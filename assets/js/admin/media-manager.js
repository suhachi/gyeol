/**
 * ==========================================================================
 * 청소전문가의모임 -결- 미디어 관리 갤러리 뷰 (Phase F4, FN-FUT-F4-05)
 * --------------------------------------------------------------------------
 * - 대시보드 #view-media 패널에 표시
 * - cases 컬렉션의 coverImage / beforeImages / afterImages / galleryImages 를
 *   모아 썸네일 그리드로 조회
 * - 연결된 작업사례 확인·편집 링크 제공
 * - editor 이상: 사진 삭제(Firestore 연결 해제 + Storage 객체 삭제)
 * - Storage cases/ 하위 파일 목록과 대조해 미연결(고아) 파일 정리
 * ==========================================================================
 */

import { listCases, removeImageFromCase, MEDIA_SLOTS } from "./cases-service.js";
import { listCaseStorageFiles, deleteStorageObject, describeStorageError } from "./media-service.js";

const CATEGORY_BADGE = {
    cover: "status-owner",
    before: "status-warning",
    after: "status-success",
    gallery: "status-info",
    orphan: "status-next"
};

const CATEGORY_LABEL = {
    cover: "커버",
    before: "Before",
    after: "After",
    gallery: "갤러리",
    orphan: "미연결(고아)"
};

/**
 * 미디어 관리 뷰 초기화
 * @param {{ adminUser: { uid:string, role:string, email?:string } }} options
 * @returns {{ refresh: () => Promise<void> }}
 */
export function initMediaManager({ adminUser }) {
    const canEdit = adminUser?.role === "owner" || adminUser?.role === "editor";

    const els = {
        categoryFilter: document.getElementById("mediaCategoryFilter"),
        caseFilter: document.getElementById("mediaCaseFilter"),
        refreshBtn: document.getElementById("btnRefreshMedia"),
        stats: document.getElementById("mediaStats"),
        alert: document.getElementById("mediaAlert"),
        loading: document.getElementById("mediaLoading"),
        empty: document.getElementById("mediaEmpty"),
        grid: document.getElementById("mediaGrid"),
        note: document.getElementById("mediaOrphanNote")
    };

    let linkedItems = [];
    let orphanItems = [];
    let orphanError = null;
    let loading = false;
    let initialized = false;

    bindEvents();

    return { refresh };

    function bindEvents() {
        if (initialized) return;
        initialized = true;

        if (els.categoryFilter) {
            els.categoryFilter.addEventListener("change", render);
        }
        if (els.caseFilter) {
            els.caseFilter.addEventListener("change", render);
        }
        if (els.refreshBtn) {
            els.refreshBtn.addEventListener("click", () => refresh());
        }
        if (els.grid) {
            els.grid.addEventListener("click", onGridClick);
        }
    }

    async function refresh() {
        if (loading) return;
        loading = true;

        setLoadingState(true);
        hideAlert();

        try {
            const cases = await listCases();
            linkedItems = collectLinkedItems(cases);

            // Storage 전체 파일 목록과 대조하여 미연결(고아) 파일 판별
            orphanError = null;
            orphanItems = [];
            try {
                const storageFiles = await listCaseStorageFiles();
                const referencedPaths = new Set(linkedItems.map((item) => item.path));
                orphanItems = storageFiles
                    .filter((file) => !referencedPaths.has(file.path))
                    .map((file) => ({
                        source: "orphan",
                        caseId: "",
                        caseTitle: "미연결(고아) 파일",
                        caseSlug: "",
                        caseStatus: "",
                        category: "orphan",
                        url: file.url || "",
                        path: file.path,
                        alt: "",
                        caption: ""
                    }));
            } catch (err) {
                console.warn("[Media Manager] Storage list failed:", err);
                orphanError = describeStorageError(err);
            }

            populateCaseFilter(cases);
            render();
        } catch (err) {
            console.error("[Media Manager Load Error]", err);
            showAlert("미디어 목록을 불러오는 중 오류가 발생했습니다: " + (err?.code ? describeStorageError(err) : (err?.message || err)));
        } finally {
            loading = false;
            setLoadingState(false);
        }
    }

    function collectLinkedItems(cases) {
        const items = [];

        cases.forEach((caseItem) => {
            MEDIA_SLOTS.forEach((slot) => {
                const value = caseItem[slot.field];
                const list = slot.multiple
                    ? (Array.isArray(value) ? value : [])
                    : (value ? [value] : []);

                list.forEach((img) => {
                    if (!img || typeof img !== "object") return;
                    const path = typeof img.path === "string" ? img.path.trim() : "";
                    const url = typeof img.url === "string" ? img.url.trim() : "";
                    if (!path) return;

                    items.push({
                        source: "case",
                        caseId: caseItem.id,
                        caseTitle: caseItem.title || "(제목 없음)",
                        caseSlug: caseItem.slug || "",
                        caseStatus: caseItem.status || "draft",
                        category: slot.category,
                        url,
                        path,
                        alt: typeof img.alt === "string" ? img.alt : "",
                        caption: typeof img.caption === "string" ? img.caption : ""
                    });
                });
            });
        });

        return items;
    }

    function populateCaseFilter(cases) {
        if (!els.caseFilter) return;

        const previousValue = els.caseFilter.value || "all";
        const withImages = new Map();
        linkedItems.forEach((item) => {
            if (item.caseId) withImages.set(item.caseId, item.caseTitle);
        });

        const options = ['<option value="all">전체 사례</option>'];
        cases.forEach((c) => {
            if (!withImages.has(c.id)) return;
            options.push(`<option value="${escapeHtml(c.id)}">${escapeHtml(withImages.get(c.id))}</option>`);
        });

        els.caseFilter.innerHTML = options.join("");

        const stillExists = Array.from(els.caseFilter.options).some((opt) => opt.value === previousValue);
        els.caseFilter.value = stillExists ? previousValue : "all";
    }

    function render() {
        if (!els.grid) return;

        const categoryValue = els.categoryFilter ? els.categoryFilter.value : "all";
        const caseValue = els.caseFilter ? els.caseFilter.value : "all";

        let items;
        if (categoryValue === "orphan") {
            items = orphanItems.slice();
        } else {
            const linked = linkedItems.filter((item) => {
                if (categoryValue !== "all" && item.category !== categoryValue) return false;
                if (caseValue !== "all" && item.caseId !== caseValue) return false;
                return true;
            });
            // 전체 보기에서는 미연결(고아) 파일도 함께 표시 (특정 사례/구분 선택 시 제외)
            const includeOrphans = categoryValue === "all" && caseValue === "all";
            items = includeOrphans ? [...linked, ...orphanItems] : linked;
        }

        // 통계
        if (els.stats) {
            const linkedCaseCount = new Set(linkedItems.map((i) => i.caseId)).size;
            const orphanCountText = orphanError ? "확인 불가" : `${orphanItems.length}장`;
            els.stats.innerHTML = `
                <span class="admin-media-stat">연결된 사진 <strong>${linkedItems.length}</strong>장</span>
                <span class="admin-media-stat">연결된 작업사례 <strong>${linkedCaseCount}</strong>건</span>
                <span class="admin-media-stat">미연결(고아) 파일 <strong>${escapeHtml(orphanCountText)}</strong></span>
                ${!canEdit ? '<span class="admin-media-stat admin-media-stat-readonly">조회 전용 (삭제는 editor 이상 가능)</span>' : ""}
            `;
        }

        // Storage 목록 조회 실패 안내
        if (els.note) {
            if (orphanError) {
                els.note.textContent = "미연결 파일 점검 불가: " + orphanError;
                els.note.classList.remove("is-hidden");
            } else {
                els.note.textContent = "";
                els.note.classList.add("is-hidden");
            }
        }

        if (items.length === 0) {
            els.grid.innerHTML = "";
            if (els.empty) {
                els.empty.classList.remove("is-hidden");
                els.empty.textContent = categoryValue === "orphan"
                    ? "미연결(고아) 파일이 없습니다."
                    : "표시할 미디어가 없습니다.";
            }
            return;
        }

        if (els.empty) els.empty.classList.add("is-hidden");

        els.grid.innerHTML = items.map((item) => renderCard(item)).join("");
    }

    function renderCard(item) {
        const isOrphan = item.source === "orphan";
        const label = CATEGORY_LABEL[item.category] || item.category;
        const badgeClass = CATEGORY_BADGE[item.category] || "status-next";
        const imgSrc = safeUrl(item.url);

        const thumbHtml = imgSrc
            ? `<img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(item.alt || "현장 사진 썸네일")}" class="admin-media-gallery-img" loading="lazy">`
            : `<div class="admin-media-gallery-noimg">미리보기 없음</div>`;

        const caseLine = isOrphan
            ? '<span class="admin-media-case admin-media-case-orphan">연결된 작업사례 없음</span>'
            : `<a href="/admin/cases/edit/?id=${encodeURIComponent(item.caseId)}" class="admin-media-case">${escapeHtml(item.caseTitle)}</a>`;

        const metaLines = [];
        if (item.alt) metaLines.push(`<p class="admin-media-gallery-text"><strong>alt:</strong> ${escapeHtml(item.alt)}</p>`);
        if (item.caption) metaLines.push(`<p class="admin-media-gallery-text"><strong>caption:</strong> ${escapeHtml(item.caption)}</p>`);

        let actions = "";
        if (canEdit) {
            if (!isOrphan) {
                actions += `<a href="/admin/cases/edit/?id=${encodeURIComponent(item.caseId)}" class="btn-action-edit">사례 편집</a> `;
            }
            actions += `<button type="button" class="btn-action-hide" data-media-delete="true"
                data-source="${escapeHtml(item.source)}"
                data-case-id="${escapeHtml(item.caseId || "")}"
                data-category="${escapeHtml(item.category)}"
                data-path="${escapeHtml(item.path || "")}"
                data-url="${escapeHtml(item.url || "")}">${isOrphan ? "파일 삭제" : "사진 삭제"}</button>`;
        }

        return `
            <article class="admin-media-gallery-card" data-media-path="${escapeHtml(item.path || "")}">
                <div class="admin-media-gallery-thumb">${thumbHtml}</div>
                <div class="admin-media-gallery-body">
                    <div class="admin-media-gallery-badges">
                        <span class="status-badge ${badgeClass}">${escapeHtml(label)}</span>
                    </div>
                    ${caseLine}
                    ${metaLines.join("")}
                    <p class="admin-media-gallery-path" title="${escapeHtml(item.path || "")}">${escapeHtml(item.path || "")}</p>
                    <div class="admin-media-gallery-actions">${actions || '<span class="text-muted">조회 전용</span>'}</div>
                </div>
            </article>
        `;
    }

    async function onGridClick(e) {
        const btn = e.target.closest("[data-media-delete]");
        if (!btn) return;

        if (!canEdit) {
            window.alert("미디어 정리는 editor 이상 권한이 필요합니다.");
            return;
        }

        const source = btn.getAttribute("data-source");
        const caseId = btn.getAttribute("data-case-id");
        const category = btn.getAttribute("data-category");
        const path = btn.getAttribute("data-path");
        if (!path) return;

        const message = source === "orphan"
            ? "연결되지 않은 Storage 파일을 삭제하시겠습니까?\n(이 작업은 되돌릴 수 없습니다)"
            : "이 사진을 작업사례에서 삭제하고 Storage 파일도 제거하시겠습니까?";
        if (!window.confirm(message)) return;

        btn.disabled = true;
        hideAlert();

        try {
            if (source === "orphan") {
                await deleteStorageObject(path);
            } else {
                await removeImageFromCase(caseId, category, path, adminUser);
                try {
                    await deleteStorageObject(path, { ignoreNotFound: true });
                } catch (storageErr) {
                    console.warn("[Media Manager] Storage delete failed:", storageErr);
                    window.alert("작업사례에서는 사진 연결을 해제했지만 Storage 파일 삭제에는 실패했습니다: " + describeStorageError(storageErr));
                }
            }
            await refresh();
        } catch (err) {
            console.error("[Media Manager Delete Error]", err);
            showAlert("삭제 처리 중 오류가 발생했습니다: " + (err?.code ? describeStorageError(err) : (err?.message || err)));
            btn.disabled = false;
        }
    }

    function setLoadingState(isLoading) {
        if (els.loading) els.loading.classList.toggle("is-hidden", !isLoading);
        if (els.refreshBtn) {
            els.refreshBtn.disabled = isLoading;
            els.refreshBtn.textContent = isLoading ? "불러오는 중..." : "새로고침";
        }
        if (isLoading && els.empty) els.empty.classList.add("is-hidden");
    }

    function showAlert(message) {
        if (!els.alert) return;
        els.alert.textContent = message;
        els.alert.classList.remove("is-hidden");
    }

    function hideAlert() {
        if (!els.alert) return;
        els.alert.textContent = "";
        els.alert.classList.add("is-hidden");
    }
}

function safeUrl(url) {
    const value = String(url || "").trim();
    return value.startsWith("https://") ? value : "";
}

function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
