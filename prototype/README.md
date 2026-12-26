# 결 공식 홈페이지 프로토타입 (`prototype/`)

- 작성일: 2026-12-27
- 목적: ChatGPT 홈페이지 채팅방 방향(`handoffs/🔍-chatgpt-홈페이지-채팅방-방향-확인/홈페이지-방향-요약.md`)과 Phase 0 진단(`docs/PHASE0_DIAGNOSIS.md`)을 바탕으로, 대표님이 화면을 직접 보고 판단·수정 지시를 내릴 수 있도록 만든 **정적 HTML/CSS/Vanilla JS 프로토타입**입니다.
- 미리보기 배포 주소: `https://gyeol-cleaning.netlify.app/home-preview/` (`noindex, nofollow`)
- 기술: HTML5 · CSS3 · Vanilla JS. 빌드 도구 없음, Firebase SDK 없음, 외부 CDN 없음.
- 인라인 `style=""` 없음. (비포·애프터 슬라이더 위치는 JS가 `--pos` 변수로 제어)

## 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 메인 프로토타입 (히어로 · 4대 원칙 · 서비스/작업범위 선택형 패널 · 실제 사진 비포·애프터 · 진행 절차 · 상담 전환 · FAQ · 공식 푸터 · 모바일 하단 고정 CTA) |
| `css/style.css` | 아이보리(`#F8F6F1`) · 딥그린(`#1B3B2B`) · 민트(`#3EB489` / `#2E8B6E`) · 둥근 카드 · 모바일 퍼스트 반응형 |
| `js/main.js` | 모바일 메뉴 토글 · 탭 패널 전환(키보드 화살표 지원) · 비포·애프터 슬라이더 · 사진 라이트박스 |
| `images/` | `work/landing-page/images/`에서 복사한 **실제 결 작업 현장 사진**만 수록 (스톡·AI 생성 이미지 0장) |

## 작업범위 선택형 패널 (5개 서비스)

1. 상업·사무공간 대청소
2. 준공·인테리어 후 청소
3. 카페·음식점 (주방·후드)
4. 바닥 기계세척·왁스코팅
5. 입주·이사청소 (기본)

각 패널은 **기본 포함 범위 / 조건부·별도 협의 / 제외·보류 / 고객 사전 준비**로 나뉘며, 범위 문구는 `main` 브랜치의 서비스 상세 페이지(`services/*/index.html`)와 랜딩페이지 문구(`work/landing-page/copy.md`)를 기준으로 정리했습니다.

## 공식 사업 정보 (오류 금지)

- 브랜드: 청소전문가의모임 -결- ("공간의 결을 정돈하는 청소" / "가격보다 먼저, 범위를 설명하는 청소")
- 상호: KS컴퍼니 · 대표: 석경선 · 공동대표: 배종수
- 사업자등록번호: **553-17-00098** (`206-58-12105` 사용 금지)
- 대표번호: **010-9880-6415** (`tel:01098806415`)
- 카카오톡 오픈채팅: https://open.kakao.com/o/sKZT1Wpi
- 활동지역: 양산 · 부산 전 지역 · 김해 · 울산 · 경남 전 지역

## 사진 출처 (실제 현장 사진)

| 파일 | 출처 | 내용 |
|---|---|---|
| `images/hero-main.webp` | `work/landing-page/images/hero-main.webp` | 부산 사무실 · 바닥 왁스코팅 완료 (원본 20261126_113637) |
| `images/brand/logo.webp` · `favicon.png` | `work/landing-page/images/brand/` | 결 로고 · 파비콘 |
| `images/services/service-01-office.webp` | 랜딩 서비스 01 | 부산 해운대 사무실 책상·카페트 대청소 완료 |
| `images/services/service-02-construction.webp` | 랜딩 서비스 02 | 백화점 팝업매장 인테리어 후 매장 내부 청소 완료 |
| `images/services/service-03-floor-wax.webp` | 랜딩 서비스 03 | 부산 남구 사무실 유리 파티션 공간 바닥 왁스코팅 완료 |
| `images/services/service-05-hood.webp` | 랜딩 서비스 05 | 양산 물금읍 식당 주방 후드 내부 청소 완료 |
| `images/services/service-06-movein.webp` | 랜딩 서비스 06 | 부산 남산동 거실 마루 청소 완료 |
| `images/compare/cmp-01~05-before/after.webp` | 랜딩 전·후 비교 5쌍 | 부산 녹산동 공단 구내식당 · 빈 사무실 · 음식점 주방 후드 · 공장 컨테이너 사무실 · 백화점 매장 rough side |
| `images/cases/case-02,07,09,13,14,17.webp` | 랜딩 실제 완료 사례(`cases.json`) | 사무실 · 음식점 홀 · 간택기 분해 · 카페·매장 · 유흥·라운지 · 신세계 센텀시티 팝업매장 |

## 로컬 미리보기

```bash
cd prototype
python3 -m http.server 8080
# http://localhost:8080/
```

## 배포 메모

- 이 폴더는 `suhachi/gyeol` `dev` 브랜치에 커밋합니다. (`main`, `feature/f1~f3`는 건드리지 않음)
- Netlify `gyeol-cleaning` 사이트에는 기존 라이브 랜딩페이지 파일을 그대로 둔 채 `home-preview/` 하위 경로로만 추가 배포합니다.
- 프로토타입에는 `<meta name="robots" content="noindex, nofollow">`가 들어 있습니다.
