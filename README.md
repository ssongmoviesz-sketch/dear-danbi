# 디어단비 (DEAR DANBI)

하얀 말티푸 **단비**(2024.05.25생 · 사람 좋아함 · 마마보이)의 하루하루를 모으는 **다꾸 다이어리 정적 웹페이지**입니다.
누구나 링크로 들어와 구경할 수 있고, **일기 쓰기 · 수정 · 삭제는 관리자(단비 엄마)만** 할 수 있습니다.

- 라이브: https://dear-danbi.vercel.app
- 저장소: https://github.com/ssongmoviesz-sketch/dear-danbi (Public, `main` → Vercel 자동 배포)
- 외부 CDN·Google Fonts 요청 없음. 폰트·이미지·스티커 모두 `assets/` 로컬 파일.

## 파일 구조

```
dear-danbi/
├── index.html              # 페이지 전체 마크업 (표지·프로필·애착템·Attention·일기·스티커·모달·관리자 로그인 모달)
├── styles.css              # 디자인 시스템 + 반응형 (모바일 390 / 데스크톱 1280) + 관리자 버튼 스타일
├── app.js                  # Supabase 공개 조회 · 관리자 Auth · 일기 CRUD · 사진 업로드 · 스티커 반응 · 모바일 페이지 넘기기
├── README.md
└── assets/
    ├── fonts/              # Fraunces, Space Grotesk, DM Mono, Gaegu, Nanum Pen Script, Noto Sans KR (로컬 번들)
    ├── img/                # 표지·프로필·애착템(원본 포스터 + 누끼 3종)·일기 사진·종이 질감
    └── stickers/           # 단비 투명 PNG 스티커 23종 (st-01 ~ st-23)
```

## 구성

| 섹션 | 내용 |
|---|---|
| 표지 (Cover) | 하늘색 배경 + `DEAR DANBI` A 자리에 선 단비 표지 이미지, ISSUE 01 / VOL. 2027 스탬프·테이프·바코드, `+ 오늘 일기 쓰기` CTA(관리자만) |
| 01 Profile Spread | 링 바인더 스프레드 — 왼쪽 단비 폴라로이드+손글씨 메모, 오른쪽 `DANBI FACTS` 영양성분표 패러디 |
| 02 Favorite Things | 애착템 원본 포스터 + 누끼 카드 3종(기린 애착인형 / 신발 아니구 단비 장난감 / 하늘색 이빨갈이) |
| 03 Attention! | 블랙 진(zine) 스타일 공지 |
| 04 Dear Diary | 줄노트 위 찢은 종이 다꾸 일기 카드 + 태그 필터 + 스티커 시트(14종, 클릭 시 통통 튀는 반응) |
| 관리자 로그인 | 헤더의 `관리자` 버튼 → 이메일(`ssongmovie.sz@gmail.com`) + 비밀번호 → Supabase Auth 로그인, `로그아웃` |
| 일기 쓰기/수정 모달 | 날짜·제목(선택)·기분 스티커 8종·한두 줄 일기·사진 업로드(미리보기·자동 리사이즈 후 Storage 업로드)·태그 |

### 모바일(≤760px) 동작 차이

- 상단 헤더는 고정하지 않고 스크롤과 함께 사라집니다(작은 화면에서 콘텐츠 영역 확보).
- 프로필 바인더는 `1 DANBI FACTS` / `2 단비 폴라로이드` 두 페이지를 탭으로 넘겨 봅니다.
- 일기 섹션은 스티커 시트가 위, 일기 카드가 아래 순서로 쌓입니다.

## 데이터 (Supabase 무료 프로젝트 `danbi-stage-analytics` 재사용)

공개 `publishable` 키만 프론트 코드에 들어 있습니다. 비밀키·service_role 키는 없습니다.

- **테이블 `public.dear_danbi_entries`** — `id`, `entry_date`, `title`, `body`, `mood`(스티커 키), `mood_sticker`, `photo_url`, `tags text[]`, `created_at`, `updated_at`
  - RLS 켜짐: `SELECT` 는 anon·authenticated 누구나(`true`), `INSERT`/`UPDATE`/`DELETE` 는 `authenticated` 이면서 JWT 이메일이 `ssongmovie.sz@gmail.com` 인 관리자만.
  - `anon` 은 `SELECT` 권한만 가집니다.
- **Storage 버킷 `dear-danbi-photos`** — Public read, 5MB 제한, `image/*` 만. 쓰기·수정·삭제는 같은 관리자만.
  - 새 사진은 `entries/<id>-<timestamp>.jpg` 로 올라가고 `photo_url` 에 공개 URL 이 저장됩니다.
  - 시드 5편은 저장소 안 상대 경로(`assets/img/...`)를 그대로 씁니다.
- 일기 목록은 `entry_date` 내림차순, 같은 날은 `created_at` 내림차순으로 보여 줍니다.
- 사진 업로드·저장·수정·삭제가 실패하면 화면에 오류를 알려 주고, 브라우저 저장소에만 몰래 저장하지 않습니다.

## 로컬 실행

```bash
cd dear-danbi
python3 -m http.server 8000
# 브라우저에서 http://localhost:8000 열기
```

## 관리자 비밀번호

관리자 비밀번호는 코드·저장소에 들어 있지 않습니다. Supabase Auth 계정 `ssongmovie.sz@gmail.com` 의 비밀번호를
사이트 `관리자` 버튼 → 로그인 창에서 입력하면 됩니다.
