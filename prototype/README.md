# 결 공식 홈페이지 멀티페이지 (`prototype/`)

- 작성일: 2026-12-27 (P1-2 공개판 구성 반영)
- 목적: 정적 HTML/CSS/Vanilla JS 멀티페이지 홈페이지. 스테이징(`/home-preview/`, `noindex, nofollow`)에서 검수 후 루트 `/` 전환(P5-A) 예정.
- 미리보기 배포 주소: `https://gyeol-cleaning.netlify.app/home-preview/` (`noindex, nofollow`)
- 기술: HTML5 · CSS3 · Vanilla JS. 빌드 도구 없음, Firebase SDK 없음, 외부 CDN 없음.
- 인라인 `style=""` 없음. (비포·애프터 슬라이더 위치는 JS가 `--pos` 변수로 제어)
- localStorage 저장·글쓰기/사진 등록 폼·미리보기 배너 없음. 모든 내용은 정적 데이터(`js/main.js`)로 렌더링합니다.

## 페이지 구성 (상단 네비게이션 메뉴로 이동)

| 메뉴 | 경로 | 내용 |
|---|---|---|
| 홈 | `index.html` | 히어로 · 4대 원칙 · 핵심 5대 서비스 요약(서비스 페이지 링크) · 현장 사진첩 4컷(사진첩 링크) · 공지사항 2건(공지 링크) · 상담 전환 안내 · 공식 푸터 · 모바일 하단 고정 CTA |
| 서비스·작업범위 | `services/index.html` | 5개 서비스 인터랙티브 작업범위 선택형 패널(기본 포함 / 조건부 포함 · 별도 협의 / 제외 · 작업 보류 — 5분류 범례 포함) · 투명 견적 절차 5단계 · FAQ · 상담 CTA |
| 현장 사진첩 | `gallery/index.html` | 필터 탭(전체 / 상가·사무실 / 바닥세척·왁스 / 주방·후드) · 승인 현장 3건·13장(상가·사무실 3장, 바닥세척·왁스 4장, 주방·후드 6장) · 클릭 시 상세 시트(같은 구역 전후가 확인된 현장만 비포·애프터 슬라이더 + 현장 사진 전체 + 작업내용) |
| 공지사항 | `notice/index.html` | 실제 공지 2건(① 홈페이지 개편 및 이용 안내 — 고정, ② 사진견적·무료 방문견적 안내) · 클릭 시 본문 상세 · 상담 연결 |
| 상담 Q&A | `board/index.html` | **-결-이 직접 작성한 이용 안내** 4건(Q&A) · 카카오톡 사진견적·전화 바로 연결 · 글쓰기·답변 상태 배지·조회수 없음 |

## 공식 사업 정보 (오류 금지)

- 브랜드: 청소전문가의모임 -결- ("공간의 결을 정돈하는 청소" / "가격보다 먼저, 범위를 설명하는 청소")
- 상호: KS컴퍼니 · 대표: 석경선 · 공동대표: 배종수
- 사업자등록번호: **553-17-00098** (`206-58-12105` 사용 금지)
- 대표번호: **010-9880-6415** (`tel:01098806415`)
- 카카오톡 오픈채팅: https://open.kakao.com/o/sKZT1Wpi
- 활동지역: 양산 · 부산 전 지역 · 김해 · 울산 · 경남 전 지역

## 사진 출처 (기존 랜딩페이지에 공개 사용 중인 실제 사진만 사용)

| 파일 | 원본 랜딩 경로 | 현장 · 내용 |
|---|---|---|
| `images/hero-main.webp` | `images/hero-main.webp` | 부산 사무실 · 바닥 왁스코팅 완료 (홈 히어로) |
| `images/brand/logo.webp` · `favicon.png` | `images/brand/` | 결 로고 · 파비콘 |
| `images/services/service-01,02,03,05,06.webp` | 랜딩 서비스 이미지 | 서비스 카드 (사무실 대청소 · 준공 후 청소 · 바닥 왁스코팅 · 주방 후드 · 입주청소) |
| `images/cases/case-02-office-partition.webp` | `images/cases/` | 부산 해운대 사무실 · 유리 파티션 바닥 광택 (사진첩 현장 1) |
| `images/process/process-03.webp` | `images/process/` | 부산 해운대 사무실 · 유리 파티션 청소 작업 (사진첩 현장 1) |
| `images/services/service-04-carpet.webp` | `images/services/` | 부산 해운대 사무실 · 카펫 청소기 작업 (사진첩 현장 1) |
| `images/compare/cmp-02-before.webp` · `cmp-02-after.webp` | `images/compare/` | 창원 웅남동 상가 · 바닥 왁스코팅 전·후 (사진첩 현장 2, 비교 슬라이더) |
| `images/floor/floor-02.webp` | `images/floor/` | 창원 웅남동 상가 · 테라조 바닥 광택 완료 (사진첩 현장 2) |
| `images/process/process-02.webp` | `images/process/` | 창원 웅남동 상가 · 바닥 버퍼(광택기) 작업 (사진첩 현장 2) |
| `images/cases/case-07-restaurant-hall.webp` | `images/cases/` | 양산 물금읍 음식점 · 홀 내부청소 완료 (사진첩 현장 3) |
| `images/services/service-05-hood.webp` | `images/services/` | 양산 물금읍 음식점 · 주방 후드 내부 청소 완료 (사진첩 현장 3) |
| `images/cases/case-09-hood-tray.webp` | `images/cases/` | 양산 물금읍 음식점 · 간택기 분해 청소 완료 (사진첩 현장 3) |
| `images/process/process-05.webp` | `images/process/` | 양산 물금읍 음식점 · 주방 후드 내부 작업 (사진첩 현장 3) |
| `images/process/process-04.webp` | `images/process/` | 양산 물금읍 음식점 · 주방 타일 바닥 스크러버 작업 (사진첩 현장 3) |
| `images/cases/case-16-kitchen-shelf.webp` | `images/cases/` | 양산 물금읍 음식점 · 스테인리스 선반 청소 완료 (사진첩 현장 3) |

- `report/` 고객 리포트 사진은 사용하지 않았습니다.
- 식별정보(얼굴 정면·차량번호·상호·개인 문서) 없음 확인: 작업자 사진은 뒷모습·측면(마스크)이며, 상호가 읽히는 간판·문서는 없습니다. 작은 제품 라벨·신문 지면 등은 고객 식별 정보가 아닙니다.

## 로컬 미리보기

```bash
cd prototype
python3 -m http.server 8080
# http://localhost:8080/  (services/ gallery/ notice/ board/ 도 함께 이동)
```

## 배포 메모

- 이 폴더는 `suhachi/gyeol` `dev` 브랜치에 커밋합니다. (`main`, `feature/f1~f3`는 건드리지 않음)
- Netlify `gyeol-cleaning` 사이트에는 기존 라이브 랜딩페이지 파일을 그대로 둔 채 `home-preview/` 하위 경로로만 추가 배포합니다.
- 프로토타입에는 `<meta name="robots" content="noindex, nofollow">`가 들어 있습니다. 루트 전환(P5-A) 때 제거합니다.

## 2026-12-27 P1-2 작업 (데모 제거 · 공지 · Q&A · 사진첩)
- 상단 메뉴 `고객 게시판` → **`상담 Q&A`** (URL `/home-preview/board/` 유지).
- localStorage 데모 폼(글쓰기·사진 등록), 임시저장 안내 배너, 샘플 고객명·답변 완료 배지·예시 조회수 제거.
- 공지사항 2건: ① 홈페이지 개편 및 이용 안내(고정) ② 사진견적·무료 방문견적 안내.
- 상담 Q&A 4건: -결-이 직접 작성한 이용 안내로 명시.
- 현장 사진첩: 승인 현장 3건·13장(상가·사무실 / 바닥세척·왁스 / 주방·후드).
- SEO: 5개 페이지 `<title>`·메타 설명에 부산·양산·김해·울산·경남 및 핵심 서비스 키워드 반영. `noindex, nofollow` 유지. 사업자번호 553-17-00098 유지(구 번호 0건).

## 2026-12-27 P1-1 작업범위 문구 보완 (GPT 6.3 Astra Max 검증 반영)
- 작업범위를 **기본 포함 / 조건부 포함 / 별도 협의 / 제외 / 작업 보류** 5분류로 명확히 구분(패널 안 소제목 + 범례 추가).
- 바닥(④) 기본 포함에서 `수지 왁스 2~3코트`·`버퍼(광택기) 마무리` 표현 삭제 → 코팅 횟수·광택 마무리는 별도 협의로 이동.
- 주방·후드(③) 기본 포함에서 `탈거 가능한 후드 필터의 가벼운 기름때 제거` 삭제 → 조건부 포함으로 이동(후드 겉면만 기본 포함). 입주·이사(⑤)의 주방 후드 필터도 조건부 포함으로 이동.
- 근거 없는 `살균` 표현 삭제(대형 냉장고·쇼케이스 내부 청소 및 살균 → 내부 청소, 새집증후군 시공의 오존 살균 등 문구 삭제).
