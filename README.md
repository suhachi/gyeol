# 청소전문가의모임 -결- 공식 홈페이지

청소전문가의모임 **-결-** 공식 정적 홈페이지 저장소입니다.
기획 단계의 Phase 0~9 원자단위 로드맵과 Phase 0 진단 결과는 `docs/`에 있습니다.

## 공식 사업 정보

| 항목 | 값 |
|---|---|
| 브랜드 | 청소전문가의모임 -결- |
| 상호 | KS컴퍼니 |
| 대표 / 공동대표 | 석경선 / 배종수 |
| 사업자등록번호 | **553-17-00098** |
| 대표번호 | 010-9880-6415 |
| 카카오톡 오픈채팅 | https://open.kakao.com/o/sKZT1Wpi |
| 활동지역 | 양산 · 부산 · 김해 · 울산 · 경남 |

> `206-58-12105`는 폐업한 `델리랩`의 옛 번호입니다. 새 문서·페이지에 쓰지 않습니다.

## 문서

- [`docs/PHASE0_DIAGNOSIS.md`](docs/PHASE0_DIAGNOSIS.md) — Phase 0 정밀 진단서 (저장소·브랜치 계보, 정적 22페이지, 배포·도메인·Firebase 현황, 콘텐츠 수정 대상)
- [`docs/ROADMAP.md`](docs/ROADMAP.md) — Phase 0~9 로드맵·체크리스트, 공식 사업 정보, 결정 항목(D01~D20)

## 프로토타입 (`prototype/`, `dev`)

- [`prototype/`](prototype/) — 대표 검토용 공식 홈페이지 HTML 프로토타입(정적 HTML/CSS/Vanilla JS, `noindex, nofollow`).
  - 구성: 히어로·4대 원칙 · 서비스/작업범위 선택형 패널(5개 서비스) · 실제 현장 비포·애프터 사진 · 진행 절차 · 상담 전환 · FAQ · 공식 푸터 · 모바일 하단 고정 CTA
  - 미리보기: https://gyeol-cleaning.netlify.app/home-preview/
  - 사진 출처·구성 설명: [`prototype/README.md`](prototype/README.md)

## 브랜치 현황 (2026-12-27 기준)

| 브랜치 | 용도 | 상태 |
|---|---|---|
| `main` | V6-2 정적 홈페이지 정본 (22페이지) | `6c0f070` — 보존, 직접 수정하지 않음 |
| `feature/f1-firebase-init` | Firebase Auth·Firestore 관리자 기반 | `c973c63` — 미병합 |
| `feature/f2-admin-dashboard` | 관리자 대시보드 | `5dfdd88` — 미병합 (F1 포함) |
| `feature/f3-cases-crud` | 작업사례 CRUD | `13ef4fb` — 미병합 (F1·F2 포함) |
| `dev` | 통합 개발 기준 (Phase 0 진단·문서·공통 환경) | 이 브랜치에서 작업 |
| F4 | Storage·사진 업로드 | 미착수 |

F1→F2→F3은 `main` 위에 한 줄로 이어진 계보라 **F3에 F1·F2가 모두 포함**됩니다(통합 시나리오 A).

## 기술 스택·폴더 구조

- HTML5, CSS3, Vanilla JavaScript (빌드 도구 없음)
- `index.html` — 메인
- `services/` — 서비스별 페이지 (10종)
- `pricing/` · `process/` · `faq/` · `cases/` · `contact/` — 안내 페이지
- `areas/` — 지역 페이지 (부산·양산·김해·울산·경남)
- `assets/` — `css/style.css`, `js/main.js`, 이미지 폴더(현재 이미지 0장 — Phase 1에서 실제 사진 반영)
- `admin/`, `assets/js/admin/`, `assets/js/firebase/` — 관리자 CMS (F1~F3 브랜치에만 존재, `dev` 기준 현재 없음)
- `docs/` — 진단서·로드맵

## 로컬 미리보기

```bash
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/
```

## 배포 현황 (아직 공식 배포 없음)

- **`main` 정본 22페이지는 어느 호스팅에도 배포되어 있지 않습니다.**
- `https://gyeol-cleaning.netlify.app` — 별도 제작한 랜딩페이지입니다. 소스는 이 저장소 밖(`work/landing-page/`)에 있고 Netlify 수동 Drop으로 배포합니다.
- `https://gyeol.netlify.app` — 2024년 옛 데모(구 번호 010-2068-4732, 허위성 문구). 폐기 대상.
- `https://gyeol-cleaning.com` — 현재 DNS가 연결되지 않았습니다(NXDOMAIN). `main`의 canonical·sitemap·robots는 이 도메인을 가리키고 있어 도메인 확정이 필요합니다.
- Firebase Hosting 프로젝트 `gyeol-c8bd8` — F1~F3에 `firebase.json`·`.firebaserc`만 있고 배포되지 않았습니다(`web.app` 404).

공식 호스팅·도메인은 Phase 0 결정 항목(D02·D12)으로 대표 승인 후 확정합니다.

## 작업 규칙

- `main`과 `feature/f1~f3`는 덮어쓰거나 삭제하지 않습니다. 새 작업은 `dev` 또는 Phase별 브랜치(`feature/p1-public-recovery` 등)에서 합니다.
- `.env`·비밀키·서비스계정 키·실제 고객 개인정보를 커밋하지 않습니다.
- 공개 페이지에는 Firebase SDK를 넣지 않습니다(관리자 페이지만).
- 실제 작업사진만 사용합니다(스톡·AI 생성 이미지 금지). 승인되지 않은 사례·가짜 후기·과장 수치는 넣지 않습니다.
- 커밋 메시지는 `feat:`, `fix:`, `docs:`, `chore:` 형식을 따릅니다.
