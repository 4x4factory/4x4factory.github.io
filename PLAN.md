# 포바이포팩토리 홈페이지 계획 & 할 일

> 목표: 지금 쇼츠 앱 심사용 문서만 있는 `4x4factory.co.kr`를
> **포바이포팩토리(랭글러·4WD 정비/튜닝 전문샵) 공식 홈페이지**로 키우고, **예약 기능**을 붙인다.
>
> 확정된 방향
> - **TypeScript**로 작성하고 GitHub Pages에 배포 (빌드는 GitHub Actions)
> - **깔끔한 디자인**, 모바일 우선
> - 예약은 **Google Apps Script(GAS) + 구글 시트** (GAS 코드도 TypeScript)
> - 쇼츠 앱용 `privacy.html` · `terms.html` · TikTok 인증 파일은 **지금 주소 그대로 유지**

---

## 1. 기술 스택

| 영역 | 선택 | 이유 |
|---|---|---|
| 사이트 프레임워크 | **Astro + TypeScript (strict)** | 여러 페이지로 된 정적 사이트에 최적. 결과물이 순수 HTML이라 빠르고 검색 노출에 유리. 필요한 곳에만 JS가 들어감 |
| 스타일 | **일반 CSS + 디자인 토큰(CSS 변수)**, 컴포넌트별 scoped CSS | 의존성 없이 깔끔하게 관리. 색·간격·글꼴을 변수 한 곳에서 통일 |
| 폰트 | **Pretendard** (jsDelivr, Inter 기반 한글 산세리프) | Figma 참고 디자인(thirdweb.studio, Inter Medium)에 맞춤. 2026-12-19 고운바탕에서 변경 |
| 예약 폼 로직 | TypeScript 모듈 (`src/scripts/booking.ts`) | 입력 검증, 날짜 제한, GAS 전송 |
| 예약 백엔드 | **Google Apps Script 웹앱 + 구글 시트**, TypeScript로 작성 → esbuild로 번들 → `clasp push` | 무료, 서버 관리 불필요, 시트에서 바로 예약 확인 |
| 공용 타입 | `shared/booking.ts` | 사이트와 GAS가 같은 예약 데이터 타입을 사용 → 필드 불일치 방지 |
| 배포 | GitHub Actions (`withastro/action`) → GitHub Pages | push하면 자동 빌드·배포 |

### 폴더 구조 (목표)

```
4x4factory.github.io/
├─ .github/workflows/deploy.yml   # 빌드 & Pages 배포
├─ astro.config.mjs
├─ tsconfig.json
├─ package.json
├─ public/                        # 그대로 복사되는 파일 (주소 유지용)
│  ├─ privacy.html                # 쇼츠 앱 개인정보처리방침 (변경 금지)
│  ├─ terms.html                  # 쇼츠 앱 이용약관 (변경 금지)
│  ├─ style.css                   # 위 두 문서용 스타일
│  ├─ tiktok....txt               # TikTok 인증 파일 (변경 금지)
│  ├─ robots.txt
│  └─ images/                     # 작업 사진, 로고, OG 이미지
├─ src/
│  ├─ layouts/BaseLayout.astro    # 공통 head(SEO/OG/JSON-LD), 헤더, 푸터, 하단 고정 버튼
│  ├─ components/                 # Hero, ServiceCard, Gallery, MapSection, CTABar ...
│  ├─ data/shop.ts                # 상호·주소·전화·영업시간·서비스 목록 (한 곳에서 관리)
│  ├─ styles/tokens.css           # 색, 간격, 글꼴 변수
│  ├─ styles/global.css
│  ├─ scripts/booking.ts          # 예약 폼 로직
│  └─ pages/
│     ├─ index.astro              # 메인
│     ├─ services.astro           # 정비·튜닝 메뉴
│     ├─ gallery.astro            # 작업 사례
│     ├─ booking.astro            # 예약 요청
│     ├─ location.astro           # 오시는 길
│     ├─ policy/privacy.astro     # 샵 예약용 개인정보처리방침
│     └─ shorts/index.astro       # 쇼츠 앱 소개 (지금 index.html 내용)
├─ shared/booking.ts              # 예약 데이터 타입 (사이트·GAS 공용)
└─ gas/                           # Google Apps Script (TypeScript)
   ├─ src/main.ts                 # doGet / doPost
   ├─ appsscript.json
   ├─ .clasp.json                 # scriptId만 들어감 (비밀값 아님)
   └─ build.mjs                   # esbuild 번들 → dist/
```

---

## 2. 디자인 방향

- **톤 (2026-12-19 변경)**: `.claude/skills/frontend-design/SKILL.md`의 **Organic** 방향. 모래색(#E8DCC7)·oat 배경, 짙은 흙색 글자, 테라코타·이끼·황토 포인트, 고운바탕 세리프, 16–32px 둥근 모서리, 3% 종이 질감. 색은 `src/styles/tokens.css`에서만 정함
- **시그니처**: 지형도 등고선 가장자리 — 히어로 아래와 푸터 위를 땅의 윤곽선으로 나누고 등고선 두 줄이 천천히 움직임 (`src/components/Contour.astro`)
- **내용 규칙**: 제목을 반복하는 영어 머리말(Services 등)·글자 기호 아이콘(📞 ✓ ‹ ›) 쓰지 않음. 아이콘은 `src/components/Icon.astro`
- **모바일 우선**: 고객 대부분이 휴대폰으로 접속 → 화면 아래 고정 바에 **전화 / 예약하기**
- **사진 중심**: 큰 대표 사진(히어로), 작업 사례는 그리드 + 탭하면 크게 보기
- **정보는 짧게**: 서비스는 카드 형태(아이콘, 한 줄 설명), 긴 글 없음
- **신뢰 요소**: 작업 사진, 인스타그램, 쇼츠 영상, 위치·영업시간을 잘 보이게
- **공지 배너**: "출장 작업이 잦아 방문 전 전화 확인 부탁드립니다"
- **기준**: Lighthouse 성능·접근성·SEO 90점 이상, 다크모드는 선택

---

## 3. 예약 흐름 (Google Apps Script)

```
고객 (booking 페이지)
  │  ① 폼 작성 + 개인정보 동의
  │  ② fetch POST (Content-Type: text/plain, 본문은 JSON)
  ▼
GAS 웹앱 doPost
  │  ③ 검증 (필수값, 전화번호 형식, 허니팟, 너무 빠른 제출 차단, 같은 번호 반복 제한)
  │  ④ LockService로 잠그고 시트에 한 줄 추가 (상태: "요청")
  │  ⑤ 사장님에게 메일 알림 (원하면 텔레그램 봇도)
  ▼
고객 화면: "접수 완료. 확인 후 전화/문자로 확정 연락드립니다"
  ▼
사장님: 시트에서 확인 → 전화로 확정 → 상태를 "확정"/"취소"로 변경
```

- **자동 확정이 아닌 "예약 요청"** 방식: 출장으로 비는 날이 많으니 사장님이 최종 확정.
- **예약 불가 날짜 표시**: 시트의 `휴무` 탭에 날짜를 적으면 → `doGet?action=availability`로 읽어서 달력에서 막음.
- **CORS 주의**: GAS 웹앱은 preflight(OPTIONS)를 처리하지 못함 → 반드시 `text/plain`으로 보내서 "단순 요청"으로 만든다.

### 시트 구성

| 탭 | 열 |
|---|---|
| `예약` | 접수시각, 이름, 연락처, 차종, 연식, 희망일, 희망시간대, 작업종류, 상세내용, 동의여부, 상태, 관리메모 |
| `휴무` | 날짜, 사유(선택) |

---

## 4. 할 일 (TODO)

### Phase 0 — 준비
**개발 환경 (같이 진행)**
- [x] WSL에 Node.js LTS 설치 (지금 `node`가 없음 → `nvm`으로 설치 권장)
- [ ] TikTok/YouTube 개발자 콘솔에 등록된 URL 확인 (홈, 개인정보, 약관) → 메인을 바꿔도 되는지 판단

**사장님이 준비할 것**
- [x] 영업시간·정기 휴무 — 월–금 09–18시, 토 09–12시, 일 휴무 (예약 시간대도 맞춤, 토요일은 오전만)
- [ ] 서비스 메뉴 (랭글러 정비, 리프트업, 타이어/휠밸런스, 오프로드 튜닝 …) — 나중에 받기로 함. 가격은 공개하지 않음
- [x] 작업 사진 8장(루프랙·사이드 몰리패널 작업), 매장 외관 1장 — 번호판·얼굴·전화번호 모자이크 처리, 원본은 저장소 밖 보관 (2026-12-19)
- [ ] 작업 사진 더 받기 (다른 작업 종류: 리프트업, 타이어, 정비 등)
- [x] 로고 (`public/images/4x4logo-fit.png`)
- [x] 사업자 정보(상호, 대표자, 사업자등록번호) — 푸터와 개인정보처리방침 책임자에 반영
- [x] 인스타그램 주소 (`https://www.instagram.com/4x4.factory/`)
- [ ] (있으면) 카카오톡 채널 링크
- [x] 예약 알림 받을 Gmail 계정 — 예약 시트를 만든 구글 계정 그대로 (바꾸려면 스크립트 속성 `NOTIFY_EMAIL`)
- [x] (선택) 도메인 구입 — `4x4factory.co.kr` (후이즈, GitHub Pages 연결·HTTPS 완료)

### Phase 1 — 프로젝트 세팅 & 배포 파이프라인
- [x] Astro + TypeScript(strict) 프로젝트 생성
- [x] 기존 `privacy.html`, `terms.html`, `style.css`, TikTok 인증 파일을 `public/`으로 이동
- [x] 기존 `index.html` 내용을 `src/pages/shorts/index.astro`로 옮김
- [x] `.github/workflows/deploy.yml` 작성 (Astro 빌드 → Pages 배포)
- [x] 로컬 빌드 결과(`dist/`)에 `privacy.html`, `terms.html`, 인증 파일이 **같은 경로**로 있는지 확인
- [x] GitHub 저장소 Settings → Pages → Source를 **GitHub Actions**로 변경 (확인 후에!)
- [x] 배포 후 `https://4x4factory.co.kr/privacy.html`, `/terms.html`, 인증 파일 주소가 그대로 열리는지 확인

### Phase 2 — 디자인 시스템 & 공통 레이아웃
- [x] `tokens.css`: 색, 글꼴 크기 단계, 간격, 둥근 모서리, 그림자
- [x] Pretendard 폰트 적용 → 2026-12-19 Organic 디자인으로 바꾸며 고운바탕으로 교체
- [x] Organic 디자인 적용 (2026-12-19): 전 페이지 색·글꼴·모서리·질감, 등고선 가장자리, SVG 아이콘. Lighthouse(모바일) 메인 97/100/100/100, 예약 99/100/100/100, 오시는 길 98/100/100/100, 갤러리 99/100/100/100. 히어로 설명 글자 대비(사진 가장 밝은 점 기준) 데스크톱 4.87, 모바일 5.19
- [x] `BaseLayout`: 헤더(로고·메뉴), 푸터(사업자 정보·연락처·정책 링크), 모바일 하단 고정 CTA 바
- [x] `shop.ts`에 상호·주소·전화·영업시간·서비스 목록 정리 (모든 페이지가 이 데이터를 사용)
- [x] SEO 공통: `<title>`/`description`, Open Graph 이미지(`public/images/og-v2.jpg`: 매장 사진 + 로고, Organic 색감·등고선, 2026-12-19 교체), `AutoRepair` JSON-LD, `sitemap`
- [x] JSON-LD에 `openingHoursSpecification` 추가

### Phase 3 — 페이지 제작
- [x] 메인: 히어로, 공지 배너, 주요 서비스 카드, 작업 사례 미리보기(사진 넣으면 자동 표시), 위치·영업시간, 예약 버튼
- [ ] 서비스: 메뉴별 카드 (설명, 소요시간/가격대 선택)
- [x] 갤러리 틀: 사진 그리드 + 크게 보기(밀어서 넘기기, 키보드), 인스타 링크. `src/assets/photos/work/`에 사진을 넣으면 갤러리·메인 미리보기·메뉴가 자동으로 켜짐 (사진 없으면 숨김·검색 제외)
- [x] 작업 사진 넣고 갤러리 확인 + 오시는 길 페이지에 매장 외관 사진
- [x] 메인 히어로 배경에 매장 외관 사진 (글자 대비 4.9:1 이상 확인)
- [x] 오시는 길: 주소(경기도 광주시 초월읍 신월길 27), 네이버/카카오 지도 링크 (`/location/`)
- [ ] 주차 안내 문구 받으면 `shop.ts`의 `parking`에 입력
- [x] 접근성 코드 점검: 색 대비(주황 버튼 글자를 흰색→차콜, 주황 글자 진하게), 이미지 대체 텍스트, 입력칸 라벨, 제목 구조 (2026-12-19)
- [x] 반응형 화면 점검: 375·768·1280px 캡처, 가로 넘침 없음. Lighthouse(모바일) 메인 100/100/100/100, 오시는 길 98/100/100/100, 예약 100/100/100/100 (2026-12-19)
- [ ] 휴대폰 실기기로 한 번 더 둘러보기

### Phase 4 — 예약 기능 (GAS)
**백엔드 (`gas/`)**
- [x] 구글 시트 생성 (`예약`, `휴무` 탭)
- [x] `clasp` 설치·로그인, Apps Script 프로젝트를 시트에 연결
- [x] `shared/booking.ts` 예약 타입 정의
- [x] `doPost`: 검증 → LockService → 시트 기록 → 메일 알림 → JSON 응답
- [x] `doGet?action=availability`: 휴무 날짜 목록 반환
- [x] 스팸 방지: 허니팟, 제출 소요시간 체크, CacheService로 같은 번호 반복 제한
- [x] esbuild 번들 → `clasp push` → 웹앱 배포 (실행: 나, 액세스: 모든 사용자)
- [x] 웹앱 URL을 `src/data/booking-config.ts`에 입력

**프론트 (`booking.astro` + `booking.ts`)**
- [x] 폼 항목: 이름, 연락처, 차종(랭글러 JL/JK/글래디에이터/기타), 연식, 희망 날짜·시간대, 작업 종류, 상세 내용
- [x] 지난 날짜·휴무일 선택 막기
- [x] 실시간 입력 검증, 전송 중 버튼 잠금, 성공/실패 안내
- [x] **개인정보 수집·이용 동의 체크박스** (필수 — 항목, 목적, 보유기간 표시)
- [x] `policy/privacy.astro`: 샵 예약용 개인정보처리방침 (수집 항목, 목적, 보유기간 예: 처리 후 1년, 파기 방법, 문의처)

**테스트**
- [x] 휴대폰에서 실제 제출 → 시트 기록 → 메일 수신 확인
- [x] 잘못된 입력 확인 (검증 규칙 21가지 + 실제 GAS 서버에 거부되는 요청 6가지, 2026-12-19)
- [x] 네트워크 오류 처리 확인 (코드 점검: 15초 시간 초과, 오류 페이지 응답, 서버 오류 → 안내 문구 + 버튼 다시 활성화)
- [x] 스크립트 준비 전 제출 시 입력값이 주소창에 붙는 문제 수정 (버튼을 준비될 때까지 잠금)
- [ ] 같은 번호로 연속 제출 시 "방금 접수된 요청이 있습니다" 안내가 나오는지 실제 제출로 확인 (시트·메일에 테스트 기록 남음)

### Phase 5 — 오픈 & 검색 노출
- [x] 네이버 서치어드바이저, 구글 서치콘솔 등록 + 사이트맵 제출 (HTML 태그 인증, 코드는 `src/data/site-verification.ts`, 2026-12-19)
- [ ] 네이버 스마트플레이스·인스타 프로필에 홈페이지 주소 등록
- [x] (선택) 커스텀 도메인 연결 — `4x4factory.co.kr` (Actions 배포라 `CNAME` 파일 불필요, Pages 설정에서 연결)

### 나중에 (필요해지면)
- [x] 구글 캘린더 연동 코드 (상태 '확정' → 일정 생성, '취소'·'요청' → 삭제, 날짜·시간대 변경 → 일정 이동, 보유기간 지나면 일정도 삭제)
- [x] 편집기에서 `setup` 실행해 캘린더 권한 허용 → 시트에서 확정으로 바꿔 일정 생기는지 확인 (2026-12-19, 일정 생성 확인)
- [x] 예전 시간대 이름(10–12시, 16시 이후) 호환 코드 제거 → 웹앱 @3 재배포 (2026-12-19, 실서버 검증 완료)
- [ ] 고객에게 확정 문자/알림톡 자동 발송 (문자 API — 유료)
- [ ] 시간대별 예약 가능 인원 관리
- [ ] 쇼츠 자동화 도구와 연계해 새 작업 영상을 갤러리에 자동 반영

---

## 5. 주의할 점

- **쇼츠 앱 URL 유지**: `privacy.html`, `terms.html`, TikTok 인증 파일은 `public/`에 그대로 두어 주소가 바뀌지 않게 한다.
  Pages 배포 방식을 Actions로 바꾸는 순간 빌드 결과물만 서비스되므로, **바꾸기 전에 `dist/`에 들어있는지 반드시 확인**.
- **개인정보**: 이름·연락처를 받으면 개인정보보호법 적용 → 동의 체크박스 + 샵용 처리방침 없이 폼 공개 금지.
  쇼츠 앱용 `privacy.html`은 "다른 사용자 정보를 수집하지 않는다"는 내용이라 **샵용은 별도 문서**.
- **공개 저장소**: 비밀값 커밋 금지. GAS 웹앱 URL·`scriptId`는 공개돼도 괜찮지만, 구글 시트 공유 설정은 "나만".
  `~/.clasprc.json`(clasp 로그인 토큰)은 저장소 밖에 있으니 절대 복사해 오지 말 것.
- **이 PLAN.md도 공개됨**: 저장소가 공개라서 민감한 내용은 적지 말 것.

---

## 6. 바로 다음 단계

1. Node.js 설치 → Phase 1 프로젝트 세팅 (기존 쇼츠 페이지 주소 유지 확인까지)
2. Phase 2 디자인 시스템 + 메인 페이지 시안 (사진·영업시간은 임시값으로 시작, 받으면 교체)
3. 구글 시트 하나 만들어 주시면 Phase 4 GAS 연결
