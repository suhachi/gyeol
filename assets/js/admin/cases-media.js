/**
 * ==========================================================================
 * 청소전문가의모임 -결- 작업사례 폼 현장 사진 업로더 (Phase F4)
 * --------------------------------------------------------------------------
 * - 대상 DOM: admin/cases/new/index.html · admin/cases/edit/index.html 의
 *   #caseMediaSection (개인정보 검수 체크리스트 + 4개 슬롯)
 * - 슬롯: coverImage(1장) / beforeImages(N장) / afterImages(N장) / galleryImages(N장)
 * - 흐름: 체크리스트 5항목 모두 확인 → 파일 선택 → Canvas 압축·WebP 변환(EXIF 제거)
 *         → Storage 업로드(진행률) → { url, path, alt, caption } 목록 유지
 * - 개별 삭제 시 Storage 객체도 함께 삭제
 * - '가리기' 버튼: 모달에서 사각형을 그려 모자이크 마스킹 후 재업로드
 * - 저장 시 cases-form.js 가 getPayload() 로 imageStatus(ready/deferred) 와
 *   4개 슬롯 데이터를 받아 Firestore 문서에 반영
 * ==========================================================================
 */

import { MEDIA_SLOTS } from "./cases-service.js";
import {
    compressImage,
    formatBytes,
    isAllowedImageFile,
    normalizeMaskRect
} from "./image-compressor.js";
import {
    uploadCaseImage,
    deleteStorageObject,
    describeStorageError
} from "./media-service.js";

const MIN_MASK_SIZE = 0.01; // 정규화 좌표 기준 최소 사각형 크기

/**
 * 작업사례 폼 사진 업로더 초기화
 * @param {{ caseId: string, existingCase?: Object|null }} options
 */
export function initCasesMediaUploader({ caseId, existingCase = null } = {}) {
    const slots = {
        cover: [],
        before: [],
        after: [],
        gallery: []
    };

    let consentGranted = false;
    let localSeq = 0;
    // 수정 모드에서 화면에서만 지운 기존 이미지의 Storage 경로 — 저장 성공 후 실제 삭제
    // (저장하지 않고 나가면 Firestore 문서의 참조가 깨지지 않도록 즉시 삭제하지 않음)
    const pendingStorageDeletes = [];

    const consentCheckboxes = Array.from(document.querySelectorAll(".admin-media-consent-check"));

    // ----------------------------------------------------------------------
    // 기존 작업사례 이미지 → 로컬 상태로 복원 (수정 모드)
    // ----------------------------------------------------------------------
    if (existingCase) {
        MEDIA_SLOTS.forEach((slot) => {
            if (slot.multiple) {
                const list = Array.isArray(existingCase[slot.field]) ? existingCase[slot.field] : [];
                list.forEach((img) => {
                    const item = createRestoredItem(slot.category, img);
                    if (item) slots[slot.category].push(item);
                });
            } else {
                const item = createRestoredItem(slot.category, existingCase[slot.field]);
                if (item) slots[slot.category].push(item);
            }
        });
    }

    // ----------------------------------------------------------------------
    // 개인정보 검수 체크리스트 — 5개 항목 모두 체크해야 업로드 버튼 활성화
    // ----------------------------------------------------------------------
    consentCheckboxes.forEach((cb) => cb.addEventListener("change", refreshConsentState));
    refreshConsentState();

    function refreshConsentState() {
        consentGranted = consentCheckboxes.length > 0 && consentCheckboxes.every((cb) => cb.checked);

        MEDIA_SLOTS.forEach((slot) => {
            const els = getSlotEls(slot.category);
            if (els.button) els.button.disabled = !consentGranted;
            if (els.input) els.input.disabled = !consentGranted;
        });

        const statusEl = document.getElementById("mediaConsentStatus");
        if (statusEl) {
            const checked = consentCheckboxes.filter((cb) => cb.checked).length;
            if (consentGranted) {
                statusEl.textContent = `확인 완료 (${checked}/${consentCheckboxes.length}) — 이제 사진을 선택해 업로드할 수 있습니다.`;
            } else {
                statusEl.textContent = `확인 ${checked}/${consentCheckboxes.length} — 5개 항목을 모두 체크해야 업로드 버튼이 활성화됩니다.`;
            }
            statusEl.classList.toggle("is-ready", consentGranted);
        }
    }

    // ----------------------------------------------------------------------
    // 슬롯별 파일 선택 / 업로드 버튼 바인딩
    // ----------------------------------------------------------------------
    MEDIA_SLOTS.forEach((slot) => {
        const els = getSlotEls(slot.category);

        if (els.button && els.input) {
            els.button.addEventListener("click", () => {
                if (!consentGranted) {
                    window.alert("개인정보 검수 체크리스트 5개 항목을 모두 확인해야 사진을 업로드할 수 있습니다.");
                    return;
                }
                els.input.click();
            });
        }

        if (els.input) {
            els.input.addEventListener("change", async () => {
                const files = Array.from(els.input.files || []);
                els.input.value = "";
                if (files.length === 0) return;

                if (!consentGranted) {
                    window.alert("개인정보 검수 체크리스트 5개 항목을 모두 확인해야 사진을 업로드할 수 있습니다.");
                    return;
                }

                if (!slot.multiple) {
                    await handleSingleSlotFiles(slot, files.slice(0, 1));
                } else {
                    await addFilesToSlot(slot, files);
                }
            });
        }

        if (els.list) {
            els.list.addEventListener("click", (e) => {
                const btn = e.target.closest("[data-media-action]");
                if (!btn) return;
                const itemId = btn.getAttribute("data-item-id");
                const action = btn.getAttribute("data-media-action");
                handleItemAction(slot.category, itemId, action);
            });

            els.list.addEventListener("input", (e) => {
                const input = e.target.closest("[data-media-field]");
                if (!input) return;
                const itemId = input.getAttribute("data-item-id");
                const field = input.getAttribute("data-media-field");
                const item = findItem(slot.category, itemId);
                if (item && (field === "alt" || field === "caption")) {
                    item[field] = input.value;
                }
            });

            // alt/caption 입력 중 Enter 로 폼이 제출되지 않도록 방지
            els.list.addEventListener("keydown", (e) => {
                if (e.key === "Enter" && e.target.closest("[data-media-field]")) {
                    e.preventDefault();
                }
            });
        }
    });

    // 초기 렌더 (수정 모드 기존 이미지 표시)
    MEDIA_SLOTS.forEach((slot) => renderSlot(slot.category));

    // ----------------------------------------------------------------------
    // 슬롯 DOM 헬퍼
    // ----------------------------------------------------------------------
    function getSlotEls(category) {
        return {
            input: document.getElementById(`${category}FileInput`),
            button: document.getElementById(`${category}UploadBtn`),
            list: document.getElementById(`${category}ImageList`),
            empty: document.getElementById(`${category}Empty`),
            count: document.getElementById(`${category}Count`)
        };
    }

    function findItem(category, itemId) {
        return slots[category].find((item) => item.id === itemId) || null;
    }

    function createRestoredItem(category, img) {
        if (!img || typeof img !== "object") return null;
        const url = typeof img.url === "string" ? img.url.trim() : "";
        const path = typeof img.path === "string" ? img.path.trim() : "";
        if (!url || !path) return null;

        return {
            id: `local_${++localSeq}`,
            category,
            sourceFile: null,
            status: "done",
            progress: 100,
            error: null,
            url,
            path,
            alt: typeof img.alt === "string" ? img.alt : "",
            caption: typeof img.caption === "string" ? img.caption : "",
            previewUrl: url,
            objectUrl: false,
            persisted: true,      // Firestore 문서에 이미 저장된 이미지
            masks: [],
            originalSize: 0,
            compressedSize: 0,
            width: 0,
            height: 0
        };
    }

    function createLocalItem(category, file) {
        const previewUrl = URL.createObjectURL(file);
        return {
            id: `local_${Date.now()}_${++localSeq}`,
            category,
            sourceFile: file,
            status: "compressing",
            progress: 0,
            error: null,
            url: "",
            path: "",
            alt: "",
            caption: "",
            previewUrl,
            objectUrl: true,
            persisted: false,     // 이번 세션에서 새로 업로드한 이미지 (아직 문서 미저장)
            masks: [],
            originalSize: file.size || 0,
            compressedSize: 0,
            width: 0,
            height: 0,
            fileName: file.name || "photo"
        };
    }

    function setPreviewBlob(item, blob) {
        if (item.objectUrl && item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
        }
        item.previewUrl = URL.createObjectURL(blob);
        item.objectUrl = true;
    }

    function releasePreview(item) {
        if (item.objectUrl && item.previewUrl) {
            URL.revokeObjectURL(item.previewUrl);
        }
        item.objectUrl = false;
        item.previewUrl = "";
    }

    // ----------------------------------------------------------------------
    // 업로드 파이프라인
    // ----------------------------------------------------------------------
    async function handleSingleSlotFiles(slot, files) {
        if (!files.length) return;
        if (slots[slot.category].length >= 1) {
            const existing = slots[slot.category][0];
            if (existing.status === "compressing" || existing.status === "uploading") {
                window.alert("기존 대표 이미지 업로드가 끝난 뒤 교체해 주세요.");
                return;
            }
            const ok = window.confirm(
                "대표 이미지가 이미 등록되어 있습니다. 선택한 사진으로 교체하시겠습니까?\n(기존 대표 이미지는 Storage에서도 삭제됩니다)"
            );
            if (!ok) return;
            await removeItem(slot.category, existing.id, { skipConfirm: true });
        }
        await addFilesToSlot(slot, files);
    }

    async function addFilesToSlot(slot, files) {
        for (const file of files) {
            const item = createLocalItem(slot.category, file);
            slots[slot.category].push(item);
            renderSlot(slot.category);
            // 파일을 순서대로 하나씩 압축·업로드 (진행률 가시성 확보)
            await processItem(slot.category, item);
        }
    }

    async function processItem(category, item) {
        if (!isAllowedImageFile(item.sourceFile)) {
            item.status = "error";
            item.error = "JPG · PNG · WebP 이미지만 업로드할 수 있습니다.";
            renderSlot(category);
            return;
        }

        try {
            item.status = "compressing";
            item.error = null;
            item.progress = 0;
            renderSlot(category);

            const result = await compressImage(item.sourceFile, { masks: item.masks });
            item.compressedSize = result.compressedSize;
            item.width = result.width;
            item.height = result.height;
            setPreviewBlob(item, result.blob);

            item.status = "uploading";
            item.progress = 0;
            renderSlot(category);

            const uploaded = await uploadCaseImage({
                caseId,
                category,
                blob: result.blob,
                contentType: result.mimeType,
                onProgress: (percent) => {
                    item.progress = percent;
                    updateProgressUi(item);
                }
            });

            item.url = uploaded.url;
            item.path = uploaded.path;
            item.progress = 100;
            item.status = "done";
            renderSlot(category);
        } catch (err) {
            console.error("[Case Media Upload Error]", err);
            item.status = "error";
            item.error = err?.code ? describeStorageError(err) : (err?.message || "사진 처리 중 오류가 발생했습니다.");
            renderSlot(category);
        }
    }

    async function removeItem(category, itemId, options = {}) {
        const list = slots[category];
        const index = list.findIndex((item) => item.id === itemId);
        if (index === -1) return false;
        const item = list[index];

        if (item.status === "compressing" || item.status === "uploading") {
            window.alert("사진 업로드가 완료된 뒤 삭제해 주세요.");
            return false;
        }

        if (!options.skipConfirm && !window.confirm("이 사진을 삭제하시겠습니까?\nStorage에 업로드된 파일도 함께 삭제됩니다.")) {
            return false;
        }

        if (item.path) {
            if (item.persisted) {
                // 기존 문서에 연결된 이미지: 저장 버튼을 눌러 문서가 갱신된 뒤 flushPendingDeletes() 에서 삭제
                if (!pendingStorageDeletes.includes(item.path)) {
                    pendingStorageDeletes.push(item.path);
                }
            } else {
                try {
                    await deleteStorageObject(item.path, { ignoreNotFound: true });
                } catch (err) {
                    window.alert("Storage 파일 삭제에 실패했습니다: " + describeStorageError(err));
                    return false;
                }
            }
        }

        releasePreview(item);
        list.splice(index, 1);
        renderSlot(category);
        return true;
    }

    async function moveItem(category, itemId, direction) {
        const list = slots[category];
        const index = list.findIndex((item) => item.id === itemId);
        if (index === -1) return;
        const target = index + direction;
        if (target < 0 || target >= list.length) return;
        const [moved] = list.splice(index, 1);
        list.splice(target, 0, moved);
        renderSlot(category);
    }

    function handleItemAction(category, itemId, action) {
        if (!itemId || !action) return;
        if (action === "up") {
            moveItem(category, itemId, -1);
        } else if (action === "down") {
            moveItem(category, itemId, 1);
        } else if (action === "delete") {
            removeItem(category, itemId);
        } else if (action === "mask") {
            const item = findItem(category, itemId);
            if (item) openMaskModal(category, item);
        }
    }

    function updateProgressUi(item) {
        const listEl = getSlotEls(item.category).list;
        if (!listEl) return;
        const card = listEl.querySelector(`[data-item-id="${item.id}"]`);
        if (!card) return;
        const progressEl = card.querySelector("[data-item-progress]");
        const textEl = card.querySelector("[data-item-progress-text]");
        if (progressEl) progressEl.value = item.progress;
        if (textEl) textEl.textContent = `${item.progress}%`;
    }

    // ----------------------------------------------------------------------
    // 슬롯 렌더링
    // ----------------------------------------------------------------------
    function renderSlot(category) {
        const slot = MEDIA_SLOTS.find((s) => s.category === category);
        const els = getSlotEls(category);
        if (!slot) return;

        const list = slots[category];

        if (els.count) {
            els.count.textContent = slot.multiple ? `${list.length}장` : `${list.length} / 1`;
        }
        if (els.empty) {
            els.empty.classList.toggle("is-hidden", list.length > 0);
        }
        if (!els.list) return;

        els.list.innerHTML = list
            .map((item, index) => renderItemCard(slot, item, index, list.length))
            .join("");
    }

    function renderItemCard(slot, item, index, total) {
        const id = escapeHtml(item.id);
        const previewSrc = safeMediaUrl(item.previewUrl);
        const altText = escapeHtml(item.alt || `${slot.shortLabel} 현장 사진 미리보기`);
        const isPending = item.status === "compressing" || item.status === "uploading";

        let statusHtml = "";
        if (item.status === "compressing") {
            statusHtml = `
                <div class="admin-media-status">
                    <span class="status-badge status-info">압축·변환 중...</span>
                    <progress class="admin-media-progress" max="100" value="0"></progress>
                </div>`;
        } else if (item.status === "uploading") {
            statusHtml = `
                <div class="admin-media-status">
                    <span class="status-badge status-info">업로드 중 <span data-item-progress-text>${item.progress}%</span></span>
                    <progress class="admin-media-progress" max="100" value="${item.progress}" data-item-progress></progress>
                </div>`;
        } else if (item.status === "done") {
            statusHtml = `
                <div class="admin-media-status">
                    <span class="status-badge status-success">업로드 완료</span>
                </div>`;
        } else if (item.status === "error") {
            statusHtml = `
                <div class="admin-media-status">
                    <span class="status-badge status-warning">업로드 실패</span>
                    <p class="admin-media-error">${escapeHtml(item.error || "알 수 없는 오류")}</p>
                </div>`;
        }

        let infoText = "";
        if (item.status === "done") {
            const sizeText = item.compressedSize > 0
                ? `원본 ${formatBytes(item.originalSize)} → 변환 ${formatBytes(item.compressedSize)}${item.width ? ` (${item.width}×${item.height})` : ""}`
                : "기존 업로드 이미지";
            infoText = `${sizeText} · ${item.path}`;
        } else if (item.fileName) {
            infoText = `${item.fileName} · 원본 ${formatBytes(item.originalSize)}`;
        }

        const maskDisabled = item.status !== "done" ? "disabled" : "";
        const deleteDisabled = isPending ? "disabled" : "";
        const upDisabled = index === 0 || isPending ? "disabled" : "";
        const downDisabled = index === total - 1 || isPending ? "disabled" : "";

        return `
            <article class="admin-media-item" data-item-id="${id}">
                <div class="admin-media-item-thumb">
                    <img src="${escapeHtml(previewSrc)}" alt="${altText}" class="admin-media-item-img" loading="lazy">
                </div>
                <div class="admin-media-item-body">
                    ${statusHtml}
                    <div class="form-group admin-media-field">
                        <label for="mediaAlt_${id}">대체 텍스트 (alt)</label>
                        <input type="text" class="admin-input admin-media-meta-input" id="mediaAlt_${id}"
                            data-media-field="alt" data-item-id="${id}" value="${escapeHtml(item.alt)}"
                            placeholder="예: 해운대구 아파트 입주청소 후 주방 싱크대" maxlength="150">
                    </div>
                    <div class="form-group admin-media-field">
                        <label for="mediaCaption_${id}">설명 (caption)</label>
                        <input type="text" class="admin-input admin-media-meta-input" id="mediaCaption_${id}"
                            data-media-field="caption" data-item-id="${id}" value="${escapeHtml(item.caption)}"
                            placeholder="예: 싱크대 하부장 내부 기름때 제거 후" maxlength="200">
                    </div>
                    ${infoText ? `<p class="admin-media-item-info">${escapeHtml(infoText)}</p>` : ""}
                    <div class="admin-media-item-actions">
                        <button type="button" class="admin-icon-btn" data-media-action="up" data-item-id="${id}" ${upDisabled}>↑ 위로</button>
                        <button type="button" class="admin-icon-btn" data-media-action="down" data-item-id="${id}" ${downDisabled}>↓ 아래로</button>
                        <button type="button" class="admin-icon-btn" data-media-action="mask" data-item-id="${id}" ${maskDisabled}>가리기</button>
                        <button type="button" class="btn-action-hide" data-media-action="delete" data-item-id="${id}" ${deleteDisabled}>삭제</button>
                    </div>
                </div>
            </article>`;
    }

    // ----------------------------------------------------------------------
    // 개인정보 가리기(모자이크) 모달
    // ----------------------------------------------------------------------
    const maskModal = createMaskModal();

    function openMaskModal(category, item) {
        if (item.status !== "done") return;
        maskModal.open({
            category,
            item,
            onApply: async (masks, onProgress) => applyMasksToItem(category, item, masks, onProgress)
        });
    }

    async function applyMasksToItem(category, item, masks, onProgress) {
        // 1. 원본 소스 확보: 같은 세션이면 원본 File, 아니면 업로드된 파일을 내려받아 사용
        let sourceBlob = item.sourceFile;
        if (!sourceBlob) {
            const res = await fetch(item.url);
            if (!res.ok) throw new Error("업로드된 이미지를 불러올 수 없습니다.");
            sourceBlob = await res.blob();
        }

        onProgress?.("가리기 영역 모자이크 처리 중...");
        const result = await compressImage(sourceBlob, { masks });

        const previousPath = item.path;
        onProgress?.("가린 이미지 업로드 중... 0%");

        const uploaded = await uploadCaseImage({
            caseId,
            category,
            blob: result.blob,
            contentType: result.mimeType,
            onProgress: (percent) => onProgress?.(`가린 이미지 업로드 중... ${percent}%`)
        });

        // 기존 Storage 객체 정리
        if (previousPath && previousPath !== uploaded.path) {
            if (item.persisted) {
                // 문서에 연결던 기존 경로는 저장 성공 후 삭제되도록 보류
                if (!pendingStorageDeletes.includes(previousPath)) {
                    pendingStorageDeletes.push(previousPath);
                }
            } else {
                try {
                    await deleteStorageObject(previousPath, { ignoreNotFound: true });
                } catch (err) {
                    console.warn("[Case Media Mask] Old object delete failed:", err);
                }
            }
        }

        item.url = uploaded.url;
        item.path = uploaded.path;
        item.persisted = false; // 새 경로는 저장 후에 문서에 반영됨
        item.masks = masks;
        item.compressedSize = result.compressedSize;
        item.width = result.width;
        item.height = result.height;
        setPreviewBlob(item, result.blob);
        item.status = "done";
        item.progress = 100;

        renderSlot(category);
    }

    // ----------------------------------------------------------------------
    // 저장용 데이터 / 차단 사유
    // ----------------------------------------------------------------------
    function getBlockingReason() {
        const all = MEDIA_SLOTS.flatMap((slot) => slots[slot.category]);

        if (all.some((item) => item.status === "compressing" || item.status === "uploading")) {
            return "사진 압축·업로드가 진행 중입니다. 완료된 후 저장해 주세요.";
        }
        if (all.some((item) => item.status === "error")) {
            return "업로드에 실패한 사진이 있습니다. 실패한 사진을 삭제한 뒤 다시 저장해 주세요.";
        }
        if (all.some((item) => item.status === "done" && (!item.url || !item.path))) {
            return "사진 업로드 정보가 불완전합니다. 해당 사진을 삭제하고 다시 업로드해 주세요.";
        }
        return null;
    }

    function getPayload() {
        const toMeta = (item) => ({
            url: item.url,
            path: item.path,
            alt: (item.alt || "").trim(),
            caption: (item.caption || "").trim()
        });

        const coverItems = slots.cover.filter((item) => item.status === "done" && item.url && item.path);
        const beforeImages = slots.before.filter((item) => item.status === "done" && item.url && item.path).map(toMeta);
        const afterImages = slots.after.filter((item) => item.status === "done" && item.url && item.path).map(toMeta);
        const galleryImages = slots.gallery.filter((item) => item.status === "done" && item.url && item.path).map(toMeta);
        const coverImage = coverItems.length > 0 ? toMeta(coverItems[0]) : null;

        const count = (coverImage ? 1 : 0) + beforeImages.length + afterImages.length + galleryImages.length;

        return {
            imageStatus: count > 0 ? "ready" : "deferred",
            coverImage,
            beforeImages,
            afterImages,
            galleryImages
        };
    }

    /**
     * 저장 성공 후 호출: 화면에서 제거된 기존 Storage 객체를 실제 삭제
     * @returns {Promise<{ deleted: number, failed: string[] }>}
     */
    async function flushPendingDeletes() {
        const targets = pendingStorageDeletes.splice(0, pendingStorageDeletes.length);
        const failed = [];
        let deleted = 0;
        for (const path of targets) {
            try {
                await deleteStorageObject(path, { ignoreNotFound: true });
                deleted++;
            } catch (err) {
                console.warn("[Case Media] Pending storage delete failed:", path, err);
                failed.push(`${path} (${describeStorageError(err)})`);
            }
        }
        return { deleted, failed };
    }

    return {
        getPayload,
        getBlockingReason,
        refreshConsentState,
        flushPendingDeletes,
        hasPendingUploads: () => Boolean(getBlockingReason())
    };
}

// ==========================================================================
// 개인정보 가리기 모달 (DOM 동적 생성 — HTML 인라인 스타일 없음)
// ==========================================================================
function createMaskModal() {
    let modalEl = null;
    let imgEl = null;
    let canvasEl = null;
    let infoEl = null;
    let applyBtn = null;
    let undoBtn = null;
    let clearBtn = null;

    let state = null; // { category, item, masks, dragStart, dragging, applying, onApply, onApplied }
    let resizeHandler = null;

    function ensureDom() {
        if (modalEl) return;

        modalEl = document.createElement("div");
        modalEl.id = "maskModal";
        modalEl.className = "admin-modal is-hidden";
        modalEl.setAttribute("role", "dialog");
        modalEl.setAttribute("aria-modal", "true");
        modalEl.setAttribute("aria-labelledby", "maskModalTitle");
        modalEl.innerHTML = `
            <div class="admin-modal-backdrop" data-mask-dismiss="true"></div>
            <div class="admin-modal-dialog">
                <div class="admin-modal-header">
                    <h3 id="maskModalTitle">개인정보 가리기 (모자이크)</h3>
                    <button type="button" class="admin-modal-close" id="maskModalCloseBtn" aria-label="닫기">×</button>
                </div>
                <div class="admin-modal-body">
                    <p class="admin-modal-desc">가릴 영역(차량번호·동호수·얼굴·도어락 등)을 사진 위에서 드래그해 사각형을 그리세요. 여러 영역을 지정할 수 있으며, [적용]을 누르면 해당 영역이 모자이크 처리되어 다시 업로드됩니다.</p>
                    <div class="admin-mask-stage">
                        <img id="maskPreviewImage" class="admin-mask-image" alt="가리기 편집 미리보기">
                        <canvas id="maskOverlay" class="admin-mask-overlay"></canvas>
                    </div>
                    <p class="admin-modal-info" id="maskInfo">지정된 영역 0개</p>
                </div>
                <div class="admin-modal-footer">
                    <button type="button" class="btn-secondary" id="maskUndoBtn">마지막 영역 취소</button>
                    <button type="button" class="btn-secondary" id="maskClearBtn">전체 초기화</button>
                    <button type="button" class="btn-primary" id="maskApplyBtn">적용</button>
                    <button type="button" class="btn-secondary" id="maskCancelBtn">닫기</button>
                </div>
            </div>`;
        document.body.appendChild(modalEl);

        imgEl = modalEl.querySelector("#maskPreviewImage");
        canvasEl = modalEl.querySelector("#maskOverlay");
        infoEl = modalEl.querySelector("#maskInfo");
        applyBtn = modalEl.querySelector("#maskApplyBtn");
        undoBtn = modalEl.querySelector("#maskUndoBtn");
        clearBtn = modalEl.querySelector("#maskClearBtn");

        modalEl.querySelector("#maskModalCloseBtn").addEventListener("click", close);
        modalEl.querySelector("#maskCancelBtn").addEventListener("click", close);
        modalEl.querySelector("[data-mask-dismiss]").addEventListener("click", close);

        undoBtn.addEventListener("click", () => {
            if (!state || state.applying) return;
            state.masks.pop();
            updateInfo();
            drawOverlay();
        });

        clearBtn.addEventListener("click", () => {
            if (!state || state.applying) return;
            state.masks = [];
            updateInfo();
            drawOverlay();
        });

        applyBtn.addEventListener("click", onApplyClick);

        imgEl.addEventListener("load", () => setupCanvas());
        imgEl.addEventListener("error", () => {
            if (infoEl) infoEl.textContent = "미리보기 이미지를 불러올 수 없습니다.";
        });

        canvasEl.addEventListener("pointerdown", onPointerDown);
        canvasEl.addEventListener("pointermove", onPointerMove);
        canvasEl.addEventListener("pointerup", onPointerUp);
        canvasEl.addEventListener("pointercancel", onPointerCancel);
    }

    function open({ category, item, onApply }) {
        ensureDom();
        state = {
            category,
            item,
            masks: Array.isArray(item.masks) ? item.masks.map((m) => ({ ...m })) : [],
            dragStart: null,
            dragging: null,
            applying: false,
            onApply
        };

        applyBtn.disabled = false;
        applyBtn.textContent = "적용";
        undoBtn.disabled = false;
        clearBtn.disabled = false;

        modalEl.classList.remove("is-hidden");
        document.body.classList.add("admin-modal-open");

        updateInfo();
        const src = safeMediaUrl(item.previewUrl || item.url);
        imgEl.src = src;

        if (imgEl.complete && imgEl.naturalWidth > 0) {
            // 캐시된 이미지 즉시 표시
            window.requestAnimationFrame(() => setupCanvas());
        }

        resizeHandler = () => {
            if (!modalEl || modalEl.classList.contains("is-hidden")) return;
            setupCanvas();
        };
        window.addEventListener("resize", resizeHandler);
    }

    function close() {
        if (!state || state.applying) return;
        modalEl.classList.add("is-hidden");
        document.body.classList.remove("admin-modal-open");
        if (resizeHandler) {
            window.removeEventListener("resize", resizeHandler);
            resizeHandler = null;
        }
        imgEl.removeAttribute("src");
        state = null;
    }

    function setupCanvas() {
        if (!state || !imgEl || !canvasEl) return;
        const rect = imgEl.getBoundingClientRect();
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        if (w < 1 || h < 1) return;
        if (canvasEl.width !== w || canvasEl.height !== h) {
            canvasEl.width = w;
            canvasEl.height = h;
        }
        drawOverlay();
    }

    function drawOverlay() {
        if (!canvasEl) return;
        const ctx = canvasEl.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        if (!state) return;

        const rects = state.masks.slice();
        if (state.dragging) rects.push(state.dragging);

        rects.forEach((r) => {
            const x = r.x * canvasEl.width;
            const y = r.y * canvasEl.height;
            const w = r.w * canvasEl.width;
            const h = r.h * canvasEl.height;
            ctx.fillStyle = "rgba(27, 67, 50, 0.45)";
            ctx.fillRect(x, y, w, h);
            ctx.lineWidth = 2;
            ctx.strokeStyle = "#d8f3dc";
            ctx.strokeRect(x + 1, y + 1, Math.max(0, w - 2), Math.max(0, h - 2));
        });
    }

    function updateInfo() {
        if (!infoEl || !state) return;
        const count = state.masks.length;
        infoEl.textContent = count > 0
            ? `지정된 가리기 영역 ${count}개 — [적용]을 누르면 모자이크 처리 후 다시 업로드됩니다.`
            : "가릴 영역을 사진 위에서 드래그해 사각형을 그리세요.";
    }

    function toNormalized(evt) {
        const rect = canvasEl.getBoundingClientRect();
        const x = rect.width > 0 ? (evt.clientX - rect.left) / rect.width : 0;
        const y = rect.height > 0 ? (evt.clientY - rect.top) / rect.height : 0;
        return {
            x: Math.min(1, Math.max(0, x)),
            y: Math.min(1, Math.max(0, y))
        };
    }

    function onPointerDown(evt) {
        if (!state || state.applying) return;
        if (evt.pointerType === "mouse" && evt.button !== 0) return;
        evt.preventDefault();
        try {
            canvasEl.setPointerCapture(evt.pointerId);
        } catch (err) {
            // pointer capture 미지원 환경 무시
        }
        const p = toNormalized(evt);
        state.dragStart = p;
        state.dragging = { x: p.x, y: p.y, w: 0, h: 0 };
        drawOverlay();
    }

    function onPointerMove(evt) {
        if (!state || !state.dragStart) return;
        evt.preventDefault();
        const p = toNormalized(evt);
        const s = state.dragStart;
        state.dragging = {
            x: Math.min(s.x, p.x),
            y: Math.min(s.y, p.y),
            w: Math.abs(p.x - s.x),
            h: Math.abs(p.y - s.y)
        };
        drawOverlay();
    }

    function onPointerUp(evt) {
        if (!state || !state.dragStart) return;
        const p = toNormalized(evt);
        const s = state.dragStart;
        state.dragStart = null;
        state.dragging = null;

        const rect = normalizeMaskRect({
            x: Math.min(s.x, p.x),
            y: Math.min(s.y, p.y),
            w: Math.abs(p.x - s.x),
            h: Math.abs(p.y - s.y)
        });

        if (rect && rect.w >= MIN_MASK_SIZE && rect.h >= MIN_MASK_SIZE) {
            state.masks.push(rect);
        }
        updateInfo();
        drawOverlay();
    }

    function onPointerCancel() {
        if (!state) return;
        state.dragStart = null;
        state.dragging = null;
        drawOverlay();
    }

    async function onApplyClick() {
        if (!state || state.applying) return;
        if (state.masks.length === 0) {
            window.alert("가릴 영역을 하나 이상 지정해 주세요. 사진 위에서 드래그해 사각형을 그리면 됩니다.");
            return;
        }

        const { masks, onApply } = state;
        state.applying = true;
        applyBtn.disabled = true;
        undoBtn.disabled = true;
        clearBtn.disabled = true;
        applyBtn.textContent = "적용 중...";

        try {
            await onApply(masks, (message) => {
                if (infoEl) infoEl.textContent = message;
            });

            // 적용 완료 → 모달 닫기 (state.applying 해제 후 close)
            state.applying = false;
            applyBtn.disabled = false;
            applyBtn.textContent = "적용";
            undoBtn.disabled = false;
            clearBtn.disabled = false;
            close();
            window.alert("가리기(모자이크)가 적용되어 사진이 다시 업로드되었습니다.");
        } catch (err) {
            console.error("[Case Media Mask Apply Error]", err);
            state.applying = false;
            applyBtn.disabled = false;
            applyBtn.textContent = "적용";
            undoBtn.disabled = false;
            clearBtn.disabled = false;
            const msg = err?.code ? describeStorageError(err) : (err?.message || "가리기 적용 중 오류가 발생했습니다.");
            if (infoEl) infoEl.textContent = "오류: " + msg;
            window.alert("가리기 적용에 실패했습니다: " + msg);
        }
    }

    return { open };
}

// ==========================================================================
// 공통 유틸
// ==========================================================================
function safeMediaUrl(url) {
    const value = String(url || "").trim();
    if (value.startsWith("blob:") || value.startsWith("https://")) return value;
    return "";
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
