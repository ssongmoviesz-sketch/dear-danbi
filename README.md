# 디어단비 (DEAR DANBI)

하얀 말티푸 **단비**(2024.05.25생 · 사람 좋아함 · 마마보이)의 하루하루를 모으는 **다꾸 다이어리 정적 웹페이지**입니다.
누구나 링크로 들어와 구경할 수 있고, **일기 쓰기 · 수정 · 삭제는 관리자(단비 엄마)만** 할 수 있습니다.

- 라이브: https://dear-danbi.vercel.app
- 저장소: https://github.com/ssongmoviesz-sketch/dear-danbi (Public, `main` → Vercel 자동 배포)
- 외부 CDN·Google Fonts 요청 없음. 폰트·이미지·스티커 모두 `assets/` 로컬 파일.

## 파일 구조

```
dear-danbi/
├── index.html              # 홈(표지·오늘 단비는·달력) / 단비 사용법 / 단비의 하루 화면 + 모달들
├── styles.css              # 디자인 시스템 + 반응형 (모바일 390 / 데스크톱 1280) + 달력·스티커 꾸미기
├── app.js                  # Supabase 공개 조회 · 관리자 Auth · 일기 CRUD · 사진 업로드 · 달력 · 해시 라우팅
├── README.md
└── assets/
    ├── fonts/              # Fraunces, Space Grotesk, DM Mono, Gaegu, Nanum Pen Script, Noto Sans KR (로컬 번들)
    ├── img/                # 표지·프로필·애착템(원본 포스터 + 누끼 3종)·일기 사진·종이 질감
    └── stickers/           # 단비 투명 PNG 스티커 23종 (st-01 ~ st-23 · 팔레트에는 14종 사용)
```

## 화면 구성 (v5 · 2027-01-01 개편 — `오늘 단비는` 다꾸 콜라주)

해시 라우팅으로 화면을 나눕니다: 홈(기본) / `#howto` 단비 사용법 / `#diary` 단비의 하루.

| 화면 | 내용 |
|---|---|
| **홈** | 상단 헤더(`DEAR DANBI 디어단비` · `단비 사용법` · `단비의 하루` · `관리자`/`로그아웃`, 로그인 시 `+ 오늘 일기 쓰기`) → 하늘색 표지(단비가 A 자리에 선 `DEAR DANBI` + 마퀴) → 메인 버튼 **📘 단비 사용법 · 📓 단비의 하루** → **`오늘 단비는` 다꾸 콜라주** → **단비 일기 달력** |
| **`오늘 단비는`** | 밝은 줄노트 지면(다크 슬레이트 노트 프레임 + 펀치홀) 위에 랜섬노트식 **`오늘 단비는`** 타이틀(찢은 올리브·하늘색 종이 띠 + 한 글자씩 다른 색·폰트·각도 + 펜 이중 밑줄), 손글씨 `TODAY · YYYY.MM.DD (요일)` 날짜 배지(한국 시간 기준 자동) · 가운데 **찢은 차콜 종이 콜라주**(단비 누끼 `st-09` + 코랄 하트 2·노랑/분홍 별·반짝이 스티커) · 줄노트 위 손글씨 **오늘 단비 소개** · 마스킹 테이프를 붙인 찢은 메모에 **오늘 할일 체크리스트**(3~5개, 비로그인 읽기 전용 / 관리자는 체크 토글) · **오늘 상태 4칸**(기분·컨디션·식욕·산책). 비로그인은 읽기 전용, 관리자 로그인 시 `✎ 오늘 상태 수정` 모달에서 소개·할일(추가/수정/삭제)·상태를 한 번에 편집해 오늘 날짜(`status_date`)로 저장. 오늘 기록이 아직 없으면 최신 기록을 ‘최근 기록’ 표시와 함께 보여 줌 |
| **단비 일기 달력** | 홈의 핵심. 월 이동 `‹` `›`(기본 현재 월, 자유 이동), `이 달 일기 N편` 배지와 일기 있는 이전/다음 달 점프 칩(예: `‹ 2026.12 · 일기 3편`). 일기가 있는 날짜 칸에는 **메인사진 작은 썸네일 + 제목(1~2줄 말줄임)만** 표시. 날짜 칸 탭 → 일기 있는 날은 그날의 **찢은 종이 다꾸 일기 상세 모달**(사진·본문·태그·스티커, 같은 날 여러 편 모두 보기, 관리자만 `✎`·`×`, `+ 이 날 일기도 쓰기`), 빈 날은 관리자면 그 날짜로 `일기 쓰기` 모달, 비로그인이면 가벼운 토스트(`YYYY.MM.DD 일기는 아직 없어요.`) |
| **`#howto` 단비 사용법** (홈에서 숨김) | 상단 `← 홈으로` + 기존 **01 프로필 스프레드**(링 바인더 · 폴라로이드 · `DANBI FACTS` 성분표) + **02 단비의 애착템 삼총사** |
| **`#diary` 단비의 하루** (홈에서 숨김) | 상단 `← 홈으로` + 기존 **04 단비의 하루하루 다꾸 일기**(태그 필터, 전체 일기 카드 3열 목록, 관리자만 `+ 오늘 일기 쓰기`·`✎`·`×`). 고정 스티커팩 시트는 목록에서 빼고 일기 쓰기/수정 모달 안으로 통합 |
| 일기 쓰기/수정 모달 | 날짜(달력에서 누른 날짜 또는 오늘, 매일 제한 없음) · 제목(선택) · 기분 스티커 8종 · 짧은 일기(140자) · 사진 업로드(미리보기·자동 리사이즈 후 Storage 업로드) · 태그 · **스티커로 꾸미기**(단비 스티커 14종 팔레트에서 최대 4개 토글, 찢은 종이 미리보기 모서리 4곳에 자동 배치 + 살짝 기울기) |
| 관리자 로그인 | 헤더의 `관리자` 버튼 → 이메일(`ssongmovie.sz@gmail.com`) + 비밀번호 → Supabase Auth 로그인, `로그아웃` |

### 모바일(≤760px) 동작 차이

- 상단 헤더는 고정하지 않고 스크롤과 함께 사라지며, 한 줄로만 보입니다(브랜드 + `+ 일기`/`관리자`). `단비 사용법` · `단비의 하루` 화면 이동은 표지(히어로)의 큰 버튼과 각 화면 상단의 `← 홈으로`가 맡고, 헤더의 인라인 탭은 모바일에선 숨김(`display:none`)입니다.
- 프로필 바인더는 `1 DANBI FACTS` / `2 단비 폴라로이드` 두 페이지를 탭으로 넘겨 봅니다.
- 달력은 7열을 유지하며 칸마다 작은 썸네일 + 1~2줄 제목만 보입니다.

## 데이터 (Supabase 무료 프로젝트 `danbi-stage-analytics` 재사용)

공개 `publishable` 키만 프론트 코드에 들어 있습니다. 비밀키·service_role 키는 없습니다.

- **테이블 `public.dear_danbi_status`** — 하루 1행(`status_date date PRIMARY KEY`), `intro text`, `mood_label`, `condition_label`, `appetite_label`, `walk_label`, `todos jsonb`(예: `[{"id":"t1","text":"아침·저녁 밥 먹기","done":false}, …]`), `updated_at timestamptz`
  - `SELECT` 는 anon·authenticated 누구나(`true`), `INSERT`/`UPDATE`/`DELETE` 는 `authenticated` 이면서 JWT 이메일이 `ssongmovie.sz@gmail.com` 인 관리자만. `anon` 은 `SELECT` 권한만 가집니다.
  - `2027-01-01` 기본 시드 1건이 들어 있고, 그날 기록이 없으면 프론트에서 최신 기록을 보여 줍니다.
- **테이블 `public.dear_danbi_entries`** — `id`, `entry_date`, `title`, `body`, `mood`(스티커 키), `mood_sticker`, `photo_url`, `tags text[]`, `stickers text[] NOT NULL DEFAULT '{}'`, `created_at`, `updated_at`
  - `stickers`는 스티커 키 배열(예: `["09","21"]`, 최대 4개). 화면에서는 `assets/stickers/st-<키>.png` 로 렌더링하며, 경로 형식(`assets/stickers/st-04.png`)으로 저장돼 있어도 읽습니다.
  - 시드 5편에도 스티커 2개씩이 들어 있습니다(제목·본문·사진·태그·날짜는 그대로).
  - RLS 켜짐: `SELECT` 는 anon·authenticated 누구나(`true`), `INSERT`/`UPDATE`/`DELETE` 는 `authenticated` 이면서 JWT 이메일이 `ssongmovie.sz@gmail.com` 인 관리자만.
  - `anon` 은 `SELECT` 권한만 가집니다.
- **Storage 버킷 `dear-danbi-photos`** — Public read, 5MB 제한, `image/*` 만. 쓰기·수정·삭제는 같은 관리자만.
  - 새 사진은 `entries/<id>-<timestamp>.jpg` 로 올라가고 `photo_url` 에 공개 URL이 저장됩니다.
  - 시드 5편은 저장소 안 상대 경로(`assets/img/...`)를 그대로 씁니다.
- 일기 목록은 `entry_date` 내림차순, 같은 날은 `created_at` 내림차순으로 보여 줍니다. 같은 날 여러 편 저장할 수 있고 새 일기 `id`는 `u-<타임스탬프>`입니다.
- 사진 업로드·저장·수정·삭제가 실패하면 화면에 오류를 알려 주고, 브라우저 저장소에만 몰래 저장하지 않습니다.
- `public.stage_posts` 와 `get_site_analytics` 는 이 사이트에서 건드리지 않습니다.

## 로컬 실행

```bash
cd dear-danbi
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 열기
```

## 관리자 비밀번호

관리자 비밀번호는 코드·저장소에 들어 있지 않습니다. Supabase Auth 계정 `ssongmovie.sz@gmail.com` 의 비밀번호를
사이트 `관리자` 버튼 → 로그인 창에서 입력하면 됩니다.
