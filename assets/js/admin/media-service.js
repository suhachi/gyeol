/**
 * ==========================================================================
 * 청소전문가의모임 -결- 미디어(Storage) 서비스 레이어 (Phase F4)
 * --------------------------------------------------------------------------
 * - Firebase Storage Web SDK v10.12.2 래퍼
 * - 저장 경로 규칙: cases/{caseId}/{category}/{timestamp}_{random}.{ext}
 *   category ∈ cover | before | after | gallery
 * - 업로드: uploadBytesResumable + 진행률 콜백
 * - 삭제: deleteObject (Storage 객체 삭제)
 * - 목록: listAll (미디어 관리 화면의 미연결/고아 파일 점검용)
 * ==========================================================================
 */

import { storage } from "../firebase/firebase-client.js";
import {
    ref,
    uploadBytesResumable,
    getDownloadURL,
    deleteObject,
    listAll
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
import { MAX_UPLOAD_BYTES, formatBytes } from "./image-compressor.js";

export const STORAGE_ROOT = "cases";
export const MEDIA_CATEGORIES = ["cover", "before", "after", "gallery"];

const MIME_EXTENSION_MAP = {
    "image/webp": "webp",
    "image/jpeg": "jpg",
    "image/png": "png"
};
const ALLOWED_CONTENT_TYPES = Object.keys(MIME_EXTENSION_MAP);

/**
 * Storage 업로드용 파일명 생성 (timestamp_random.ext)
 * @param {string} contentType
 * @returns {string}
 */
export function createUploadFileName(contentType) {
    const normalized = String(contentType || "").toLowerCase();
    const ext = MIME_EXTENSION_MAP[normalized] || "webp";
    const timestamp = Date.now();
    const random = Math.random().toString(36).slice(2, 8);
    return `${timestamp}_${random}.${ext}`;
}

/**
 * Storage 저장 경로 생성
 * @param {string} caseId
 * @param {string} category
 * @param {string} fileName
 * @returns {string}
 */
export function buildMediaPath(caseId, category, fileName) {
    return `${STORAGE_ROOT}/${caseId}/${category}/${fileName}`;
}

/**
 * Storage 오류를 사용자 안내용 한국어 메시지로 변환
 * @param {any} error
 * @returns {string}
 */
export function describeStorageError(error) {
    const code = error?.code || "";
    switch (code) {
        case "storage/unauthorized":
            return "Storage 접근 권한이 없습니다. 관리자(owner/editor) 로그인 상태와 storage.rules 배포 여부를 확인해 주세요.";
        case "storage/canceled":
            return "업로드/삭제가 취소되었습니다.";
        case "storage/quota-exceeded":
            return "Storage 저장 공간 한도를 초과했습니다.";
        case "storage/unauthenticated":
            return "로그인 세션이 만료되었습니다. 다시 로그인해 주세요.";
        case "storage/object-not-found":
            return "Storage에서 해당 파일을 찾을 수 없습니다. (이미 삭제되었을 수 있습니다)";
        case "storage/retry-limit-exceeded":
            return "네트워크 오류로 Storage 요청 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.";
        case "storage/invalid-checksum":
            return "업로드 중 파일이 손상되었습니다. 다시 시도해 주세요.";
        case "storage/unknown":
            return `Storage 요청에 실패했습니다. Firebase Console 에서 Storage(Blaze 요금제·버킷)가 활성화되어 있는지 확인해 주세요. (${error?.serverResponse || error?.message || "unknown"})`;
        default:
            return error?.message || "Storage 처리 중 알 수 없는 오류가 발생했습니다.";
    }
}

/**
 * 현장 사진 1장 업로드 (진행률 콜백 포함)
 * @param {{
 *   caseId: string,
 *   category: string,
 *   blob: Blob,
 *   contentType?: string,
 *   fileName?: string,
 *   onProgress?: (percent:number) => void
 * }} params
 * @returns {Promise<{ url: string, path: string, size: number, contentType: string }>}
 */
export function uploadCaseImage({ caseId, category, blob, contentType, fileName, onProgress }) {
    return new Promise((resolve, reject) => {
        if (!caseId) {
            reject(new Error("작업사례 ID가 없어 사진을 업로드할 수 없습니다."));
            return;
        }
        if (!MEDIA_CATEGORIES.includes(category)) {
            reject(new Error(`허용되지 않은 사진 구분입니다: ${category}`));
            return;
        }
        if (!blob) {
            reject(new Error("업로드할 이미지 데이터가 없습니다."));
            return;
        }

        const finalContentType = String(contentType || blob.type || "image/webp").toLowerCase();
        if (!ALLOWED_CONTENT_TYPES.includes(finalContentType)) {
            reject(new Error("JPG · PNG · WebP 이미지만 업로드할 수 있습니다."));
            return;
        }
        if (blob.size <= 0) {
            reject(new Error("비어 있는 파일은 업로드할 수 없습니다."));
            return;
        }
        if (blob.size > MAX_UPLOAD_BYTES) {
            reject(new Error(`파일 크기가 ${formatBytes(blob.size)} 로 10MB 제한을 초과합니다.`));
            return;
        }

        const path = buildMediaPath(caseId, category, fileName || createUploadFileName(finalContentType));
        const storageRef = ref(storage, path);

        let task;
        try {
            task = uploadBytesResumable(storageRef, blob, {
                contentType: finalContentType,
                cacheControl: "public,max-age=31536000"
            });
        } catch (err) {
            reject(err);
            return;
        }

        task.on(
            "state_changed",
            (snapshot) => {
                if (typeof onProgress !== "function") return;
                const total = snapshot.totalBytes || blob.size || 1;
                const percent = Math.min(100, Math.round((snapshot.bytesTransferred / total) * 100));
                onProgress(percent);
            },
            (error) => {
                reject(error);
            },
            async () => {
                try {
                    const url = await getDownloadURL(task.snapshot.ref);
                    resolve({
                        url,
                        path,
                        size: blob.size,
                        contentType: finalContentType
                    });
                } catch (err) {
                    reject(err);
                }
            }
        );
    });
}

/**
 * Storage 객체 삭제
 * @param {string} path
 * @param {{ ignoreNotFound?: boolean }} [options]
 * @returns {Promise<void>}
 */
export async function deleteStorageObject(path, options = {}) {
    if (!path) return;
    try {
        await deleteObject(ref(storage, path));
    } catch (err) {
        if (options.ignoreNotFound && err?.code === "storage/object-not-found") {
            return;
        }
        throw err;
    }
}

/**
 * cases/ 하위 전체 Storage 파일 목록 조회 (고아 파일 점검용)
 * @returns {Promise<Array<{ path:string, caseId:string, category:string, url:string }>>}
 */
export async function listCaseStorageFiles() {
    const files = [];
    const rootRef = ref(storage, STORAGE_ROOT);
    const rootList = await listAll(rootRef);

    for (const casePrefix of rootList.prefixes) {
        const caseId = casePrefix.name;
        let categoryList;
        try {
            categoryList = await listAll(casePrefix);
        } catch (err) {
            continue;
        }

        for (const categoryPrefix of categoryList.prefixes) {
            const category = categoryPrefix.name;
            if (!MEDIA_CATEGORIES.includes(category)) continue;

            let fileList;
            try {
                fileList = await listAll(categoryPrefix);
            } catch (err) {
                continue;
            }

            for (const itemRef of fileList.items) {
                let url = "";
                try {
                    url = await getDownloadURL(itemRef);
                } catch (err) {
                    url = "";
                }
                files.push({
                    path: itemRef.fullPath,
                    caseId,
                    category,
                    url
                });
            }
        }
    }

    return files;
}
