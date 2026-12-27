# 결 홈페이지 V7 프론트엔드 리빌딩 — 대표 시안 3종 (`preview-v7/`)

- 브랜치: `feature/public-rebuild-v7` (기준 `main` `73fe802`)
- 성격: **독립 정적 프리뷰**. 운영 라우트(`/`)·관리자(`/admin/`)·Firestore·Storage·기존 공개 연동 JS 4종은 수정하지 않음.
- GPT 협의 원문: `handoffs/🤝-gpt-재정립방-홈페이지-리빌딩-협의/GPT-협의-원문.md`
- 모든 페이지 `<meta name="robots" content="noindex, nofollow">` 적용.

## 시안 3종

| 시안 | 경로 | 내용 |
|---|---|---|
| A · 메인 | `preview-v7/index.html` | GNB(서비스·실제 작업사례·견적기준·작업과정·FAQ + 무료 견적상담) → B2B 히어로(좌 카피·우 현장사진) → 대표 직접 책임관리(다크 밴드) → 핵심 상업 서비스 01~06 → 실제 작업사례 전후 비교 3건 → 바닥·주방·정기 전문영역 → 입주·이사청소(하단 보조, 평당 15,000원~) → 견적 기준·진행 과정 → FAQ → 서비스 지역 → 상담 CTA → 푸터(`553-17-00098`) |
| B · 바닥관리 상세 | `preview-v7/services/floor-care/index.html` | 바닥재 판정 표(7종) → 가능한 공정 4가지(기계세척·박리·왁스코팅·정기광택) → 실제 바닥 전후 비교 2건 → 작업범위 표(기본/조건부/별도/제외) → 견적 결정요소 6가지 → 진행 과정 6단계 → 상담 CTA |
| C · 작업사례 목록 | `preview-v7/cases/index.html` | 필터 탭(서비스 유형·지역) + 사례 카드 6건(실제 현장 사진) + 전후 비교 4건 + 빈 상태/오류 상태 + 상담 CTA |

## 파일 구성

```
preview-v7/
  index.html
  services/floor-care/index.html
  cases/index.html
  assets/css/v7.css        디자인 시스템 + 3개 시안 스타일 (인라인 style 0건, 인라인 <style> 0건)
  assets/js/v7.js          모바일 GNB 토글 · 시안 C 정적 필터 · ?live=1 연동 모드 (의존성 없음)
  assets/images/           실제 -결- 현장 사진 27개(webp/png) — 아래 표
```

### 디자인 토큰 (`assets/css/v7.css`)

- Primary Deep Green `#123E36` / Dark `#0C2C27` / Mid `#1B5348`
- Off White `#F8F9F6` / White `#FFFFFF` / Charcoal `#182421` / Secondary Gray `#53635E` / Border `#DDE5E1`
- Soft Mint `#E6F2ED` / Muted Gold `#A78042`(장식·구분선 최소 사용)
- Pretendard Variable (jsDelivr CDN), 최대 콘텐츠 폭 1240px, 섹션 간격 `clamp(56px, 7.5vw, 112px)`
- 버튼 모서리 6px(알약형 제거), 사진·카드 모서리 10px, 그림자 최소화, 이모지 0건

## 사진 출처 (실제 현장 사진, `work/landing-page/images/` → `preview-v7/assets/images/`)

원본 파일명 그대로 복사(내용 변형 없음). 식별정보 없는 공개 승인 사진만 사용.

| 파일 | 원본 위치 | 사용처 |
|---|---|---|
| `hero-main.webp` | `images/hero-main.webp` | 시안 A 히어로 (부산 사무실 바닥 왁스코팅 완료) |
| `process-03.webp` | `images/process/process-03.webp` | 시안 A 대표 책임관리 (해운대 사무실 유리 파티션 작업) |
| `service-01-office.webp` | `images/services/service-01-office.webp` | 서비스 01 사무실·상업공간 대청소 |
| `service-02-construction.webp` | `images/services/service-02-construction.webp` | 서비스 02 준공·인테리어 후 청소 |
| `service-03-floor-wax.webp` | `images/services/service-03-floor-wax.webp` | 서비스 03 / 시안 B 서브 히어로 |
| `service-05-hood.webp` | `images/services/service-05-hood.webp` | 서비스 04 주방·후드 |
| `office-work.webp` | `images/brand/office-work.webp` | 서비스 05 정기청소 |
| `service-04-carpet.webp` | `images/services/service-04-carpet.webp` | 서비스 06 카펫 딥클리닝 |
| `cmp-01-before/after.webp` | `images/compare/cmp-01-*.webp` | 부산 녹산동 구내식당 바닥 세척·왁스코팅 (A·B·C) |
| `cmp-02-before/after.webp` | `images/compare/cmp-02-*.webp` | 경남 창원 웅남동 상가 테라조 바닥 (B·C) |
| `cmp-03-before/after.webp` | `images/compare/cmp-03-*.webp` | 양산 물금읍 음식점 주방 후드 (A·C) |
| `cmp-04-before/after.webp` | `images/compare/cmp-04-*.webp` | 부산 사상구 상가 화장실 (C) |
| `cmp-05-before/after.webp` | `images/compare/cmp-05-*.webp` | 부산 센텀시티 백화점 팝업매장 준공청소 (A·C) |
| `floor-01.webp` | `images/floor/floor-01.webp` | 시안 A 바닥 전문영역 |
| `process-05.webp` | `images/process/process-05.webp` | 시안 A 주방·후드 전문영역 |
| `process-01.webp` | `images/process/process-01.webp` | 시안 A 정기청소 전문영역 |
| `service-06-movein.webp` | `images/services/service-06-movein.webp` | 시안 A 입주·이사청소 |
| `case-02-office-partition.webp` | `images/cases/case-02-office-partition.webp` | 시안 C 히어로·사례 카드 |
| `case-09-hood-tray.webp` | `images/cases/case-09-hood-tray.webp` | 시안 C 사례 카드 |
| `case-17-deptstore-popup.webp` | `images/cases/case-17-deptstore-popup.webp` | 시안 C 사례 카드 |
| `logo.png` / `favicon.png` | `images/brand/logo.png` / `favicon.png` | 헤더·푸터 로고 / 파비콘 |

## `cases-public.js` DOM 훅 호환 (시안 C)

`assets/js/cases-public.js`(F5 공개 작업사례 모듈)는 수정하지 않았고, 시안 C는 모듈이 요구하는 훅과 렌더 클래스를 그대로 사용한다.

- ID 훅: `#casesFilterPanel`, `#casesServiceFilter`, `#casesRegionFilter`, `#casesResultCount`, `#publicCasesList`, `#casesEmptyState`, `#casesEmptyTitle`, `#casesEmptyDesc`, `#casesResetFilterBtn`, `#casesErrorState`, `#casesErrorTitle`, `#casesErrorMessage`, `#casesRetryBtn`
- 필터 훅: `.case-filter-tab[data-filter-type="serviceType|region"][data-filter-value]`, `.case-filter-count`
- 카드 렌더 클래스(모듈 `renderCaseCard` 출력과 동일): `.case-card[data-service-type][data-region]`, `.case-card-link`, `.case-visual.case-visual--photo`, `.case-cover-img`, `.case-content`, `.case-meta`, `.case-badge-service`, `.case-badge-region`, `.case-summary`, `.case-more`
- 스켈레톤·상태: `.case-card-skeleton`, `.case-skeleton-block`, `.case-skeleton-line`, `.cases-state`, `.is-hidden`
- 기본 진입: 시안용 정적 예시 카드 6건 + `v7.js` 자체 필터(실제 작업 현장 사진).
- `?live=1` 로 열면: `body[data-cases-page="list"]` 설정 후 `../../../assets/js/cases-public.js` 를 동적 import — 실제 Firestore 공개 사례(현재 0건)를 읽어 빈 상태(`#casesEmptyState`)를 v7 스타일로 표시함을 확인했다(읽기 전용, 데이터 변경 없음).

## 미리보기 방법

- Firebase Preview Channel(권장): `firebase hosting:channel:deploy v7-preview --only hosting --expires 30d` → 출력된 `https://gyeol-c8bd8--v7-preview-*.web.app/preview-v7/`
  (운영 채널 `live`에는 배포하지 않는다.)
- 로컬: `work/gyeol`에서 `python3 -m http.server 8765` → `http://127.0.0.1:8765/preview-v7/`, `.../preview-v7/services/floor-care/`, `.../preview-v7/cases/`
- `?live=1` 예: `.../preview-v7/cases/?live=1` (프리뷰 URL은 `index.html` 명시 권장)

## 검증 (Playwright, 1440×900 / 390×844)

- 시안 3종 × PC·모바일 6화면: 콘솔 오류 0 · 페이지 오류 0 · 실패 요청 0 · 깨진 이미지 0 · 가로 넘침 0 · 인라인 `style=` 0건 · `h1` 각 1개
- 모바일 GNB 토글 열기/링크 클릭 후 닫힘 정상
- 시안 C 필터: 전체 6 → 바닥 왁스코팅 2 → +경남 1 → 주방·후드+부산 0(빈 상태 표시) → 초기화 6
- FAQ `<details>` 토글 정상, 모바일 작업범위 표 카드형 전환
- 문구 점검: `거주` 0건 · `살균/멸균` 0건 · 구 사업자번호 0건 · `gyeol-cleaning.com` 0건 · `553-17-00098` 3건 · `15,000원` 1건 · 이모지 0건
- 증빙: `work/v7-preview-verify/` (스크린샷·`verify-results.json`)
