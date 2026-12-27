# 청소전문가의모임 -결- (Gyeol) 개발자 완전 인수인계 및 아키텍처 설명서

> **문서 목적**: 신규 합류 또는 인수인계 개발자가 본 프로젝트의 **현재 구현 상태(무엇이 어떻게 들어가 있는지)**와 **향후 개발 방향(어떻게 진행할 것인지)**을 추가 질문 없이 100% 이해하고 즉시 작업에 착수할 수 있도록 작성된 마스터 기술 문서입니다.
>
> - **대상 저장소**: `d:\projectsing\gyeol`
> - **기준 브랜치 / 커밋**: `feature/f3-cases-crud` (`13ef4fb`)
> - **Firebase 프로젝트 ID**: `gyeol-c8bd8`
> - **문서 작성일**: 2026-12-27

---

## 목차

1. [프로젝트 개요 및 비즈니스 컨텍스트](#1-프로젝트-개요-및-비즈니스-컨텍스트)
2. [기술 스택 및 아키텍처 핵심 원칙 (절대 준수 규칙)](#2-기술-스택-및-아키텍처-핵심-원칙-절대-준수-규칙)
3. [시스템 아키텍처 및 데이터 흐름](#3-시스템-아키텍처-및-데이터-흐름)
4. [전체 디렉터리 및 파일 전수 명세](#4-전체-디렉터리-및-파일-전수-명세)
5. [공개 홈페이지(SEO 정적 영역) 상세 구조](#5-공개-홈페이지seo-정적-영역-상세-구조)
6. [관리자 콘솔(Firebase 영역) 상세 구조](#6-관리자-콘솔firebase-영역-상세-구조)
7. [Firestore 데이터 스키마 및 보안 규칙](#7-firestore-데이터-스키마-및-보안-규칙)
8. [로컬 개발 환경 실행 및 배포 방법](#8-로컬-개발-환경-실행-및-배포-방법)
9. [현재 알려진 결함 및 즉시 보정 항목 (Task-0)](#9-현재-알려진-결함-및-즉시-보정-항목-task-0)
10. [향후 개발 로드맵 및 단계별 구현 청사진 (F4 ~ F10)](#10-향후-개발-로드맵-및-단계별-구현-청사진-f4--f10)
11. [코드 수정 / 배포 전 필수 체크리스트](#11-코드-수정--배포-전-필수-체크리스트)

---

## 1. 프로젝트 개요 및 비즈니스 컨텍스트

### 1.1 서비스 정체성
- **브랜드명**: 청소전문가의모임 -결- (영문 식별자: `Gyeol`)
- **핵심 슬로건**: *"공간의 결을 정돈하는 청소 — 가격보다 먼저, 범위를 설명하는 청소"*
- **핵심 운영 원칙** (모든 UI 카피 및 기능 설계의 기준):
  1. 기본 포함 범위와 별도 협의 항목을 사전에 명확히 구분
  2. 고객 동의 없는 일방적 추가작업 및 추가요금 금지
  3. 사진 기반 사전 견적 (카카오톡 오픈채팅 중심)
  4. 작업 완료 전 고객 동반 검수 및 현장 즉시 보완
- **서비스 지역**: 부산광역시, 경상남도 양산시·김해시, 울산광역시, 기타 경남권 협의
- **현재 고객 문의 채널**:
  - 카카오톡 오픈채팅: `/kakao` → `https://open.kakao.com/o/sKZT1Wpi`
  - 전화 상담: `tel:01098806415` (`010-9880-6415`)

### 1.2 프로젝트 진화 이력 (Git History)
프로젝트는 **V6-2 정적 SEO 홈페이지**를 기준본(`main`)으로 고정한 뒤, Firebase 기반 관리자/동적 기능을 **F-시리즈(F1 → F2 → F3 → ...)** 단계별로 점진 확장하는 전략을 따르고 있습니다.

| 브랜치 | 대표 커밋 | 단계 | 구현 완료 내용 |
| :--- | :--- | :---: | :--- |
| `main` | `6c0f070` | **V6-2** | 21개 공개 정적 SEO 페이지 + `404.html` + `style.css` + `main.js` + Netlify 리다이렉트 기준본 고정 |
| `feature/f1-firebase-init` | `4e432d9`, `bef6b79` | **F1** | Firebase Auth + Firestore 초기 연동, `adminUsers` 기반 관리자 인증 가드, 로그인 페이지 구축 |
| `feature/f2-admin-dashboard` | `c973c63`, `5dfdd88` | **F2** | 관리자 대시보드 쉘(사이드바/탑바/반응형), 역할별(RBAC) 메뉴 제어, 향후 모듈 플레이스홀더 UI 구축 |
| `feature/f3-cases-crud` *(현재)* | `13ef4fb` | **F3** | 작업사례(`cases`) Firestore CRUD 전체(목록/필터/등록/수정/숨김), 보안 규칙, 데이터 스키마 문서화 |

> **중요**: 현재 `feature/f3-cases-crud` 브랜치에 F1~F3 작업이 누적되어 있으며, 아직 `main` 브랜치에는 병합되지 않은 상태입니다.

---

## 2. 기술 스택 및 아키텍처 핵심 원칙 (절대 준수 규칙)

### 2.1 기술 스택 (Zero-Build 구조)
본 프로젝트는 React/Next.js/Webpack/Vite 등 **빌드 번들러가 없는 순수 정적 웹(Zero-Build) 구조**입니다. `package.json`이나 `node_modules` 없이 저장소 파일이 그대로 웹 서버에 서빙됩니다.

- **마크업 / 스타일**: HTML5 (Semantic + JSON-LD), CSS3 (CSS Custom Properties 기반)
- **스크립트**: Vanilla JavaScript
  - 공개 페이지: 일반 `<script src=".../main.js" defer>`
  - 관리자 페이지: ES Modules (`<script type="module">`)
- **백엔드 (BaaS)**: Firebase Web SDK **v10.12.2** (Google `gstatic.com` ESM CDN 직접 import)
  - 현재 사용 중: `firebase-app`, `firebase-auth`, `firebase-firestore`
  - 보류 중(F4 예정): `firebase-storage`
- **호스팅 / 배포**: Netlify (`netlify.toml`) 및 Firebase Hosting (`firebase.json`, `.firebaserc`) 병행 설정

### 2.2 개발자가 절대 지켜야 할 5대 아키텍처 원칙

1. **공개 SEO 페이지와 Firebase 영역의 철저한 격리**
   - 공개 정적 페이지(21개)는 검색엔진 크롤링 속도와 안정성을 위해 **Firebase SDK를 로드하지 않는 것**이 기본 원칙입니다.
   - 예외적으로 F5 단계에서 `/cases/`(작업사례 공개 페이지)만 최소한의 읽기 전용으로 연동합니다.
   - 모든 관리자 HTML 페이지에는 `<meta name="robots" content="noindex, nofollow">`가 필수 포함되어야 합니다.

2. **CSS 네임스페이스 완전 분리 & 인라인 스타일 금지**
   - 공개 페이지 전용: `assets/css/style.css` (아이보리 `#FDFCF0` + 딥그린 `#1B3B36` + 민트 `#4FB09B`)
   - 관리자 전용: `assets/css/admin.css` (`.admin-*` prefix 중심, 슬레이트 `#f8fafc` + 딥그린 `#1b4332`)
   - HTML 태그에 인라인 `style="..."` 속성 작성 금지 (유지보수 및 CSP 대응).

3. **개인정보 및 영업기밀 입력·저장 절대 금지**
   - DB(`cases` 등) 및 저장소(Git)에 아래 정보를 절대 저장하지 않습니다:
     - 고객 실명, 전화번호, 이메일, 가족사진
     - 아파트 동·호수, 상세 건물번호, 도어락/공동현관 비밀번호, 차량번호
     - 계약서, 결제 영수증, 세금계산서, 매출 자료
   - 지역 정보는 오직 **`시·도` (`region`) + `시·군·구` (`district`)** 수준까지만 허용합니다.
   - 로컬 백업용 민감 폴더(`private/`, `customer-data/`, `original-photos/`, `raw-photos/`)는 `.gitignore`와 `firebase.json`에서 이중 차단되어 있습니다.

4. **Soft Delete 우선 & 이중 공개 안전장치**
   - 관리자 UI의 기본 삭제 동작은 물리 삭제(`deleteDoc`)가 아니라 **`status: "hidden"` 전환(Soft Delete)**입니다. 물리 삭제는 Firestore Rules상 `owner`만 허용됩니다.
   - 작업사례의 대외 공개는 `status === "published"` **AND** `publicApproved === true` 두 조건이 모두 충족될 때만 허용하는 이중 게이트 구조입니다. (현재 F3에서는 `publicApproved: false` 강제 고정)

5. **단계별 스코프 격리 (No Fake Data / No Premature Wiring)**
   - F4(Storage) 구현 전까지 `imageStatus: "deferred"`, `coverImage: null`, `beforeImages/afterImages/galleryImages: []` 규격을 유지하며, 임의의 외부 이미지 URL이나 더미 경로를 DB에 넣지 않습니다.

---

## 3. 시스템 아키텍처 및 데이터 흐름

```mermaid
flowchart TB
    subgraph Public["공개 영역 (100% 정적 HTML / SEO 최적화)"]
        User["방문자 / 검색엔진 봇"] --> Landing["메인 (/) · 서비스(10) · 지역(5)<br/>단가 · 과정 · FAQ · 문의 · 사례(현재 정적)"]
        Landing -->|"CTA 클릭"| Redirect["리다이렉트 /kakao · tel:01098806415"]
    end

    subgraph Admin["관리자 콘솔 (/admin/* — noindex, ES Modules)"]
        Staff["관리자 (Owner/Editor/Viewer)"] --> Login["/admin/login/ (login.js)"]
        Login -->|"Email/Password"| FBAuth["Firebase Auth"]
        Staff --> Dash["/admin/ (dashboard.js)"]
        Staff --> CasesUI["/admin/cases/* (cases-list.js, cases-form.js)"]
        Dash & CasesUI --> Guard["admin-guard.js<br/>requireAdmin()"]
        Guard -->|"1. 세션 확인"| FBAuth
        Guard -->|"2. active & role 조회"| AdminCol[("Firestore<br/>adminUsers/{uid}")]
        CasesUI --> Service["cases-service.js"]
        Service -->|"CRUD (Rules 검증)"| CasesCol[("Firestore<br/>cases/{caseId}")]
    end

    subgraph Future["후속 단계 예정 (F4 ~ F5)"]
        Storage[("Firebase Storage<br/>F4 구현 예정")] -.-> CasesUI
        CasesCol -.->|"F5: status=published &<br/>publicApproved=true만 개방"| Landing
    end
```

---

## 4. 전체 디렉터리 및 파일 전수 명세

현재 저장소는 **총 47개 파일**(실제 코드/문서/설정 43개 + `.gitkeep` 4개)로 구성되어 있습니다.

```text
d:\projectsing\gyeol\
├── .firebaserc                      # Firebase 기본 프로젝트 연결 (gyeol-c8bd8)
├── .gitignore                       # 환경변수, 서비스계정키, 원본사진/고객데이터 차단
├── firebase.json                    # Firebase Hosting(public: ".") 및 Firestore Rules/Indexes 설정
├── firestore.rules                  # Firestore 보안 규칙 (adminUsers, cases, default deny)
├── firestore.indexes.json           # Firestore 복합 인덱스 (현재 빈 배열)
├── netlify.toml                     # Netlify publish(".") 및 /kakao, /call 301 리다이렉트
├── robots.txt                       # 검색엔진 허용 + sitemap.xml 위치 지정
├── sitemap.xml                      # 공개 정적 페이지 21개 URL 전수 등록
├── README.md                        # 저장소 기본 안내 및 도메인 교체 TODO
├── 404.html                         # 커스텀 404 에러 페이지
├── index.html                       # 메인 랜딩 페이지 (902줄, V6 디자인 + V5 인터랙션)
│
├── services/                        # 개별 청소 서비스 랜딩 페이지 (10개)
│   ├── move-in-cleaning/index.html            # 입주청소
│   ├── move-cleaning/index.html               # 이사청소
│   ├── living-cleaning/index.html             # 거주청소
│   ├── living-regular-cleaning/index.html     # 거주 정기청소
│   ├── interior-cleaning/index.html           # 인테리어 후 청소
│   ├── post-construction-cleaning/index.html  # 준공청소
│   ├── commercial-cleaning/index.html         # 상가·매장 청소
│   ├── office-deep-cleaning/index.html        # 사무실 대청소
│   ├── hospital-regular-cleaning/index.html   # 병원 정기청소
│   └── exterior-window-cleaning/index.html    # 상가 외창청소
│
├── areas/                           # 지역 기반 SEO 랜딩 페이지 (5개)
│   ├── busan/index.html                       # 부산광역시
│   ├── yangsan/index.html                     # 양산시
│   ├── gimhae/index.html                      # 김해시
│   ├── ulsan/index.html                       # 울산광역시
│   └── gyeongnam/index.html                   # 경남권
│
├── pricing/index.html               # 가격 기준 요약 (주거/공사·상업 평당 기준가 카드)
├── process/index.html               # 공통 5단계 작업 프로세스 & 공간별 중점 관리 사항
├── cases/index.html                 # 공개 작업사례 (현재 정적 더미 4개 — F5에서 동적 연동 대상)
├── faq/index.html                   # 자주 묻는 질문 10개 (아코디언 + FAQPage JSON-LD)
├── contact/index.html               # 상담 접수 안내 (카카오톡 사진견적 가이드 + 전화 상담)
│
├── admin/                           # 관리자 콘솔 (5개 HTML, 모두 noindex)
│   ├── login/index.html                       # 관리자 이메일/비밀번호 로그인
│   ├── index.html                             # 대시보드 + 미구현 7개 탭 플레이스홀더
│   └── cases/
│       ├── index.html                         # 작업사례 목록/상태 필터/숨김 관리
│       ├── new/index.html                     # 새 작업사례 등록 폼
│       └── edit/index.html                    # 기존 작업사례 수정 폼 (?id={caseId})
│
├── assets/
│   ├── css/
│   │   ├── style.css                          # 공개 홈페이지 전역 스타일 (1,634줄)
│   │   └── admin.css                          # 관리자 콘솔 전용 스타일 (943줄)
│   ├── js/
│   │   ├── main.js                            # 공개 페이지 인터랙션 (모바일 메뉴, FAQ, 서비스 탭)
│   │   ├── firebase/
│   │   │   └── firebase-client.js             # Firebase 앱/Auth/Firestore 싱글톤 초기화
│   │   └── admin/
│   │       ├── admin-guard.js                 # 인증·권한 검증 미들웨어(requireAdmin, logoutAdmin)
│   │       ├── login.js                       # 로그인 폼 처리 및 adminUsers 검증
│   │       ├── dashboard.js                   # 대시보드 초기화, RBAC 메뉴 제어, 플레이스홀더 탭 전환
│   │       ├── cases-service.js               # Firestore cases CRUD API 레이어
│   │       ├── cases-list.js                  # 작업사례 목록 테이블 렌더링, 필터, 숨김 처리
│   │       └── cases-form.js                  # 작업사례 등록/수정 공통 폼 로직 및 유효성 검증
│   └── images/                      # ⚠️ 현재 실제 이미지 파일 0개 (.gitkeep만 존재)
│       ├── brand/.gitkeep
│       ├── cases/.gitkeep
│       ├── og/.gitkeep
│       └── services/.gitkeep
│
└── docs/
    ├── DEVELOPER_GUIDE.md           # 본 마스터 설명서
    └── firebase/
        └── F3_CASES_CRUD_SCHEMA.md  # F3 작업사례 데이터 스키마 및 권한 설계서
```

---

## 5. 공개 홈페이지(SEO 정적 영역) 상세 구조

### 5.1 공통 레이아웃 및 인터랙션
모든 21개 공개 페이지 + `404.html`은 동일한 헤더/푸터/모바일 하단 고정 CTA(`sticky-cta`) 구조를 공유합니다.
- **상단 GNB**: `서비스(/#services)`, `견적기준(/pricing/)`, `작업과정(/process/)`, `FAQ(/faq/)`, `문의하기(/contact/)`
- **하단 고정 CTA (모바일)**: 카카오톡 사진견적(`/kakao`) + 전화 상담(`tel:01098806415`)
- **JS 동작 (`assets/js/main.js`)**:
  1. `html.js-enabled` 클래스 추가 (Progressive Enhancement)
  2. `.mobile-menu-btn` 클릭 시 `.nav-links.active` 토글 및 `aria-expanded` 갱신
  3. `.faq-item` 단일 열림(Accordion) 토글
  4. **메인 페이지 서비스 범위 전환 로직**: `.service-link[data-scope-target]` 클릭 시 해당 `#scope-*` 상세 카드 활성화, `history.pushState`로 URL 해시 동기화, 부드러운 스크롤 이동 (초기 로드 시 해시 없으면 `scope-move-in` 기본 활성화)

### 5.2 메인 페이지 (`index.html`) 8개 섹션 구성
1. **Hero (`hero-v6`)**: 지역/원칙 배지 4개, 메인 타이틀, 카톡/작업범위/전화 CTA, 4분할 비주얼 콜라주
2. **신뢰 기준 4요소 (`trust-section`)**: 작업범위 안내, 추가작업 사전협의, 사진 기반 견적, 작업 후 검수
3. **서비스 그룹 (`#services`)**: 10개 청소 서비스 선택 탭 (클릭 시 하단 상세 패널 전환)
4. **작업 범위 상세 패널 (`scope-detail-section`)**: 10개 서비스별 포함 범위/협의 항목/상세페이지 링크 카드
5. **가격 안내 요약 (`pricing-v6`)**: 주요 평당 기준가 카드 요약
6. **작업 프로세스 (`process-timeline-section`)**: 5단계 타임라인 (문의 → 확인 → 범위안내 → 시공 → 검수)
7. **FAQ 요약 (`faq-v6`)**: 대표 질문 3개 아코디언 + `/faq/` 이동 버튼
8. **최종 CTA (`final-cta-v6`)**: 사진견적/전화상담 유도 배너

### 5.3 SEO 및 구조화 데이터(JSON-LD) 현황
- **Canonical & Sitemap**: 21개 모든 공개 페이지의 `<link rel="canonical">`과 `sitemap.xml`이 100% 일치합니다. (단, 현재 임시 도메인 `https://gyeol-cleaning.com/` 사용 중)
- **JSON-LD 적용 내역**:
  - `index.html`: `LocalBusiness`, `WebSite`, `Organization`
  - `services/*`: `Service` (Offer 단가 포함), `BreadcrumbList`
  - `areas/*`: `LocalBusiness`, `Service` (`areaServed`), `BreadcrumbList`
  - `faq/`: `FAQPage` (10개 Q&A 전체 구조화)
  - `pricing/`, `process/`, `cases/`, `contact/`: `BreadcrumbList`

### 5.4 디자인 토큰 (`assets/css/style.css`)
```css
--color-bg-ivory: #FDFCF0;        /* 메인 배경 (따뜻한 아이보리) */
--color-text-deepgreen: #1B3B36;  /* 기본 텍스트 & 프라이머리 (딥그린) */
--color-accent-mint: #4FB09B;     /* 포인트 액센트 (민트) */
--font-primary: 'Pretendard', -apple-system, ...;
```

---

## 6. 관리자 콘솔(Firebase 영역) 상세 구조

### 6.1 인증 및 권한 검증 파이프라인
1. **로그인 (`/admin/login/` → `login.js`)**:
   - `signInWithEmailAndPassword`로 Firebase Auth 로그인
   - 로그인 직후 Firestore `adminUsers/{user.uid}` 조회
   - 문서가 없거나 `active !== true`이거나 `role`이 `["owner", "editor", "viewer"]`에 속하지 않으면 즉시 `signOut` 후 에러 메시지 출력
   - 통과 시 `/admin/`으로 이동
2. **보호 페이지 가드 (`admin-guard.js`)**:
   - 모든 관리자 페이지(`dashboard.js`, `cases-list.js`, `cases-form.js`)는 `DOMContentLoaded` 최상단에서 `await requireAdmin()` 호출
   - 초기에는 `#adminShell`이 `.is-hidden` 상태이고 `#loadingOverlay`가 화면을 덮어 비인가 UI 깜빡임(FOUC)을 차단
   - 검증 통과 시 `{ uid, email, role, displayName, active }` 객체를 반환하고 `#adminShell` 표시

### 6.2 역할별 권한 매트릭스 (RBAC)

| 기능 / 메뉴 | `owner` (최고관리자) | `editor` (작성자) | `viewer` (조회자) | 비로그인 / 미등록 |
| :--- | :---: | :---: | :---: | :---: |
| 대시보드 조회 | ✅ | ✅ | ✅ | ❌ `/admin/login/` 리다이렉트 |
| 작업사례 목록/상세 조회 | ✅ | ✅ | ✅ | ❌ Rules 차단 |
| 작업사례 등록/수정/숨김 | ✅ | ✅ | ❌ UI 숨김 + 리다이렉트 + Rules 차단 | ❌ Rules 차단 |
| 작업사례 물리 삭제 (`delete`) | ✅ (Rules 허용, UI 미노출) | ❌ | ❌ | ❌ |
| 미디어/FAQ 메뉴 노출 | ✅ | ✅ | ❌ 숨김 | ❌ |
| 문의/가격/설정/관리자 관리 메뉴 | ✅ | ❌ 숨김 | ❌ 숨김 | ❌ |
| `adminUsers` 목록 조회 및 수정 | ✅ | ❌ 본인 문서 `get`만 가능 | ❌ 본인 문서 `get`만 가능 | ❌ |

### 6.3 작업사례 CRUD 모듈 상세 (`cases-service.js`, `cases-list.js`, `cases-form.js`)
- **`cases-service.js` 제공 API**:
  - `SERVICE_TYPE_MAP`: 10개 서비스 코드 ↔ 한글 라벨 매핑 상수
  - `isValidSlug(slug)`: `/^[a-z0-9-]+$/` 정규식 검증
  - `checkSlugExists(slug, excludeCaseId)`: Firestore `where("slug", "==", slug)` 중복 검사 (수정 시 자기 문서 ID 제외)
  - `listCases()`: `orderBy("updatedAt", "desc")` 조회 + 인덱스 미생성/오류 시 클라이언트 측 `updatedAt` 내림차순 정렬 폴백 내장
  - `getCaseById(caseId)`: 단건 조회
  - `createCase(caseData, adminUser)`: F3 고정 필드(`imageStatus: "deferred"`, `publicApproved: false`, 이미지 빈 필드) 및 `serverTimestamp()` 자동 주입 후 생성
  - `updateCase(caseId, caseData, adminUser)`: 수정 및 `updatedAt`/`updatedBy` 갱신
  - `hideCase(caseId, adminUser)`: `status: "hidden"` Soft Delete 처리
- **`cases-list.js` 기능**:
  - 상태 필터(`all`, `draft`, `published`, `hidden`, `featured`) 클라이언트 필터링
  - XSS 방지용 `escapeHtml()` 적용 후 테이블 렌더링
  - `viewer`에게는 `+ 새 작업사례 등록` 버튼 및 수정/숨김 버튼 숨김(`조회 전용` 표시)
- **`cases-form.js` 기능**:
  - 신규 등록(`/admin/cases/new/`)과 수정(`/admin/cases/edit/?id=...`) 두 페이지가 **동일한 `cases-form.js`를 공용 사용** (`URLSearchParams`의 `id` 유무로 모드 분기)
  - `viewer`가 직접 URL 진입 시 alert 후 `/admin/cases/`로 강제 리다이렉트
  - 멀티라인 `<textarea>` 5종(`workPoints`, `scopeIncluded`, `discussionItems`, `inspectionPoints`, `customerBenefit`)은 줄바꿈 기준 `string[]`로 파싱/역파싱

---

## 7. Firestore 데이터 스키마 및 보안 규칙

### 7.1 `adminUsers/{uid}` 컬렉션
Firebase Auth 계정의 `uid`를 문서 ID로 사용합니다. (최초 Owner 계정은 Firebase Console에서 수동 생성)

| 필드명 | 타입 | 설명 |
| :--- | :--- | :--- |
| `active` | `boolean` | `true`일 때만 관리자 접근 허용 (계정 비활성화 스위치) |
| `role` | `string` | `"owner"` \| `"editor"` \| `"viewer"` |
| `displayName` | `string` | 탑바 인사말 표시명 (없으면 이메일로 폴백) |
| `email` | `string` | 관리자 이메일 (참조용) |

### 7.2 `cases/{caseId}` 컬렉션 (F3 확정 스키마)
상세 명세는 `docs/firebase/F3_CASES_CRUD_SCHEMA.md`와 동기화되어 있습니다.

| 필드명 | 타입 | 필수 | 비고 / 정책 |
| :--- | :--- | :---: | :--- |
| `title` | `string` | ✅ | 공식 제목 (개인정보 배제) |
| `slug` | `string` | ✅ | 고유 URL 식별자 (`/^[a-z0-9-]+$/`, 중복 불가) |
| `serviceType` | `string` | ✅ | 아래 10개 코드 중 1개 |
| `serviceLabel` | `string` | ✅ | `SERVICE_TYPE_MAP`에서 자동 매핑된 한글명 |
| `region` / `district` | `string` | ✅ | 시·도 / 시·군·구 (상세주소 절대 금지) |
| `summary` / `content` | `string` | ✅ | 한 줄 요약 / 상세 시공 설명 |
| `workPoints` | `string[]` | 선택 | 작업 포인트 목록 |
| `scopeIncluded` | `string[]` | 선택 | 기본 작업범위 목록 |
| `discussionItems` | `string[]` | 선택 | 별도 협의 항목 목록 |
| `inspectionPoints` | `string[]` | 선택 | 최종 검수 포인트 목록 |
| `customerBenefit` | `string[]` | 선택 | 고객 체감 효과 목록 |
| `status` | `string` | ✅ | `"draft"` \| `"published"` \| `"hidden"` |
| `isFeatured` | `boolean` | ✅ | 대표 사례 노출 여부 |
| `sortOrder` | `number` | ✅ | 정렬 가중치 (기본 `0`) |
| `imageStatus` | `string` | ✅ | F3에서는 `"deferred"` 고정 (F4 완료 시 `"ready"` 등으로 확장) |
| `coverImage` | `null` / `object` | ✅ | F3에서는 `null` 고정 |
| `beforeImages` / `afterImages` / `galleryImages` | `array` | ✅ | F3에서는 `[]` 고정 |
| `publicApproved` | `boolean` | ✅ | F3에서는 `false` 고정 (F5 대외 공개 최종 승인 플래그) |
| `createdAt` / `updatedAt` / `publishedAt` | `Timestamp` | ✅/선택 | `serverTimestamp()` (`publishedAt`은 발행 시 기록) |
| `createdBy` / `updatedBy` | `string` | ✅ | 작업한 관리자 UID |

**`serviceType` 규정 코드 (10종)**:
`move-in`(입주·이사청소), `post-renovation`(준공·인테리어 후 청소), `office`(사무실 대청소), `store`(상가·매장 청소), `cafe-restaurant`(카페·음식점 청소), `floor-care`(바닥 세척·왁스·박리), `hood`(후드·주방청소), `exterior-window`(외창·유리청소), `screen-net`(방충망 교체), `high-contamination`(고오염·특수현장)

> **참고**: 공개 정적 페이지 `services/` 폴더명 10개(예: `living-cleaning`, `hospital-regular-cleaning`)와 관리자 `SERVICE_TYPE_MAP` 10개 코드(예: `cafe-restaurant`, `hood`, `screen-net`)는 1:1 동일하지 않고 현장 사례 분류 기준으로 구성되어 있습니다. F5 공개 필터 연동 시 매핑 기준을 확정해야 합니다.

### 7.3 현재 `firestore.rules` 요약
- `adminUsers/{uid}`: 본인은 `get` 가능, `list/create/update/delete`는 `isOwner()`만 허용
- `cases/{caseId}`: `get/list`는 `isViewer()` 이상, `create/update`는 `isEditor()` + `validCaseStatus()`, `delete`는 `isOwner()`만 허용 (**비로그인 공개 읽기 완전 차단 상태**)
- 그 외 모든 경로(`/{document=**}`): `allow read, write: if false;` (기본 전면 거부)

---

## 8. 로컬 개발 환경 실행 및 배포 방법

### 8.1 로컬 서버 실행 (필수)
관리자 페이지는 ES Modules와 루트 절대경로(`/assets/...`, `/admin/...`)를 사용하므로 HTML 파일을 더블클릭(`file://`)하면 동작하지 않습니다. 반드시 프로젝트 루트(`d:\projectsing\gyeol`)에서 HTTP 서버로 띄워야 합니다.

```powershell
# 방법 1: Firebase CLI (추천 — Hosting 동작과 가장 유사)
firebase serve --only hosting

# 방법 2: Node.js npx serve
npx serve . -l 5000

# 방법 3: Python 내장 서버
python -m http.server 8000
```
- 공개 사이트: `http://localhost:5000/`
- 관리자 로그인: `http://localhost:5000/admin/login/`
- 관리자 대시보드: `http://localhost:5000/admin/`

### 8.2 Firebase 규칙 / 호스팅 배포
```powershell
# 현재 연결 프로젝트 확인 (gyeol-c8bd8)
firebase use

# Firestore Rules 및 Indexes만 배포
firebase deploy --only firestore

# 호스팅까지 전체 배포 (⚠️ Task-0의 firebase.json 보정 후 실행 권장)
firebase deploy
```

### 8.3 주의: Firebase Auth 승인 도메인
새로운 도메인이나 커스텀 URL에서 관리자 로그인을 테스트할 경우, Firebase Console → Authentication → Settings → **Authorized domains**에 해당 도메인이 등록되어 있어야 합니다. (`localhost`는 기본 허용)

---

## 9. 현재 알려진 결함 및 즉시 보정 항목 (Task-0)

F4 단계에 진입하기 **전에 반드시 먼저 수정해야 하는 7가지 결함/리스크**입니다.

| ID | 심각도 | 대상 파일 (위치) | 문제 내용 | 수정 방법 |
| :---: | :---: | :--- | :--- | :--- |
| **T0-1** | **CRITICAL** | `firebase.json` | `netlify.toml`에는 `/kakao`, `/call` 리다이렉트가 있으나 `firebase.json`에는 누락됨. Firebase Hosting으로 서비스 시 전체 75개 카톡 CTA가 **404 에러** 발생. | `firebase.json`의 `hosting` 객체에 `redirects` 배열 추가 (`/kakao` → 오픈채팅 URL, `/call` → `tel:01098806415`, type `301`). |
| **T0-2** | **HIGH** | `firebase.json` | `"public": "."` 설정인데 `ignore`에 `docs/**`, `README.md`, `netlify.toml`, `firestore.indexes.json`이 빠져 있어 내부 설계 문서가 웹 URL(`/docs/...`)로 그대로 노출될 수 있음. | `firebase.json`의 `hosting.ignore`에 `"docs/**"`, `"README.md"`, `"netlify.toml"`, `"firestore.indexes.json"` 추가. (Netlify 사용 시 `_redirects` 또는 빌드 제외 정책 검토) |
| **T0-3** | **HIGH** | `assets/js/admin/cases-form.js` (`L135-L155`) & `cases-service.js` (`L196`) | 수정 저장 시 `cases-form.js`가 기존 `existingCase.publishedAt`을 `caseData`에 포함하지 않아, 이미 공개된 글을 수정할 때마다 `publishedAt`이 현재 시각으로 덮어써지는 버그 발생. | `cases-form.js` 수정 분기에서 `publishedAt: existingCase?.publishedAt || null`을 함께 전달하도록 수정. |
| **T0-4** | **MEDIUM** | `admin/index.html` (`L111`, `L124`) & `dashboard.js` | 대시보드 카드의 `#adminDetailEmail`에 `jsbae59@gmail.com`이 하드코딩되어 있고, Card 3 권한 배지도 `Owner (최고관리자)`로 정적 고정되어 있어 Editor/Viewer 로그인 시 잘못된 정보가 표시됨. | `dashboard.js`에서 `adminUser.email` 및 `adminUser.role`에 따라 `#adminDetailEmail`과 권한 배지/설명 문구를 동적 렌더링하도록 수정. |
| **T0-5** | **LOW** | `admin/cases/new/index.html`, `admin/cases/edit/index.html`, `admin/index.html` | ① 등록/수정 페이지 사이드바에 대시보드·작업사례 2개 메뉴만 있어 목록 페이지와 네비게이션 불일치.<br>② `admin/index.html`에 이미 별도 페이지로 구현 완료된 `#view-cases` ("F3에서 구현 예정") 플레이스홀더 DOM이 잔존. | 사이드바 메뉴 구성(및 RBAC 숨김 처리)을 모든 관리자 페이지에서 통일하고, `admin/index.html`의 미사용 `#view-cases` 섹션 제거. |
| **T0-6** | **HIGH (배포전)** | `assets/images/*`, `index.html` (`L14, L22, L51`) | `assets/images/` 하위 4개 폴더에 `.gitkeep`만 존재. `default-og.jpg`와 `logo.png`가 없어 SNS 공유 썸네일 및 JSON-LD 로고가 깨짐. | 실제 브랜드 로고 및 OG 이미지 파일 제작 후 경로에 배치 (F9 또는 조기 투입). |
| **T0-7** | **HIGH (배포전)** | 공개 HTML 22개 푸터, `sitemap.xml`, `robots.txt` | ① 전 페이지 푸터에 `사업자 정보 업데이트 예정` 문구 노출 중.<br>② 전 페이지 canonical과 sitemap이 임시 도메인(`https://gyeol-cleaning.com/`)으로 고정. | 정식 사업자 정보 확정 및 실도메인 확정 후 일괄 치환. |

---

## 10. 향후 개발 로드맵 및 단계별 구현 청사진 (F4 ~ F10)

```mermaid
flowchart LR
    T0["Task-0<br/>F3 결함 보정"] --> F4["F4<br/>Storage & 미디어<br/>이미지 파이프라인"]
    F4 --> F5["F5<br/>공개 /cases/<br/>실시간 연동"]
    F5 --> F6["F6<br/>FAQ & 가격카드<br/>CMS 관리"]
    F6 --> F7["F7<br/>사이트 설정 &<br/>사업자 정보"]
    F7 --> F8["F8<br/>온라인 문의 접수<br/>관리자 보드"]
    F8 --> F9["F9<br/>브랜드 이미지<br/>에셋 완성"]
    F9 --> F10["F10<br/>실도메인 치환<br/>배포 & SEO 등록"]
```

### Phase F4: Firebase Storage 및 현장 사진 미디어 관리 (최우선 차기 개발)
- **목표**: 작업사례에 실제 현장 커버/Before/After/갤러리 사진을 안전하게 업로드·검수·연결
- **세부 작업 단위**:
  1. `storage.rules` 작성 및 `firebase.json`에 `"storage": { "rules": "storage.rules" }` 등록
     - `isEditor()`만 업로드/삭제 허용, MIME 타입 `image/(jpeg|png|webp)` 제한, 파일당 용량 제한(예: 10MB)
     - 저장 경로 규칙: `cases/{caseId}/{category}/{timestamp}_{random}.webp`
  2. `assets/js/firebase/firebase-client.js`에 `getStorage` 추가 export
  3. 클라이언트 이미지 전처리 모듈(`assets/js/admin/image-compressor.js`) 구현
     - 브라우저 Canvas API로 EXIF 메타데이터 자동 스트리핑(GPS 위치정보 제거 효과!), 최대 너비 1920px 리사이즈, WebP(품질 0.8) 변환
  4. 개인정보 검수 체크리스트 UI 구현 (차량번호·동호수·얼굴·계약서 미포함 관리자 확인 체크 필수화; 필요 시 간단 Canvas 블러/마스킹 툴 추가)
  5. `cases-form.js`에 이미지 업로더 통합 → 업로드 완료 시 `coverImage`, `beforeImages`, `afterImages`, `galleryImages`에 `{ url, path, alt, caption }` 구조 저장 및 `imageStatus: "ready"` 업데이트
  6. `admin/index.html`의 `#view-media` 탭(또는 `/admin/media/`)에 업로드된 미디어 일괄 조회/고아 파일 정리 UI 구현

### Phase F5: 공개 프론트엔드 `/cases/` 동적 연동
- **목표**: 정적 더미 4개 카드로 되어 있는 `/cases/index.html`을 Firestore 승인 데이터와 연동
- **세부 작업 단위**:
  1. 관리자 작업사례 폼/목록에 `publicApproved` 승인 토글 추가 (권장: `owner`만 최종 공개 승인 가능하도록 권한 제한)
  2. `firestore.rules` 조건부 공개 읽기 개방:
     ```javascript
     allow get, list: if isViewer()
       || (resource.data.status == "published" && resource.data.publicApproved == true);
     ```
  3. `firestore.indexes.json`에 복합 인덱스 정의 및 배포:
     - `status (ASC)` + `publicApproved (ASC)` + `sortOrder (ASC)` + `publishedAt (DESC)`
  4. 공개 전용 모듈 `assets/js/cases-public.js` 작성
     - `/cases/index.html`의 하드코딩 더미 제거 → Firestore 쿼리 결과 렌더링 + 서비스별/지역별 필터링
     - 로딩 스켈레톤 및 네트워크 오류 시 안전한 안내 폴백 UI 제공
  5. 사례 상세 뷰 구현 (`/cases/detail/?slug=...` 또는 모달/동적 라우팅)
     - Before/After 비교 UI, `workPoints`, `scopeIncluded`, `discussionItems`, `inspectionPoints`, `customerBenefit` 렌더링
  6. *(SEO 고려사항)* 클라이언트 사이드 렌더링 특성상 주요 대표 사례는 정적 HTML 스냅샷을 병행하거나, 메타 태그 동적 갱신 처리 검토

### Phase F6: FAQ 및 가격 카드 CMS 관리
- **목표**: 개발자 코드 수정 없이 관리자가 FAQ 및 기준 단가 카드를 관리
- **세부 작업 단위**:
  1. Firestore `faqs` 컬렉션 스키마 정의 (`question`, `answer`, `category`, `sortOrder`, `status`) 및 관리자 CRUD 구현 (`editor` 이상)
  2. Firestore `pricingCards` 컬렉션 스키마 정의 (`group`, `title`, `priceText`, `basicScope`, `extraScope`, `sortOrder`) 및 관리자 CRUD 구현 (`owner` 전용)
  3. 공개 `/faq/`, `/pricing/` 페이지 연동 (정적 SEO 보존을 위해 정적 기본 콘텐츠 유지 + 동적 업데이트 또는 빌드 스크립트 Export 방식 중 택1)

### Phase F7: 사이트 설정 & 관리자 계정 관리
- **목표**: 사업자 정보/연락처 일원화 및 Owner 전용 관리자 관리 화면 구현
- **세부 작업 단위**:
  1. Firestore `siteSettings/public` 문서 설계 (상호, 대표자, 사업자등록번호, 주소, 대표번호, 영업시간, 카카오 오픈채팅 URL)
  2. 전 공개 HTML 22개 푸터의 `사업자 정보 업데이트 예정` 문구를 정식 사업자 정보로 반영
  3. `adminUsers` 관리 화면 구현 (`owner` 전용): 신규 관리자 UID 등록, `role` 변경, `active: false` 즉시 차단 기능

### Phase F8: 온라인 문의 접수 (`inquiries`) 파이프라인
- **목표**: 카카오톡/전화 외에 웹사이트 자체 견적 문의 폼이 필요할 경우 도입
- **세부 작업 단위**:
  1. 비즈니스 의사결정 확인: 카톡·전화 중심 유지 vs 웹 폼 추가 병행
  2. 웹 폼 도입 시:
     - `/contact/index.html`에 간편 견적 신청 폼 추가 (개인정보 수집·이용 동의 체크박스 및 개인정보처리방침 페이지 필수)
     - `firestore.rules`에 `inquiries` 컬렉션 `allow create` 제한적 허용 (필수 필드 타입/길이 검증, 스팸 방어용 App Check 또는 reCAPTCHA 권장)
     - 관리자 `view-inquiries` (`owner` 전용)에서 접수/상담중/완료 상태 관리

### Phase F9: 브랜드 시각 에셋 제작 및 투입
- **목표**: 이모지/빈 폴더 상태 탈피 및 전문 브랜드 이미지 확보
- **세부 작업 단위**:
  1. `assets/images/brand/logo.png` (공식 로고) + 파비콘(`favicon.ico`, `apple-touch-icon.png`) 제작 및 전 HTML `<head>` 연결
  2. `assets/images/og/default-og.jpg` (1200×630px SNS 공유 대표 이미지) 제작
  3. `assets/images/services/` 10개 서비스별 대표 사진 투입 및 이모지 영역 점진 교체

### Phase F10: 최종 도메인 확정, `main` 병합, 검색엔진 등록
- **목표**: 프로덕션 오픈 및 검색 유입 활성화
- **세부 작업 단위**:
  1. 실도메인 확정 후 아래 파일의 `https://gyeol-cleaning.com/` 전수 교체:
     - `sitemap.xml`, `robots.txt`, 공개 HTML 21개의 `<link rel="canonical">`, `og:url`, `og:image`, JSON-LD URL
  2. Firebase Console Authentication Authorized Domains에 실도메인 추가
  3. `feature/f3-cases-crud` (및 이후 feature 브랜치) → `main` PR 리뷰 및 병합
  4. 호스팅 단일화 결정 (Netlify vs Firebase Hosting 중 메인 호스팅 확정 및 DNS 연결)
  5. 구글 서치콘솔(Google Search Console) & 네이버 서치어드바이저 소유권 인증 및 `sitemap.xml` 제출

---

## 11. 코드 수정 / 배포 전 필수 체크리스트

다른 개발자가 PR을 올리거나 배포하기 전 반드시 확인해야 하는 항목입니다.

- [ ] **SEO 격리 확인**: 공개 HTML(F5 대상 `/cases/` 제외)에 Firebase SDK `<script>`가 추가되지 않았는가?
- [ ] **검색 차단 확인**: 신규 추가한 `/admin/**` 페이지에 `<meta name="robots" content="noindex, nofollow">`가 들어있는가?
- [ ] **권한 검증 확인**: 신규 관리자 페이지 JS 최상단에서 `requireAdmin()`을 호출하며, `#adminShell`이 초기 `is-hidden`으로 보호되는가?
- [ ] **보안 규칙 동기화**: 새 컬렉션이나 필드를 추가했다면 `firestore.rules` / `storage.rules`에 최소 권한 원칙이 반영되고 배포되었는가?
- [ ] **개인정보 누출 검사**: 코드, 주석, 샘플 데이터, 이미지에 고객 실명·연락처·상세주소·비밀번호·계약서 등이 포함되지 않았는가?
- [ ] **링크 무결성 확인**: 신규 페이지 추가 시 `sitemap.xml`과 `<link rel="canonical">`이 일치하고 깨진 내부 링크가 없는가?
- [ ] **리다이렉트 확인**: `/kakao` 및 `tel:01098806415` CTA가 타겟 호스팅(Netlify/Firebase)에서 정상 작동하는가?
- [ ] **모바일 반응형 확인**: 375px 모바일 뷰포트에서 하단 `sticky-cta`가 본문/푸터를 가리지 않고 관리자 사이드바 토글이 정상 작동하는가?
