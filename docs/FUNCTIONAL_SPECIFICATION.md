# 청소전문가의모임 -결- (Gyeol) 초원자 단위 기능명세서 보고서

> [!NOTE]
> - **프로젝트**: 청소전문가의모임 -결- 공식 홈페이지 & Firebase 관리자 콘솔
> - **기준 버전**: 브랜치 `feature/f3-cases-crud` (커밋 `13ef4fb`)
> - **명세 수준**: 초원자(Sub-Atomic) — 모든 화면·컴포넌트·DOM ID·입력필드·이벤트·상태전이·에러처리·보안규칙·수용기준(AC) 단위 분해
> - **상태 범례**: `✅ 구현완료` | `⚠️ 결함/불일치` | `⏳ 미구현(예정)`

---

## 1. 기능 현황 총괄 매트릭스

| 도메인 코드 | 도메인 명칭 | 총 기능 수 | 구현완료 (`✅`) | 결함/불일치 (`⚠️`) | 미구현 (`⏳`) |
| :--- | :--- | :---: | :---: | :---: | :---: |
| `FN-PUB-COM` | 공개 프론트엔드 공통 기능 | 6 | 4 | 2 | 0 |
| `FN-PUB-PG` | 공개 페이지별 기능 (21개 + 404) | 8 | 5 | 3 | 0 |
| `FN-ADM-AUTH` | 관리자 인증 및 접근 통제 (F1) | 4 | 4 | 0 | 0 |
| `FN-ADM-DASH` | 관리자 대시보드 & 쉘 (F2) | 4 | 2 | 2 | 0 |
| `FN-ADM-CASE` | 작업사례 CRUD 파이프라인 (F3) | 7 | 6 | 1 | 0 |
| `FN-SEC` | 데이터 보안·인프라·거버넌스 | 5 | 3 | 2 | 0 |
| `FN-FUT` | 향후 확장 기능 (F4 ~ F10) | 18 | 0 | 0 | 18 |
| **합계** | **전 시스템 통합** | **52** | **24** | **10** | **18** |

---

## 2. 도메인 1 — 공개 프론트엔드 공통 기능 (`FN-PUB-COM`)

| 기능 ID | 기능명 | 상태 | 대상 파일 / 셀렉터 | 입력 / 트리거 | 처리 로직 (Atomic Behavior) | 출력 / 예외 및 비고 |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `FN-PUB-COM-001` | 전역 헤더 GNB 네비게이션 | ✅ | 공개 22개 HTML<br>`.header`, `.nav-links` | 링크 클릭 | `sticky` 상단 고정 헤더(높이 80px). 5개 메뉴 이동: `/#services`, `/pricing/`, `/process/`, `/faq/`, `/contact/`. 로고 클릭 시 `/` 이동. | ⚠️ `/cases/` 메뉴가 상단 GNB에 빠져 있음(의도 여부 확인 필요). |
| `FN-PUB-COM-002` | 모바일 햄버거 메뉴 토글 | ✅ | [main.js](../assets/js/main.js#L5-L14)<br>`.mobile-menu-btn`, `.nav-links` | 버튼 클릭 | `.nav-links`에 `.active` 클래스 토글. `aria-expanded` 속성을 `'true'`/`'false'`로 반전. | 초기 `html`에 `.js-enabled` 부여. |
| `FN-PUB-COM-003` | 모바일 하단 고정 CTA 바 | ✅ | 공개 21개 HTML (`404.html` 제외)<br>`.sticky-cta` | 버튼 클릭 | 화면 하단 고정 2분할 바(`body` 하단 `padding-bottom: 96px` 확보). 좌측 `/kakao`, 우측 `tel:01098806415`. | 모바일 환경에서 즉시 전환 유도. |
| `FN-PUB-COM-004` | 단축 리다이렉트 (`/kakao`, `/call`) | ⚠️ | [netlify.toml](../netlify.toml#L4-L14), [firebase.json](../firebase.json) | `GET /kakao`<br>`GET /call` | Netlify: `/kakao` → `https://open.kakao.com/o/sKZT1Wpi` (301), `/call` → `tel:01098806415` (301). | **⚠️ 결함**: `firebase.json`에 리다이렉트 누락 → Firebase Hosting에서 75개 `/kakao` 링크 전체 **404 발생**. |
| `FN-PUB-COM-005` | 커스텀 404 에러 페이지 | ✅ | [404.html](../404.html) | 미존재 경로 요청 | `<meta name="robots" content="noindex, follow">` 적용. 공통 헤더/푸터 유지, "홈으로 돌아가기(`/`)" 버튼 제공. | `sticky-cta` 미포함. |
| `FN-PUB-COM-006` | SEO 메타·Sitemap·OG·JSON-LD | ⚠️ | [sitemap.xml](../sitemap.xml), [robots.txt](../robots.txt), 21개 HTML | 크롤러 접근 / SNS 공유 | 21개 페이지 `canonical` ↔ `sitemap.xml` 100% 일치. `LocalBusiness`, `Organization`, `WebSite`, `Service`, `BreadcrumbList`, `FAQPage` 마크업 내장. | **⚠️ 결함**: ① 임시 도메인(`gyeol-cleaning.com`) 미교체 ② `og:image`(`default-og.jpg`) 및 `logo.png` 실파일 없음. |

---

## 3. 도메인 2 — 공개 페이지별 기능 (`FN-PUB-PG`)

### 3.1 페이지 기능 명세

| 기능 ID | 페이지 / 라우트 | 상태 | 핵심 구성 요소 & 동작 명세 | 비고 / 결함 |
| :--- | :--- | :---: | :--- | :--- |
| `FN-PUB-PG-001` | 메인 랜딩 (`/`)<br>[index.html](../index.html) | ✅ | 8개 섹션 구성: ① Hero(배지4·CTA3·콜라주4) ② 신뢰기준 4요소 ③ 서비스 그룹 10종 ④ 작업범위 상세 패널 ⑤ 가격요약 ⑥ 5단계 타임라인 ⑦ FAQ 3종 ⑧ 최종 CTA. | 푸터 `사업자 정보 업데이트 예정` 표기. |
| `FN-PUB-PG-002` | 메인 서비스 범위 동적 탭 전환<br>[main.js](../assets/js/main.js#L37-L96) | ✅ | **트리거**: `.service-link[data-scope-target]` 클릭 또는 URL 해시 진입.<br>**동작**: ① 전체 링크/카드 `.is-active`, `aria-current` 제거 ② 대상 `#scope-*` 카드와 링크 활성화 ③ `history.pushState`로 `#scope-*` 해시 갱신 ④ `scrollIntoView({ behavior: 'smooth', block: 'start' })` 이동.<br>**초기화/예외**: 해시가 없거나 `#services`이거나 알 수 없는 ID이면 기본값 `scope-move-in`(입주청소) 강제 활성화(스크롤 없음). 유효 해시 존재 시 `setTimeout(..., 100)` 후 활성화+스크롤. | 10개 타겟 ID 모두 DOM 일치 검증 완료 (`scope-move-in` ~ `scope-exterior`). |
| `FN-PUB-PG-003` | 개별 서비스 랜딩 10종<br>(`/services/{slug}/`) | ✅ | 공통 6단 템플릿: Hero(키커·H1·설명·배지3·이모지비주얼) → 대상 고객 안내 → 작업범위(기본 포함 vs 별도 협의) → 단가·유의사항 → CTA 밴드 → 푸터. 각 페이지 `Service` + `Offer` + `BreadcrumbList` JSON-LD 포함. | 상세 10종 테이블 하단 3.2 참조. |
| `FN-PUB-PG-004` | 지역 SEO 랜딩 5종<br>(`/areas/{region}/`) | ✅ | 공통 템플릿: 지역 Hero → 지역 요약 카드 → 주요 서비스(주거/상업) 안내 → CTA → 푸터. `LocalBusiness` + `Service`(`areaServed`) + `BreadcrumbList` JSON-LD 포함. | 상세 5종 테이블 하단 3.3 참조. |
| `FN-PUB-PG-005` | 가격 기준 안내 (`/pricing/`)<br>[pricing/index.html](../pricing/index.html) | ✅ | 투명 견적 원칙 카드 + 주거공간 3카드(입주·이사 / 거주 / 거주정기) + 공사·상업공간 4카드(인테리어·준공 / 사무실 / 상가·식당·매장 / 병원·특수) + 사진견적 CTA. | F6 단계에서 Firestore 동적 관리 전환 예정. |
| `FN-PUB-PG-006` | 작업 프로세스 (`/process/`)<br>[process/index.html](../process/index.html) | ✅ | 공통 5단계 타임라인(문의접수 → 현장확인 → 전문청소 → 고객검수 → 보완·마감) + 공간별 중점 관리 3카드(주거 / 상업 / 특수·고소) + CTA. | 정적 콘텐츠. |
| `FN-PUB-PG-007` | FAQ 아코디언 (`/faq/` & `/`)<br>[faq/index.html](../faq/index.html), [main.js](../assets/js/main.js#L17-L34) | ⚠️ | **동작**: `.faq-question` 클릭 시 다른 모든 `.faq-item`의 `.active` 제거 및 `aria-expanded="false"` 설정 후, 클릭한 항목이 닫혀 있었으면 `.active` 추가 및 `aria-expanded="true"` 설정 (단일 열림 아코디언).<br>**구성**: 3개 카테고리(견적 및 추가금 2, 작업 범위 3, 작업 및 검수 2 = 화면 7개). | **⚠️ 결함**: `<script type="application/ld+json">` (`FAQPage`)에는 **10개 질문**이 있으나 실제 화면 DOM에는 **7개 질문**만 존재(카페 후드, 병원, 거주 창틀, 사무실, 준공, 사진견적 확정, A/S 등 내용 불일치) → 구글 구조화 데이터 정책 위반 위험. |
| `FN-PUB-PG-008` | 공개 작업사례 (`/cases/`) & 상담 안내 (`/contact/`) | ⚠️ | **`/cases/`**: 현재 정적 더미 카드 4개(부산 해운대 입주, 김해 식당 주방, 양산 지산 준공, 부산 1층 외창) 하드코딩.<br>**`/contact/`**: 2열 카드(카카오톡 사진견적 촬영 가이드 4항목 + 빠른 전화 상담 및 통화 지연 안내). 인라인 제출 폼 없음. | **⚠️ 미연동**: `/cases/`는 F5 단계에서 Firestore 승인 데이터로 교체 필요. |

### 3.2 서비스 상세 페이지 10종 원자 데이터 명세

| # | URL 경로 (`/services/...`) | 메인 탭 타겟 ID | 카테고리(Kicker) | 서비스명(H1) | JSON-LD `price` (KRW) | 단가 설명 (`offers.description`) | 핵심 배지 3종 |
| :---: | :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| 1 | `move-in-cleaning/` | `scope-move-in` | 주거공간 청소 | 입주청소 | `12000` | 평당 12,000원~15,000원 | 공사분진 확인, 수납장 내부, 창틀 기본 정리 |
| 2 | `move-cleaning/` | `scope-moving` | 주거공간 청소 | 이사청소 | `12000` | 평당 12,000원~15,000원 | 전 거주 흔적 정리, 주방·욕실 중심, 생활오염 확인 |
| 3 | `living-cleaning/` | `scope-living` | 주거공간 청소 | 거주청소 | `14000` | 평당 14,000원~16,000원 | 짐 있는 상태 고려, 생활동선 중심, 추가범위 사전협의 |
| 4 | `living-regular-cleaning/` | `scope-living-regular` | 주거공간 청소 | 거주 정기청소 | `50000` | 방문 주기 및 청소 범위에 따라 개별 견적 | 정기 방문, 맞춤형 케어, 유지 관리 |
| 5 | `interior-cleaning/` | `scope-interior` | 공사·상업공간 청소 | 인테리어 후 청소 | `13000` | 평당 13,000원~15,000원 이상 | 공사분진, 도배풀·본드 잔여물, 마감재 보호 |
| 6 | `post-construction-cleaning/` | `scope-post-construction` | 공사·상업공간 청소 | 준공청소 | `18000` | 평당 18,000원 이상 | 현장확인 우선, 분진·잔재물, 안전동선 확인 |
| 7 | `commercial-cleaning/` | `scope-commercial` | 공사·상업공간 청소 | 상가청소 | `15000` | 평당 15,000원~17,000원 | 출입구·유리, 바닥·화장실, 영업 전후 일정 협의 |
| 8 | `office-deep-cleaning/` | `scope-office` | 공사·상업공간 청소 | 사무실 대청소 | `14500` | 표준 평당 14,500원 | 업무공간, 탕비실·화장실, 내부 유리·파티션 |
| 9 | `hospital-regular-cleaning/` | `scope-hospital` | 공사·상업공간 청소 | 병원 정기청소 | `300000` | 방문 횟수 및 면적에 따라 개별 견적 | 마감 후 청소, 구역별 관리, 고접촉면 확인 |
| 10 | `exterior-window-cleaning/` | `scope-exterior` | 특수 청소 | 외창·유리창청소 | `100000` | 100,000원 ~ 700,000원 이상 | 안전 확인, 고소작업 별도, 현장견적 우선 |

### 3.3 지역 SEO 페이지 5종 원자 데이터 명세

| # | URL 경로 (`/areas/...`) | 페이지 제목(H1) | JSON-LD `areaServed` | 타겟 세부 권역 |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `busan/` | 부산광역시 전 지역 | `Busan, South Korea` | 해운대구, 수영구, 남구, 부산진구 등 부산 전 지역 |
| 2 | `yangsan/` | 경상남도 양산시 | `Yangsan, South Korea` | 물금, 증산, 사송신도시 등 양산 전 지역 |
| 3 | `gimhae/` | 경상남도 김해시 | `Gimhae, South Korea` | 장유, 율하, 진영읍, 주촌면 등 김해 전 지역 |
| 4 | `ulsan/` | 울산광역시 | `Ulsan, South Korea` | 남구, 중구, 북구, 울주군 등 울산 전 지역 |
| 5 | `gyeongnam/` | 경남권 기타 지역 | `Gyeongsangnam-do, South Korea` | 창원, 밀양, 거제 등 사전 협의 방문 |

---

## 4. 도메인 3 — 관리자 인증 및 접근 통제 (`FN-ADM-AUTH`)

| 기능 ID | 기능명 | 상태 | 파일 / 함수 | 입력 / 전제조건 | 처리 흐름 (Step-by-Step) | 출력 / 예외 처리 |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `FN-ADM-AUTH-001` | Firebase SDK 싱글톤 초기화 | ✅ | [firebase-client.js](../assets/js/firebase/firebase-client.js) | 모듈 import | CDN(`10.12.2`)에서 `initializeApp`, `getAuth`, `getFirestore` 로드. 프로젝트 `gyeol-c8bd8` config로 `app`, `auth`, `db` 생성 및 export. | 공개 페이지에서 절대 import 금지. |
| `FN-ADM-AUTH-002` | 관리자 이메일/비밀번호 로그인 | ✅ | [admin/login/index.html](../admin/login/index.html), [login.js](../assets/js/admin/login.js) | `#email`, `#password` 입력 후 `#loginForm` submit | 1. `#errorMessage` 초기화<br>2. `signInWithEmailAndPassword(auth, email, password)` 호출<br>3. `getDoc(doc(db, 'adminUsers', user.uid))` 조회<br>4. 문서 존재 && `active === true` && `role ∈ ["owner","editor","viewer"]` 검증<br>5. 통과 시 `/admin/` 리다이렉트 | - 문서 미존재: `signOut` + `"관리자 권한이 없습니다."`<br>- 비활성/잘못된 role: `signOut` + `"관리자 권한이 유효하지 않습니다."`<br>- Auth 실패: `"로그인에 실패했습니다. 이메일과 비밀번호를 확인해주세요."` |
| `FN-ADM-AUTH-003` | 보호 페이지 인증 가드 & FOUC 차단 | ✅ | [admin-guard.js](../assets/js/admin/admin-guard.js#L7-L47)<br>`requireAdmin()` | 관리자 페이지 `DOMContentLoaded` | 1. 초기 UI는 `#loadingOverlay` 표시 + `#adminShell.is-hidden`<br>2. `onAuthStateChanged` 구독<br>3. 미로그인 시 `/admin/login/` 즉시 이동<br>4. `adminUsers/{uid}` 조회 → 미존재 또는 `active !== true` 또는 허용 역할 외일 때 `signOut` + `/admin/login/` 이동<br>5. 통과 시 `{ uid, email, role, displayName, active }` Promise resolve | Firestore 조회 예외 시 콘솔 에러 로깅, Promise reject 후 `/admin/login/` 리다이렉트. |
| `FN-ADM-AUTH-004` | 관리자 로그아웃 | ✅ | [admin-guard.js](../assets/js/admin/admin-guard.js#L49-L52)<br>`logoutAdmin()` | `#logoutBtn` 클릭 | `await signOut(auth)` 실행 후 `/admin/login/`으로 강제 이동. | 모든 관리자 페이지 공통 바인딩. |

---

## 5. 도메인 4 — 관리자 대시보드 및 쉘 (`FN-ADM-DASH`)

| 기능 ID | 기능명 | 상태 | 파일 / DOM ID | 처리 로직 | 결함 / 비고 |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `FN-ADM-DASH-001` | 로그인 관리자 프로필 바인딩 | ⚠️ | [dashboard.js](../assets/js/admin/dashboard.js#L16-L18), [admin/index.html](../admin/index.html#L111-L125) | 사이드바 `#adminEmail`, `#adminRole` 및 탑바 `#adminDisplayName`에 `adminUser` 값 주입. | **⚠️ 결함**: 대시보드 본문 카드의 `#adminDetailEmail`(`jsbae59@gmail.com`)과 Card 3 권한 배지(`Owner (최고관리자)`)가 HTML에 하드코딩되어 있어 동적 바인딩 누락. |
| `FN-ADM-DASH-002` | 역할별(RBAC) 사이드바 메뉴 가시성 제어 | ✅ | [dashboard.js](../assets/js/admin/dashboard.js#L24-L43)<br>`.admin-nav-item[data-min-role]` | - `owner`: 전체 8개 메뉴 표시<br>- `editor`: `data-min-role="owner"`(문의·가격·설정·관리자관리) 숨김, 나머지 표시<br>- `viewer`: `owner`/`editor` 메뉴 모두 숨김(대시보드만 표시) | ⚠️ `viewer`는 `cases` 읽기 권한이 있으나 대시보드에서 `/admin/cases/` 메뉴가 `data-min-role="editor"`로 설정되어 링크가 숨겨짐(의도 확인 필요). |
| `FN-ADM-DASH-003` | 플레이스홀더 SPA 탭 전환 | ⚠️ | [dashboard.js](../assets/js/admin/dashboard.js#L46-L73)<br>`[data-target-view]`, `.admin-view-panel` | 탭 클릭 시 `.active` 교체, 대상 `#view-*` 패널만 `.is-hidden` 해제, 탑바 `#adminCurrentViewTitle` 갱신. 대상: `dashboard`, `media(F4)`, `inquiries(F8)`, `faq(F5+)`, `pricing(F6+)`, `settings(F7+)`, `admin-users(owner)`. | **⚠️ 잔존 코드**: 이미 별도 페이지(`/admin/cases/`)로 구현 완료된 `#view-cases` ("F3에서 구현 예정") DOM이 남아 있음. 또한 `/admin/#media` 등 외부 해시 진입 시 자동 탭 활성화 로직 미구현. |
| `FN-ADM-DASH-004` | 모바일 반응형 사이드바 토글 | ✅ | `#sidebarToggle`, `#adminSidebar` | 버튼 클릭 시 `#adminSidebar`에 `.is-open` 클래스 토글. | 대시보드/목록/등록/수정 4개 페이지 공통 적용. |

---

## 6. 도메인 5 — 작업사례(Cases) CRUD 파이프라인 (`FN-ADM-CASE`)

### 6.1 CRUD 기능 원자 명세

| 기능 ID | 기능명 | 상태 | 파일 / 함수 | 입력 / 트리거 | 처리 로직 (Atomic Behavior) | 출력 / 예외 처리 |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- |
| `FN-ADM-CASE-001` | 작업사례 전체 목록 조회 | ✅ | [cases-service.js](../assets/js/admin/cases-service.js#L70-L93)<br>`listCases()` | `/admin/cases/` 로드 | 1. `query(collection(db, "cases"), orderBy("updatedAt", "desc"))` 실행<br>2. 실패(인덱스 미생성 등) 시 전체 `getDocs` 후 클라이언트 `updatedAt.toMillis()` 내림차순 정렬 폴백. | 문서 배열 `[{ id, ...data }]` 반환. 오류 시 테이블에 에러 행 출력. |
| `FN-ADM-CASE-002` | 목록 상태/대표 필터링 & XSS 안전 렌더링 | ✅ | [cases-list.js](../assets/js/admin/cases-list.js#L87-L154)<br>`renderTable()` | `#statusFilter` change (`all`, `draft`, `published`, `hidden`, `featured`) | - `featured`: `item.isFeatured === true`<br>- `draft`/`published`/`hidden`: `item.status === filterValue`<br>- 0건이면 `#emptyCasesState` 표시<br>- 모든 문자열에 `escapeHtml()` 적용<br>- `viewer`는 `+ 새 작업사례 등록` 버튼 숨김, 행 액션에 `조회 전용` 표시. | 8컬럼 테이블 렌더링 (제목+slug, 지역, 서비스 배지, 상태 배지, 대표 배지, 수정일 `ko-KR`, 작성자 UID 앞 6자리, 수정/숨김 버튼). |
| `FN-ADM-CASE-003` | Slug 포맷 및 중복 검증 | ✅ | [cases-service.js](../assets/js/admin/cases-service.js#L38-L63)<br>`isValidSlug()`, `checkSlugExists()` | 폼 제출 시 (`#caseSlug`) | 1. `trim().toLowerCase()` 정규화<br>2. 정규식 `/^[a-z0-9-]+$/` 검증<br>3. Firestore `where("slug", "==", slug)` 조회. 수정 모드면 `d.id !== excludeCaseId`인 타 문서 존재 여부 확인. | 포맷 오류 또는 중복 시 `#formAlert` 표시 + 스크롤 이동 + 제출 버튼 원복. |
| `FN-ADM-CASE-004` | 신규 작업사례 등록 (`Create`) | ✅ | [cases-form.js](../assets/js/admin/cases-form.js), [cases-service.js](../assets/js/admin/cases-service.js#L117-L159)<br>`createCase()` | `/admin/cases/new/` `#caseForm` submit (`editor` 이상) | 1. `viewer` 진입 시 alert 후 `/admin/cases/` 강제 이동<br>2. 필수 8개 필드 검증 + Slug 검증<br>3. `serviceLabel` 자동 매핑(`SERVICE_TYPE_MAP`)<br>4. 멀티라인 5필드 `parseLines()`(줄바꿈 분리·trim·빈줄 제거)<br>5. 고정 정책 필드 주입: `imageStatus: "deferred"`, `coverImage: null`, `beforeImages/afterImages/galleryImages: []`, `publicApproved: false`<br>6. 메타 필드 주입: `createdAt`, `updatedAt`, `publishedAt`(status가 `published`일 때만 `serverTimestamp()`, 아니면 `null`), `createdBy`, `updatedBy`<br>7. `addDoc` 실행 | 성공: alert 후 `/admin/cases/` 이동.<br>실패: `#formAlert` 에러 출력 및 버튼 활성화. |
| `FN-ADM-CASE-005` | 기존 작업사례 조회 및 폼 프리필 | ✅ | [cases-form.js](../assets/js/admin/cases-form.js#L52-L66)<br>`getCaseById()`, `populateForm()` | `/admin/cases/edit/?id={caseId}` 진입 | 1. Query param `id` 추출 → `getCaseById(id)` 호출<br>2. 문서 없으면 `#caseFormContainer` 숨김 + `#caseNotFoundState` 표시<br>3. 존재하면 15개 입력 필드 채움(배열 5종은 `.join('\n')`) + `#metaCreatedBy`, `#metaCreatedAt`, `#metaUpdatedAt` 표시. | `id` 파라미터 없이 `/admin/cases/edit/` 접근 시 등록 모드로 동작하는 엣지 케이스 존재(방어 코드 추가 권장). |
| `FN-ADM-CASE-006` | 기존 작업사례 수정 (`Update`) | ⚠️ | [cases-form.js](../assets/js/admin/cases-form.js#L153-L156), [cases-service.js](../assets/js/admin/cases-service.js#L168-L201)<br>`updateCase()` | `/admin/cases/edit/?id={caseId}` `#caseForm` submit | 필수값·Slug 중복(본인 제외) 검증 후 `updateDoc`으로 콘텐츠·상태·정렬·`updatedAt`·`updatedBy` 갱신. 이미지/publicApproved 필드는 기존 값 보존. | **⚠️ 결함**: `cases-form.js`가 `caseData`에 기존 `existingCase.publishedAt`을 전달하지 않아, 이미 발행된 사례를 수정할 때마다 `publishedAt`이 현재 시각으로 덮어써짐. |
| `FN-ADM-CASE-007` | 작업사례 숨김 처리 (Soft Delete) | ✅ | [cases-list.js](../assets/js/admin/cases-list.js#L156-L172), [cases-service.js](../assets/js/admin/cases-service.js#L209-L216)<br>`hideCase()` | 목록 행 `.btn-action-hide` 클릭 (`status !== 'hidden'`) | 1. `confirm("'제목' 작업사례를 숨김 처리하시겠습니까?")` 확인<br>2. 버튼 비활성화 → `updateDoc`으로 `status: "hidden"`, `updatedAt`, `updatedBy` 갱신<br>3. `await loadCases()`로 테이블 즉시 재조회. | 실패 시 `alert` 출력 및 버튼 재활성화. |

### 6.2 작업사례 입력 폼 15개 필드 초원자 명세

| # | DOM ID | Firestore 필드명 | HTML 타입 | 필수 | 저장 타입 / 변환 규칙 | 검증 / 제약 조건 |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| 1 | `#caseTitle` | `title` | `input[text]` | ✅ | `string` (`.trim()`) | 비어있지 않음, 고객 개인정보 금지 |
| 2 | `#caseSlug` | `slug` | `input[text]` | ✅ | `string` (`.trim().toLowerCase()`) | `/^[a-z0-9-]+$/`, Firestore 전체 고유값 |
| 3 | `#serviceType` | `serviceType` / `serviceLabel` | `select` (10종) | ✅ | `string` + 자동 한글 라벨 매핑 | `SERVICE_TYPE_MAP` 10개 코드 중 택1 |
| 4 | `#caseRegion` | `region` | `input[text]` | ✅ | `string` (`.trim()`) | 시·도 단위 (예: 부산광역시) |
| 5 | `#caseDistrict` | `district` | `input[text]` | ✅ | `string` (`.trim()`) | 시·군·구 단위 (상세주소·동호수 금지) |
| 6 | `#caseSummary` | `summary` | `input[text]` | ✅ | `string` (`.trim()`) | 1~2줄 현장 요약 |
| 7 | `#caseContent` | `content` | `textarea` (6행) | ✅ | `string` (`.trim()`) | 시공 진단/장비/약품 상세 설명 |
| 8 | `#workPoints` | `workPoints` | `textarea` (3행) | 선택 | `string[]` (줄바꿈 분할·trim·빈줄 제거) | 중점 작업 포인트 |
| 9 | `#scopeIncluded` | `scopeIncluded` | `textarea` (3행) | 선택 | `string[]` (줄바꿈 분할) | 기본 포함 범위 |
| 10 | `#discussionItems` | `discussionItems` | `textarea` (2행) | 선택 | `string[]` (줄바꿈 분할) | 사전 협의 항목 |
| 11 | `#inspectionPoints` | `inspectionPoints` | `textarea` (2행) | 선택 | `string[]` (줄바꿈 분할) | 최종 검수 항목 |
| 12 | `#customerBenefit` | `customerBenefit` | `textarea` (2행) | 선택 | `string[]` (줄바꿈 분할) | 고객 체감 효과 |
| 13 | `#caseStatus` | `status` | `select` | ✅ | `"draft"` \| `"published"` \| `"hidden"` | Rules의 `validCaseStatus()`에서 서버 재검증 |
| 14 | `#sortOrder` | `sortOrder` | `input[number]` | 선택 | `number` (`parseInt(..., 10) \|\| 0`) | 기본값 `0` |
| 15 | `#isFeatured` | `isFeatured` | `input[checkbox]` | 선택 | `boolean` | 기본값 `false` |

---

## 7. 도메인 6 — 보안 규칙 및 인프라/데이터 거버넌스 (`FN-SEC`)

| 기능 ID | 항목 | 상태 | 적용 위치 | 동작 / 규칙 상세 |
| :--- | :--- | :---: | :--- | :--- |
| `FN-SEC-001` | Firestore RBAC 헬퍼 및 경로 보안 | ✅ | [firestore.rules](../firestore.rules) | `signedIn()`, `isActiveAdmin()`, `isOwner()`, `isEditor()`, `isViewer()`, `validCaseStatus()` 6개 함수로 서버 강제 통제. 정의되지 않은 모든 경로 `allow read, write: if false`. |
| `FN-SEC-002` | 관리자 페이지 검색엔진 색인 차단 | ✅ | `admin/**/*.html` (5개 전체) | `<meta name="robots" content="noindex, nofollow">` 일괄 적용. `sitemap.xml`에서 완전 배제. |
| `FN-SEC-003` | 민감 로컬 데이터 Git·배포 차단 | ✅ | [.gitignore](../.gitignore), [firebase.json](../firebase.json) | `private/`, `customer-data/`, `original-photos/`, `raw-photos/`, `*-service-account*.json`, `.env*` 전면 제외. |
| `FN-SEC-004` | Firebase Hosting 내부 문서 비노출 제어 | ⚠️ | [firebase.json](../firebase.json#L4-L16) | `"public": "."` 배포 시 `docs/**`, `README.md`, `netlify.toml`, `firestore.indexes.json`이 `ignore` 목록에 빠져 있어 웹 노출 위험 존재. |
| `FN-SEC-005` | 정적 이미지 자산 무결성 | ⚠️ | `assets/images/{brand,cases,og,services}/` | 현재 `.gitkeep` 4개만 존재하며 실제 이미지 파일 0개. `logo.png`와 `default-og.jpg` 깨짐 상태. |

---

## 8. 도메인 7 — 미구현 잔여 기능 초원자 명세 (`FN-FUT`: F4 ~ F10)

### 8.1 Phase F4 — Firebase Storage & 현장 사진 미디어 파이프라인

| 기능 ID | 기능명 | 우선순위 | 원자 요구사항 (입력 · 처리 · 출력) | 수용 기준 (Acceptance Criteria) |
| :--- | :--- | :---: | :--- | :--- |
| `FN-FUT-F4-01` | Storage 보안 규칙 (`storage.rules`) | P0 | `adminUsers/{uid}` 기반 `isEditor()`만 `cases/{caseId}/**` 쓰기/삭제 허용. 허용 MIME: `image/jpeg`, `image/png`, `image/webp`. 단일 파일 최대 10MB 제한. | 비로그인 및 `viewer`의 업로드 요청이 HTTP 403으로 차단됨. 10MB 초과 또는 비이미지 파일 거부됨. |
| `FN-FUT-F4-02` | 클라이언트 이미지 압축·WebP 변환·EXIF 제거 | P0 | `assets/js/admin/image-compressor.js` 신설. 업로드 파일 선택 시 Canvas API로 최대 가로 1920px 리사이즈, `image/webp` (quality `0.8`) 변환(GPS 등 EXIF 자동 제거). | 5MB 스마트폰 원본 사진 업로드 시 500KB 이하 WebP로 변환되고 EXIF GPS 메타데이터가 0바이트임. |
| `FN-FUT-F4-03` | 개인정보 검수 체크리스트 & 마스킹 | P0 | 업로드 전 필수 확인 체크박스(차량번호·동호수·얼굴·도어락·계약서 미포함) 강제. 선택적으로 Canvas 사각형 블러/모자이크 도구 제공. | 체크리스트 미체크 시 업로드 버튼 비활성화. |
| `FN-FUT-F4-04` | 작업사례 폼 이미지 업로더 통합 | P0 | `cases-form.js`에 4개 슬롯(`coverImage` 1장, `beforeImages` N장, `afterImages` N장, `galleryImages` N장) 추가. 업로드 진행률 표시, 순서 정렬, 개별 삭제(Storage + Firestore 동시 반영), `alt`/`caption` 입력. 저장 시 `imageStatus: "ready"` 갱신. | 등록/수정 후 새로고침 시 모든 이미지 썸네일과 `alt`가 유지되며 삭제 시 Storage 파일도 제거됨. |
| `FN-FUT-F4-05` | 미디어 관리 갤러리 뷰 | P1 | 대시보드 `view-media` 또는 `/admin/media/`에서 전체 업로드 이미지 목록 조회, 연결 사례 확인, 미연결(고아) 이미지 정리. | 전체 사례 이미지가 썸네일 그리드로 로드되고 삭제 시 권한 검증이 동작함. |

### 8.2 Phase F5 — 공개 프론트엔드 `/cases/` 실시간 연동

| 기능 ID | 기능명 | 우선순위 | 원자 요구사항 (입력 · 처리 · 출력) | 수용 기준 (Acceptance Criteria) |
| :--- | :--- | :---: | :--- | :--- |
| `FN-FUT-F5-01` | 공개 승인 이중 게이트 UI & Rules | P0 | 관리자 폼/목록에 `publicApproved` 토글 추가(`owner` 전용 권장). `firestore.rules`에 `allow get, list: if isViewer() \|\| (resource.data.status == "published" && resource.data.publicApproved == true);` 개방. | 비로그인 사용자가 `draft`, `hidden`, `publicApproved: false` 문서에 접근 시 권한 거부(403)됨. |
| `FN-FUT-F5-02` | Firestore 복합 인덱스 배포 | P0 | `firestore.indexes.json`에 `cases` 복합 인덱스(`status ASC`, `publicApproved ASC`, `sortOrder ASC`, `publishedAt DESC`) 추가 및 배포. | 공개 목록 쿼리가 폴백 없이 단일 서버 인덱스로 응답함. |
| `FN-FUT-F5-03` | 공개 `/cases/` 동적 목록 & 필터 | P0 | `assets/js/cases-public.js` 신설. 하드코딩 더미 4카드 제거, Firestore 승인 사례 카드 렌더링(커버 이미지, 지역, 서비스 배지, 요약). 서비스 유형별·지역별 필터 탭 제공. | 관리자에서 승인한 사례가 즉시 `/cases/`에 노출되고, 숨김 처리 시 즉시 사라짐. |
| `FN-FUT-F5-04` | 공개 작업사례 상세 뷰 | P1 | `/cases/detail/?slug={slug}`(또는 모달)에서 Before/After 사진 비교, 본문, 5개 스펙 리스트(`workPoints`~`customerBenefit`), 견적 CTA 렌더링. | 존재하지 않는 slug 또는 미승인 사례 접근 시 안전한 404/안내 UI 표시. |

### 8.3 Phase F6 ~ F10 — 운영 확장 및 상용 오픈

| 기능 ID | 단계 | 기능명 | 원자 요구사항 요약 |
| :--- | :---: | :--- | :--- |
| `FN-FUT-F6-01` | F6 | FAQ CMS 관리 | Firestore `faqs` 컬렉션 CRUD + 순서 조정 (`editor` 이상) 및 `/faq/` 정합성 통합(JSON-LD와 화면 100% 동기화). |
| `FN-FUT-F6-02` | F6 | 가격 카드 CMS 관리 | Firestore `pricingCards` 컬렉션 CRUD (`owner` 전용) 및 `/pricing/` 단가표 연동. |
| `FN-FUT-F7-01` | F7 | 사이트 설정 & 사업자 정보 관리 | `siteSettings/public` 문서로 상호·대표자·사업자등록번호·주소·전화·카카오링크 관리 + 22개 HTML 푸터 `사업자 정보 업데이트 예정` 실제 값 치환. |
| `FN-FUT-F7-02` | F7 | 관리자 계정 관리 (`adminUsers`) | `owner` 전용 관리자 목록 조회, 신규 UID 등록, 역할(`owner`/`editor`/`viewer`) 변경, `active` 비활성화 토글. |
| `FN-FUT-F8-01` | F8 | 온라인 견적 문의 폼 & 관리 보드 | (도입 결정 시) `/contact/` 간편 폼 + 개인정보처리방침 + Firestore `inquiries` `create` 룰(스팸 방어) + 관리자 상태 관리(접수/상담중/완료). |
| `FN-FUT-F9-01` | F9 | 공식 브랜드 시각 에셋 투입 | `assets/images/brand/logo.png`, `assets/images/og/default-og.jpg` (1200×630), 파비콘(`favicon.ico`), 서비스 10종 대표 이미지 제작·연결. |
| `FN-FUT-F10-01` | F10 | 최종 도메인 전수 치환 | `sitemap.xml`, `robots.txt`, 21개 HTML `canonical`/OG/JSON-LD의 `https://gyeol-cleaning.com/` → 확정 도메인 치환 + Firebase Auth Authorized Domains 등록. |
| `FN-FUT-F10-02` | F10 | `main` 병합 & 단일 호스팅 배포 | `feature/f3-cases-crud` (및 후속 브랜치) → `main` 병합, 주 호스팅(Netlify vs Firebase) 확정 및 DNS 연결. |
| `FN-FUT-F10-03` | F10 | 검색엔진 소유권 등록 | 구글 서치콘솔·네이버 서치어드바이저 인증 메타 태그 적용 및 `sitemap.xml` 제출, 색인 검증. |

---

## 9. 검수에서 발견된 기능-구현 불일치 (Gap) 총정리 (8건)

> [!WARNING]
> 아래 8건은 코드 전수 대조를 통해 확인된 **실제 불일치/결함**입니다. F4 착수 전 `Task-0`으로 일괄 해소하는 것을 권장합니다.

| # | 관련 기능 ID | 위치 | 불일치 / 결함 내용 |
| :---: | :--- | :--- | :--- |
| 1 | `FN-PUB-COM-004` | [firebase.json](../firebase.json) | `/kakao`, `/call` 301 리다이렉트 누락 (Firebase Hosting 배포 시 75개 CTA 404). |
| 2 | `FN-SEC-004` | [firebase.json](../firebase.json) | `hosting.ignore`에 `docs/**`, `README.md`, `netlify.toml`, `firestore.indexes.json` 누락 (내부 문서 외부 노출 위험). |
| 3 | `FN-ADM-CASE-006` | [cases-form.js](../assets/js/admin/cases-form.js#L135-L155) | 사례 수정 시 기존 `publishedAt` 미전달로 발행 완료 글 수정 때마다 발행일이 현재 시각으로 리셋됨. |
| 4 | `FN-ADM-DASH-001` | [admin/index.html](../admin/index.html#L111-L125) | `#adminDetailEmail`(`jsbae59@gmail.com`) 및 Card 3 권한 배지(`Owner`) 하드코딩(동적 바인딩 누락). |
| 5 | `FN-PUB-PG-007` | [faq/index.html](../faq/index.html#L14-L186) | **신규 발견**: JSON-LD `FAQPage` 질문 **10개** vs 실제 화면 아코디언 질문 **7개** 불일치 (구글 구조화 데이터 가이드라인 위반 소지). |
| 6 | `FN-ADM-DASH-002` | [admin/index.html](../admin/index.html#L27), [new/index.html](../admin/cases/new/index.html#L21-L30) | ① `viewer`는 `cases` 읽기 권한이 있으나 대시보드 메뉴(`data-min-role="editor"`)가 숨겨짐 ② 등록/수정 페이지 사이드바 메뉴 2개만 존재 ③ 미사용 `#view-cases` 잔존. |
| 7 | `FN-PUB-COM-006` / `FN-SEC-005` | `assets/images/*`, [index.html](../index.html#L14-L51) | `default-og.jpg` 및 `logo.png` 실파일 부재 (실이미지 0개). |
| 8 | `FN-PUB-PG-001` 외 21개 | 공개 22개 HTML 푸터, [sitemap.xml](../sitemap.xml) | `사업자 정보 업데이트 예정` 미기입 및 임시 도메인(`gyeol-cleaning.com`) 미확정. |
