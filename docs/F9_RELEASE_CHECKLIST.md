# F9 출시 준비 체크리스트 (최종 승인·실행용)

> **목적**: Phase F9(전체 통합 검수·SEO/링크/보안 전수 점검) 결과와, **대표님이 마지막으로 승인·실행하시면 되는 항목만** 한눈에 보도록 정리한 문서입니다.
> **기준**: `suhachi/gyeol` 저장소 · 브랜치 `feature/f9-release-audit` (F8 `9f730a8`에서 분기) · Firebase 프로젝트 `gyeol-c8bd8`
> **F9에서 하지 않은 것**: `firebase deploy`, `main` 병합, Blaze 요금제 전환, 실서버 데이터 변경은 **일절 하지 않았습니다.** (코드·설정·문서만 커밋·푸시)

---

## 0. 한눈에 보기 — 대표님 승인·실행 4가지

| # | 항목 | 하실 일 | 상태 |
| :---: | :--- | :--- | :--- |
| **①** | **Blaze 전환 + Firebase 배포** | Firebase Console에서 Blaze 요금제 전환 → `firebase deploy --only firestore,storage,hosting` | ⏳ 승인·실행 대기 (미배포) |
| **②** | **초기 데이터 멱등 시딩** | 배포 후 owner로 `/admin/` 로그인 → `#settings` → 「초기 데이터 시딩 실행」 (15건, 여러 번 눌러도 안전) | ⏳ 배포 후 1회 |
| **③** | **GNB/메인 `/cases/` 링크 추가 여부** | 작업사례 페이지를 상단 메뉴·메인에 노출할지 결정 (현재 링크 0건) | 🤔 결정 필요 |
| **④** | **실도메인 연결 시 `canonical`/OG 치환** | 임시 도메인 `https://gyeol-cleaning.com` → 확정 도메인으로 25개 파일 116곳 일괄 치환 + Auth 승인 도메인 등록 | ⏳ 도메인 확정 후 |

---

## ① Blaze 전환 및 `firebase deploy --only firestore,storage,hosting`

**왜 필요한가**: 지금 저장소에는 F4~F8의 규칙(`firestore.rules`, `storage.rules`), 인덱스(`firestore.indexes.json`), 공개 사이트·관리자(`hosting`)가 코드로만 들어 있고 **실서버에는 아직 반영되지 않았습니다.** Storage 버킷은 Blaze(종량제) 요금제에서만 쓸 수 있습니다.

**실행 순서**

1. **Blaze 요금제로 전환** — Firebase Console(프로젝트 `gyeol-c8bd8`) → 요금제 변경. (Storage 버킷 `gyeol-c8bd8.firebasestorage.app` 활성화)
2. **(권장) `main`에 병합** — `feature/f9-release-audit`를 `main`으로 PR·병합한 뒤 그 상태에서 배포. (`main` 병합은 F9에서 하지 않았습니다.)
3. **배포** — 저장소 루트(`work/gyeol`)에서:
   ```bash
   firebase use gyeol-c8bd8
   firebase deploy --only firestore,storage,hosting
   ```
   - `firestore` → `firestore.rules` + `firestore.indexes.json` (복합 인덱스 **5개**: cases 2·faqs 1·pricingCards 1·inquiries 1)
   - `storage` → `storage.rules`. **최초 배포 시** Storage 서비스 에이전트에 Firestore 읽기 권한(IAM) 부여 프롬프트가 뜨면 **허용**해야 교차 서비스 규칙(`firestore.get/exists`)이 동작합니다.
   - `hosting` → 정적 공개 22페이지 + `admin/` + `404.html` + `call.html`(전화 연결 페이지), `/kakao` 301 리다이렉트. `docs/**`·`*.rules`·`firestore.indexes.json`·`README.md`·`netlify.toml`·`firebase.json`·`.firebaserc`·민감 폴더(`private/`, `customer-data/`, `original-photos/`, `raw-photos/`)는 `hosting.ignore`로 **배포 제외**됩니다.
4. **배포 직후 확인**
   - `https://gyeol-c8bd8.web.app/` → 200, 정상 화면
   - `https://gyeol-c8bd8.web.app/kakao` → 301 `https://open.kakao.com/o/sKZT1Wpi` / `/call` → 200 `call.html` (즉시 `tel:01098806415` 연결 · Firebase Hosting이 `tel:` 같은 비‐HTTP 스킴 목적지 리다이렉트를 적용하지 않아 `redirects` 대신 정적 페이지로 대체. `hosting.ignore`에 `**/.*/**`·`.git/**`·`.firebase/**`도 포함해 `.git` 등 숨김 폴더가 배포되지 않도록 함)
   - `https://gyeol-c8bd8.web.app/admin/login/` → 200 + `<meta name="robots" content="noindex, nofollow">`
   - `https://gyeol-c8bd8.web.app/docs/F9_RELEASE_CHECKLIST.md` → **404** (문서 비노출 확인)

> 참고: Firebase Hosting 기본 주소는 `gyeol-c8bd8.web.app` / `gyeol-c8bd8.firebaseapp.com`입니다. 실도메인 연결은 ④ 참고.
> 참고: 이전 단계(Phase 0) 확인 기준 `gyeol-cleaning.netlify.app`에 별도 랜딩페이지가 운영 중입니다. 이 저장소의 `netlify.toml`은 같은 리다이렉트(`/kakao`, `/call`)만 정의합니다.

---

## ② 초기 데이터 멱등 시딩 실행

**무엇을 하나**: 지금 공개 `/faq/`·`/pricing/`에 정적으로 들어 있는 내용을 Firestore로 한 번 옮겨 CMS 관리가 가능하게 합니다. **총 15건**

| 대상 | 문서 ID | 건수 |
| :--- | :--- | :---: |
| 사이트 전역 설정 | `siteSettings/main` | 1 |
| FAQ | `seed-faq-*` (문구는 현재 `/faq/` JSON-LD 7문항과 동일) | 7 |
| 가격 카드 | `seed-pricing-*` (문구는 현재 `/pricing/` 정적 카드와 동일) | 7 |

**실행 방법**: 배포 후 owner 계정으로 `/admin/` 로그인 → 왼쪽 메뉴 **사이트 설정(`#settings`)** → 「초기 데이터 시딩 실행」 버튼.

- **멱등**: 이미 있는 문서 ID는 건너뜁니다(덮어쓰지 않음). 여러 번 실행해도 안전하고, 운영 중 수정한 내용은 보존됩니다.
- **실행 후 확인**
  - `#settings` 시딩 결과: 15건 생성(재실행 시 0건 생성·15건 skip)
  - `#overview` 운영 현황: FAQ 7/7, 가격 카드 7/7
  - `#audit` 감사 로그: `seed` 기록 1건
  - 공개 `/faq/`·`/pricing/`: Firestore 값으로 화면·FAQPage JSON-LD가 동기화되는지 확인
- 시딩을 안 해도 공개 페이지는 기존 정적 내용을 그대로 보여줍니다(관리자에서 수정·추가는 시딩 후 가능).

> 주의: 배포(①) 전에는 공개 `/contact/` 문의 폼 제출이 규칙 미배포로 실패하며, **전화·카카오톡 안내 폴백**이 표시됩니다. ① 완료 후 정상 접수됩니다.

---

## ③ GNB / 메인 `/cases/` 링크 추가 여부 — 대표님 결정

**현재 상태**

- 공개 작업사례 `/cases/`(목록) · `/cases/detail/?slug=…`(상세)는 F5에서 만들어졌고 `sitemap.xml`에도 포함되어 있습니다.
- 그러나 **상단 GNB 5개 메뉴**(`서비스` `/#services` · `견적기준` `/pricing/` · `작업과정` `/process/` · `FAQ` `/faq/` · `문의하기` `/contact/`)에는 `작업사례`가 없고, **메인 페이지(`index.html`) 본문에도 `/cases/` 링크가 0건**입니다. (F9에서는 임의로 바꾸지 않았습니다.)

**선택지**

| 안 | 내용 | 유의점 |
| :---: | :--- | :--- |
| **(A) 그대로 둠** | 검색 유입·`sitemap.xml`을 통해서만 노출 | 코드 수정 없음. 승인 사례가 아직 없으면 어차피 빈 목록 |
| **(B) GNB에 「작업사례」 추가` | 공개 23개 HTML 헤더 GNB에 동일 메뉴 추가 + 메인 페이지에 작업사례 섹션/링크 추가 | 24개 파일 일괄 수정 필요 (헤더 6개 메뉴 → 모바일 메뉴 폭 확인) |

**권장**: 공개 승인(`published` + `publicApproved`)된 사례가 **1건 이상 생긴 뒤 (B)** 진행. (B)로 결정하시면 바로 코드 수정하겠습니다.

---

## ④ 실도메인 연결 시 `canonical` / OG 치환

**현재 상태**: `canonical`·`og:url`·`og:image`·JSON-LD URL·`sitemap.xml`(21 URL)·`robots.txt`가 모두 **임시 도메인 `https://gyeol-cleaning.com`** 입니다. (Phase 0 확인 당시 이 도메인은 DNS 미등록 상태였습니다.)

**확정 도메인이 정해지면 다음을 일괄 치환합니다** — 총 **25개 파일 116곳**

| 대상 | 파일 | 곳 수 |
| :--- | :--- | :---: |
| `<link rel="canonical">` | 공개 HTML 22개 (21페이지 + `/cases/detail/`) | 22 |
| `og:url` | 공개 HTML 22개 | 22 |
| `og:image` | 공개 HTML 22개 (`…/assets/images/og/default-og.jpg`) | 22 |
| JSON-LD 내 URL (`url`·`@id`·`image`·`logo`·`item`·`provider`) | 공개 HTML 21개 | 27 |
| `sitemap.xml` `<loc>` | 1개 | 21 |
| `robots.txt` `Sitemap:` | 1개 | 1 |
| `cases-public.js` 동적 canonical | `assets/js/cases-public.js` 1곳 | 1 |

**함께 하실 일 (도메인 확정 시)**

1. **OG 이미지·로고 실파일 투입** — 아래 ⑤의 남은 에셋 참고. (`og:image`·JSON-LD `logo`가 가리키는 파일이 아직 없음)
2. **Firebase Console → Authentication → Settings → Authorized domains**에 실도메인 추가 (관리자 로그인용)
3. (Firebase Hosting 도메인 연결 시) 실도메인 DNS를 Firebase에 연결
4. **Google Search Console · 네이버 서치어드바이저** 소유 확인용 메타 태그 삽입 + `sitemap.xml` 제출
5. `404.html`·`admin/**`은 noindex라 canonical/OG 대상에서 제외(유지)

> `firebase.json`의 `/kakao` 301 리다이렉트와 `call.html`(`/call`)은 도메인에 의존하지 않아 그대로 동작합니다. (`netlify.toml`의 `/call` 301은 Netlify 전용입니다.)

---

## ⑤ 출시 전 남은 에셋 · 참고 사항

- **OG 대표 이미지·로고 파일이 아직 없습니다.** `assets/images/og/default-og.jpg`(1200×630 권장)와 `assets/images/brand/logo.png`가 저장소에 없고(`.gitkeep`만 존재), HTML의 `og:image`와 JSON-LD `logo`/`image`가 이 경로를 가리킵니다. F9에서 전 공개 페이지의 `og:image` 메타 태그는 통일했지만, **실오픈 전 이미지 2종을 넣어야 SNS 썸네일·구조화 데이터가 깨지지 않습니다.**
- **관리자 계정 관리 화면(`#view-admin-users`)은 미구현 자리표시자**입니다(owner 전용, "추후 구현 예정"). 관리자 추가·역할 변경·비활성화는 지금 Firebase Console의 `adminUsers/{uid}` 문서로 합니다: `active: true`, `role: owner | editor | viewer`, `displayName`, `email`.
- **최초 owner 계정 부트스트랩**: Firebase Console → Authentication에서 사용자 생성 → 그 UID로 `adminUsers/{uid}` 문서 수동 생성(`active: true`, `role: "owner"`).
- **`/admin/` 검색 차단 방식**: `robots.txt`에 `Disallow: /admin/`을 넣지 않고, 각 관리자 HTML 5개의 `<meta name="robots" content="noindex, nofollow">`로 차단합니다. (Disallow를 넣으면 크롤러가 noindex 메타를 못 봐 URL만 색인될 수 있어 의도적으로 메타 방식 유지 · `sitemap.xml`에도 admin 없음)
- **문의 스팸 방어 수준**: 규칙의 필드·길이 엄격 검증 + 클라이언트 허니팟만 있습니다. App Check/reCAPTCHA·쓰기 rate limit은 범위 밖입니다.
- **`inquiries` 복합 인덱스**(`status ASC, createdAt DESC`)는 정의되어 있지만, 현재 관리자 문의 목록은 `createdAt DESC` 단일 필드(자동 인덱스) 조회 후 클라이언트에서 상태 필터·검색합니다.
- **`firestore.rules`의 `siteSettings` 읽기**는 공개(`allow get, list: if true`)입니다 — 공지 배너·연락처를 공개 페이지에서 읽기 위한 설계이고, 쓰기·삭제는 owner 전용입니다.

---

## ⑥ 배포 후 최종 확인 (스모크 테스트)

| 확인 항목 | 방법 | 기대 결과 |
| :--- | :--- | :--- |
| 공개 정적 페이지 | `/`, `/pricing/`, `/process/`, `/faq/`, `/cases/`, `/contact/`, 서비스 10·지역 5 | 200, 콘솔 오류 0, 사업자등록번호 `553-17-00098` 표시 |
| 리다이렉트 | `/kakao` | 301 → 오픈채팅 |
| 전화 단축링크 | `/call` | 200 `call.html` → 즉시 `tel:01098806415` 연결 |
| 관리자 로그인 | `/admin/login/` owner | `/admin/` 이동, 운영 현황 카드 로드 |
| 시딩 | `#settings` → 「초기 데이터 시딩 실행」 | 15건 생성 / 재실행 시 0건 생성·15건 skip |
| 문의 접수 | `/contact/` 폼 1건 제출 | 성공 패널 → `/admin/#inquiries`에 표시 → 상태 변경·메모·감사 로그 |
| 공개 작업사례 | 사례 1건 `published` + owner가 `publicApproved` 승인 | `/cases/` 목록·`/cases/detail/?slug=` 표시 (미승인·숨김은 미노출) |
| 사진 업로드 | `/admin/cases/new/`에서 사진 1장 업로드 | 압축·업로드 성공, `imageStatus: ready`, `/admin/#media` 갤러리 표시 |
| 비로그인 차단 | 시크릿 창에서 `/admin/`, `/docs/…`, Firestore REST로 `inquiries` 조회 | 로그인 이동 / 404 / 권한 거부 |
| 검색 차단 | `/admin/` HTML | `<meta name="robots" content="noindex, nofollow">` |

---

## ⑦ F9 검수 결과 요약 (코드 기준 완료·자동 검증 통과)

**전수 점검 (정적 감사 1,272 checks, 0 fail)**

- 공개 HTML **23개**(21페이지 + `404.html` + `/cases/detail/`): `<title>`·`meta description`·`canonical`·`og:type/url/title/description/image`·JSON-LD 유효성(전 페이지 파싱 성공, `LocalBusiness`·`Service`·`BreadcrumbList`·`FAQPage`·`WebSite`·`Organization`), `FAQPage` 7문항 = 화면 7문항·답변 일치
- `sitemap.xml` 21 URL = 색인 대상 21페이지 canonical 100% 일치 (admin·404·cases/detail 제외) · `robots.txt` `Allow: /` + `Sitemap:` 정상
- 사업자등록번호 `553-17-00098` **23개 페이지 전수 1회씩**, 구 번호 0건, "사업자 정보 업데이트 예정" 0건
- 깨진 내부 링크·리소스 **0건**, 인라인 `style=` **0건**(HTML·JS 전체), 중복 id 0, HTML 태그 밸런스 정상
- Firebase 모듈은 정확히 **5개 공개 페이지**(`/cases/`, `/cases/detail/`, `/faq/`, `/pricing/`, `/contact/`)에만 존재, 나머지 **18개 공개 페이지 0건**
- 관리자 HTML **5개 전부** `noindex, nofollow` · RBAC 메뉴(`data-min-role`)가 대시보드·Firestore 규칙과 일치 · admin JS의 DOM ID 전수 일치
- `firestore.rules`: 비로그인 `inquiries` 읽기 차단(`isViewer()`), 공개 create 8필드·길이·`status new`·`privacyAgreed`·`createdAt == request.time`, update 원문 7필드 불변·상태 4종·editor, delete owner, `publicApproved` owner 전용(editor 생성 시 false 고정·수정 시 불변), `pricingCards`·`siteSettings` 쓰기 owner 전용, `auditLogs` 불변(update/delete false), default deny
- `storage.rules`: editor 이상 업로드/삭제, viewer 이상 다운로드·list(비로그인 차단), `image/jpeg|png|webp`, 10MB 이하, category 4종, default deny
- `firestore.indexes.json` 복합 인덱스 5개 = 코드의 쿼리와 일치 · `firebase.json` JSON 정상 · `hosting.ignore`에 `docs/**`·`firestore.rules`·`storage.rules`·`firestore.indexes.json`·`README.md`·`netlify.toml`·`firebase.json`·`.firebaserc`·민감 폴더 포함 · `/kakao` 301 · `/call` 전화 연결 페이지 · `firestore`/`storage` 설정 정상

**누적 회귀 테스트 F4 ~ F9 (전부 통과, fail 0)**

| 단계 | 검증 | 결과 |
| :---: | :--- | :--- |
| F4 | Storage 규칙·이미지 압축/마스킹 순수함수·업로더/갤러리 배선 (QuickJS+Python) | **117** |
| F5 | 정적 138 · 공개모듈 212 · 폼 27 · 관리자 25 · Playwright E2E 66 | **468** |
| F6 | 정적 172 · 공개모듈 123 · 관리자 68 · Playwright 84+106 | **553** |
| F7 | 정적 205 · 모듈 294 · 감사 훅 82 · Playwright 135 | **716** |
| F8 | 정적 213 · 모듈 192 · Playwright 75+119 | **599** |
| F9 | 정적 감사 1,272 | **1,272** |
| **합계** | | **3,725 checks, 0 fail** |

> F6·F7·F8의 기존 테스트 중 F8/F9에서 의도적으로 바뀐 기대값(공개 5페이지·감사 targetType 6종·인덱스 5개·overview 오류 5항목·문의/설정 플레이스홀더 교체·개발 단계 카드 문구)만 F9 회귀 사본에서 갱신했고, 제품 코드는 그 변화에 맞춰 동작합니다.

**F9에서 최소 수정한 파일 (커밋 `feature/f9-release-audit`)**

| 파일 | 수정 |
| :--- | :--- |
| 공개 HTML 21개 (`areas/*` 5, `services/*` 10, `pricing`, `process`, `faq`, `contact`, `cases`, `cases/detail`) | 누락된 `og:image` 메타 태그 추가 (전 공개 페이지 동일 URL) |
| `areas/ulsan/index.html` | `og:title`을 `<title>`과 일치 |
| `admin/cases/index.html`, `admin/cases/new/index.html`, `admin/cases/edit/index.html` | 사이드바 `문의 관리` `data-min-role` `owner`→`viewer`(규칙 `isViewer()`·대시보드와 일치), `감사 로그` 메뉴(viewer) 추가 |
| `admin/index.html` | 대시보드 "현재 및 다음 개발 단계" 카드 → `F9 검수 완료 · 배포 대기` |
| `docs/F9_RELEASE_CHECKLIST.md` | 본 문서 신규 |

**변경하지 않은 것 (의도)**: `robots.txt`(Disallow 없음 — 위 ⑤ 참고), `sitemap.xml`(이미 21페이지와 일치), `firestore.rules`·`storage.rules`·`firestore.indexes.json`·`firebase.json`(점검 결과 이상 없음), 404 페이지(noindex·canonical/OG 없음 유지), GNB·메인 `/cases/` 링크(③ 대표님 결정 사항).
