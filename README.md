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
    ├── img/                # 표지·프로필·애착템(원본 포스터 + 누끼 3종)·일기 사진·종이 질감·푸터 QR(footer-qr.png)
    └── stickers/           # 단비 투명 PNG 스티커 23종 (st-01 ~ st-23 · 팔레트에는 14종 사용)
```

## 화면 구성 (v17 · 2027-01-02 — 달력 일정 배지 · 날짜별 일정/할일 미리 설정)

해시 라우팅으로 화면을 나눕니다: 홈(기본) / `#howto` 단비 사용법 / `#diary` 단비의 하루.

| 화면 | 내용 |
|---|---|
| **홈** | 상단 헤더(`DEAR DANBI 디어단비` · `단비 사용법` · `단비의 하루` · 노란 `관리자`/`로그아웃`, 로그인 시 `+ 오늘 일기 쓰기`) → 하늘색 표지(단비가 A 자리에 선 `DEAR DANBI`, 노란 `Danbi` 타이틀, `단비's 하루하루 다이어리`, 흰색 버튼 **📘 단비 사용법 · 📓 단비의 하루**) → **노란 띠지**(`DEAR DANBI ✦ 디어단비 ✦` + 오늘 `important` && 미완료 할일이 무한 스크롤, 끊김 없는 2겹 루프 — 구분 기호 `span.mq-sep`는 `var(--coral)` `#FF6B5E` 4각 스파클 인라인 SVG라 기기별 이모지 차이 없음) → **`오늘 단비는`** → **단비 일기 달력** → 푸터(실제 스캔되는 QR + 바코드 라벨 스티커) |
| **`오늘 단비는`** | 밝은 줄노트 지면(다크 슬레이트 노트 프레임) 위에 랜섬노트식 **`오늘 단비는`** 타이틀(찢은 올리브·하늘색 종이 띠 + 한 글자씩 다른 색·폰트·각도 + 펜 이중 밑줄), 손글씨 `TODAY · YYYY.MM.DD (요일)` 날짜 배지(한국 시간 기준 자동, 데스크톱에선 제목 오른쪽 아래) · **상단 프로필(모바일·데스크톱 모두 좌우 2열)**: 왼쪽 **최신 일기 사진**(일기 목록 `entry_date DESC, created_at DESC` 에서 `photo_url` 또는 `cutout_url` 이 있는 첫 일기 — 표시는 **`cutout_url || photo_url`**, 누끼면 하늘색 배경 위 `object-fit: contain` / 사진이면 `object-fit: cover`·`object-position: center 20%`; 둘 다 없으면 `st-09` 누끼로 대체) · 오른쪽 **단비 미니 프로필**(이름 `단비` · 생년월일 `2024.5.25` · 나이 `2세` — 한국 시간 오늘 기준 만 나이 자동 계산 · 품종 `말티푸`) · **하단** 사각 박스 안 **오늘 할일 체크리스트**(최대 5개, 비로그인 읽기 전용 / 관리자는 체크·⭐ 토글) — `important: true` 인 할일은 옆에 작은 노란 **⭐** 표시(관리자는 별을 눌러 바로 토글 + 저장) · **오늘 상태 4칸**(기분·컨디션·식욕·산책). 비로그인은 읽기 전용, 관리자 로그인 시 `✎ 오늘 상태 수정` 모달에서 할일(추가/수정/삭제/⭐ 중요)·상태를 편집해 오늘 날짜(`status_date`)로 저장. 오늘 기록이 아직 없으면 최신 기록을 ‘최근 기록’ 표시와 함께 보여 줌 |
| **단비 일기 달력** | 홈의 핵심. 월 이동 `‹` `›`(기본 현재 월, 자유 이동)만 정중앙에 정렬(`< 2027.01 >`, 제목 위 라벨·`이 달 일기 N편`·월 점프 칩 없음). 일기가 있는 날짜 칸에는 **메인사진 작은 썸네일 + 제목(1~2줄 말줄임)만** 표시 — 썸네일은 **`cutout_url || photo_url`**, `video_url` 이 있으면 우상단에 작은 **`▶` 배지**, 영상만 있는 날은 **하늘색 미니 플레이어(`▶`)** 썸네일. **날짜별 `dear_danbi_status.todos` 가 있으면** 칸에 노란 **`일정 남은/전체`** 배지(예: `1/2`) + 중요 미완료 할일이 있으면 **⭐** 표시가 붙고, 일기가 없는 날은 첫 할일 텍스트도 작게 보여 줍니다(배지 있는 날은 연노랑 칸). 관리자에게만 `< 2027.01 >` 오른쪽에 **`📌 일정 추가`** 버튼. 날짜 칸 탭 → **그날 상세 모달**(`DAY DETAIL · 그날의 일기와 일정`): 위에 **📌 일정 · 할일**(비로그인은 읽기 전용 목록, 관리자는 할일 추가·완료 체크·⭐ 중요·× 삭제 후 `일정 저장`), 아래에 **📓 그날의 다꾸 일기**(찢은 종이 카드, 같은 날 여러 편 모두 보기, 관리자만 `✎`·`×`, `+ 이 날 일기도 쓰기`). 빈 날은 비로그인이면 토스트(`YYYY.MM.DD 일기나 예정된 할일이 아직 없어요.`), 관리자면 그날 상세 모달의 일정 편집기가 열립니다 |
| **일정 추가 모달**(관리자) | 달력 위 `📌 일정 추가` → 날짜(`input type=date`, 기본 오늘)를 고르고 그 날짜의 할일 목록(최대 5개)을 편집해 `일정 저장`. 저장하면 달력이 그 날짜의 달로 이동하며 배지가 바로 갱신됩니다 |
| **푸터** | 장식 바코드 자리에 **실제 스캔되는 QR 라벨 스티커**: `assets/img/footer-qr.png`(`https://dear-danbi.vercel.app`, ecc `L`, version 2 = 25×25 모듈, 순흑 `#000000`/순백 `#FFFFFF`, 4모듈 quiet zone, 33×33 모듈 = 396px PNG, `image-rendering: pixelated`로 99px 표시) + 오른쪽 장식 세로 바코드 줄(캡션 폭에 맞춤)과 `SCAN → DEAR-DANBI.VERCEL.APP` · `VOL. 2027 · SCAN TO OPEN` 캡션. 흰 카드 안쪽 여백은 QR 모듈 바깥 흰 여백(quiet zone 포함)과 오른쪽 글자 끝 여백이 같아지도록 좌우·상하 대칭(모바일 18px, 데스크톱 20px) |
| **`#howto` 단비 사용법** (홈에서 숨김) | 상단 `← 홈으로` + 기존 **01 프로필 스프레드**(링 바인더 · 폴라로이드 · `DANBI FACTS` 성분표) + **02 단비의 애착템 삼총사** |
| **`#diary` 단비의 하루** (홈에서 숨김) | 상단 `← 홈으로` + 기존 **04 단비의 하루하루 다꾸 일기**(태그 필터, 전체 일기 카드 3열 목록, 관리자만 `+ 오늘 일기 쓰기`·`✎`·`×`). 고정 스티커팩 시트는 목록에서 빼고 일기 쓰기/수정 모달 안으로 통합. 카드는 `photo_url` 원본 사진만 표시하고 `video_url` 이 있으면 다꾸 프레임 안에 `<video controls playsinline preload="metadata" poster="{photo_url}">` 를 함께 재생(영상만 있으면 영상만 크게, `is-video-only`) |
| 일기 쓰기/수정 모달 | 날짜(달력에서 누른 날짜 또는 오늘, 매일 제한 없음) · 제목(선택) · 기분 스티커 8종 · 짧은 일기(140자) · 사진 업로드(미리보기·자동 리사이즈 후 Storage 업로드) + **자동 누끼(하늘색 #86CEE7)**: 사진을 고르면 무료 브라우저 AI(`@imgly/background-removal`, esm.sh 동적 import)가 배경을 지워 `#86CEE7` 정사각 640×640 + 흰 얇은 스티커 테두리 PNG를 만들고 **`누끼 (하늘색 배경)` / `원본으로 쓰기`** 토글로 고름(CDN·모델 실패·타임아웃이면 `자동 누끼에 실패해서 원본으로 올릴게요.` 안내 후 원본으로 정상 저장) · **단비 영상 첨부(선택 · 최대 50MB · mp4/mov/webm)**: 고르면 즉시 `<video controls playsinline muted preload="metadata">` 미리보기 + `영상 빼기`, 저장 중 `영상 업로드 중...` 표시 · 태그 · **스티커로 꾸미기**(단비 스티커 14종 팔레트에서 최대 4개 토글, 찢은 종이 미리보기 모서리 4곳에 자동 배치 + 살짝 기울기) |
| 관리자 로그인 | 헤더의 `관리자` 버튼 → 이메일(`ssongmovie.sz@gmail.com`) + 비밀번호 → Supabase Auth 로그인, `로그아웃` |
| 오늘 상태 수정 모달(관리자) | 오늘 상태 4칸 + 오늘 할일 편집. 각 할일 행은 `[완료 체크] [텍스트] [⭐ 중요 토글] [× 삭제]` — ⭐ 활성은 노란 별 채움, 비활성은 연한 빈 별. 저장하면 각 todo의 `important` 불리언이 `todos` JSONB 배열에 그대로 저장되고, 홈 체크리스트 ⭐ 표시와 노란 띠지가 새로고침 없이 바로 갱신됨 |

### 모바일(≤760px) 동작 차이

- 상단 헤더는 고정하지 않고 스크롤과 함께 사라지며, 한 줄로만 보입니다(브랜드 + `+ 일기`/`관리자`). `단비 사용법` · `단비의 하루` 화면 이동은 표지(히어로)의 큰 버튼과 각 화면 상단의 `← 홈으로`가 맡고, 헤더의 인라인 탭은 모바일에선 숨김(`display:none`)입니다.
- 프로필 바인더는 `1 DANBI FACTS` / `2 단비 폴라로이드` 두 페이지를 탭으로 넘겨 봅니다.
- 달력은 7열을 유지하며 칸마다 작은 썸네일 + 1~2줄 제목만 보입니다.

## 데이터 (Supabase 무료 프로젝트 `danbi-stage-analytics` 재사용)

공개 `publishable` 키만 프론트 코드에 들어 있습니다. 비밀키·service_role 키는 없습니다.

- **테이블 `public.dear_danbi_status`** — 하루 1행(`status_date date PRIMARY KEY`), `intro text`, `mood_label`, `condition_label`, `appetite_label`, `walk_label`, `todos jsonb`(예: `[{"id":"t1","text":"아침·저녁 밥 먹기","done":false,"important":true}, …]` — `important`는 선택 불리언, 없으면 `false`로 처리), `updated_at timestamptz`
  - **(v17) 날짜별 일정·할일 저장**: 관리자가 달력 상세 모달이나 `📌 일정 추가` 모달에서 저장하면 이미 행이 있는 날짜는 **`todos`·`updated_at`만 PATCH** 해서 `intro`·기분/컨디션/식욕/산책 라벨을 절대 건드리지 않습니다. 행이 없던 날짜는 먼저 PATCH가 빈 배열을 받으면 `status_date`·`intro`(빈 문자열)·라벨 4개(빈 문자열)·`todos`·`updated_at`을 담아 새 행을 INSERT 합니다. 할일을 모두 지워 저장하면 기존 행은 `todos: []`로 비워집니다.
  - **(v17) 오늘 보드 선택 규칙**: `오늘 단비는` 은 KST 오늘 행이 있으면 그것을, 없으면 **오늘 이전** 행 중 가장 최근 것을 보여 줍니다. 미래 날짜에 미리 설정한 일정은 오늘 보드·노란 띠지에 끌어오지 않습니다. 달력 상세 모달에서 오늘 날짜를 저장하거나 오늘 보드에서 체크/⭐를 바꾸면 `오늘 단비는`·노란 띠지·달력 배지가 새로고침 없이 함께 갱신됩니다.
  - 노란 띠지(`renderMarquee`)는 `todos` 중 `important === true && !done` 인 항목만 `DEAR DANBI ✦ 디어단비 ✦ {할일…}` 형식으로 보여 주며(구분 기호는 코랄 `#FF6B5E` 4각 다이아몬드 SVG), 해당 항목이 없으면 `DEAR DANBI ✦ 디어단비`만 흐릅니다.
  - `intro` 컬럼은 기존 스키마 그대로 남아 있고 화면에는 표시하지 않습니다(v7 부터). 저장할 때도 기존 값을 그대로 보존합니다.
  - `SELECT` 는 anon·authenticated 누구나(`true`), `INSERT`/`UPDATE`/`DELETE` 는 `authenticated` 이면서 JWT 이메일이 `ssongmovie.sz@gmail.com` 인 관리자만. `anon` 은 `SELECT` 권한만 가집니다.
  - `2027-01-01` 기본 시드 1건이 들어 있고, 그날 기록이 없으면 프론트에서 최신 기록을 보여 줍니다.
- **테이블 `public.dear_danbi_entries`** — `id`, `entry_date`, `title`, `body`, `mood`(스티커 키), `mood_sticker`, `photo_url`, `cutout_url`, `video_url`, `tags text[]`, `stickers text[] NOT NULL DEFAULT '{}'`, `created_at`, `updated_at`
  - `stickers`는 스티커 키 배열(예: `["09","21"]`, 최대 4개). 화면에서는 `assets/stickers/st-<키>.png` 로 렌더링하며, 경로 형식(`assets/stickers/st-04.png`)으로 저장돼 있어도 읽습니다.
  - `cutout_url`(v16)은 자동 누끼로 만든 `#86CEE7` 하늘색 배경 640×640 PNG 주소, `video_url`(v16)은 직접 올린 영상의 공개 주소입니다. 둘 다 선택 컬럼이고 기존 5편은 `NULL`.
  - 시드 5편에도 스티커 2개씩이 들어 있습니다(제목·본문·사진·태그·날짜는 그대로).
  - RLS 켜짐: `SELECT` 는 anon·authenticated 누구나(`true`), `INSERT`/`UPDATE`/`DELETE` 는 `authenticated` 이면서 JWT 이메일이 `ssongmovie.sz@gmail.com` 인 관리자만.
  - `anon` 은 `SELECT` 권한만 가집니다.
- **Storage 버킷 `dear-danbi-photos`** — Public read, 5MB 제한, `image/*` 만. 쓰기·수정·삭제는 같은 관리자만.
  - 새 사진은 `entries/<id>-<timestamp>.jpg` 로, 자동 누끼 PNG는 `cutout_<timestamp>.png` 로 올라가고 각 공개 URL이 `photo_url` · `cutout_url` 에 저장됩니다.
  - 시드 5편은 저장소 안 상대 경로(`assets/img/...`)를 그대로 씁니다.
- **Storage 버킷 `dear-danbi-videos`** (v16) — Public read, **50MB(52,428,800 B)** 제한, `video/mp4` · `video/quicktime` · `video/webm` 만. 쓰기·수정·삭제는 관리자 JWT(같은 이메일)만 — 비로그인 publishable 키 업로드는 RLS로 차단됩니다.
  - 새 영상은 `videos/<id>-<timestamp>.<mp4|mov|webm>` 로 올라가고 공개 URL이 `video_url` 에 저장됩니다.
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
