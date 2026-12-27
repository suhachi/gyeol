# 결 공식 홈페이지 — Phase 0 정밀 진단서

- **저장소**: `suhachi/gyeol` (public, default branch `main`) — `https://github.com/suhachi/gyeol`
- **진단일**: 2026-12-27 (KST)
- **진단 기준 브랜치**: `dev` (from `main` `6c0f070`)
- **진단 범위**: 원자단위 기획보고서(`docs/결-홈페이지-원자단위-개발기획보고서-2026-12-17.md`)의 Phase 0 작업 `P0.01~P0.20` 중, 이 작업환경에서 **확인한 항목**과 **콘솔 접근이 필요해 미확인인 항목**을 구분해 기록.
- **주의**: 이 문서는 진단 기록이다. 코드·배포·외부 설정은 이번 단계에서 변경하지 않았다(새 기준 브랜치 `dev`의 문서 추가만 수행).

---

## 0. 한눈에 (결론 요약)

1. **정본 저장소는 `suhachi/gyeol`** 이 맞다. `main`은 22개 HTML 페이지로 된 정적 사이트(V6-2)이며 커밋은 1개(`6c0f070`, 2026-06-09)뿐이다.
2. **`feature/f1-firebase-init` → `feature/f2-admin-dashboard` → `feature/f3-cases-crud` 는 `main` 위에 한 줄로 이어진 계보**다. F1⊂F2⊂F3 이므로 **F3 하나만 통합하면 F1·F2가 모두 포함**된다(시나리오 A). `main`의 어떤 파일도 F1~F3에서 수정되지 않았고, 충돌 요소가 없다. F4(Storage·사진 업로드)는 착수되지 않았다.
3. **정본 코드(`main`)는 어디에도 배포되어 있지 않다.** `gyeol-cleaning.com`은 DNS NXDOMAIN, `gyeol-c8bd8.web.app`은 `Site Not Found`(404)다. 지금 인터넷에서 살아 있는 결 사이트는 두 개다.
   - `https://gyeol-cleaning.netlify.app` — 2026-12-18 동적 제작한 **별도 랜딩페이지**(저장소 밖 `work/landing-page/` 원본, Netlify 수동 Drop 배포). 검색 등록(구글·네이버)까지 끝나 있고 실제 작업사진이 들어 있다. **단, 푸터 사업자등록번호가 옛 번호 `206-58-12105`로 남아 있음 → 2026-12-27 11:41 P0-2에서 `553-17-00098`로 정정·재배포 완료.**
   - `https://gyeol.netlify.app` — 2024년 옛 데모. 구 번호 `010-2068-4732`, `대표이사 석경선`, 허위성 후기·수치가 그대로 노출되고, 문의 폼은 전송 기능이 없다.
4. **공식 사업자 정보가 정본 22페이지에는 전혀 없다.** 22페이지 모두 푸터에 `사업자 정보 업데이트 예정`이라고 적혀 있고, 상호·사업자등록번호·대표·주소가 빠져 있다.
5. **사업자등록번호는 `553-17-00098` 이 공식 번호**다. 대표님이 2026-12-17 10:08 `"5531700098이야"`라고 직접 정정했다. 기획보고서·랜딩페이지·brief에 남은 `206-58-12105`는 폐업한 `델리랩`의 번호이므로 **새 문서·새 페이지에 쓰지 않는다**.
6. **정본 22페이지에는 이미지 파일이 0장**이다(`assets/images/*`는 `.gitkeep`만 존재). 로고·OG 이미지 경로 3곳(`logo.png` ×2, `default-og.jpg` ×1)이 즉시 깨진다. 실제 작업사진 자산은 랜딩페이지(`work/landing-page/images/`, 240여 파일)와 구글 포토에 있다.
7. **문의 폼은 없다**(`<form>` 0개). 문의는 `/kakao`(→ `https://open.kakao.com/o/sKZT1Wpi`) 리다이렉트와 `tel:01098806415` 두 경로뿐이다. 이는 Phase 1 완료 게이트(고장 난 문의폼 제거)와 충돌하지 않는다.
8. **비밀정보 유출은 이 저장소에 없다.** 모든 ref/커밋을 검사했으나 `.env`·서비스계정 키·토큰은 없다. F1~F3의 `assets/js/firebase/firebase-client.js`에 있는 Firebase 웹 `apiKey`는 공개 식별자이나, Google Cloud 콘솔에서 **API 키 제한·승인 도메인**은 확인이 필요하다.
9. **시급한 의사결정(D02·D12)** 이 남아 있다. "공식 사이트의 정본"을 (A) 랜딩페이지로 삼을지 (B) `gyeol` 저장소 22페이지를 정상화해 새로 배포할지 (C) 하이브리드로 갈지, 공식 호스팅을 Netlify로 할지 Firebase Hosting으로 할지다. Phase 0 승인(P0.20) 전에는 배포 경로를 확정하지 않는다.

---

## 1. 저장소·브랜치 현황표 (P0.01 ~ P0.04)

### 1.1 저장소 메타 (P0.01)

| 항목 | 값 |
|---|---|
| remote | `https://github.com/suhachi/gyeol.git` |
| 소유자 | `suhachi` (GitHub user id `U_kgDOCOoArw`) |
| 공개 여부 | **public** |
| default branch | `main` |
| 생성 | 2026-06-09 13:42:55 UTC |
| 마지막 push | 2026-09-04 12:07:13 UTC |
| 저장소 크기 | 84 KB |
| description / homepage | 없음 / 없음 |
| GitHub Pages | 없음 (`has_pages: false`) |
| Releases / Deployments | 0 / 0 |
| PR / Issues | 0 / 0 |
| 태그 | 없음 |
| 브랜치 보호 | 4개 브랜치 모두 `protected: false` |

### 1.2 로컬 작업환경 (P0.02)

- `work/gyeol/`에 fresh clone 후 `git fetch --all --tags`.
- 진단 시작 시점 작업트리 clean, 미추적 파일 0건.
- 이 진단 문서는 `main`이 아닌 새 브랜치 `dev`에서 작성했다.

### 1.3 `main` 기준 커밋 (P0.03)

| 항목 | 값 |
|---|---|
| SHA | `6c0f070070e4f0ba640a5650412be783e23ae9ed` (`6c0f070`) |
| 작성자 | `suhachi <nito02@naver.com>` |
| 작성 시각 | 2026-06-09 22:59:42 +0900 |
| 메시지 | `chore: V6-2 정적 홈페이지 기준 버전 고정` |
| 부모 | 없음(root commit) — 이 커밋이 `main`의 전부 |
| 추적 파일 | 33개 (HTML 22, CSS 1, JS 1, `.gitkeep` 4, `.gitignore`, `README.md`, `netlify.toml`, `robots.txt`, `sitemap.xml`) |

### 1.4 원격 브랜치 목록 (P0.04)

| 브랜치 | HEAD SHA | 마지막 커밋 (KST) | main 대비 ahead/behind | 비고 |
|---|---|---|---|---|
| `main` | `6c0f070` | 2026-06-09 22:59:42 | — | V6-2 정적 홈페이지 정본 |
| `feature/f1-firebase-init` | `c973c63` | 2026-09-04 17:12:06 | 0 / 3 | Firebase Auth·Firestore 기반, 관리자 로그인 |
| `feature/f2-admin-dashboard` | `5dfdd88` | 2026-09-04 18:50:51 | 0 / 4 | 관리자 대시보드 구조화 |
| `feature/f3-cases-crud` | `13ef4fb` | 2026-09-04 21:07:09 | 0 / 5 | 작업사례 CRUD 기본 구조 |

- **F4 브랜치 없음.** (Storage·사진 업로드 착수 전)
- 새 기준 브랜치 `dev`를 `main`에서 분기해 이 진단 문서와 로드맵을 올렸다(이 커밋은 이 문서 하단 "복구 기준점" 참고).

---

## 2. F1~F3 계보·변경 분석 (P0.05 ~ P0.07)

### 2.1 계보도 (P0.05)

`main`을 조상으로 세 브랜치 모두 `merge-base = 6c0f070`이며, 커밋은 한 줄(선형)이다.

```
* 13ef4fb (feature/f3-cases-crud)  feat: 작업사례 관리자 CRUD 기본 구조 구축      2026-09-04 21:07:09
* 5dfdd88 (feature/f2-admin-dashboard) feat: 관리자 대시보드 구조화              2026-09-04 18:50:51
* c973c63 (feature/f1-firebase-init)  feat: 대시보드 관리자 이메일 및 권한 레벨 표시 UI 보강  2026-09-04 17:12:06
* bef6b79                             fix: Firebase F1 초기 연동 미세보정         2026-06-14 23:05:32
* 4e432d9                             feat: Firebase Auth 및 Firestore 관리자 기반 초기 연동  2026-06-14 22:59:51
* 6c0f070 (main)                      chore: V6-2 정적 홈페이지 기준 버전 고정      2026-06-09 22:59:42
```

- `feature/f1-firebase-init` = `6c0f070` + 3커밋(`4e432d9`, `bef6b79`, `c973c63`)
- `feature/f2-admin-dashboard` = F1 + 1커밋(`5dfdd88`) → **F1을 포함**
- `feature/f3-cases-crud` = F2 + 1커밋(`13ef4fb`) → **F1·F2를 모두 포함**

### 2.2 브랜치별 변경 매트릭스 (P0.06)

`main`과 비교해 **수정(Modified)된 기존 파일은 0개**, 전부 신규 추가(Added)다.

| 단계 | 변경량 | 추가·변경 파일 | 내용 |
|---|---|---|---|
| **F1** (`4e432d9`~`c973c63`) | 10 files, +405 | `.firebaserc`, `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `assets/js/firebase/firebase-client.js`, `assets/js/admin/login.js`, `assets/js/admin/dashboard.js`, `assets/css/admin.css`, `admin/index.html`, `admin/login/index.html` | Firebase 프로젝트 `gyeol-c8bd8` 연결, 이메일/비밀번호 로그인, `adminUsers/{uid}` 권한(owner/editor/viewer) 확인, 대시보드 최소 화면 |
| **F2** (`5dfdd88`) | 4 files, +853 / −142 | `admin/index.html`, `assets/css/admin.css`, `assets/js/admin/admin-guard.js`, `assets/js/admin/dashboard.js` | 사이드바·탑바·대시보드 카드 구조화, `requireAdmin()` 가드, 역할별 메뉴 노출(owner/editor/viewer), 나머지 메뉴는 placeholder |
| **F3** (`13ef4fb`) | 10 files, +1,741 / −4 | `admin/cases/index.html`, `admin/cases/new/index.html`, `admin/cases/edit/index.html`, `assets/js/admin/cases-service.js`, `assets/js/admin/cases-list.js`, `assets/js/admin/cases-form.js`, `assets/css/admin.css`, `admin/index.html`, `firestore.rules`, `docs/firebase/F3_CASES_CRUD_SCHEMA.md` | `cases` 컬렉션 목록·등록·수정·숨김(soft delete) CRUD, slug 중복 검사, 상태 draft/published/hidden, `publicApproved=false`·`imageStatus="deferred"` 고정 |
| **F4** | — | — | **미착수**. `storage.rules`·Storage SDK·업로드 코드 없음 |

- `main..F3` 총합: 18 files added, +2,853 / 0 deleted. `git diff --name-status main..feature/f3-cases-crud`로 확인.
- `firebase.json`(F3 기준): `hosting.public = "."`, `cleanUrls: true`, ignore 목록(`firebase.json`, `.firebaserc`, `firestore.rules`, `**/.*`, `**/node_modules/**`, `*.zip`, `*.log`, `private/**`, `customer-data/**`, `original-photos/**`, `raw-photos/**`), `firestore.rules`·`firestore.indexes.json` 지정. **Storage 설정 없음.**
- `firestore.indexes.json`: `indexes: []`, `fieldOverrides: []` (빈 상태).

### 2.3 병합 시나리오 판정 (P0.07)

| 시나리오 | 내용 | 판정 |
|---|---|---|
| **A. F3 단일 통합** | `feature/f3-cases-crud` 하나를 기준으로 통합 | **기술적으로 유일하게 타당.** F3가 F1·F2를 선형으로 포함하므로 F3 병합 = F1~F3 전체 반영. 충돌 0건 예상(fast-forward 가능) |
| B. F1→F2→F3 순차 병합 | F1, F2, F3을 차례로 병합 | A와 결과 동일(같은 커밋들). 의미 있는 차이 없음 |
| 혼합 | 부분 상속 가정 | 해당 없음. 계보가 완전한 직선형 |

- **단, Phase 2(P2.02~P2.24)에서 "그대로 fast-forward 병합"하지 말 것.** F3 코드에는 아래 2.4의 보완 항목이 있어 회귀시험·Rules 보강 후 통합해야 한다.
- `main`의 공개 페이지에는 F3에서도 Firebase SDK가 포함되지 않는다(관리자 페이지 4곳에서만 module import).

### 2.4 F1~F3 코드 관찰 메모 (Phase 2 검토 대상)

| # | 관찰 | 심각도(제안) | 관련 |
|---|---|---|---|
| 1 | `firestore.rules`의 `cases` `update` 규칙은 `validCaseStatus()`만 검사 → editor가 `publicApproved`, `createdBy`, 임의 필드까지 쓸 수 있음 | 중 | P2.13, P2.18, P2.21 |
| 2 | `adminUsers` 부트스트랩: owner 문서가 없으면 클라이언트에서 권한 부여 불가 → Console에서 최초 owner 문서를 수동 생성해야 함 | 중 | P0.14, P2.12 |
| 3 | `admin/index.html`의 "로그인 관리자 정보" 카드에 `jsbae59@gmail.com`, "Owner (최고관리자)"가 **정적 텍스트**로 박혀 있고 `dashboard.js`가 이 값을 갱신하지 않음(실제 값은 사이드바·탑바에만 반영) | 중 | P2.16, P2.22 |
| 4 | `admin/index.html`의 작업사례 placeholder 문구가 "F3에서 구현 예정입니다"로 남아 있음(실제 F3 페이지는 `/admin/cases/`에 존재) | 하 | P2.23 |
| 5 | `firebase.json` hosting `public: "."` → Firebase Hosting 배포 시 `docs/`, `README.md`까지 공개 웹에 올라감. `ignore`에 `docs/**`, `README.md`, `netlify.toml` 추가 검토 | 중 | P2.08, P2.24 |
| 6 | 보안 헤더(CSP, X-Frame-Options 등) 설정이 `firebase.json`/`netlify.toml` 어디에도 없음 | 하 | P5 보안 |
| 7 | `cases-list.js`는 `escapeHtml()`로 제목·지역·라벨을 이스케이프해 innerHTML을 쓰고 있음(양호). 저장 시 `slug`·`title` 검증 규칙은 JS에만 있고 Firestore Rules에는 없음 | 하 | P2.13 |
| 8 | 비밀번호 재설정·로그인 실패 잠금 등 계정 보조 기능 없음 | 하 | P2.10 |

---

## 3. `main` 정적 사이트 진단 (P0.08)

### 3.1 정적 페이지 22개 라우트 맵

공통: `<header>`·`<footer>`·sticky CTA 포함. 모든 페이지 canonical이 `https://gyeol-cleaning.com/...` 기준. 내부 링크 0건 깨짐.

| # | 경로 | `<title>` | `<h1>` |
|---|---|---|---|
| 1 | `/index.html` (`/`) | 청소전문가의모임 -결- \| 프리미엄 클린서비스 | 공간의 결을 정돈하는 청소 |
| 2 | `/services/move-in-cleaning/` | 입주청소 \| 청소전문가의모임 -결- | 입주청소 |
| 3 | `/services/move-cleaning/` | 이사청소 \| … | 이사청소 |
| 4 | `/services/living-cleaning/` | 거주청소 \| … | 거주청소 |
| 5 | `/services/living-regular-cleaning/` | 거주정기청소 \| … | 거주 정기청소 |
| 6 | `/services/interior-cleaning/` | 인테리어 후 청소 \| … | 인테리어 후 청소 |
| 7 | `/services/post-construction-cleaning/` | 준공청소 \| … | 준공청소 |
| 8 | `/services/commercial-cleaning/` | 상가청소 \| … | 상가청소 |
| 9 | `/services/office-deep-cleaning/` | 사무실 대청소 \| … | 사무실 대청소 |
| 10 | `/services/hospital-regular-cleaning/` | 병원 정기청소 \| … | 병원 정기청소 |
| 11 | `/services/exterior-window-cleaning/` | 상가 외창·외벽 유리창청소 \| … | 외창·유리창청소 |
| 12 | `/pricing/` | 가격 기준 요약 \| … | 합리적이고 투명한 기준가 안내 |
| 13 | `/process/` | 작업과정 \| … | 원칙을 지키는 체계적인 작업 |
| 14 | `/cases/` | 작업사례 \| … | 현장의 결을 정돈한 기록 |
| 15 | `/faq/` | FAQ \| … | 자주 묻는 질문 |
| 16 | `/contact/` | 문의하기 \| … | 사진 몇 장으로 시작하는 정확한 견적 |
| 17 | `/areas/busan/` | 부산 청소업체 \| … | 부산광역시 전 지역 |
| 18 | `/areas/yangsan/` | 양산 청소업체 \| … | 경상남도 양산시 |
| 19 | `/areas/gimhae/` | 김해 청소업체 \| … | 경상남도 김해시 |
| 20 | `/areas/ulsan/` | 울산 청소업체 -결- \| 입주·이사·상가·준공청소 | 울산광역시 |
| 21 | `/areas/gyeongnam/` | 경남 청소업체 \| … | 경남권 기타 지역 |
| 22 | `/404.html` | 페이지를 찾을 수 없습니다 \| … | 404 |

- `sitemap.xml` URL 21개 = 404를 제외한 21페이지와 정확히 일치.
- `robots.txt`: `Allow: /`, `Sitemap: https://gyeol-cleaning.com/sitemap.xml` (도메인 미연결 상태).
- `netlify.toml`: `publish = "."`, `/kakao` → `https://open.kakao.com/o/sKZT1Wpi` (301), `/call` → `tel:01098806415` (301).

### 3.2 공유 자산·깨진 참조

| 자산 | 상태 |
|---|---|
| `assets/css/style.css` | 39,143 B, 존재 |
| `assets/js/main.js` | 4,121 B, 모바일 메뉴·FAQ 아코디언·서비스 선택 패널(`data-scope-target`) |
| `assets/images/brand/logo.png` | **없음** — JSON-LD `image`/`logo`에서 2회 참조 |
| `assets/images/og/default-og.jpg` | **없음** — `index.html` `og:image`에서 1회 참조 |
| `assets/images/cases/`, `assets/images/services/` | `.gitkeep`만 존재(이미지 0장) |
| 이미지 파일 총수 | **0장** |
| CSS `url(...)` 참조 | 0건 |

### 3.3 문의·연락 구조

- `<form>` 태그: **0개**. `action=`·`mailto:`·`fetch(`·Formspree/EmailJS 등 외부 폼 서비스 참조 0건.
- `/contact/`는 "카카오톡 사진견적(추천)"과 "빠른 전화 상담" 두 카드 안내만 있다.
- 전화번호: `tel:01098806415` 64회 + 텍스트 `010-9880-6415` 25회. **구 번호 `010-2068-4732`는 `main`에 0건.**
- `/kakao` 링크 75회(22개 페이지 모두 포함), `tel:` 64회.
- 외부 링크는 canonical·JSON-LD의 `https://gyeol-cleaning.com`(68회)뿐. 외부 CDN·추적 스크립트 없음.
- Firebase SDK `<script>`: 공개 22페이지에 **0건**.

---

## 4. 배포·도메인 현황 (P0.09 ~ P0.13)

### 4.1 지금 살아 있는 URL (2026-12-27 07:30 KST 실측)

| URL | HTTP | 제목/내용 | 판정 |
|---|---|---|---|
| `https://gyeol-cleaning.netlify.app/` | **200** | `부산·양산 사무실·상업시설 준공청소 전문 \| 청소전문가의모임 -결-` | 2026-12-18~ 제작한 **별도 랜딩페이지**. Google·Naver 검색 등록 완료. 라이브 HTML 푸터에 **옛 사업자번호 `206-58-12105`** 표기 확인(`build.py`·`copy.md`·`index.html`에도 동일) → **2026-12-27 11:41 P0-2에서 `553-17-00098`로 정정·재배포 완료**(drop `6b307aa090eef768e0d6948e`; 백업 `work/gyeol-live-backup-20261227/`, 새 복구 기준 `work/gyeol-live-verified-20261227/`) |
| `https://gyeol-cleaning.netlify.app/report/20261226-namyoung/` | **200** | 남영의 베이킹 공방 작업 완료 리포트(56컷, noindex) | 같은 Netlify 사이트 하위 경로 |
| `https://gyeol-cleaning.netlify.app/calculator-privacy.html` | **200** | 원핸드 계산기(OneHand Calc) 개인정보처리방침 | 같은 사이트 |
| `https://gyeol.netlify.app/` | **200** | `청소 전문가 그룹 '결' \| 프리미엄 공간 케어 솔루션` | **2024년 옛 데모.** 구 번호 `010-2068-4732`, `대표이사: 석경선`, `사업자등록번호: 553-17-00098`, `주소: 경남 양산시 물금읍 화합길 4-3`, "고객 만족도 98%", "48시간 무상 보완", 출처 불명 후기 3건, `<form>`에 `action` 없음(전송 불가) |
| `https://gyeol-cleaning.com/` | **DNS 없음** | Google Public DNS 조회 Status 3(NXDOMAIN), A/NS 레코드 없음 | `main`의 canonical·og:url·sitemap·robots가 모두 이 도메인 → **현재 상태로는 전부 죽은 주소** |
| `https://gyeol-c8bd8.web.app/`, `https://gyeol-c8bd8.firebaseapp.com/` | **404** | `Site Not Found` | Firebase Hosting 미배포 (프로젝트 `gyeol-c8bd8` 자체는 존재) |

- `suhachi/gyeol` 저장소의 `main`(22페이지)은 **어느 URL에도 배포된 적이 없다.**

### 4.2 랜딩페이지와 저장소의 관계

| 항목 | `suhachi/gyeol` (`main`, 22페이지) | `gyeol-cleaning.netlify.app` (랜드 페이지) |
|---|---|---|
| 원본 위치 | GitHub 저장소 | **저장소 밖** `work/landing-page/` (로컬 작업물) — GitHub에 없음 |
| 구성 | 22 HTML + `style.css` + `main.js` | 단일 `index.html`(인라인 CSS/JS, `build.py`가 생성) + `images/` 50장 + `cases.json` |
| 배포 방식 | 없음(`netlify.toml`만 존재) | Netlify 수동 Drop — `gyeol-landing.zip` **116 files · 13.7 MB**(`index.html`, `robots.txt`, `sitemap.xml`, 소유확인 2파일, `calculator-privacy.html`, `images/` 50, `report/` 60) |
| Netlify 사이트 | — | `gyeol-cleaning` (계정 `gyeol.cleaning@gmail.com` — 2026-12-18 배포 기록 기준, **이번에 콘솔 재확인은 안 함**) |
| 검색 등록 | 없음 | Google Search Console + Naver 서치어드바이저 완료(2026-12-24~25) |
| 사진 | 0장 | `images/` 50파일 + `report/` 60파일(WebP 57장). 별도 폴더 원본 240여 파일 |
| 전화번호 | 010-9880-6415 (정상) | 010-9880-6415 (정상) |
| 사업자번호 | 표기 없음("업데이트 예정") | **553-17-00098** (2026-12-27 P0-2 정정 완료 — 정정 전에는 옛/폐업 번호 `206-58-12105`) |
| 도메인 | `gyeol-cleaning.com` 하드코딩(미등록) | `gyeol-cleaning.netlify.app` 절대 URL |

- 랜딩페이지에는 "바닥 기계세척·왁스코팅", "주방·후드", 실제 사례, 전·후 비교 슬라이더, FAQ 등 현재 사업 방향에 맞는 콘텐츠가 이미 있다. 반면 `gyeol` 저장소 22페이지는 2026-06 V6-2 시점의 일반 청소 사이트다.
- 두 사이트는 **별개 코드베이스**이며 서로 링크·자산 공유가 없다.

### 4.3 도메인·DNS·SSL (P0.12 ~ P0.13)

| 도메인 | 등록/네임서버 | A/AAAA | HTTPS | 비고 |
|---|---|---|---|---|
| `gyeol-cleaning.com` | .com TLD에서 NXDOMAIN — 등록 정보 없음 또는 만료 | 없음 | 없음 | 소유권 확인 불가. 등록기관 확인 필요. D12 결정 대상 |
| `gyeol-cleaning.netlify.app` | Netlify Edge (`13.52.188.95` 등) | 있음 | HTTP/2 200, HSTS `max-age=31536000; includeSubDomains; preload` | Netlify 자동 SSL |
| `gyeol.netlify.app` | Netlify Edge | 있음 | 200 | 2024 옛 데모 — 소유 계정 미확인 |
| `gyeol-c8bd8.web.app` | Firebase Hosting (`199.36.158.100`) | 있음 | 404 Site Not Found | 미배포 |

### 4.4 Netlify 관리권한 (P0.11)

- `gyeol-cleaning.netlify.app`은 2026-12-18 `gyeol.cleaning@gmail.com` Netlify 계정(팀 `gyeol-cleaning`)에 비밀번호 재설정 후 로그인해 수동 Drop으로 배포했다는 기록이 있다(메모리·에피소드). 이후 모든 재배포(2026-12-19~26)도 같은 방식(수동 zip Drop)으로 했다.
- **이번 진단에서 Netlify 콘솔에 다시 로그인해 멤버·권한 상태를 재확인하지는 않았다.** 사이트의 `server: Netlify` 응답 헤더와 라이브 상태만 확인했다.
- `gyeol.netlify.app`(옛 데모)의 소유 계정은 **미확인**이다. 우리 계정 소유가 아니라면 삭제·수정 요청 경로가 없다.
- 저장소에는 Netlify Git 연동 설정이 없다(`netlify.toml`에 `[build]`만 있음). 현재 배포는 Git push 연동이 아닌 수동 Drop이다.

---

## 5. Firebase 진단 (P0.10, P0.14 ~ P0.16)

### 5.1 저장소에 있는 Firebase 설정 (F1~F3에만 존재, `main`에는 없음)

- `.firebaserc`: `{ "projects": { "default": "gyeol-c8bd8" } }`
- `firebase.json`: `hosting.public = "."`, `cleanUrls: true`, ignore 목록(2.2 참고), `firestore.rules`·`firestore.indexes.json` 지정
- `assets/js/firebase/firebase-client.js` (Firebase JS SDK 10.12.2, CDN ESM import):
  - `authDomain`: `gyeol-c8bd8.firebaseapp.com`
  - `projectId`: `gyeol-c8bd8`
  - `storageBucket`: `gyeol-c8bd8.firebasestorage.app`
  - `appId`, `messagingSenderId`, `apiKey` 포함(웹 공개 설정)
- `firestore.rules` (F3 최종):
  - `adminUsers/{uid}`: 본인 문서만 `get`(로그인 상태), `list`·`create`·`update`·`delete`는 `isOwner()`.
  - `cases/{caseId}`: `get, list`는 `isViewer()`(owner/editor/viewer), `create`·`update`는 `isEditor()` + `status ∈ {draft, published, hidden}`, `delete`는 `isOwner()`.
  - 그 외 모든 경로: `allow read, write: if false;`
  - `isActiveAdmin()` = 로그인 + `adminUsers/{uid}` 존재 + `active == true`.
- `firestore.indexes.json`: 비어 있음.
- **Storage 설정·`storage.rules` 없음** (F4 미착수).

### 5.2 확인한 것 / 확인하지 못한 것

| 항목 | 상태 | 근거 |
|---|---|---|
| Firebase 프로젝트 `gyeol-c8bd8` 존재 | 확인 | `gyeol-c8bd8.web.app` 응답 헤더/본문이 Firebase Hosting 404 페이지 |
| Firebase Hosting 배포 | **미배포** | `web.app`·`firebaseapp.com` 모두 404 `Site Not Found` |
| Hosting 설정 파일 | 존재(F3) | `firebase.json` `.firebaserc` |
| Firestore Rules 배포 여부 | **미확인** | 콘솔/CLI 접근 없음(작업환경에 `firebase` CLI·인증 없음) |
| Auth 사용자·로그인 방식 | **미확인** | Console 읽기 필요. 코드상 이메일/비밀번호 로그인만 구현 |
| `adminUsers` 문서·최초 owner | **미확인** | 코드상 최초 owner는 Console에서 수동 생성 필요 |
| Firestore `cases` 실제 데이터 | **미확인** | Console 읽기 필요 |
| Storage 버킷·요금제(Spark/Blaze) | **미확인** | Console 읽기 필요. 코드·설정상 Storage 미사용 |
| API 키 제한·승인 도메인 | **미확인** | Google Cloud Console 확인 필요 |

> 결론: F1~F3의 Firebase 설정은 "코드와 규칙 파일이 준비된 상태"이고, 실제 프로젝트 배포·데이터·권한 상태는 아직 검증되지 않았다. **P0.14~P0.16은 Console 접근(또는 권한 위임) 후 마무리**해야 한다.

---

## 6. 보안·비밀정보·복구 (P0.17, P0.19)

### 6.1 비밀정보 스캔 (P0.17)

- 전체 커밋(`git rev-list --all`)에 대해 `private_key`, `service_account`, `client_secret`, `BEGIN (RSA|PRIVATE)`, `ghp_`, `xox*-`, `sk-...`, `AIza...` 패턴 검색:
  - `AIza...` 1건 = `assets/js/firebase/firebase-client.js`의 Firebase 웹 `apiKey` (모든 커밋에 동일). 이는 Firebase/Google이 공개 클라이언트에 넣도록 하는 **공개 식별자**이며 비밀이 아니다. 다만 Google Cloud Console에서 **이 키의 API 제한(Identity Toolkit/Firestore만 허용)과 HTTP 리퍼러/승인 도메인 제한**이 설정돼 있는지 확인해야 한다.
  - 그 외 비밀값 0건. `.env*`·서비스계정 키·토큰 파일은 저장소 어느 시점에도 없었다.
- `.gitignore`(main)에 이미 `node_modules/`, `.env`, `.env.local`, `.env.production`, `.env.*.local`, `.firebase/`, `*-service-account*.json`, `serviceAccountKey.json`, `firebase-adminsdk*.json`, `private/`, `customer-data/`, `original-photos/`, `raw-photos/` 등이 있다. `dev` 브랜치에서 `.env.*`(전체 변형)와 `.netlify/`·`dist/`를 보강했다.
- **저장소 밖 참고(이번 범위 외)**: 공개 저장소 `suhachi/HellaField` 루트에 아직 `.env`(484 B)가 노출돼 있다(2026-12-27 확인). `hella-ops-web`·`mystorestorynew` 루트에서는 이번 조회에서 `.env`가 조회되지 않았다. `gyeol` 저장소와는 무관하지만 별도 정리가 필요한 항목으로 기록한다.

### 6.2 복구 기준점 (P0.19)

| 지점 | SHA | 용도 |
|---|---|---|
| `main` (V6-2 정본) | `6c0f070070e4f0ba640a5650412be783e23ae9ed` | 공개 22페이지 기준점 |
| `feature/f1-firebase-init` | `c973c637e1db97fdec192d3aef56b0289d76a276` | F1 완료 지점 |
| `feature/f2-admin-dashboard` | `5dfdd8837b1c227fbbddd1b59610aabe06e0ff58` | F2 완료 지점 |
| `feature/f3-cases-crud` | `13ef4fbde7fa73fa8c58323f3e6ec91d1b1beb37` | F3 완료 지점(관리자 CMS 최신) |
| `dev` | `295f7696fed33ede7f1eed796c74d2606437a605` (`295f769`, 2026-12-27) | Phase 0 진단·로드맵 기준 브랜치(이 문서가 추가된 커밋) |

- 모든 커밋이 원격에 있고 선형 계보라 되돌리기는 `git revert` / 브랜치 재분기로 가능하다. 저장소 전체 84 KB라 clone 백업으로 충분하다.
- Firestore·Auth·Storage 데이터 백업은 **미확인**이다. 데이터가 존재한다면 Phase 2 전에 Firebase Console 내보내기(export)로 백업을 확보해야 한다(P0.19 미완 항목).

---

## 7. 운영기준 대조 — 서비스·콘텐츠 수정 대상 (P0.18)

> 공식 기준(2026-12-27 확인): 청소전문가의모임 -결- / 상호 **KS컴퍼니** / 대표 **석경선**, 공동대표 **배종수** / 사업자등록번호 **553-17-00098** (2026-12-17 10:08 대표 정정 — `206-58-12105`는 폐업 `델리랩` 번호로 사용 금지) / 대표번호 **010-9880-6415** / 카카오톡 오픈채팅 `https://open.kakao.com/o/sKZT1Wpi` / 활동지역 양산·부산·김해·울산·경남 / 사업장 주소·법인 여부는 **대표 확인 필요**.

| # | 항목 | 현재 상태 | 기준/문제 | 후속 작업 |
|---|---|---|---|---|
| 1 | 사업자 정보 | `main` 22페이지 전부 `사업자 정보 업데이트 예정` | KS컴퍼니·대표 석경선·공동대표 배종수·553-17-00098·주소(확인 후) 표기 필요 | P1.03 |
| 2 | 사업자등록번호(랜딩) | ✅ 2026-12-27 P0-2 정정 완료 — 라이브 랜딩·`build.py`·`copy.md` 모두 `553-17-00098`(구 번호 0건) | 폐업 델리랩 번호 → **553-17-00098** 교체 완료 (정정 전 백업 `work/gyeol-live-backup-20261227/`, 새 기준 `work/gyeol-live-verified-20261227/`) | 완료 |
| 3 | 전화번호 | `main` 전 페이지 010-9880-6415 정상. 구 번호는 없음 | 옛 데모 `gyeol.netlify.app`에만 010-2068-4732 잔존 → 폐기 또는 비공개 필요 | P1.04 |
| 4 | 도메인 | `main`의 canonical·og·JSON-LD 등 HTML 안에 `https://gyeol-cleaning.com` 68회 + `sitemap.xml` 21개 URL + `robots.txt` | 도메인 DNS NXDOMAIN → 전부 무효 주소 | P1.23, D02·D12 |
| 5 | 이미지 | 저장소 내 이미지 0장. `logo.png`·`default-og.jpg` 깨짐 | 실제 작업사진만 사용(스톡·AI 금지). 랜딩 이미지 50장·구글 포토 자산 활용 가능 | P1.18 |
| 6 | 핵심 서비스 구성 | 입주·이사·거주·거주정기·인테리어후·준공·상가·사무실·병원정기·외창 10종 | 현재 성장사업(상업·사무공간 준공·입주청소, 바닥 기계세척·왁스코팅, 주방·후드·닥트, 외창·유리, 방충망 교체) 관점에서 재분류 필요. 바닥 왁스·후드·카페트·방충망은 독립 서비스 페이지가 없음 | P1.06, P1.13~16 |
| 7 | 가격 페이지 | `12,000~17,000원/평` 등 2026-06 기준가 | 현재 견적 기준(사무실·상가 입주 8,000원~, 준공 2만 원 참고 등)과 불일치. 공개 여부는 대표 결정 필요 | D04, P1.17 |
| 8 | 작업사례 | `cases/`에 사진 없는 일반 서술 4건("실제 작업 사례입니다"라고 안내) | 실제 사진·동의·승인 사례만 공개 원칙 | D05·D17, P1.19 |
| 9 | FAQ·작업과정 | V6-2 당시 문구(거주청소·아파트 중심) | 현재 상업 중심 운영기준과 대조 검수 필요 | P1.22 |
| 10 | 두 사이트 관계 | 랜딩(라이브·검색 등록) vs 저장소(미배포) | 어느 쪽을 공식 사이트 정본으로 할지 미정 | **D02** |
| 11 | README | 2026-06 기준 설명, Firebase·F1~F3·랜딩 언급 없음 | `dev` 브랜치에서 현행화 | 이번 커밋 |
| 12 | Netlify 설정 | `netlify.toml`의 `/kakao`·`/call` 리다이렉트만 존재 | `main`을 Netlify로 배포할 경우 그대로 동작. 소유·배포 방식은 결정 필요 | D02·D11 |

---

## 8. Phase 1 배포 경로 확정안 (제안 — 대표 승인 전)

P0.20 승인 전이므로 아래는 **선택지와 사실 관계**만 정리한다. 결정은 대표(필요 시 10:55 GPT 최고 추론 검토 후)에게 있다.

| 안 | 내용 | 장점 | 단점/비용 |
|---|---|---|---|
| **A. 랜딩페이지를 공식 홈으로** | `gyeol-cleaning.netlify.app`(현재 라이브·검색 등록됨)을 공식 사이트 정본으로 확정. `gyeol` 저장소의 22페이지 콘텐츠는 랜딩에 흡수하거나 서브페이지로 이식. 관리자 CMS(F1~F3)는 추후 랜딩 뒤에 붙임 | 이미 살아 있고 검색 등록·실제 사진·전환 동선이 있음. 즉시 문의 유입 유지 | 랜딩 원본이 GitHub 밖(`work/landing-page/`)이라 먼저 저장소 편입 필요. 사업자번호 수정 필요. 22페이지·F1~F3 통합 경로 재설계 |
| **B. `gyeol` 저장소 22페이지를 정상화해 공식 사이트로** | Phase 1(P1.01~P1.25)에서 사업자정보·번호·사진·서비스·가격·사례·도메인을 고쳐 Netlify 또는 Firebase Hosting에 배포. 랜딩은 홈으로 유지하거나 301 | 기획보고서 Phase 1~9와 1:1로 맞음. F1~F3 CMS와 같은 저장소 | 실제 사진·콘텐츠 이식 작업 큼(4~6일+). 검색 등록이 랜딩 주소 기준이어서 도메인 전환 시 재등록 필요 |
| **C. 하이브리드** | 랜딩(`/`)을 홈으로 두고, `gyeol` 22페이지의 서비스·지역·FAQ를 `/services/...` 하위로 이식. 이후 CMS(F1~F3) 연결 | 장점 결합 | 운영·배포 경로 2개 관리. 단기 작업량 가장 큼 |

### 호스팅 선택지

| 호스팅 | 현재 근거 | 상태 |
|---|---|---|
| **Netlify** (계정 `gyeol.cleaning@gmail.com`) | 랜딩이 이미 Netlify, 검색 등록·HTTPS·리다이렉트 동작. 저장소에 `netlify.toml` 있음 | Drop 수동 배포 → Git 연동 또는 CLI 배포로 전환 필요. 사이트 소유·권한 재확인 필요(D11) |
| **Firebase Hosting** (`gyeol-c8bd8`) | F1~F3에 `firebase.json`·`.firebaserc` 준비됨. 관리자 CMS와 같은 프로젝트 | 미배포, 작업환경에 firebase CLI 인증 없음, 콘솔 상태 미확인. `firebase.json`의 `public: "."`라 `docs/` 노출 방지 설정 필요 |

- **권장(참고)**: 어느 안을 택하든 **"정본은 GitHub 한 곳, 배포는 한 곳"**으로 단일화하고, 랜딩페이지도 늦지 않게 `gyeol` 저장소(예: `landing/` 또는 `site/`)에 편입해 두 사이트가 갈라지지 않게 하는 것이 안전하다. 다만 이는 대표 결정 사항이다.

---

## 9. 미확인 항목 · 다음 단계

### 9.1 콘솔·외부 접근이 있어야 끝나는 Phase 0 항목

| 작업 | 내용 | 필요한 것 |
|---|---|---|
| P0.10·14·15·16 | Firebase Console에서 Hosting 배포 상태, Auth 사용자·로그인 방식, `adminUsers`·`cases` 데이터, Storage 버킷·요금제 확인 | Firebase Console 접근(또는 대표 확인) |
| P0.11 | Netlify 팀·사이트·배포 권한 재확인 | Netlify 콘솔 로그인(계정 `gyeol.cleaning@gmail.com`) |
| P0.12 | `gyeol-cleaning.com` 등록기관·만료·소유권 확인 | 도메인 등록기관 확인(현재 DNS NXDOMAIN) |
| P0.17 | Firebase API 키 제한·승인 도메인 확인 | Google Cloud Console |
| P0.19 | Firestore 데이터 백업(데이터 존재 시) | Console export |
| P0.20 | Phase 0 진단 완료 승인 | 대표 승인 |

### 9.2 이번에 확인된 즉시 주의 사항

1. ✅ **랜딩페이지 옛 사업자번호 `206-58-12105` → `553-17-00098`** — 2026-12-27 11:41 P0-2에서 정정·재배포·라이브 검증 완료(153/153 200, 구 번호 0건).
2. 옛 데모 `gyeol.netlify.app`이 구 번호·허위성 문구와 함께 살아 있음 — 당근 등 외부 프로필에 링크가 남아 있다면 교체 필요.
3. `gyeol-cleaning.com`은 DNS NXDOMAIN — 저장소의 모든 canonical이 이 도메인이라 도메인 확정 전에는 어느 호스팅에 올려도 색인 품질이 나빠진다.
4. `main`의 22페이지에는 사업자 정보·이미지가 없다 — Phase 1 정상화의 핵심 작업량이 여기에 있다.

---

## 부록. 진단에 사용한 확인 방법

- `git clone https://github.com/suhachi/gyeol.git`, `git fetch --all --tags`
- `git log --graph --all --decorate`, `git show`, `git diff --stat/--name-status main..origin/feature/f*`, `git merge-base`, `git rev-list --left-right --count`
- `git grep` 전 커밋 비밀정보 스캔, `git ls-tree -r --name-only <ref>`
- `gh repo view`, `gh api repos/suhachi/gyeol`, `gh api .../branches`, `gh pr list`, `gh issue list`
- `curl -I/-sS -L` 로 `gyeol-cleaning.netlify.app`, `gyeol.netlify.app`, `gyeol-cleaning.com`, `gyeol-c8bd8.web.app`, `gyeol-c8bd8.firebaseapp.com` 응답 확인
- Google Public DNS(`dns.google/resolve`)로 `gyeol-cleaning.com` A/NS 조회(Status 3 = NXDOMAIN)
- 로컬 `work/landing-page/`의 `index.html`, `build.py`, `gyeol-landing.zip`(116 files) 검사
