/**
 * ==========================================================================
 * 청소전문가의모임 -결- 현장 사진 클라이언트 전처리 모듈 (Phase F4)
 * --------------------------------------------------------------------------
 * - Canvas API 로 최대 가로 1920px 리사이즈 후 WebP(quality 0.8) 로 재인코딩
 * - Canvas 재인코딩 과정에서 EXIF 메타데이터(GPS 위치정보 · 촬영기기 정보 등)가
 *   자동으로 제거됩니다. (원본 File/Blob 의 메타데이터는 출력물에 포함되지 않음)
 * - 선택적 사각형 모자이크(픽셀화) 마스킹: 정규화 좌표 { x, y, w, h } (0~1)
 *   배열을 받아 개인정보(차량번호 · 동호수 · 얼굴 · 도어락 등) 영역을 가립니다.
 * - 외부 라이브러리 없이 브라우저 기본 API 만 사용합니다.
 * ==========================================================================
 */

export const MAX_IMAGE_WIDTH = 1920;
export const WEBP_QUALITY = 0.8;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * 허용된 이미지 파일인지 확인 (MIME 타입 기준)
 * @param {File|Blob} file
 * @returns {boolean}
 */
export function isAllowedImageFile(file) {
    if (!file) return false;
    return ALLOWED_IMAGE_MIME_TYPES.includes(String(file.type || "").toLowerCase());
}

/**
 * 바이트 단위를 사람이 읽기 쉬운 문자열로 변환
 * @param {number} bytes
 * @returns {string}
 */
export function formatBytes(bytes) {
    const num = Number(bytes) || 0;
    if (num < 1024) return `${num} B`;
    if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
    return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * 마스킹 사각형 좌표 정규화 (0~1 범위로 제한)
 * @param {{x:number,y:number,w:number,h:number}} rect
 * @returns {{x:number,y:number,w:number,h:number}|null}
 */
export function normalizeMaskRect(rect) {
    if (!rect || typeof rect !== "object") return null;

    let x = Number(rect.x);
    let y = Number(rect.y);
    let w = Number(rect.w);
    let h = Number(rect.h);
    if (![x, y, w, h].every(Number.isFinite)) return null;

    if (w < 0) {
        x += w;
        w = -w;
    }
    if (h < 0) {
        y += h;
        h = -h;
    }

    const x1 = Math.min(1, Math.max(0, x));
    const y1 = Math.min(1, Math.max(0, y));
    const x2 = Math.min(1, Math.max(0, x + w));
    const y2 = Math.min(1, Math.max(0, y + h));
    const nw = x2 - x1;
    const nh = y2 - y1;

    if (nw <= 0 || nh <= 0) return null;

    return {
        x: Number(x1.toFixed(5)),
        y: Number(y1.toFixed(5)),
        w: Number(nw.toFixed(5)),
        h: Number(nh.toFixed(5))
    };
}

/**
 * 캔버스 위에 지정한 사각형 영역을 모자이크(픽셀화) 처리
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} width
 * @param {number} height
 * @param {Array<{x:number,y:number,w:number,h:number}>} masks 정규화 좌표 배열
 */
export function applyMasksToCanvas(ctx, width, height, masks = []) {
    if (!ctx || !Array.isArray(masks) || masks.length === 0) return;

    const sourceCanvas = ctx.canvas;

    masks.forEach((raw) => {
        const rect = normalizeMaskRect(raw);
        if (!rect) return;

        const x = Math.max(0, Math.round(rect.x * width));
        const y = Math.max(0, Math.round(rect.y * height));
        const w = Math.min(width - x, Math.round(rect.w * width));
        const h = Math.min(height - y, Math.round(rect.h * height));
        if (w < 4 || h < 4) return;

        // 가릴 영역의 짧은 변 기준으로 픽셀 블록 크기 결정
        const blockSize = Math.max(12, Math.round(Math.min(w, h) / 8));
        const smallW = Math.max(1, Math.ceil(w / blockSize));
        const smallH = Math.max(1, Math.ceil(h / blockSize));

        const tile = document.createElement("canvas");
        tile.width = smallW;
        tile.height = smallH;
        const tileCtx = tile.getContext("2d");
        if (!tileCtx) return;

        tileCtx.imageSmoothingEnabled = true;
        tileCtx.drawImage(sourceCanvas, x, y, w, h, 0, 0, smallW, smallH);

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tile, 0, 0, smallW, smallH, x, y, w, h);
        ctx.restore();
    });
}

/**
 * File/Blob 을 그릴 수 있는 소스로 디코딩
 * - createImageBitmap 이 있으면 우선 사용 (EXIF 회전 방향 자동 반영)
 * - 실패 시 <img> + ObjectURL 폴백
 * @param {Blob} source
 */
async function decodeImageBlob(source) {
    if (typeof createImageBitmap === "function" && source instanceof Blob) {
        try {
            const bitmap = await createImageBitmap(source, { imageOrientation: "from-image" });
            return {
                drawable: bitmap,
                width: bitmap.width,
                height: bitmap.height,
                release: () => {
                    if (typeof bitmap.close === "function") bitmap.close();
                }
            };
        } catch (err) {
            // 일부 구형 브라우저/이미지 형식은 <img> 폴백으로 재시도
        }
    }

    const objectUrl = URL.createObjectURL(source);
    try {
        const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error("이미지를 불러올 수 없습니다. 지원하지 않는 이미지 형식일 수 있습니다."));
            el.src = objectUrl;
        });
        return {
            drawable: img,
            width: img.naturalWidth || img.width,
            height: img.naturalHeight || img.height,
            release: () => URL.revokeObjectURL(objectUrl)
        };
    } catch (err) {
        URL.revokeObjectURL(objectUrl);
        throw err;
    }
}

function canvasToBlob(canvas, mimeType, quality) {
    return new Promise((resolve) => {
        if (typeof canvas.toBlob !== "function") {
            resolve(null);
            return;
        }
        try {
            canvas.toBlob((blob) => resolve(blob), mimeType, quality);
        } catch (err) {
            resolve(null);
        }
    });
}

/**
 * 현장 사진 압축 · WebP 변환 · EXIF 제거 · 선택적 모자이크 마스킹
 * @param {File|Blob} source 원본 이미지 File 또는 Blob
 * @param {{ maxWidth?: number, quality?: number, mimeType?: string, masks?: Array }} [options]
 * @returns {Promise<{
 *   blob: Blob,
 *   mimeType: string,
 *   width: number,
 *   height: number,
 *   originalWidth: number,
 *   originalHeight: number,
 *   originalSize: number,
 *   compressedSize: number,
 *   masks: Array
 * }>}
 */
export async function compressImage(source, options = {}) {
    if (!source) throw new Error("압축할 이미지가 없습니다.");

    const {
        maxWidth = MAX_IMAGE_WIDTH,
        quality = WEBP_QUALITY,
        mimeType = "image/webp",
        masks = []
    } = options;

    const normalizedMasks = (Array.isArray(masks) ? masks : [])
        .map(normalizeMaskRect)
        .filter(Boolean);

    const decoded = await decodeImageBlob(source);

    try {
        const originalWidth = decoded.width || 0;
        const originalHeight = decoded.height || 0;
        if (!originalWidth || !originalHeight) {
            throw new Error("이미지 크기를 확인할 수 없습니다.");
        }

        // 최대 가로 1920px 이하로 리사이즈 (원본이 더 작으면 확대하지 않음)
        const scale = originalWidth > maxWidth ? maxWidth / originalWidth : 1;
        const targetWidth = Math.max(1, Math.round(originalWidth * scale));
        const targetHeight = Math.max(1, Math.round(originalHeight * scale));

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("이 브라우저에서는 이미지 변환을 지원하지 않습니다.");

        ctx.drawImage(decoded.drawable, 0, 0, targetWidth, targetHeight);

        // 개인정보 영역 모자이크 마스킹
        if (normalizedMasks.length > 0) {
            applyMasksToCanvas(ctx, targetWidth, targetHeight, normalizedMasks);
        }

        let blob = await canvasToBlob(canvas, mimeType, quality);
        let actualMimeType = blob?.type || "";

        // WebP 인코딩 미지원 브라우저는 JPEG 폴백
        if (!blob || (mimeType === "image/webp" && actualMimeType !== "image/webp")) {
            blob = await canvasToBlob(canvas, "image/jpeg", 0.85);
            actualMimeType = blob?.type || "image/jpeg";
        }

        if (!blob) {
            throw new Error("이미지 변환에 실패했습니다. 다른 이미지 파일로 시도해 주세요.");
        }

        if (blob.size > MAX_UPLOAD_BYTES) {
            throw new Error(
                `압축 후 파일 크기가 ${formatBytes(blob.size)} 로 10MB 제한을 초과합니다. 다른 사진을 이용해 주세요.`
            );
        }

        return {
            blob,
            mimeType: actualMimeType,
            width: targetWidth,
            height: targetHeight,
            originalWidth,
            originalHeight,
            originalSize: typeof source.size === "number" ? source.size : 0,
            compressedSize: blob.size,
            masks: normalizedMasks
        };
    } finally {
        decoded.release?.();
    }
}
