# F3 작업사례(Cases) CRUD 데이터 스키마 및 관리 설계서

## 1. 개요 및 F3 목적
본 문서는 `청소전문가의모임 -결-` 웹사이트 관리자 콘솔의 **F3 작업사례(Cases) CRUD 기본 구조**에 대한 Firestore 데이터 모델, 필드 정의, 상태 관리 정책 및 보안 규칙을 정의합니다.

* **F3 핵심 목적**: 관리자 화면에서 청소 작업사례를 Firestore `cases` 컬렉션에 등록, 조회, 수정, 숨김(Soft Delete)할 수 있는 표준 CRUD 파이프라인 구축.
* **범위 한정**: Storage 및 이미지 업로드(F4)와 공개 프론트엔드 연동(F5)은 본 단계에서 철저히 격리되며 오직 관리자 영역 내 데이터 무결성과 권한 통제에 집중합니다.

---

## 2. `cases` 컬렉션 필드 정의

| 필드명 | 데이터 타입 | 필수 여부 | 설명 및 규칙 |
| :--- | :--- | :---: | :--- |
| `title` | `string` | **필수** | 작업사례 공식 제목 (고객 개인정보 일체 배제) |
| `slug` | `string` | **필수** | URL 식별자 (소문자 영문, 숫자, 하이픈 `-` 조합 정규식 `/^[a-z0-9-]+$/`, 중복 불가) |
| `serviceType` | `string` | **필수** | 서비스 분류 코드 (예: `move-in`, `office`, `store` 등 10개 규정 코드) |
| `serviceLabel` | `string` | **필수** | 서비스 표시용 한글 레이블 (예: `입주·이사청소`) |
| `region` | `string` | **필수** | 시·도 단위 지역명 (예: `부산광역시`) |
| `district` | `string` | **필수** | 시·군·구 단위 상세 지역 (예: `해운대구` / 상세주소 입력 절대 금지) |
| `summary` | `string` | **필수** | 현장 및 시공 특징에 대한 1~2줄 요약문 |
| `content` | `string` | **필수** | 시공 진단, 오염 특성, 전용 장비 적용 내역 등 상세 기술문 |
| `workPoints` | `string[]` | 선택 | 중점 작업 포인트 배열 (입력 폼의 멀티라인 줄바꿈 파싱) |
| `scopeIncluded` | `string[]` | 선택 | 기본 청소 포함 범위 목록 배열 |
| `discussionItems`| `string[]` | 선택 | 별도 사전 협의 필요 항목 배열 |
| `inspectionPoints`| `string[]`| 선택 | 고객 또는 반장 최종 검수 항목 배열 |
| `customerBenefit`| `string[]` | 선택 | 시공 후 고객 체감 위생 효과 배열 |
| `status` | `string` | **필수** | 게시 상태 (`"draft"`, `"published"`, `"hidden"`) |
| `isFeatured` | `boolean` | **필수** | 대표 작업사례 지정 여부 (`true` / `false`) |
| `sortOrder` | `number` | **필수** | 정렬 우선순위 가중치 (기본값: `0`) |
| `imageStatus` | `string` | **필수** | **항상 `"deferred"`** (F4 전까지 임의 처리 방지) |
| `coverImage` | `null` | **필수** | 대표 커버 이미지 객체/URL (F4 전까지 `null` 고정) |
| `beforeImages` | `array` | **필수** | 작업 전 사진 목록 (F4 전까지 `[]` 빈 배열) |
| `afterImages` | `array` | **필수** | 작업 후 사진 목록 (F4 전까지 `[]` 빈 배열) |
| `galleryImages` | `array` | **필수** | 추가 현장 사진 목록 (F4 전까지 `[]` 빈 배열) |
| `publicApproved` | `boolean` | **필수** | **항상 `false`** (F5 공개 프론트 연동 및 수동 검수 전까지 비공개 보장) |
| `createdAt` | `timestamp` | **필수** | 문서 최초 생성 일시 (`serverTimestamp()`) |
| `updatedAt` | `timestamp` | **필수** | 최종 수정 일시 (`serverTimestamp()`) |
| `publishedAt` | `timestamp`\|`null` | 선택 | 공개(`published`) 전환 일시 |
| `createdBy` | `string` | **필수** | 작성 관리자 UID |
| `updatedBy` | `string` | **필수** | 최종 수정 관리자 UID |

---

## 3. Status 및 플래그 정책

* **`status` 필드**:
  1. `"draft"`: 작성 중이거나 내부 검토 중인 임시저장 상태 (목록 노출 가능, 외부 미공개).
  2. `"published"`: 관리자 승인을 거쳐 발행된 상태. (단, F5 전까지는 public read 차단).
  3. `"hidden"`: 삭제 대신 보관하거나 공개를 중단한 숨김 상태 (Soft Delete 기본 동작).
* **`publicApproved` (`false` 고정)**:
  - F5 공개 프론트 연동 시 실제 웹사이트 방문자에게 노출하기 위한 안전장치.
  - F3 단계에서는 관리자 CRUD만 지원하므로 기본값을 영구적으로 `false`로 유지합니다.
* **`imageStatus` (`"deferred"` 고정)**:
  - 이미지 업로드 및 Storage 연동이 F4에서 진행됨을 명시적으로 선언하는 필드.
  - 가짜(placeholder) URL이나 임의의 외부 링크 등록을 방지하고 F4의 스토리지 업로드 파이프라인과 완벽히 연계될 수 있도록 통제합니다.

---

## 4. 개인정보 및 영업정보 입력 금지 기준

관리자 폼 상단에 안내 배너를 배치하고 아래 정보의 입력을 엄격히 금지합니다:
1. **고객 식별 정보**: 고객 실명, 휴대전화번호, 이메일, 생년월일, 가족사진.
2. **현장 상세 위치**: 아파트 동·호수, 빌라 호수, 상가 호수, 도로명 상세 건물번호, 공동현관/도어락 비밀번호, 주차 등록 차량번호.
3. **영업 및 금융 정보**: 시공 계약서 사본, 결제 영수증, 세금계산서, 매장 일일 매출 자료 등.

지역 정보는 오직 **`시·도` + `시·군·구`**(예: 부산광역시 해운대구, 서울특별시 강남구)까지만 입력받습니다.

---

## 5. 역할별 권한 매트릭스 (Role Matrix)

| 구분 | Owner (최고관리자) | Editor (작성자) | Viewer (조회자) | 비인가/일반 사용자 |
| :--- | :---: | :---: | :---: | :---: |
| **목록/상세 조회 (`get`, `list`)** | ✅ 허용 | ✅ 허용 | ✅ 허용 | ❌ 접근 차단 (`/admin/login/`) |
| **새 사례 등록 (`create`)** | ✅ 허용 | ✅ 허용 | ❌ UI 차단 및 Rules 거부 | ❌ 완전 차단 |
| **사례 수정 (`update`)** | ✅ 허용 | ✅ 허용 | ❌ UI 차단 및 Rules 거부 | ❌ 완전 차단 |
| **숨김 처리 (`status: hidden`)** | ✅ 허용 | ✅ 허용 | ❌ UI 차단 및 Rules 거부 | ❌ 완전 차단 |
| **영구 삭제 (`delete`)** | ✅ 허용 (Rules상) | ❌ 권한 없음 | ❌ 권한 없음 | ❌ 완전 차단 |

* **F3 UI 정책**: 관리자 편의와 실수 방지를 위해 UI 상의 기본 삭제 버튼은 영구 삭제가 아닌 **숨김(`status: hidden`)** 처리로 구현되었습니다.

---

## 6. Firestore Rules 요약

```javascript
rules_version = '2';

service cloud.firestore {
  match /databases/{database}/documents {
    // ... admin 인증 헬퍼 함수 생략 ...

    match /cases/{caseId} {
      allow get, list: if isViewer();
      allow create: if isEditor() && validCaseStatus();
      allow update: if isEditor() && validCaseStatus();
      allow delete: if isOwner();
    }

    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```
* **공개 조회 일체 차단**: `allow get, list: if isViewer();` 규칙에 따라 로그인하지 않은 일반 사용자는 Firestore REST/SDK를 통해 작업사례 데이터를 조회할 수 없습니다.

---

## 7. 후속 단계(F4, F5) 연계 로드맵

1. **F4 (Firebase Storage 및 미디어 검수)**:
   - `storage.rules` 배포 (인증된 관리자만 업로드 허용).
   - 현장 사진 이미지 업로드 모듈, 클라이언트 압축/WebP 변환, 개인정보 블러링 검수.
   - `coverImage`, `beforeImages`, `afterImages` 필드에 실제 다운로드 URL 바인딩.
2. **F5 (공개 프론트 `/cases/` 연동)**:
   - `publicApproved === true` & `status === "published"` 조건의 공개 쿼리 룰 개방.
   - 정적 HTML과 결합된 고성능 캐싱/SEO 친화적 클라이언트 렌더링 구축.
