/* =====================================================================
   DEAR DANBI — 단비의 하루하루 다꾸 다이어리 (v2)
   · 화면 분리 : 홈(표지 + 오늘 단비는 + 단비 일기 달력)
                 / #howto (단비 사용법 = 프로필 스프레드 + 애착템)
                 / #diary (단비의 하루 = 다꾸 일기 목록 + 태그 필터)
   · 누구나 읽기 : Supabase public.dear_danbi_entries (공개 조회)
   · 관리자만 쓰기 : 로그인 후 일기 쓰기 · 수정 · 삭제 · 사진 업로드
     (Supabase Auth + RLS, 공개 publishable 키만 사용)
   · 일기 쓰기/수정 모달 안에서 스티커 14종을 최대 4개까지 골라 꾸미기
     (public.dear_danbi_entries.stickers text[])
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- Supabase (공개 publishable 키만 사용) ---------- */
  var SUPABASE_URL = 'https://ebjoysuktdjevqepgzlf.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_QP2SBLuFrPuJre2j0owDTA_mcW7HhZ5';
  var ADMIN_EMAIL = 'ssongmovie.sz@gmail.com';
  var AUTH_KEY = 'dear_danbi_admin_auth_v1';
  var ENTRIES_TABLE = 'dear_danbi_entries';
  var STATUS_TABLE = 'dear_danbi_status';
  var PHOTO_BUCKET = 'dear-danbi-photos';
  var VIDEO_BUCKET = 'dear-danbi-videos';
  var VIDEO_MAX_BYTES = 50 * 1024 * 1024; // 50MB = 52,428,800 B
  var VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
  var VIDEO_EXT = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
  var CUTOUT_IMG_MODULE = 'https://esm.sh/@imgly/background-removal@1.7.0';
  var CUTOUT_BG = '#86CEE7';
  var CUTOUT_SIZE = 640;
  var CUTOUT_TIMEOUT_MS = 120000;
  var STICKER_MAX = 4;
  var TODO_MAX = 5;

  /* ---------- 기본 매일 할일 4개 (v18) ----------
     dear_danbi_status 2027-01-01 실제 저장 행의 할일 4개와 같은 문구·중요 표시를 쓴다.
     저장된 할일이 없는 날(오늘 포함)에는 모두 미완료(done:false)로 기본 표시되고,
     관리자가 체크·저장하는 순간 그 날짜의 새 행으로 저장된다. */
  var DEFAULT_DAILY_TODOS = [
    { id: 't1', text: '아침·저녁 밥 먹기', important: false },
    { id: 't2', text: '실내 노즈워크 놀이', important: false },
    { id: 't3', text: '저녁 빗질 & 발 닦기', important: true },
    { id: 't4', text: '이빨닦기', important: false }
  ];

  /* ---------- 기분 스티커 8종 (모달 선택지) ---------- */
  var MOODS = [
    { key: '04', label: '아이씬나' },
    { key: '06', label: '헤헿' },
    { key: '11', label: '오잉?' },
    { key: '01', label: '쭈굴쭈굴' },
    { key: '02', label: '흐린눈' },
    { key: '05', label: '엄마!' },
    { key: '12', label: '으하핳' },
    { key: '15', label: '삐졌어' }
  ];
  var MOOD_BY_KEY = {};
  MOODS.forEach(function (m) { MOOD_BY_KEY[m.key] = m; });

  /* ---------- 스티커 14종 (일기 쓰기 모달 팔레트 + 카드 장식) ---------- */
  var STICKERS = [
    { key: '01', name: '쭈굴쭈굴' },
    { key: '02', name: '흐린눈' },
    { key: '03', name: '뭐해?' },
    { key: '04', name: '아이씬나' },
    { key: '05', name: '엄마!' },
    { key: '06', name: '헤헿' },
    { key: '07', name: '놀아줘' },
    { key: '09', name: 'DEAR DANBI' },
    { key: '11', name: '오잉?' },
    { key: '12', name: '으하핳' },
    { key: '15', name: '삐졌어' },
    { key: '19', name: '간식줘' },
    { key: '21', name: '좋아해' },
    { key: '22', name: '산책가자' }
  ];
  var STICKER_KEY_SET = {};
  STICKERS.forEach(function (s) { STICKER_KEY_SET[s.key] = true; });

  var stickerSrc = function (key) { return 'assets/stickers/st-' + key + '.png'; };

  /* ---------- 첫 5편(시드) 카드 장식 — 승인 시안과 똑같이 보이도록 ---------- */
  var SEED_DECOR = {
    's-20270101': { photoAlt: '머리에 노란 왕관을 얹고 카메라를 바라보는 단비', photoPos: '50% 4%', peek: '21', tilt: '-0.9deg', tape: 'tape-yellow' },
    's-20261225': { photoAlt: '신나게 달려오는 단비', photoPos: '50% 10%', peek: '22', tilt: '0.8deg', tape: 'tape-coral' },
    's-20261219': { photoAlt: '기린 애착인형, 장난감, 이빨갈이를 소개하는 단비 애착템 포스터', photoPos: '50% 42%', peek: '07', tilt: '-0.6deg', tape: 'tape-mint' },
    's-20261208': { photoAlt: '고개를 돌리고 시무룩한 표정을 짓는 단비', photoPos: '50% 30%', peek: '19', tilt: '0.7deg', tape: 'tape-pink' },
    's-20261120': { photoAlt: '눈을 동그랗게 뜨고 카메라를 올려다보는 단비', photoPos: '50% 30%', peek: '20', tilt: '-0.7deg', tape: 'tape-sky' }
  };

  /* ---------- state ---------- */
  var entries = [];          // Supabase 에서 불러온 일기 (화면용으로 변환)
  var entriesLoaded = false;
  var entriesError = '';
  var currentFilter = 'all';
  var photoData = null;      // 새로 고른 사진 (리사이즈된 dataURL)
  var editingId = null;      // null 이면 새 일기 쓰기
  var originalPhotoUrl = null;   // 수정 시작 시 원래 사진 주소
  var useExistingPhoto = false;  // 새 사진 없이 원래 사진 유지 여부
  var originalCutoutUrl = null;  // 수정 시작 시 원래 누끼(하늘색 배경) 주소
  var useExistingCutout = false; // 새 누끼 없이 원래 누끼 유지 여부
  var cutoutBlob = null;         // 방금 만든 하늘색 배경 누끼 PNG blob
  var cutoutDataUrl = null;      // 누끼 미리보기 dataURL
  var cutoutMode = 'original';   // 'cutout' | 'original'
  var cutoutUserChoice = null;   // null = 자동(누끼), 'cutout' | 'original' 직접 고름
  var cutoutJobId = 0;           // 진행 중인 누끼 작업 번호 (뒤늦게 끝난 작업 무시)
  var cutoutProcessing = false;
  var cutoutModulePromise = null;
  var activeCutoutPromise = null;
  var originalVideoUrl = null;   // 수정 시작 시 원래 영상 주소
  var useExistingVideo = false;  // 새 영상 없이 원래 영상 유지 여부
  var videoFile = null;          // 새로 고른 영상 파일
  var videoPreviewUrl = null;    // 영상 미리보기 objectURL
  var justCreatedId = null;
  var saving = false;
  var selectedStickers = [];     // 모달에서 고른 스티커 키 (최대 4개, 순서 = 슬롯)
  var formReturnDate = null;     // 저장 후 달력으로 돌아가 그날 상세 모달을 열 날짜
  var formCancelDay = null;      // 취소 시 다시 열 그날 상세 모달 날짜 (그날 모달에서 열었을 때만)
  var dayModalDate = null;       // 지금 열린 그날 상세 모달 날짜
  var currentView = 'home';
  var calYear = 0, calMonth = 0; // 달력에 보고 있는 달 (0-11)
  var calRendered = false;
  var calMode = 'diary';         // v19: 'diary' = 📓 일기 달력 · 'todo' = 📌 할일 달력
  var statusRows = {};           // status_date -> dear_danbi_status 행 (날짜별 일정·할일 포함)
  var statusLoaded = false;

  /* ---------- Supabase Auth (관리자 전용) ---------- */
  function loadAuthSession() {
    try {
      var raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return null;
      var s = JSON.parse(raw);
      if (s && typeof s.access_token === 'string' && s.access_token && s.user && s.user.email === ADMIN_EMAIL) return s;
    } catch (e) {}
    return null;
  }
  function saveAuthSession(session) {
    try { localStorage.setItem(AUTH_KEY, JSON.stringify(session)); } catch (e) {}
  }
  function clearAuthSession() {
    try { localStorage.removeItem(AUTH_KEY); } catch (e) {}
  }
  function authSessionToStore(data, fallbackRefresh) {
    if (!data || !data.access_token || !data.user || data.user.email !== ADMIN_EMAIL) return null;
    var expiresAt = Number(data.expires_at) || (Math.floor(Date.now() / 1000) + (Number(data.expires_in) || 3600));
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token || fallbackRefresh || '',
      expires_at: expiresAt,
      user: { email: data.user.email }
    };
  }
  async function refreshAuthSession() {
    var s = loadAuthSession();
    if (!s || !s.refresh_token) { clearAuthSession(); return null; }
    try {
      var res = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=refresh_token', {
        method: 'POST',
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: s.refresh_token })
      });
      if (!res.ok) { clearAuthSession(); return null; }
      var data = await res.json();
      var next = authSessionToStore(data, s.refresh_token);
      if (!next) { clearAuthSession(); return null; }
      saveAuthSession(next);
      return next;
    } catch (e) {
      return null;
    }
  }
  async function ensureFreshAuth() {
    var s = loadAuthSession();
    if (!s) return null;
    var now = Math.floor(Date.now() / 1000);
    var exp = Number(s.expires_at) || 0;
    if (exp && exp - now > 60) return s;
    return await refreshAuthSession();
  }
  function isAdmin() {
    var s = loadAuthSession();
    return !!(s && s.access_token && s.user && s.user.email === ADMIN_EMAIL);
  }
  async function freshAdminSession() {
    var session = await ensureFreshAuth();
    if (!session) {
      clearAuthSession();
      updateAdminUI();
      renderDiary();
      showToast('관리자 로그인이 만료됐어요. 다시 로그인해 주세요.');
      return null;
    }
    return session;
  }

  /* ---------- Supabase REST ---------- */
  function authHeaders(extra) {
    var s = loadAuthSession();
    var token = (s && s.access_token) ? s.access_token : SUPABASE_PUBLISHABLE_KEY;
    var h = { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + token };
    for (var k in (extra || {})) { if (Object.prototype.hasOwnProperty.call(extra, k)) h[k] = extra[k]; }
    return h;
  }
  function jsonHeaders(extra) { return authHeaders(Object.assign({ 'Content-Type': 'application/json' }, extra || {})); }

  function httpError(status, detail) {
    var err = new Error('HTTP ' + status + (detail ? ' ' + detail : ''));
    err.status = status;
    return err;
  }

  async function apiFetchEntries() {
    var res = await fetch(
      SUPABASE_URL + '/rest/v1/' + ENTRIES_TABLE + '?select=*&order=entry_date.desc,created_at.desc',
      { headers: authHeaders() }
    );
    if (!res.ok) throw httpError(res.status);
    var rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  }

  async function apiInsertEntry(row) {
    var res = await fetch(SUPABASE_URL + '/rest/v1/' + ENTRIES_TABLE, {
      method: 'POST',
      headers: jsonHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify([row])
    });
    if (!res.ok) throw httpError(res.status);
    var data = await res.json().catch(function () { return []; });
    return (data && data[0]) || row;
  }

  async function apiUpdateEntry(id, patch) {
    var res = await fetch(SUPABASE_URL + '/rest/v1/' + ENTRIES_TABLE + '?id=eq.' + encodeURIComponent(id), {
      method: 'PATCH',
      headers: jsonHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify(patch)
    });
    if (!res.ok) throw httpError(res.status);
    var data = await res.json().catch(function () { return []; });
    return (data && data[0]) || null;
  }

  async function apiDeleteEntry(id) {
    var res = await fetch(SUPABASE_URL + '/rest/v1/' + ENTRIES_TABLE + '?id=eq.' + encodeURIComponent(id), {
      method: 'DELETE',
      headers: jsonHeaders({ Prefer: 'return=minimal' })
    });
    if (!res.ok) throw httpError(res.status);
  }

  /* ---------- Supabase Storage (사진 업로드) ---------- */
  function dataUrlToBlob(dataUrl) {
    var parts = String(dataUrl).split(',');
    var mimeMatch = /data:([^;]+)/.exec(parts[0] || '');
    var binary = atob(parts[1] || '');
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mimeMatch ? mimeMatch[1] : 'image/jpeg' });
  }
  function photoPublicUrl(path) {
    return SUPABASE_URL + '/storage/v1/object/public/' + PHOTO_BUCKET + '/' + path;
  }
  function storagePathFromUrl(url) {
    var marker = '/storage/v1/object/public/' + PHOTO_BUCKET + '/';
    var idx = String(url || '').indexOf(marker);
    if (idx === -1) return null;
    return decodeURIComponent(String(url).slice(idx + marker.length).split('?')[0]);
  }
  async function uploadPhoto(dataUrl, baseId) {
    var blob = dataUrlToBlob(dataUrl);
    var path = 'entries/' + baseId + '-' + Date.now() + '.jpg';
    var res = await fetch(SUPABASE_URL + '/storage/v1/object/' + PHOTO_BUCKET + '/' + path, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'image/jpeg', 'cache-control': '3600', 'x-upsert': 'false' }),
      body: blob
    });
    if (!res.ok) throw httpError(res.status);
    return photoPublicUrl(path);
  }
  async function removeStoredPhoto(url) {
    var path = storagePathFromUrl(url);
    if (!path) return;
    try {
      await fetch(SUPABASE_URL + '/storage/v1/object/' + PHOTO_BUCKET + '/' + path, {
        method: 'DELETE',
        headers: authHeaders()
      });
    } catch (e) {}
  }

  /* ---------- Supabase Storage (영상 업로드 · 누끼 PNG 업로드, v16) ---------- */
  function videoPublicUrl(path) {
    return SUPABASE_URL + '/storage/v1/object/public/' + VIDEO_BUCKET + '/' + path;
  }
  function videoStoragePathFromUrl(url) {
    var marker = '/storage/v1/object/public/' + VIDEO_BUCKET + '/';
    var idx = String(url || '').indexOf(marker);
    if (idx === -1) return null;
    return decodeURIComponent(String(url).slice(idx + marker.length).split('?')[0]);
  }
  async function uploadVideo(file, baseId) {
    var type = String(file.type || '').toLowerCase() || 'video/mp4';
    var ext = VIDEO_EXT[type] || ((String(file.name || '').split('.').pop() || 'mp4').toLowerCase());
    if (ext === 'qt') ext = 'mov';
    if (['mp4', 'mov', 'webm'].indexOf(ext) === -1) ext = 'mp4';
    var path = 'videos/' + baseId + '-' + Date.now() + '.' + ext;
    var res = await fetch(SUPABASE_URL + '/storage/v1/object/' + VIDEO_BUCKET + '/' + path, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': type, 'cache-control': '3600', 'x-upsert': 'false' }),
      body: file
    });
    if (!res.ok) throw httpError(res.status);
    return videoPublicUrl(path);
  }
  async function removeStoredVideo(url) {
    var path = videoStoragePathFromUrl(url);
    if (!path) return;
    try {
      await fetch(SUPABASE_URL + '/storage/v1/object/' + VIDEO_BUCKET + '/' + path, {
        method: 'DELETE',
        headers: authHeaders()
      });
    } catch (e) {}
  }
  async function uploadCutout(blob) {
    var path = 'cutout_' + Date.now() + '.png';
    var res = await fetch(SUPABASE_URL + '/storage/v1/object/' + PHOTO_BUCKET + '/' + path, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'image/png', 'cache-control': '3600', 'x-upsert': 'false' }),
      body: blob
    });
    if (!res.ok) throw httpError(res.status);
    return photoPublicUrl(path);
  }
  function removeStoredCutout(url) { return removeStoredPhoto(url); }

  /* ---------- helpers ---------- */
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function parseDate(str) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str || '');
    if (!m) return new Date();
    return new Date(+m[1], +m[2] - 1, +m[3]);
  }
  function formatDate(str) {
    var d = parseDate(str);
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }
  function weekdayOf(str) {
    var names = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    return names[parseDate(str).getDay()];
  }
  /* 한국 시간(KST, UTC+9) 기준 오늘 날짜 — 서버·기기 시간대와 상관없이 항상 한국 날짜 */
  function kstNow() {
    return new Date(Date.now() + 9 * 3600 * 1000);
  }
  function kstTodayStr() {
    var d = kstNow();
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }
  function todayStr() {
    return kstTodayStr();
  }
  var WEEK_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
  function dateBadgeText(dateStr) {
    return formatDate(dateStr) + ' (' + WEEK_SHORT[parseDate(dateStr).getDay()] + ')';
  }
  function hashStr(s) {
    var h = 5381;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) h = ((h * 33) + s.charCodeAt(i)) >>> 0;
    return h;
  }
  function normMoodKey(raw) {
    var key = String(raw == null ? '' : raw);
    if (MOOD_BY_KEY[key]) return key;
    for (var i = 0; i < MOODS.length; i++) { if (MOODS[i].label === key) return MOODS[i].key; }
    return '06';
  }
  /* stickers text[] → ['04','21'] (키 형식·경로 형식 모두 허용, 최대 4개) */
  function normalizeStickers(raw) {
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function (item) {
      var s = String(item == null ? '' : item).trim();
      if (!s) return;
      var m = /st-(\d{1,2})/i.exec(s) || /^(\d{1,2})$/.exec(s);
      var key = m ? pad2(Number(m[1])) : null;
      if (!key || !STICKER_KEY_SET[key]) return;
      if (out.indexOf(key) === -1 && out.length < STICKER_MAX) out.push(key);
    });
    return out;
  }
  function rowToEntry(r) {
    var moodKey = normMoodKey(r.mood);
    var decor = SEED_DECOR[r.id] || {};
    var h = hashStr(r.id || r.entry_date || '');
    var tapeList = ['tape-yellow', 'tape-coral', 'tape-mint', 'tape-pink', 'tape-sky'];
    var photo = r.photo_url || null;
    var cutout = r.cutout_url || null;
    var video = r.video_url || null;
    return {
      id: r.id,
      date: r.entry_date,
      title: r.title || '',
      text: r.body || '',
      mood: moodKey,
      tags: Array.isArray(r.tags) ? r.tags : [],
      stickers: normalizeStickers(r.stickers),
      photo: photo,
      cutout: cutout,
      video: video,
      thumb: cutout || photo || null,
      photoAlt: decor.photoAlt || (r.title ? r.title + ' — 단비 사진' : '단비 사진'),
      photoPos: decor.photoPos || '50% 50%',
      photoIsSticker: !photo,
      peek: decor.peek || moodKey,
      tilt: decor.tilt || (((h % 17) - 8) / 10).toFixed(1) + 'deg',
      tape: decor.tape || tapeList[h % tapeList.length],
      isNew: r.id === justCreatedId
    };
  }
  function shortTitle(entry) {
    var t = String(entry && entry.title || '').replace(/\s+/g, ' ').trim();
    if (t) return t;
    return String(entry && entry.text || '').replace(/\s+/g, ' ').trim().slice(0, 14) || '단비 일기';
  }

  /* ---------- diary card render ---------- */
  var diaryList = document.getElementById('diaryList');
  var diaryCount = document.getElementById('diaryCount');

  function cardStickersHTML(entry) {
    var list = (entry.stickers || []).slice(0, STICKER_MAX);
    if (!list.length) return '';
    return '<span class="card-stickers" aria-hidden="true">' + list.map(function (key, i) {
      return '<img class="card-sticker slot-' + (i + 1) + '" src="' + stickerSrc(key) + '" alt="" loading="lazy">';
    }).join('') + '</span>';
  }

  function cardHTML(entry) {
    var mood = MOOD_BY_KEY[entry.mood] || MOOD_BY_KEY['06'];
    var tags = (entry.tags || []).map(function (t) { return '<li>#' + esc(t) + '</li>'; }).join('');
    var isStickerPhoto = entry.photoIsSticker;
    var photoSrc = entry.photo || stickerSrc(mood.key);
    var peekSrc = stickerSrc(entry.peek || mood.key);
    var hasVideo = !!entry.video;
    var hasPhoto = !!entry.photo;
    var figureClass = 'diary-photo' + (hasVideo ? ' has-video' : '') + (hasVideo && !hasPhoto ? ' is-video-only' : (isStickerPhoto ? ' is-sticker' : ''));
    var photoAlt = entry.photoAlt || (entry.title + ' — 단비 사진');
    var figureInner = '';
    if (hasVideo && !hasPhoto) {
      figureInner = '<video class="diary-video" controls playsinline preload="metadata" src="' + esc(entry.video) + '"></video>';
    } else if (hasVideo && hasPhoto) {
      figureInner =
        '<img src="' + esc(photoSrc) + '" alt="' + esc(photoAlt) + '" loading="lazy" style="--pos:' + esc(entry.photoPos || '50% 50%') + '">' +
        '<video class="diary-video" controls playsinline preload="metadata" poster="' + esc(entry.photo) + '" src="' + esc(entry.video) + '"></video>' +
        '<img class="photo-peek" src="' + peekSrc + '" alt="" aria-hidden="true">';
    } else {
      figureInner =
        '<img src="' + esc(photoSrc) + '" alt="' + esc(photoAlt) + '" loading="lazy" style="--pos:' + esc(entry.photoPos || '50% 50%') + '">' +
        '<img class="photo-peek" src="' + peekSrc + '" alt="" aria-hidden="true">';
    }
    var newBadge = entry.isNew ? '<span class="card-new">NEW</span>' : '';
    var adminBtns = isAdmin()
      ? '<button class="diary-edit" type="button" aria-label="' + esc(entry.title) + ' 일기 수정" title="일기 수정" data-edit="' + esc(entry.id) + '">✎</button>' +
        '<button class="diary-del" type="button" aria-label="' + esc(entry.title) + ' 일기 삭제" title="일기 삭제" data-del="' + esc(entry.id) + '">×</button>'
      : '';
    return '' +
      '<article class="diary-card" data-id="' + esc(entry.id) + '" data-tags="' + esc((entry.tags || []).join(',')) + '" style="--tilt:' + esc(entry.tilt || '0deg') + '">' +
        newBadge +
        '<div class="diary-paper">' +
          '<span class="tape ' + esc(entry.tape || 'tape-sky') + '" aria-hidden="true"></span>' +
          '<div class="diary-top">' +
            '<div class="diary-date">' + formatDate(entry.date) + '<small>' + weekdayOf(entry.date) + '</small></div>' +
            '<div class="diary-mood"><img src="' + stickerSrc(mood.key) + '" alt="" aria-hidden="true"><span>' + esc(mood.label) + '</span></div>' +
          '</div>' +
          '<figure class="' + figureClass + '">' +
            figureInner +
          '</figure>' +
          '<h3 class="diary-title">' + esc(entry.title) + '</h3>' +
          '<p class="diary-text">' + esc(entry.text) + '</p>' +
          '<ul class="diary-tags">' + tags + '</ul>' +
          '<svg class="doodle card-doodle cd-star" aria-hidden="true"><use href="#i-star"/></svg>' +
          '<svg class="doodle card-doodle cd-heart" aria-hidden="true"><use href="#i-heart"/></svg>' +
        '</div>' +
        cardStickersHTML(entry) +
        adminBtns +
      '</article>';
  }

  function renderDiary() {
    if (!entriesLoaded) {
      if (entriesError) {
        diaryList.innerHTML = '<div class="diary-empty">일기를 불러오지 못했어요.<small>인터넷 연결을 확인하고 다시 시도해 주세요.</small><button class="btn btn-line btn-sm diary-retry" type="button" data-retry>다시 불러오기</button></div>';
      } else {
        diaryList.innerHTML = '<div class="diary-empty">단비 일기를 불러오는 중...<small>잠시만 기다려 주세요.</small></div>';
      }
      diaryCount.textContent = '';
      return;
    }
    var shown = entries.filter(function (e) {
      if (currentFilter === 'all') return true;
      return (e.tags || []).indexOf(currentFilter) !== -1;
    });
    if (!shown.length) {
      if (!entries.length) {
        diaryList.innerHTML = '<div class="diary-empty">아직 단비 일기가 없어요.<br>단비와의 오늘을 첫 일기로 남겨 볼까요?<small>' +
          (isAdmin() ? '+ 오늘 일기 쓰기 버튼을 눌러 첫 일기를 써 보세요.' : '곧 단비의 첫 일기가 올라올 거예요.') +
          '</small></div>';
      } else {
        diaryList.innerHTML = '<div class="diary-empty">아직 이 태그의 일기가 없어요.<br>단비와의 오늘을 첫 일기로 남겨 볼까요?<small>' +
          (isAdmin() ? '다른 태그를 골라 보거나, + 오늘 일기 쓰기 버튼을 눌러 주세요.' : '다른 태그를 골라 보세요.') +
          '</small></div>';
      }
    } else {
      diaryList.innerHTML = shown.map(cardHTML).join('');
    }
    diaryCount.textContent = (currentFilter === 'all' ? shown.length : shown.length + ' / ' + entries.length) + ' ENTRIES';
  }

  async function reloadEntries() {
    try {
      var rows = await apiFetchEntries();
      entries = rows.map(rowToEntry);
      entriesLoaded = true;
      entriesError = '';
      renderDiary();
      renderCalendar();
      renderTodayProfile();
      if (dayModalDate && !dayModal.hidden) renderDayModal();
      return true;
    } catch (e) {
      if (!entriesLoaded) {
        entriesError = '일기를 불러오지 못했어요.';
        renderDiary();
        renderCalendar();
        renderTodayProfile();
      } else {
        showToast('일기를 새로 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
      return false;
    }
  }

  /* ---------- calendar (홈: 단비 일기 달력 ↔ 단비 할일 달력) ---------- */
  var calGrid = document.getElementById('calGrid');
  var calMonthEl = document.getElementById('calMonth');
  var calPrev = document.getElementById('calPrev');
  var calNext = document.getElementById('calNext');
  var calSchedAddBtn = document.getElementById('calSchedAddBtn');
  var calDiaryAddBtn = document.getElementById('calDiaryAddBtn');
  var calTitleEl = document.getElementById('calTitle');
  var calSubEl = document.getElementById('calSub');
  var calFootEl = document.getElementById('calFoot');
  var calSwitchBtns = Array.prototype.slice.call(document.querySelectorAll('.cal-switch-btn'));

  /* ---------- v19: 달력 모드 전환 (📓 일기 달력 ↔ 📌 할일 달력) ---------- */
  var CAL_MODE_COPY = {
    diary: {
      title: '단비 일기 <span class="hl">달력</span>',
      sub: '매일 쓴 단비의 일기를 달력 한 칸에 <b>사진과 제목만</b> 작게 담았어요. 날짜를 콕 누르면 그날의 다꾸 일기가 펼쳐져요.',
      foot: '‹ › 로 달을 넘기고, 날짜를 누르면 그날의 일기가 열려요 · 매일 쓰기 OK'
    },
    todo: {
      title: '단비 할일 <span class="hl">달력</span>',
      sub: '미리 적어 둔 <b>할일과 일정</b>을 달력 한 칸에 담았어요. 노란 배지는 <b>남은/전체</b>, ⭐는 중요한 할일이에요. <b>⭐ 중요 할일</b>은 칸 맨 위에 먼저 보여요. 날짜를 콕 누르면 그날의 할일이 열려요.',
      foot: '‹ › 로 달을 넘기고, 날짜를 누르면 그날의 할일이 열려요 · 배지 = 남은/전체 · ⭐ 중요 할일 먼저'
    }
  };

  /* 달력 상단 단축 버튼은 지금 모드의 것만 보여 준다 (관리자 전용)
     - 📓 일기 달력: + 일기 쓰기
     - 📌 할일 달력: 📌 일정 추가 */
  function syncCalModeUI() {
    var admin = isAdmin();
    if (calSchedAddBtn) calSchedAddBtn.hidden = !(admin && calMode === 'todo');
    if (calDiaryAddBtn) calDiaryAddBtn.hidden = !(admin && calMode === 'diary');
  }

  /* 모드 전환은 네트워크 요청 없이 즉시 (같은 달 · 같은 선택 날짜 유지) */
  function setCalendarMode(mode) {
    var next = mode === 'todo' ? 'todo' : 'diary';
    if (calMode === next && calGrid && calGrid.getAttribute('data-cal-mode') === next) return;
    calMode = next;
    calSwitchBtns.forEach(function (b) {
      var on = b.getAttribute('data-cal-mode') === next;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (calTitleEl) calTitleEl.innerHTML = CAL_MODE_COPY[next].title;
    if (calSubEl) calSubEl.innerHTML = CAL_MODE_COPY[next].sub;
    if (calFootEl) calFootEl.textContent = CAL_MODE_COPY[next].foot;
    renderCalendar();
  }
  calSwitchBtns.forEach(function (b) {
    b.addEventListener('click', function () { setCalendarMode(b.getAttribute('data-cal-mode')); });
  });

  function entriesByDate() {
    var map = {};
    entries.forEach(function (e) {
      var d = String(e.date || '');
      if (!map[d]) map[d] = [];
      map[d].push(e);
    });
    return map;
  }
  function todosByDate() {
    var map = {};
    Object.keys(statusRows).forEach(function (d) {
      var list = normalizeTodos(statusRows[d] && statusRows[d].todos);
      if (list.length) map[d] = list;
    });
    return map;
  }
  function calSchedBadgeHTML(todos) {
    var remaining = todos.filter(function (t) { return !t.done; }).length;
    var hasImp = todos.some(function (t) { return t.important && !t.done; });
    return '<span class="cal-sched">' +
      '<span class="cal-sched-pill' + (remaining ? '' : ' is-all-done') + '">' +
        '<span class="cal-sched-word">할일</span><b>' + remaining + '/' + todos.length + '</b>' +
      '</span>' +
      (hasImp ? '<span class="cal-sched-star" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#i-star"/></svg></span>' : '') +
    '</span>';
  }
  /* v20) 할일 달력 칸 미리보기 — ⭐ 중요 항목(important)이 언제나 맨 앞에
     우선순위
      ① 아직 안 한 important (최대 2줄까지 모두, 더 있으면 +N 칩)
      ② 완료한 important (✓ + 연한 취소선, 최대 2줄, 더 있으면 +N 칩)
      ③ important 항목이 하나도 없을 때만: 아직 안 한 첫 할일 → 없으면 첫 할일
     반환: { tone: 'important' | 'important-done' | 'normal', lines: [{ text, state }], more: N } */
  var CAL_TODO_MAX_LINES = 2;
  function calTodoPreview(todos) {
    var list = todos || [];
    var impOpen = list.filter(function (t) { return t.important && !t.done; });
    if (impOpen.length) {
      return {
        tone: 'important',
        lines: impOpen.slice(0, CAL_TODO_MAX_LINES).map(function (t) { return { text: t.text, state: 'important' }; }),
        more: Math.max(0, impOpen.length - CAL_TODO_MAX_LINES)
      };
    }
    var impDone = list.filter(function (t) { return t.important && t.done; });
    if (impDone.length) {
      return {
        tone: 'important-done',
        lines: impDone.slice(0, CAL_TODO_MAX_LINES).map(function (t) { return { text: t.text, state: 'important-done' }; }),
        more: Math.max(0, impDone.length - CAL_TODO_MAX_LINES)
      };
    }
    var open = list.filter(function (t) { return !t.done; });
    var pick = open.length ? open[0] : list[0];
    return pick
      ? { tone: 'normal', lines: [{ text: pick.text, state: pick.done ? 'done' : 'normal' }], more: 0 }
      : { tone: 'normal', lines: [], more: 0 };
  }
  /* 화면 읽기용 한 줄 요약 (⭐ / ✓ 표시 포함) */
  function calTodoPreviewText(pv) {
    return pv.lines.map(function (ln) {
      return (ln.state === 'important' ? '⭐ ' : ln.state === 'important-done' ? '✓ ' : '') + ln.text;
    }).join(', ');
  }
  function calTodoPreviewHTML(pv) {
    if (!pv || !pv.lines.length) return '';
    var starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>';
    var out = '<span class="cal-todo-list is-' + pv.tone + '">';
    pv.lines.forEach(function (ln) {
      out += '<span class="cal-todo-line is-' + ln.state + '">' +
        (ln.state === 'important' ? '<span class="cal-todo-star" aria-hidden="true">' + starSvg + '</span>' : '') +
        (ln.state === 'important-done' ? '<span class="cal-todo-check" aria-hidden="true">✓</span>' : '') +
        '<span class="cal-todo-txt">' + esc(ln.text) + '</span>' +
      '</span>';
    });
    if (pv.more > 0) out += '<span class="cal-todo-more" aria-hidden="true">+' + pv.more + '</span>';
    out += '</span>';
    return out;
  }
  function renderCalendar() {
    if (!calGrid) return;
    calRendered = true;
    var isTodo = calMode === 'todo';
    calGrid.setAttribute('data-cal-mode', calMode);
    calGrid.classList.toggle('is-todo-mode', isTodo);
    calGrid.classList.toggle('is-diary-mode', !isTodo);
    var map = entriesByDate();
    var schedMap = todosByDate();
    var y = calYear, m = calMonth;
    calMonthEl.textContent = y + '.' + pad2(m + 1);
    var first = new Date(y, m, 1);
    var daysInMonth = new Date(y, m + 1, 0).getDate();
    var startDow = first.getDay();

    var today = kstTodayStr();
    var html = '';
    for (var i = 0; i < startDow; i++) html += '<span class="cal-cell is-blank" aria-hidden="true"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var dateStr = y + '-' + pad2(m + 1) + '-' + pad2(d);
      var list = map[dateStr] || [];
      var todos = schedMap[dateStr] || [];
      var remaining = todos.filter(function (t) { return !t.done; }).length;
      var hasImp = todos.some(function (t) { return t.important && !t.done; });
      var dow = (startDow + d - 1) % 7;
      /* v19: 모드별로 한 종류만 그린다 — 일기 달력은 일기만, 할일 달력은 저장된 할일만 */
      var showDiary = !isTodo && list.length > 0;
      var showTodo = isTodo && todos.length > 0;
      var pv = showTodo ? calTodoPreview(todos) : null;
      var cls = 'cal-cell' + (showDiary ? ' has-entry' : '') + (showTodo ? ' has-todo' : '') + (dateStr === today ? ' is-today' : '') + (dow === 0 ? ' is-sun' : '') + (dow === 6 ? ' is-sat' : '');
      var aria = formatDate(dateStr) + ' ' + weekdayOf(dateStr) + ' — ';
      if (isTodo) {
        if (todos.length) {
          aria += '할일 ' + todos.length + '개' + (remaining ? ' 중 ' + remaining + '개 남음' : ' 모두 완료') +
            ' · ' + calTodoPreviewText(pv) + (todos.length > pv.lines.length ? ' 외 ' + (todos.length - pv.lines.length) + '개' : '') +
            (hasImp ? ' · 중요한 할일 있음' : '');
        } else {
          aria += '할일 없음';
        }
      } else {
        aria += list.length ? shortTitle(list[0]) + (list.length > 1 ? ' 외 ' + (list.length - 1) + '편' : '') : '일기 없음';
      }
      html += '<button class="' + cls + '" type="button" data-date="' + dateStr + '" aria-label="' + esc(aria) + '">';
      html += '<span class="cal-num">' + d + '</span>';
      if (showDiary) {
        var main = list[0];
        var thSrc = main.cutout || main.photo || null;
        var hasVideo = !!main.video;
        var thumbHTML;
        if (thSrc) {
          thumbHTML = '<span class="cal-thumb' + (main.cutout ? ' is-cutout' : '') + '">' +
            '<img src="' + esc(thSrc) + '" alt="" loading="lazy">' +
            (hasVideo ? '<span class="cal-play" aria-hidden="true">▶</span>' : '') +
          '</span>';
        } else if (hasVideo) {
          thumbHTML = '<span class="cal-thumb is-video" aria-hidden="true"><span class="cal-video-ico">▶</span></span>';
        } else {
          thumbHTML = '<span class="cal-thumb is-sticker"><img src="' + stickerSrc(main.mood) + '" alt="" loading="lazy"></span>';
        }
        html += '<span class="cal-entry">' + thumbHTML +
                  '<span class="cal-ttl">' + esc(shortTitle(main)) + '</span>' +
                '</span>';
        if (list.length > 1) html += '<span class="cal-more">+' + (list.length - 1) + '</span>';
      }
      if (showTodo) {
        html += calSchedBadgeHTML(todos);
        html += calTodoPreviewHTML(pv);
      }
      html += '</button>';
    }
    calGrid.innerHTML = html;
    syncCalModeUI();
  }

  /* 날짜 칸 탭 — 지금 모드에 따라 다른 곳으로 (v19) */
  function handleCalCellTap(date) {
    var list = entries.filter(function (x) { return x.date === date; });
    var todos = normalizeTodos(statusRows[date] && statusRows[date].todos);
    var admin = isAdmin();
    if (calMode === 'todo') {
      /* 할일 달력: 관리자는 할일 편집기, 로그아웃은 저장된 할일이 있을 때만 읽기 전용 */
      if (admin || todos.length) { openDayModal(date, 'todo'); return; }
      showToast('이 날의 일정이 아직 없어요');
      return;
    }
    /* 일기 달력: 일기가 있으면 일기 카드, 관리자는 빈 날짜에 바로 일기 쓰기 */
    if (list.length) { openDayModal(date, 'diary'); return; }
    if (admin) { openModal(null, date); return; }
    showToast('이 날의 일기가 아직 없어요');
  }

  function jumpCalendarToDate(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || '');
    if (!m) return;
    calYear = +m[1];
    calMonth = +m[2] - 1;
    renderCalendar();
  }
  function stepMonth(delta) {
    var t = calYear * 12 + calMonth + delta;
    calYear = Math.floor(t / 12);
    calMonth = ((t % 12) + 12) % 12;
    renderCalendar();
  }

  if (calPrev) calPrev.addEventListener('click', function () { stepMonth(-1); });
  if (calNext) calNext.addEventListener('click', function () { stepMonth(1); });
  if (calGrid) calGrid.addEventListener('click', function (ev) {
    var cell = ev.target.closest('.cal-cell');
    if (!cell || cell.classList.contains('is-blank')) return;
    handleCalCellTap(cell.getAttribute('data-date'));
  });

  /* ---------- today board (홈: 오늘 단비는 — 단비 프로필 · 할일 · 상태) ---------- */
  var STATUS_FIELDS = [
    { key: 'mood_label', slug: 'mood', label: '기분', emoji: '🥰' },
    { key: 'condition_label', slug: 'condition', label: '컨디션', emoji: '✨' },
    { key: 'appetite_label', slug: 'appetite', label: '식욕', emoji: '🍚' },
    { key: 'walk_label', slug: 'walk', label: '산책', emoji: '🐾' }
  ];

  /* ---------- 단비 프로필 (생년월일 2024.5.25 · 만 나이 자동 계산 · 최신 일기 사진 연동) ---------- */
  var DANBI_BIRTH = { year: 2024, month: 5, day: 25 };
  var TODAY_FALLBACK_PHOTO = 'assets/stickers/st-09.png';
  var TODAY_FALLBACK_ALT = '‘DEAR DANBI’ 글자와 함께 카메라를 빤히 바라보는 하얀 말티푸 단비 얼굴 누끼';

  var todayDateText = document.getElementById('todayDateText');
  var todayLatestPhoto = document.getElementById('todayLatestPhoto');
  var todayProfileAge = document.getElementById('todayProfileAge');
  var todayBodyEl = document.getElementById('todayBody');
  var todayEditBtn = document.getElementById('todayEditBtn');
  var todayModal = document.getElementById('todayModal');
  var todayForm = document.getElementById('todayForm');
  var todayFormDate = document.getElementById('todayFormDate');
  var todayFormError = document.getElementById('todayFormError');
  var tMood = document.getElementById('tMood');
  var tCondition = document.getElementById('tCondition');
  var tAppetite = document.getElementById('tAppetite');
  var tWalk = document.getElementById('tWalk');
  var tTodoEditor = document.getElementById('tTodoEditor');
  var tTodoAdd = document.getElementById('tTodoAdd');
  var marqueeTrack = document.getElementById('marqueeTrack');
  var marqueeKey = null;        // 지금 띠지에 올라간 내용 키 (같으면 애니메이션을 다시 시작하지 않음)
  var marqueeResizeTimer = null;

  var todayRow = null;          // 지금 보여 주는 오늘(또는 최근) 기록 행
  var todayLoaded = false;
  var todayError = false;
  var todaySaving = false;
  var editTodos = [];           // 모달에서 편집 중인 할일 목록
  var todayEditReturnFocus = null;

  function normalizeTodos(raw) {
    var list = [];
    if (!Array.isArray(raw)) return list;
    raw.forEach(function (t, i) {
      if (typeof t === 'string') {
        var s = t.trim();
        if (s) list.push({ id: 't' + (i + 1), text: s.slice(0, 60), done: false, important: false });
        return;
      }
      if (!t || typeof t !== 'object') return;
      var text = String(t.text != null ? t.text : (t.label != null ? t.label : '')).replace(/\s+/g, ' ').trim();
      if (!text) return;
      // important: optional boolean (기존 데이터에 없으면 false)
      list.push({ id: String(t.id || ('t' + (i + 1))), text: text.slice(0, 60), done: !!t.done, important: !!t.important });
    });
    return list.slice(0, 8);
  }

  /* 기본 매일 할일 4개 복사본 — 항상 모두 미완료(done:false), important 표시는 그대로 */
  function defaultDailyTodos() {
    return DEFAULT_DAILY_TODOS.map(function (t) {
      return { id: t.id, text: t.text, done: false, important: !!t.important };
    });
  }

  /* 오늘(KST) 보드인 ‘오늘 단비는’에 보여 줄 할일 (v18)
     - 오늘 행에 저장된 할일이 있으면 그것을 그대로 (사용자가 더한 일정 포함)
     - 오늘 행이 없거나 할일이 비어 있으면 기본 매일 할일 4개(모두 미완료) */
  function todayDisplayTodos() {
    var today = kstTodayStr();
    var saved = normalizeTodos(statusRows[today] && statusRows[today].todos);
    if (saved.length) return saved;
    return defaultDailyTodos();
  }

  /* ---------- 노란 띠지 (표지 아래) — 오늘 꼭 해야 되는 일 게시 ----------
     형식: DEAR DANBI ✦ 디어단비 ✦ {important && !done 인 할일들...}
     구분 기호는 원래 디어단비 띠지의 코랄(#FF6B5E) 4각 다이아몬드를 인라인 SVG로 그려
     기기별 이모지 글꼴 차이 없이 어느 화면에서나 같은 모양으로 보이게 함.
     두 겹(group 2개)으로 붙여 translateX(-50%) 무한 루프 → 끊김·툄 없음 */
  function marqueeTokens() {
    /* ‘오늘 단비는’에 지금 보이는 활성 할일(저장된 오늘 할일, 없으면 기본 4개)에서 고른다 */
    var todos = todayLoaded ? todayDisplayTodos() : normalizeTodos(todayRow && todayRow.todos);
    var important = todos.filter(function (t) { return t.important && !t.done; })
      .map(function (t) { return t.text; });
    return ['DEAR DANBI', '디어단비'].concat(important);
  }

  var MARQUEE_SPARKLE_SVG = '<svg viewBox="0 0 24 24" focusable="false"><path d="M12 0C12.6 6.6 17.4 11.4 24 12C17.4 12.6 12.6 17.4 12 24C11.4 17.4 6.6 12.6 0 12C6.6 11.4 11.4 6.6 12 0Z"/></svg>';

  function marqueeSequenceHTML(tokens) {
    var sep = '<span class="mq-sep" aria-hidden="true">' + MARQUEE_SPARKLE_SVG + '</span>';
    return tokens.map(function (text, i) {
      var cls = 'mq-item' + (i === 0 ? ' is-brand' : (i === 1 ? ' is-ko' : ' is-todo'));
      return '<span class="' + cls + '">' + esc(text) + '</span>' + sep;
    }).join('');
  }

  function renderMarquee(force) {
    if (!marqueeTrack) return;
    var tokens = marqueeTokens();
    var key = tokens.join('\u0001');
    if (!force && key === marqueeKey) return;
    marqueeKey = key;
    var one = marqueeSequenceHTML(tokens);
    // 한 묶음의 실제 너비를 재서, 화면보다 넓어질 때까지 반복 → 어느 화면에서도 빈 구간 없음
    marqueeTrack.innerHTML = '<span class="mq-group">' + one + '</span>';
    var unitW = marqueeTrack.firstChild ? marqueeTrack.firstChild.getBoundingClientRect().width : 0;
    if (!(unitW > 0)) unitW = 360;
    var vw = Math.max(window.innerWidth || 390, 320);
    var repeats = Math.max(1, Math.ceil((vw * 1.35) / unitW));
    var group = new Array(repeats + 1).join(one);
    marqueeTrack.innerHTML =
      '<span class="mq-group">' + group + '</span>' +
      '<span class="mq-group" aria-hidden="true">' + group + '</span>';
    // 일정한 속도(약 58px/s)로 흐르도록 묶음 너비에 따라 시간 계산
    marqueeTrack.style.animationDuration = Math.max(16, Math.round((unitW * repeats) / 58)) + 's';
  }

  window.addEventListener('resize', function () {
    if (!marqueeTrack) return;
    window.clearTimeout(marqueeResizeTimer);
    marqueeResizeTimer = window.setTimeout(function () { renderMarquee(true); }, 180);
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { renderMarquee(true); });
  }

  /* 단비 만 나이 (한국 시간 오늘 기준 · 생일 2024.5.25 → 2027.01.01 에는 "2세") */
  function danbiAgeText() {
    var s = kstTodayStr();
    var y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)), d = Number(s.slice(8, 10));
    var age = y - DANBI_BIRTH.year;
    if (m < DANBI_BIRTH.month || (m === DANBI_BIRTH.month && d < DANBI_BIRTH.day)) age -= 1;
    return (age > 0 ? age : 0) + '세';
  }

  /* 오늘 단비는 상단 프로필 — 왼쪽 사진을 일기 목록(entry_date DESC, created_at DESC)의
     최신 사진 있는 일기로 자동 연동. 사진 있는 일기가 없으면 st-09 누끼로 대체. */
  function renderTodayProfile() {
    if (todayProfileAge) todayProfileAge.textContent = danbiAgeText();
    if (!todayLatestPhoto) return;
    var latest = null;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i] && (entries[i].cutout || entries[i].photo)) { latest = entries[i]; break; }
    }
    var usingCutout = !!(latest && latest.cutout);
    var src = latest ? (usingCutout ? latest.cutout : latest.photo) : TODAY_FALLBACK_PHOTO;
    var fig = todayLatestPhoto.parentNode;
    if (fig && fig.classList) {
      fig.classList.toggle('is-sticker', !latest);
      fig.classList.toggle('is-cutout', usingCutout);
    }
    if (todayLatestPhoto.getAttribute('src') !== src) todayLatestPhoto.setAttribute('src', src);
    todayLatestPhoto.setAttribute('alt', latest ? (usingCutout ? '하늘색 배경으로 누끼 딴 단비 최근 일기 사진' : (latest.photoAlt || '단비 최근 일기 사진')) : TODAY_FALLBACK_ALT);
    todayLatestPhoto.setAttribute('width', latest ? '700' : '360');
    todayLatestPhoto.setAttribute('height', latest ? '875' : '360');
  }

  async function apiFetchAllStatus() {
    var res = await fetch(
      SUPABASE_URL + '/rest/v1/' + STATUS_TABLE + '?select=*&order=status_date.asc',
      { headers: authHeaders() }
    );
    if (!res.ok) throw httpError(res.status);
    var rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  }

  function setStatusRow(row) {
    if (!row || !row.status_date) return;
    var prev = statusRows[row.status_date] || {};
    statusRows[row.status_date] = Object.assign({}, prev, row);
  }

  /* 오늘 보드에 보여 줄 행: 오늘(KST) 행이 있으면 그것, 없으면 오늘 이전의 가장 최근 행.
     미래 날짜에 미리 설정한 일정은 오늘 보드로 끌어오지 않는다. */
  function pickTodayRow() {
    var today = kstTodayStr();
    if (statusRows[today]) return statusRows[today];
    var latest = null;
    Object.keys(statusRows).forEach(function (d) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > today) return;
      if (!latest || d > latest) latest = d;
    });
    return latest ? statusRows[latest] : null;
  }

  async function apiSaveStatus(payload) {
    var res = await fetch(SUPABASE_URL + '/rest/v1/' + STATUS_TABLE + '?status_date=eq.' + encodeURIComponent(payload.status_date), {
      method: 'PATCH',
      headers: jsonHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw httpError(res.status);
    var data = await res.json().catch(function () { return []; });
    if (Array.isArray(data) && data.length) return data[0];
    // 오늘 날짜 행이 아직 없으면 새로 INSERT
    var ins = await fetch(SUPABASE_URL + '/rest/v1/' + STATUS_TABLE, {
      method: 'POST',
      headers: jsonHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify([payload])
    });
    if (!ins.ok) throw httpError(ins.status);
    var idata = await ins.json().catch(function () { return []; });
    return (idata && idata[0]) || payload;
  }

  /* 날짜별 일정·할일 저장 (v17) — 기존 행이 있으면 todos·updated_at만 PATCH해서
     intro·기분/컨디션/식욕/산책 라벨을 절대 건드리지 않는다. 행이 없을 때만 기본값으로 새로 INSERT. */
  async function apiSaveDateTodos(date, todos) {
    var nowIso = new Date().toISOString();
    var res = await fetch(SUPABASE_URL + '/rest/v1/' + STATUS_TABLE + '?status_date=eq.' + encodeURIComponent(date), {
      method: 'PATCH',
      headers: jsonHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify({ todos: todos, updated_at: nowIso })
    });
    if (!res.ok) throw httpError(res.status);
    var data = await res.json().catch(function () { return []; });
    if (Array.isArray(data) && data.length) return data[0];
    var payload = {
      status_date: date,
      intro: '',
      mood_label: '',
      condition_label: '',
      appetite_label: '',
      walk_label: '',
      todos: todos,
      updated_at: nowIso
    };
    var ins = await fetch(SUPABASE_URL + '/rest/v1/' + STATUS_TABLE, {
      method: 'POST',
      headers: jsonHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify([payload])
    });
    if (!ins.ok) throw httpError(ins.status);
    var idata = await ins.json().catch(function () { return []; });
    return (idata && idata[0]) || payload;
  }

  /* 오늘 상태 라벨(기분·컨디션·식욕·산책)의 출처 (v18)
     - 오늘 행에 라벨이 하나라도 있으면 오늘 행
     - 오늘 행이 없거나 라벨이 비어 있으면 오늘 이전 행 중 라벨이 있는 가장 최근 행을 빌려오고
       화면에 ‘최근 기록 YYYY.MM.DD’ 로 어느 날 기록인지 밝힌다 */
  function todayLabelsState() {
    var today = kstTodayStr();
    var own = statusRows[today];
    var hasLabel = function (r) {
      return !!r && STATUS_FIELDS.some(function (f) { return String(r[f.key] || '').trim(); });
    };
    if (hasLabel(own)) return { row: own, fallbackDate: '' };
    var latestDate = '';
    Object.keys(statusRows).forEach(function (d) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d >= today) return;
      if (hasLabel(statusRows[d]) && d > latestDate) latestDate = d;
    });
    if (latestDate) return { row: statusRows[latestDate], fallbackDate: latestDate };
    return { row: own || {}, fallbackDate: '' };
  }

  function renderToday() {
    if (!todayBodyEl) return;
    var today = kstTodayStr();
    if (todayDateText) todayDateText.textContent = dateBadgeText(today);
    renderTodayProfile();
    renderMarquee();
    var admin = isAdmin();

    if (todayEditBtn) todayEditBtn.hidden = !(todayLoaded && admin);

    if (!todayLoaded) {
      todayBodyEl.innerHTML = '<p class="today-loading">' + (todayError ? '오늘의 단비를 불러오지 못했어요.<small>인터넷 연결을 확인한 뒤 새로고침해 주세요.</small>' : '오늘의 단비 보드를 불러오는 중...') + '</p>';
      return;
    }

    var labels = todayLabelsState();
    var row = labels.row;
    var fallbackDate = labels.fallbackDate;
    var todos = todayDisplayTodos();
    var doneCount = todos.filter(function (t) { return t.done; }).length;
    var starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>';
    var todoHtml = todos.length ? todos.map(function (t, i) {
      var box;
      if (admin) {
        box = '<button class="todo-box" type="button" role="checkbox" aria-checked="' + (t.done ? 'true' : 'false') + '" data-todo-i="' + i + '" aria-label="' + esc(t.text) + (t.done ? ' 완료 해제' : ' 완료 체크') + '"><span aria-hidden="true">✓</span></button>';
      } else {
        box = '<span class="todo-box" aria-hidden="true">✓</span>';
      }
      var star = '';
      if (t.important) {
        if (admin) {
          star = '<button class="todo-star" type="button" data-todo-imp="' + i + '" aria-pressed="true" aria-label="' + esc(t.text) + ' 중요 표시 해제" title="중요 표시 해제 (노란 띠지에서 빠져요)">' + starSvg + '</button>';
        } else {
          star = '<span class="todo-star is-static" role="img" aria-label="중요 표시" title="오늘 꼭 해야 될 일">' + starSvg + '</span>';
        }
      }
      return '<li class="today-todo' + (t.done ? ' is-done' : '') + (t.important ? ' is-important' : '') + '">' + box + '<span class="todo-text">' + esc(t.text) + '</span>' + star + '</li>';
    }).join('') : '<li class="today-todo is-empty">아직 오늘 할일이 없어요.</li>';

    var statusHtml = STATUS_FIELDS.map(function (f) {
      var val = row && row[f.key] ? String(row[f.key]).trim() : '';
      return '<div class="status-card st-' + f.slug + '">' +
        '<div class="status-top"><span class="status-emoji" aria-hidden="true">' + f.emoji + '</span><span class="status-label mono">' + f.label + '</span></div>' +
        '<p class="status-val' + (val ? '' : ' is-empty') + '">' + esc(val || '아직 없음') + '</p>' +
      '</div>';
    }).join('');

    todayBodyEl.innerHTML =
      '<section class="today-todos" aria-labelledby="todayTodosTitle">' +
        '<div class="today-sub-head">' +
          '<h4 class="today-sub-title" id="todayTodosTitle"><span aria-hidden="true">📝</span> 오늘 할일</h4>' +
          '<span class="today-todo-count mono">' + (todos.length ? doneCount + ' / ' + todos.length + ' 완료' : '0개') + '</span>' +
        '</div>' +
        '<ul class="today-todo-list">' + todoHtml + '</ul>' +
      '</section>' +
      '<section class="today-moods" aria-labelledby="todayMoodsTitle">' +
        '<div class="today-sub-head">' +
          '<h4 class="today-sub-title" id="todayMoodsTitle"><span aria-hidden="true">🐾</span> 오늘 상태</h4>' +
          (fallbackDate ? '<span class="today-todo-count mono">최근 기록 ' + formatDate(fallbackDate) + '</span>' : '') +
        '</div>' +
        '<div class="today-status-grid">' + statusHtml + '</div>' +
      '</section>';
  }

  async function reloadToday() {
    try {
      var rows = await apiFetchAllStatus();
      statusRows = {};
      rows.forEach(function (r) { if (r && r.status_date) statusRows[r.status_date] = r; });
      statusLoaded = true;
      todayRow = pickTodayRow();
      todayLoaded = true;
      todayError = false;
      renderToday();
      renderCalendar();
      if (dayModalDate && !dayModal.hidden && isAdmin()) { reinitDayTodos(); renderDayModal(); }
      return true;
    } catch (e) {
      if (!todayLoaded) todayError = true;
      renderToday();
      return false;
    }
  }

  function handleTodayExpired() {
    clearAuthSession();
    updateAdminUI();
    renderDiary();
  }

  async function handleTodoToggle(ev) {
    var boxBtn = ev.target.closest('[data-todo-i]');
    var starBtn = boxBtn ? null : ev.target.closest('[data-todo-imp]');
    if ((!boxBtn && !starBtn) || todaySaving) return;
    if (!isAdmin()) return;
    var isStar = !!starBtn;
    var idx = Number((boxBtn || starBtn).getAttribute(isStar ? 'data-todo-imp' : 'data-todo-i'));
    var today = kstTodayStr();
    var prevTodayRow = statusRows[today] ? Object.assign({}, statusRows[today], { todos: normalizeTodos(statusRows[today].todos) }) : null;
    /* 오늘 저장된 할일이 없으면 화면의 4개는 기본 매일 할일이다.
       그 목록을 그대로 오늘 행으로 저장(upsert)해서, 오늘 행이 없어도 체크가 남는다. */
    var todos = todayDisplayTodos();
    if (!todos[idx]) return;
    if (isStar) todos[idx].important = !todos[idx].important;
    else todos[idx].done = !todos[idx].done;
    var session = await freshAdminSession();
    if (!session) return;
    todaySaving = true;
    /* 오늘 행이 없으면 intro·라벨은 빈 기본값, 오늘 행이 있으면 그 값을 그대로 둔다 */
    var base = prevTodayRow || {};
    var optimistic = {
      status_date: today,
      intro: String(base.intro || ''),
      mood_label: String(base.mood_label || ''),
      condition_label: String(base.condition_label || ''),
      appetite_label: String(base.appetite_label || ''),
      walk_label: String(base.walk_label || ''),
      todos: todos,
      updated_at: new Date().toISOString()
    };
    statusRows[today] = optimistic;
    todayRow = pickTodayRow();
    renderToday();
    try {
      var saved = await apiSaveStatus(optimistic);
      todayRow = saved;
      setStatusRow(saved);
      todayLoaded = true;
      todayError = false;
      renderToday();
      renderCalendar();
      if (dayModalDate && !dayModal.hidden && dayModalDate === saved.status_date) { reinitDayTodos(); renderDayModal(); }
      if (isStar) showToast(todos[idx].important ? '중요 할일로 표시했어요 ⭐' : '중요 표시를 풀었어요.');
      else showToast(todos[idx].done ? '할일 완료! 🐾' : '체크를 풀었어요.');
    } catch (e) {
      if (prevTodayRow) statusRows[today] = prevTodayRow; else delete statusRows[today];
      todayRow = pickTodayRow();
      renderToday();
      if (e && (e.status === 401 || e.status === 403)) {
        handleTodayExpired();
        showToast('관리자 로그인이 만료됐어요. 다시 로그인해 주세요.');
      } else {
        showToast('오늘 할일을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      todaySaving = false;
    }
  }
  if (todayBodyEl) todayBodyEl.addEventListener('click', handleTodoToggle);
  if (todayEditBtn) todayEditBtn.addEventListener('click', function () { openTodayModal(); });

  /* ---------- today edit modal (관리자: 오늘 할일·상태 수정) ---------- */
  function todayShowError(msg) { todayFormError.textContent = msg; todayFormError.hidden = false; }
  function todayHideError() { todayFormError.hidden = true; todayFormError.textContent = ''; }

  function renderTodoEditor() {
    if (!tTodoEditor) return;
    var starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>';
    tTodoEditor.innerHTML = editTodos.map(function (t, i) {
      var on = !!t.important;
      return '<div class="todo-edit-row" data-row="' + i + '">' +
        '<label class="todo-edit-check" title="완료 체크"><input type="checkbox" data-tdone' + (t.done ? ' checked' : '') + ' aria-label="' + esc(t.text || ('할일 ' + (i + 1))) + ' 완료"><span class="todo-edit-box" aria-hidden="true">✓</span></label>' +
        '<input type="text" data-ttext maxlength="40" value="' + esc(t.text || '') + '" placeholder="예: 저녁 빗질 &amp; 발 닦기" aria-label="할일 ' + (i + 1) + '">' +
        '<button type="button" class="todo-edit-star" data-timp="' + i + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + (i + 1) + '번째 할일 ' + (on ? '중요 표시 해제' : '중요 표시 (오늘 꼭 해야 될 일)') + '" title="' + (on ? '중요 표시 해제' : '⭐ 중요 표시 — 오늘 꼭 해야 될 일로 노란 띠지에 올라가요') + '">' + starSvg + '</button>' +
        '<button type="button" class="todo-edit-del" data-tremove="' + i + '" aria-label="' + (i + 1) + '번째 할일 지우기">×</button>' +
      '</div>';
    }).join('');
    tTodoAdd.disabled = editTodos.length >= TODO_MAX;
    tTodoAdd.textContent = editTodos.length >= TODO_MAX ? '할일은 최대 ' + TODO_MAX + '개까지' : '＋ 할일 추가';
  }

  function openTodayModal() {
    if (!isAdmin()) { openAdminModal(); return; }
    todayEditReturnFocus = document.activeElement;
    var todayKey = kstTodayStr();
    /* 오늘 자기 행의 라벨만 채운다. 오늘 행이 없으면 빈 칸으로 시작(어제 라벨을 베끼지 않음) */
    var row = statusRows[todayKey] || {};
    todayFormDate.textContent = dateBadgeText(todayKey);
    tMood.value = String(row.mood_label || '');
    tCondition.value = String(row.condition_label || '');
    tAppetite.value = String(row.appetite_label || '');
    tWalk.value = String(row.walk_label || '');
    /* 오늘 저장된 할일이 없으면 기본 매일 할일 4개(모두 미완료)를 미리 채운다 */
    var todos = todayDisplayTodos();
    if (!todos.length) todos = [{ id: '', text: '', done: false, important: false }];
    editTodos = todos.map(function (t) { return { id: t.id || '', text: t.text || '', done: !!t.done, important: !!t.important }; });
    renderTodoEditor();
    todayHideError();
    todayModal.hidden = false;
    todayModal.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    window.setTimeout(function () { tMood.focus(); }, 60);
  }

  function closeTodayModal(skipFocus) {
    if (!todayModal) return;
    todayModal.hidden = true;
    syncBodyScrollLock();
    if (!skipFocus && todayEditReturnFocus && todayEditReturnFocus.focus) todayEditReturnFocus.focus();
    todayEditReturnFocus = null;
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-close-today]'), function (b) {
    b.addEventListener('click', function () { closeTodayModal(); });
  });
  todayModal.addEventListener('mousedown', function (ev) {
    if (ev.target === todayModal) closeTodayModal();
  });
  [tMood, tCondition, tAppetite, tWalk].forEach(function (inp) {
    inp.addEventListener('input', todayHideError);
  });
  tTodoEditor.addEventListener('input', function (ev) {
    var rowEl = ev.target.closest('.todo-edit-row');
    if (!rowEl) return;
    var i = Number(rowEl.getAttribute('data-row'));
    if (!editTodos[i]) return;
    if (ev.target.matches('[data-ttext]')) editTodos[i].text = ev.target.value;
    if (ev.target.matches('[data-tdone]')) editTodos[i].done = ev.target.checked;
    todayHideError();
  });
  tTodoEditor.addEventListener('change', function (ev) {
    if (!ev.target.matches('[data-tdone]')) return;
    var rowEl = ev.target.closest('.todo-edit-row');
    if (!rowEl) return;
    var i = Number(rowEl.getAttribute('data-row'));
    if (editTodos[i]) editTodos[i].done = ev.target.checked;
  });
  tTodoEditor.addEventListener('click', function (ev) {
    var starBtn = ev.target.closest('[data-timp]');
    if (starBtn) {
      var si = Number(starBtn.getAttribute('data-timp'));
      if (editTodos[si]) {
        editTodos[si].important = !editTodos[si].important;
        renderTodoEditor();
        var again = tTodoEditor.querySelector('[data-timp="' + si + '"]');
        if (again) again.focus();
      }
      return;
    }
    var rm = ev.target.closest('[data-tremove]');
    if (!rm) return;
    var i = Number(rm.getAttribute('data-tremove'));
    editTodos.splice(i, 1);
    if (!editTodos.length) editTodos.push({ id: '', text: '', done: false, important: false });
    renderTodoEditor();
  });
  tTodoAdd.addEventListener('click', function () {
    if (editTodos.length >= TODO_MAX) return;
    editTodos.push({ id: '', text: '', done: false, important: false });
    renderTodoEditor();
    var inputs = tTodoEditor.querySelectorAll('[data-ttext]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  todayForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    if (todaySaving) return;
    todayHideError();
    if (!isAdmin()) { closeTodayModal(true); openAdminModal(); return; }
    var mood = tMood.value.replace(/\s+/g, ' ').trim();
    var cond = tCondition.value.replace(/\s+/g, ' ').trim();
    var appetite = tAppetite.value.replace(/\s+/g, ' ').trim();
    var walk = tWalk.value.replace(/\s+/g, ' ').trim();
    if (!mood || !cond || !appetite || !walk) { todayShowError('오늘 상태(기분·컨디션·식욕·산책)를 모두 적어 주세요.'); return; }
    var todos = [];
    editTodos.forEach(function (t) {
      var text = String(t.text || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      todos.push({ id: t.id || ('n' + Math.random().toString(36).slice(2, 7)), text: text.slice(0, 40), done: !!t.done, important: !!t.important });
    });
    if (!todos.length) { todayShowError('오늘 할일을 한 개 이상 적어 주세요.'); return; }
    if (todos.length > TODO_MAX) { todayShowError('할일은 최대 ' + TODO_MAX + '개까지 넣을 수 있어요.'); return; }

    var session = await freshAdminSession();
    if (!session) return;

    var todayKey = kstTodayStr();
    var ownRow = statusRows[todayKey] || {};
    var payload = {
      status_date: todayKey,
      intro: (typeof ownRow.intro === 'string') ? ownRow.intro : '',
      mood_label: mood.slice(0, 24),
      condition_label: cond.slice(0, 24),
      appetite_label: appetite.slice(0, 24),
      walk_label: walk.slice(0, 24),
      todos: todos,
      updated_at: new Date().toISOString()
    };

    todaySaving = true;
    var submitBtn = todayForm.querySelector('button[type="submit"]');
    var prevHTML = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.textContent = '저장 중...';
    try {
      var saved = await apiSaveStatus(payload);
      todayRow = saved;
      setStatusRow(saved);
      todayLoaded = true;
      todayError = false;
      closeTodayModal(true);
      renderToday();
      renderCalendar();
      if (dayModalDate && !dayModal.hidden && dayModalDate === saved.status_date) { reinitDayTodos(); renderDayModal(); }
      showToast('오늘의 단비를 저장했어요! 🐾');
    } catch (e) {
      if (e && (e.status === 401 || e.status === 403)) {
        closeTodayModal(true);
        handleTodayExpired();
        showToast('관리자 로그인이 만료됐어요. 다시 로그인해 주세요.');
      } else {
        todayShowError('저장에 실패했어요. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      todaySaving = false;
      submitBtn.disabled = false;
      submitBtn.innerHTML = prevHTML;
    }
  });

  /* ---------- day detail modal (달력 날짜 클릭) — v19: 연 달력 모드에 따라 일기만 / 할일만 ---------- */
  var dayModal = document.getElementById('dayModal');
  var dayModalTitle = document.getElementById('dayModalTitle');
  var dayModalOverline = document.getElementById('dayModalOverline');
  var dayBody = document.getElementById('dayBody');
  var dayDiarySec = document.getElementById('dayDiarySec');
  var dayCross = document.getElementById('dayCross');
  var dayListEl = document.getElementById('dayList');
  var dayAddBtn = document.getElementById('dayAddBtn');
  var daySchedWrap = document.getElementById('daySchedWrap');
  var dayDiaryCount = document.getElementById('dayDiaryCount');
  var dayModalMode = 'diary';  // v19: 어느 달력에서 열었는지 ('diary' | 'todo')
  var dayTodos = [];           // 그날 상세 모달에서 편집 중인 할일 (관리자)
  var daySaving = false;
  var dayEditReturnFocus = null;
  var schedModal = document.getElementById('schedModal');
  var schedDateInput = document.getElementById('schedDate');
  var schedEditorEl = document.getElementById('schedEditor');
  var schedPrefillNote = schedEditorEl ? schedEditorEl.querySelector('[data-sched-prefill]') : null;
  var schedTodos = [];         // 일정 추가 모달에서 편집 중인 할일
  var schedDate = '';
  var schedSaving = false;
  var schedEditReturnFocus = null;

  /* 열려 있는 모달이 하나라도 있으면 본문 스크롤을 잠근다 */
  function syncBodyScrollLock() {
    var anyOpen = (modal && !modal.hidden) || (dayModal && !dayModal.hidden) || (todayModal && !todayModal.hidden) ||
      (adminModal && !adminModal.hidden) || (schedModal && !schedModal.hidden);
    document.body.style.overflow = anyOpen ? 'hidden' : '';
  }

  function cloneTodo(t) {
    return { id: t.id || '', text: t.text || '', done: !!t.done, important: !!t.important };
  }
  function blankTodo() { return { id: '', text: '', done: false, important: false }; }
  /* 편집기 초기 목록 (v18)
     - 저장된 행에 할일이 있으면 그 목록을 그대로
     - 저장된 행이 아예 없는 날(새 날짜)은 기본 매일 할일 4개(모두 미완료)를 미리 채운다
     - 저장된 행은 있는데 할일을 비워 둔 날은 빈 행 하나 (v17 그대로) */
  function bufferFromStatus(date) {
    var saved = normalizeTodos(statusRows[date] && statusRows[date].todos).map(cloneTodo);
    if (saved.length) return saved;
    if (!statusRows[date]) return defaultDailyTodos();
    return [blankTodo()];
  }
  function reinitDayTodos() {
    dayTodos = dayModalDate ? bufferFromStatus(dayModalDate) : [];
  }

  function schedRowsHTML(todos) {
    var starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>';
    if (!todos.length) return '<p class="sched-empty">예정된 할일이 없어요. 아래 ‘＋ 할일 추가’로 미리 적어 둘 수 있어요.</p>';
    return todos.map(function (t, i) {
      var on = !!t.important;
      return '<div class="todo-edit-row sched-row" data-row="' + i + '">' +
        '<label class="todo-edit-check" title="완료 체크"><input type="checkbox" data-sdone' + (t.done ? ' checked' : '') + ' aria-label="' + esc(t.text || ('할일 ' + (i + 1))) + ' 완료"><span class="todo-edit-box" aria-hidden="true">✓</span></label>' +
        '<input type="text" data-stext maxlength="40" value="' + esc(t.text || '') + '" placeholder="예: 심장사상충 약 먹이기" aria-label="일정 할일 ' + (i + 1) + '">' +
        '<button type="button" class="todo-edit-star" data-simp="' + i + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-label="' + (i + 1) + '번째 할일 ' + (on ? '중요 표시 해제' : '중요 표시') + '" title="' + (on ? '중요 표시 해제' : '⭐ 중요 표시 — 오늘 날짜면 노란 띠지와 ‘오늘 단비는’에 올라가요') + '">' + starSvg + '</button>' +
        '<button type="button" class="todo-edit-del" data-sremove="' + i + '" aria-label="' + (i + 1) + '번째 할일 지우기">×</button>' +
      '</div>';
    }).join('');
  }

  var SCHED_PREFILL_NOTE = '기본 할일 4개를 미리 채워 두었어요. 그날 필요한 할일은 ＋로 더하거나 ×로 지운 뒤 저장하세요.';

  function schedEditorInnerHTML(prefill) {
    return '<p class="sched-prefill-note" data-sched-prefill' + (prefill ? '' : ' hidden') + '>' + SCHED_PREFILL_NOTE + '</p>' +
      '<div class="sched-rows" data-sched-rows></div>' +
      '<button class="btn btn-line btn-sm todo-add-btn sched-add-btn" type="button" data-sched-add>＋ 할일 추가</button>' +
      '<p class="form-error sched-error" data-sched-error role="alert" hidden></p>' +
      '<div class="sched-save-row">' +
        '<span class="sched-hint mono">⭐ 중요 · 오늘 날짜면 노란 띠지에 올라가요</span>' +
        '<button class="btn btn-coral btn-sm sched-save-btn" type="button" data-sched-save>일정 저장</button>' +
      '</div>';
  }

  /* 일정 추가 모달의 기본 4개 안내 문구 표시/숨김 (저장된 행이 없는 날짜일 때만 보임) */
  function syncSchedPrefillNote() {
    if (schedPrefillNote) schedPrefillNote.hidden = !!statusRows[schedDate];
  }

  function renderSchedEditor(host, todos) {
    if (!host) return;
    var rowsEl = host.querySelector('[data-sched-rows]');
    if (rowsEl) rowsEl.innerHTML = schedRowsHTML(todos);
    var addBtn = host.querySelector('[data-sched-add]');
    if (addBtn) {
      addBtn.disabled = todos.length >= TODO_MAX;
      addBtn.textContent = todos.length >= TODO_MAX ? '할일은 최대 ' + TODO_MAX + '개까지' : '＋ 할일 추가';
    }
  }

  function schedError(host, msg) {
    var el = host && host.querySelector('[data-sched-error]');
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }

  function daySchedItemHTML(t) {
    var starSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#i-star"/></svg>';
    return '<li class="day-sched-item' + (t.done ? ' is-done' : '') + (t.important ? ' is-important' : '') + '">' +
      '<span class="todo-box" aria-hidden="true">✓</span>' +
      '<span class="day-sched-text">' + esc(t.text) + '</span>' +
      (t.important ? '<span class="todo-star is-static" role="img" aria-label="중요 표시" title="중요한 할일">' + starSvg + '</span>' : '') +
    '</li>';
  }

  function daySchedSectionHTML(todos, admin, opts) {
    /* countTodos: 화면에 보이는 편집 목록 기준(새 날짜의 기본 4개)으로 개수 뱃지를 셀 때 쓴다 */
    var countSrc = (opts && opts.countTodos) || todos;
    var remaining = countSrc.filter(function (t) { return !t.done; }).length;
    var countText = countSrc.length ? (countSrc.length + '개' + (remaining ? ' · ' + remaining + '개 남음' : ' · 모두 완료')) : '아직 없음';
    return '<section class="day-sched' + (admin ? ' is-editor' : ' is-readonly') + '" aria-label="일정과 할일">' +
      '<div class="day-sec-head">' +
        '<h3 class="day-sec-title"><span aria-hidden="true">📌</span> 일정 · 할일</h3>' +
        '<span class="day-sec-count mono">' + esc(countText) + '</span>' +
      '</div>' +
      (admin
        ? '<div class="sched-editor" data-sched-editor="day">' + schedEditorInnerHTML(!!(opts && opts.prefill)) + '</div>'
        : '<ul class="day-sched-list">' + todos.map(daySchedItemHTML).join('') + '</ul>') +
    '</section>';
  }

  function openDayModal(date, mode) {
    dayModalDate = date;
    dayModalMode = mode === 'todo' ? 'todo' : 'diary';
    dayEditReturnFocus = document.activeElement;
    if (isAdmin()) reinitDayTodos(); else dayTodos = [];
    renderDayModal();
    dayModal.hidden = false;
    dayModal.scrollTop = 0;
    document.body.style.overflow = 'hidden';
  }
  function closeDayModal() {
    dayModal.hidden = true;
    dayModalDate = null;
    dayTodos = [];
    syncBodyScrollLock();
    if (dayEditReturnFocus && dayEditReturnFocus.focus) dayEditReturnFocus.focus();
    dayEditReturnFocus = null;
  }
  /* 반대 달력으로 건너가는 한 줄 링크 (일기 모드 → 할일 한 줄 · 할일 모드 → 일기 한 줄) */
  function dayCrossStripHTML(mode, list, todos) {
    if (mode === 'todo') {
      if (!list.length) return '';
      return '<div class="day-cross-strip is-diary">' +
        '<span class="day-cross-txt"><span aria-hidden="true">📓</span> 이 날의 일기 <b>' + list.length + '편</b>이 있어요</span>' +
        '<button class="btn btn-line btn-sm day-cross-btn" type="button" data-cross-mode="diary">일기 달력에서 보기 <span aria-hidden="true">→</span></button>' +
      '</div>';
    }
    if (!todos.length) return '';
    var remaining = todos.filter(function (t) { return !t.done; }).length;
    return '<div class="day-cross-strip is-todo">' +
      '<span class="day-cross-txt"><span aria-hidden="true">📌</span> 이 날의 할일 <b>' + todos.length + '개</b> · ' + (remaining ? remaining + '개 남음' : '모두 완료') + '</span>' +
      '<button class="btn btn-line btn-sm day-cross-btn" type="button" data-cross-mode="todo">할일 달력에서 보기 <span aria-hidden="true">→</span></button>' +
    '</div>';
  }
  function renderDayModal() {
    if (!dayModalDate) return;
    var isTodoMode = dayModalMode === 'todo';
    dayModalTitle.textContent = formatDate(dayModalDate) + ' ' + weekdayOf(dayModalDate);
    var list = entries.filter(function (x) { return x.date === dayModalDate; });
    var admin = isAdmin();
    var savedTodos = normalizeTodos(statusRows[dayModalDate] && statusRows[dayModalDate].todos);
    if (dayModal) {
      var dayCardEl = dayModal.querySelector('.modal-day');
      if (dayCardEl) {
        dayCardEl.classList.toggle('is-todo-mode', isTodoMode);
        dayCardEl.classList.toggle('is-diary-mode', !isTodoMode);
      }
    }
    if (dayModalOverline) dayModalOverline.textContent = isTodoMode ? 'DAY DETAIL · 그날의 할일과 일정' : 'DAY DETAIL · 그날의 다꾸 일기';

    /* 1) 일정·할일 — 📌 할일 달력에서 열었을 때만 (일기 달력 모드는 일기에 집중) */
    if (daySchedWrap) {
      if (!isTodoMode) {
        daySchedWrap.innerHTML = '';
      } else if (admin) {
        /* 저장된 행이 없는 날이면 편집기에 기본 4개가 미리 채워져 있다 → 안내 문구·개수도 그 목록 기준 */
        var isNewDay = !statusRows[dayModalDate];
        daySchedWrap.innerHTML = daySchedSectionHTML(savedTodos, true, { prefill: isNewDay, countTodos: isNewDay ? dayTodos : null });
        renderSchedEditor(daySchedWrap.querySelector('[data-sched-editor]'), dayTodos);
      } else if (savedTodos.length) {
        daySchedWrap.innerHTML = daySchedSectionHTML(savedTodos, false);
      } else {
        daySchedWrap.innerHTML = '';
      }
    }

    /* 2) 다꾸 일기 — 📓 일기 달력에서 열었을 때만 (할일 달력 모드는 할일에 집중) */
    if (dayDiarySec) {
      if (isTodoMode) {
        dayDiarySec.hidden = true;
        dayListEl.innerHTML = '';
        if (dayDiaryCount) dayDiaryCount.textContent = '';
      } else {
        dayDiarySec.hidden = false;
        if (list.length) {
          dayListEl.innerHTML = list.map(cardHTML).join('');
        } else {
          dayListEl.innerHTML = '<div class="diary-empty day-empty">이 날의 일기가 아직 없어요.<small>' +
            (admin ? '아래 ‘+ 이 날 일기도 쓰기’로 이 날짜의 일기를 쓸 수 있어요.' : '관리자로 로그인하면 이 날짜로 일기를 쓸 수 있어요.') +
          '</small></div>';
        }
        if (dayDiaryCount) dayDiaryCount.textContent = list.length ? list.length + '편' : '';
      }
    }

    /* 3) 반대 달력으로 건너가는 한 줄 */
    if (dayCross) dayCross.innerHTML = dayCrossStripHTML(dayModalMode, list, savedTodos);

    /* 지금 모드의 섹션이 항상 먼저 온다 */
    if (dayBody) {
      var firstEl = isTodoMode ? daySchedWrap : dayDiarySec;
      if (firstEl && dayBody.firstElementChild !== firstEl) dayBody.insertBefore(firstEl, dayBody.firstElementChild);
    }

    dayAddBtn.hidden = !(admin && !isTodoMode);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-close-day]'), function (b) {
    b.addEventListener('click', closeDayModal);
  });
  dayModal.addEventListener('mousedown', function (ev) {
    if (ev.target === dayModal) closeDayModal();
  });
  dayAddBtn.addEventListener('click', function () {
    if (!isAdmin() || !dayModalDate) return;
    var d = dayModalDate;
    formReturnDate = d;
    formCancelDay = d;
    closeDayModal();
    openModal(null, d);
  });
  /* v19: 모달 안 한 줄 링크로 반대 달력 보기로 전환 (같은 날짜 유지) */
  if (dayCross) dayCross.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-cross-mode]');
    if (!b || !dayModalDate) return;
    var d = dayModalDate;
    var nextMode = b.getAttribute('data-cross-mode') === 'todo' ? 'todo' : 'diary';
    dayEditReturnFocus = null;
    closeDayModal();
    setCalendarMode(nextMode);
    jumpCalendarToDate(d);
    openDayModal(d, nextMode);
  });

  /* ---------- 일정 편집기 동작 (그날 상세 모달 + 일정 추가 모달 공용) ---------- */
  function schedBufferOf(which) { return which === 'day' ? dayTodos : schedTodos; }
  function schedHostOf(which) {
    return which === 'day' ? (daySchedWrap && daySchedWrap.querySelector('[data-sched-editor]')) : schedEditorEl;
  }
  function schedDateOf(which) { return which === 'day' ? dayModalDate : schedDate; }

  function handleSchedEditorInput(which, ev) {
    var host = schedHostOf(which);
    var buf = schedBufferOf(which);
    var rowEl = ev.target.closest('.sched-row');
    if (!rowEl) return;
    var i = Number(rowEl.getAttribute('data-row'));
    if (!buf[i]) return;
    if (ev.target.matches('[data-stext]')) buf[i].text = ev.target.value;
    if (ev.target.matches('[data-sdone]')) buf[i].done = ev.target.checked;
    schedError(host, '');
  }

  function handleSchedEditorClick(which, ev) {
    var host = schedHostOf(which);
    var buf = schedBufferOf(which);
    if (!host) return;
    var starBtn = ev.target.closest('[data-simp]');
    if (starBtn) {
      var si = Number(starBtn.getAttribute('data-simp'));
      if (buf[si]) {
        buf[si].important = !buf[si].important;
        renderSchedEditor(host, buf);
        var again = host.querySelector('[data-simp="' + si + '"]');
        if (again) again.focus();
      }
      return;
    }
    var rm = ev.target.closest('[data-sremove]');
    if (rm) {
      var i = Number(rm.getAttribute('data-sremove'));
      buf.splice(i, 1);
      if (!buf.length) buf.push(blankTodo());
      renderSchedEditor(host, buf);
      return;
    }
    var add = ev.target.closest('[data-sched-add]');
    if (add) {
      if (buf.length >= TODO_MAX) return;
      buf.push(blankTodo());
      renderSchedEditor(host, buf);
      var inputs = host.querySelectorAll('[data-stext]');
      if (inputs.length) inputs[inputs.length - 1].focus();
      return;
    }
    var save = ev.target.closest('[data-sched-save]');
    if (save) saveSchedBuffer(which, save);
  }

  function collectSchedTodos(buf) {
    var out = [];
    buf.forEach(function (t) {
      var text = String(t.text || '').replace(/\s+/g, ' ').trim();
      if (!text) return;
      out.push({
        id: t.id || ('n' + Math.random().toString(36).slice(2, 7)),
        text: text.slice(0, 40),
        done: !!t.done,
        important: !!t.important
      });
    });
    return out;
  }

  async function saveSchedBuffer(which, btn) {
    var isDay = which === 'day';
    var date = schedDateOf(which);
    var host = schedHostOf(which);
    if (!date || !host) return;
    if (!isAdmin()) { openAdminModal(); return; }
    if ((isDay && daySaving) || (!isDay && schedSaving)) return;
    schedError(host, '');
    var todos = collectSchedTodos(schedBufferOf(which));
    var existing = statusRows[date];
    if (!todos.length && !existing) { schedError(host, '할일을 한 개 이상 적어 주세요.'); return; }
    if (todos.length > TODO_MAX) { schedError(host, '할일은 최대 ' + TODO_MAX + '개까지 넣을 수 있어요.'); return; }

    var session = await freshAdminSession();
    if (!session) return;

    if (isDay) daySaving = true; else schedSaving = true;
    var prevHTML = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.textContent = '저장 중...'; }
    try {
      var saved = await apiSaveDateTodos(date, todos);
      setStatusRow(saved);
      if (!statusLoaded) {
        if (date === kstTodayStr()) { todayRow = statusRows[date]; todayLoaded = true; todayError = false; }
      } else {
        todayRow = pickTodayRow();
      }
      renderToday();        // ‘오늘 단비는’ + 노란 띠지 즉시 갱신
      renderCalendar();     // 달력 배지 즉시 갱신
      var cleared = !todos.length;
      var doneMsg = cleared ? formatDate(date) + ' 일정을 비웠어요.' : formatDate(date) + ' 일정을 저장했어요! 📌';
      if (isDay) {
        dayTodos = bufferFromStatus(date);
        if (dayModalDate === date && !dayModal.hidden) renderDayModal();
        showToast(doneMsg);
      } else {
        schedTodos = bufferFromStatus(date);
        closeSchedModal(true);
        if (dayModalDate === date && !dayModal.hidden) { reinitDayTodos(); renderDayModal(); }
        jumpCalendarToDate(date);
        showToast(doneMsg);
      }
    } catch (e) {
      if (e && (e.status === 401 || e.status === 403)) {
        clearAuthSession();
        updateAdminUI();
        renderDiary();
        showToast('관리자 로그인이 만료됐어요. 다시 로그인해 주세요.');
      } else {
        schedError(host, '저장에 실패했어요. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      if (isDay) daySaving = false; else schedSaving = false;
      if (btn) { btn.disabled = false; btn.innerHTML = prevHTML; }
    }
  }

  ['input', 'change'].forEach(function (evName) {
    schedEditorEl.addEventListener(evName, function (ev) { handleSchedEditorInput('sched', ev); });
    if (daySchedWrap) daySchedWrap.addEventListener(evName, function (ev) { handleSchedEditorInput('day', ev); });
  });
  schedEditorEl.addEventListener('click', function (ev) { handleSchedEditorClick('sched', ev); });
  if (daySchedWrap) daySchedWrap.addEventListener('click', function (ev) { handleSchedEditorClick('day', ev); });

  /* ---------- pre-schedule modal (관리자: 날짜 골라 일정·할일 미리 설정) ---------- */
  function openSchedModal(presetDate) {
    if (!isAdmin()) { openAdminModal(); return; }
    schedEditReturnFocus = document.activeElement;
    schedDate = presetDate || kstTodayStr();
    schedDateInput.value = schedDate;
    schedTodos = bufferFromStatus(schedDate);
    renderSchedEditor(schedEditorEl, schedTodos);
    syncSchedPrefillNote();
    schedError(schedEditorEl, '');
    schedModal.hidden = false;
    schedModal.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    window.setTimeout(function () {
      var firstInput = schedEditorEl.querySelector('[data-stext]');
      if (firstInput) firstInput.focus();
    }, 60);
  }
  function closeSchedModal(skipFocus) {
    if (!schedModal) return;
    schedModal.hidden = true;
    syncBodyScrollLock();
    if (!skipFocus && schedEditReturnFocus && schedEditReturnFocus.focus) schedEditReturnFocus.focus();
    schedEditReturnFocus = null;
  }
  if (calSchedAddBtn) calSchedAddBtn.addEventListener('click', function () { openSchedModal(kstTodayStr()); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close-sched]'), function (b) {
    b.addEventListener('click', function () { closeSchedModal(); });
  });
  schedModal.addEventListener('mousedown', function (ev) {
    if (ev.target === schedModal) closeSchedModal();
  });
  schedDateInput.addEventListener('change', function () {
    var v = schedDateInput.value;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
    schedDate = v;
    schedTodos = bufferFromStatus(schedDate);
    renderSchedEditor(schedEditorEl, schedTodos);
    syncSchedPrefillNote();
    schedError(schedEditorEl, '');
  });

  /* ---------- mobile binder pager (성분표 ↔ 폴라로이드) ---------- */
  var binderSheet = document.getElementById('binderSheet');
  var pagerBtns = Array.prototype.slice.call(document.querySelectorAll('.pager-btn'));
  pagerBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var page = btn.getAttribute('data-page');
      binderSheet.classList.toggle('show-polaroid', page === 'polaroid');
      pagerBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    });
  });

  /* ---------- filters ---------- */
  var filterBtns = Array.prototype.slice.call(document.querySelectorAll('.chip[data-filter]'));
  function setFilter(name) {
    currentFilter = name;
    filterBtns.forEach(function (b) {
      var on = b.getAttribute('data-filter') === name;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      setFilter(btn.getAttribute('data-filter'));
      renderDiary();
    });
  });

  /* ---------- card actions (일기 목록 · 그날 상세 모달 공용) ---------- */
  async function handleCardAction(ev, inDayModal) {
    var retryBtn = ev.target.closest('[data-retry]');
    if (retryBtn) {
      entriesError = '';
      renderDiary();
      reloadEntries();
      return;
    }
    var editBtn = ev.target.closest('[data-edit]');
    if (editBtn) {
      if (!isAdmin()) return;
      var editId = editBtn.getAttribute('data-edit');
      var target = entries.filter(function (x) { return x.id === editId; })[0];
      if (!target) return;
      if (inDayModal) {
        var d = dayModalDate;
        formReturnDate = d;
        formCancelDay = d;
        closeDayModal();
      }
      openModal(target);
      return;
    }
    var btn = ev.target.closest('[data-del]');
    if (!btn) return;
    if (!isAdmin()) return;
    var id = btn.getAttribute('data-del');
    var entry = entries.filter(function (x) { return x.id === id; })[0];
    if (!entry) return;
    var ok = window.confirm('‘' + (entry.title || '일기') + '’ 일기를 정말 삭제할까요?\n삭제한 일기는 되돌릴 수 없어요.');
    if (!ok) return;
    var session = await freshAdminSession();
    if (!session) return;
    btn.disabled = true;
    try {
      await apiDeleteEntry(id);
      await removeStoredPhoto(entry.photo);
      await removeStoredCutout(entry.cutout);
      await removeStoredVideo(entry.video);
      if (justCreatedId === id) justCreatedId = null;
      await reloadEntries();
      if (inDayModal) {
        var remaining = entries.filter(function (x) { return x.date === entry.date; });
        if (remaining.length) renderDayModal();
        else closeDayModal();
      }
      showToast('일기를 지웠어요.');
    } catch (e) {
      btn.disabled = false;
      if (e && (e.status === 401 || e.status === 403)) {
        clearAuthSession();
        updateAdminUI();
        renderDiary();
        showToast('관리자 로그인이 만료됐어요. 다시 로그인해 주세요.');
      } else {
        showToast('일기를 지우지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
    }
  }
  diaryList.addEventListener('click', function (ev) { handleCardAction(ev, false); });
  dayListEl.addEventListener('click', function (ev) { handleCardAction(ev, true); });

  /* ---------- sticker picker (일기 쓰기/수정 모달 안) ---------- */
  var pickerEl = document.getElementById('stickerPicker');
  pickerEl.innerHTML = STICKERS.map(function (s) {
    return '<button class="pick-sticker" type="button" data-pick="' + s.key + '" aria-pressed="false" aria-label="' + esc(s.name) + ' 스티커" title="' + esc(s.name) + '">' +
      '<img src="' + stickerSrc(s.key) + '" alt="" loading="lazy">' +
    '</button>';
  }).join('');

  pickerEl.addEventListener('click', function (ev) {
    var btn = ev.target.closest('.pick-sticker');
    if (!btn) return;
    var key = btn.getAttribute('data-pick');
    var idx = selectedStickers.indexOf(key);
    if (idx !== -1) {
      selectedStickers.splice(idx, 1);
    } else if (selectedStickers.length >= STICKER_MAX) {
      showToast('스티커는 최대 ' + STICKER_MAX + '개까지 붙일 수 있어요.');
      return;
    } else {
      selectedStickers.push(key);
    }
    syncStickerUI();
    hideError();
  });

  function syncStickerUI() {
    var full = selectedStickers.length >= STICKER_MAX;
    Array.prototype.forEach.call(pickerEl.querySelectorAll('.pick-sticker'), function (btn) {
      var key = btn.getAttribute('data-pick');
      var picked = selectedStickers.indexOf(key) !== -1;
      btn.classList.toggle('is-picked', picked);
      btn.classList.toggle('is-dim', full && !picked);
      btn.setAttribute('aria-pressed', picked ? 'true' : 'false');
    });
    var countEl = document.getElementById('stickerCount');
    if (countEl) countEl.textContent = String(selectedStickers.length);
    Array.prototype.forEach.call(document.querySelectorAll('.cp-sticker'), function (img) {
      var slot = Number(img.getAttribute('data-slot'));
      var key = selectedStickers[slot];
      if (key) { img.src = stickerSrc(key); img.hidden = false; }
      else { img.hidden = true; img.removeAttribute('src'); }
    });
  }

  /* ---------- diary modal ---------- */
  var modal = document.getElementById('diaryModal');
  var form = document.getElementById('diaryForm');
  var modalOverline = modal.querySelector('.modal-overline');
  var modalTitle = document.getElementById('modalTitle');
  var modalSubmit = form.querySelector('button[type="submit"]');
  var modalNote = form.querySelector('.modal-note');
  var fDate = document.getElementById('fDate');
  var fTitle = document.getElementById('fTitle');
  var fText = document.getElementById('fText');
  var fTags = document.getElementById('fTags');
  var fPhoto = document.getElementById('fPhoto');
  var uploadPreview = document.getElementById('uploadPreview');
  var uploadImg = document.getElementById('uploadImg');
  var uploadRemove = document.getElementById('uploadRemove');
  var fVideo = document.getElementById('fVideo');
  var videoPreview = document.getElementById('videoPreview');
  var videoPreviewEl = document.getElementById('videoPreviewEl');
  var videoRemove = document.getElementById('videoRemove');
  var videoRemoveBtn = document.getElementById('videoRemoveBtn');
  var videoStatus = document.getElementById('videoStatus');
  var cutoutBox = document.getElementById('cutoutBox');
  var cutoutPreviewImg = document.getElementById('cutoutPreviewImg');
  var cutoutSpinner = document.getElementById('cutoutSpinner');
  var cutoutStatus = document.getElementById('cutoutStatus');
  var cutoutToggle = document.getElementById('cutoutToggle');
  var formError = document.getElementById('formError');
  var charCount = document.getElementById('charCount');
  var moodOptions = document.getElementById('moodOptions');
  var cpDate = document.getElementById('cpDate');
  var cpMoodImg = document.getElementById('cpMoodImg');
  var cpMoodLabel = document.getElementById('cpMoodLabel');
  var cpPhotoImg = document.getElementById('cpPhotoImg');
  var cpPhotoFallback = document.getElementById('cpPhotoFallback');
  var cpTitle = document.getElementById('cpTitle');
  var cpText = document.getElementById('cpText');
  var lastFocus = null;

  moodOptions.innerHTML = MOODS.map(function (m) {
    return '<label class="mood-opt">' +
      '<input class="sr-only" type="radio" name="mood" value="' + m.key + '">' +
      '<span class="mood-pill"><img src="' + stickerSrc(m.key) + '" alt="" aria-hidden="true"><span>' + esc(m.label) + '</span></span>' +
    '</label>';
  }).join('');
  moodOptions.addEventListener('change', function () { hideError(); syncPreview(); });

  function currentPhotoPreviewSrc() {
    if (photoData) return photoData;
    if (useExistingPhoto && originalPhotoUrl) return originalPhotoUrl;
    return null;
  }
  function syncPreview() {
    if (!cpDate) return;
    var d = fDate.value || todayStr();
    cpDate.textContent = formatDate(d);
    var moodInput = form.querySelector('input[name="mood"]:checked');
    var mood = (moodInput && MOOD_BY_KEY[moodInput.value]) || MOOD_BY_KEY['06'];
    cpMoodImg.src = stickerSrc(mood.key);
    cpMoodLabel.textContent = mood.label;
    cpPhotoFallback.src = stickerSrc(mood.key);
    var psrc = currentPhotoPreviewSrc();
    if (psrc) {
      cpPhotoImg.src = psrc;
      cpPhotoImg.hidden = false;
      cpPhotoFallback.hidden = true;
    } else {
      cpPhotoImg.hidden = true;
      cpPhotoImg.removeAttribute('src');
      cpPhotoFallback.hidden = false;
    }
    var t = fTitle.value.trim();
    cpTitle.textContent = t || '제목을 적어 주세요';
    cpTitle.classList.toggle('is-placeholder', !t);
    var tx = fText.value.trim();
    cpText.textContent = tx || '오늘 단비는 어떤 하루를 보냈나요?';
    cpText.classList.toggle('is-placeholder', !tx);
  }

  function applyModalMode(entry, presetDate) {
    if (entry) {
      editingId = entry.id;
      originalPhotoUrl = entry.photo || null;
      useExistingPhoto = !!entry.photo;
      originalCutoutUrl = entry.cutout || null;
      useExistingCutout = !!entry.cutout;
      cutoutMode = entry.cutout ? 'cutout' : 'original';
      cutoutUserChoice = null;
      originalVideoUrl = entry.video || null;
      useExistingVideo = !!entry.video;
      modalOverline.textContent = 'EDIT ENTRY · 오늘의 다꾸';
      modalTitle.textContent = '일기 수정';
      fDate.value = entry.date || todayStr();
      fTitle.value = entry.title || '';
      fText.value = entry.text || '';
      fTags.value = (entry.tags || []).join(', ');
      charCount.textContent = String(fText.value.length);
      var radio = form.querySelector('input[name="mood"][value="' + normMoodKey(entry.mood) + '"]');
      if (radio) radio.checked = true;
      selectedStickers = (entry.stickers || []).slice(0, STICKER_MAX);
      if (entry.photo) {
        uploadImg.src = entry.photo;
        uploadPreview.hidden = false;
      }
      if (entry.video) {
        videoPreviewEl.src = entry.video;
        videoPreview.hidden = false;
        videoRemoveBtn.hidden = false;
      }
      if (entry.cutout) {
        cutoutBox.hidden = false;
        cutoutPreviewImg.src = entry.cutout;
        cutoutPreviewImg.hidden = false;
        cutoutSpinner.hidden = true;
        cutoutToggle.hidden = false;
        setCutoutRadio('cutout');
        cutoutStatus.textContent = '저장된 누끼(하늘색 배경)예요. 홈·달력에 ‘원본으로 쓰기’를 고를 수도 있어요.';
      }
      modalSubmit.innerHTML = '수정 저장하기 <span aria-hidden="true">→</span>';
    } else {
      editingId = null;
      originalPhotoUrl = null;
      useExistingPhoto = false;
      originalCutoutUrl = null;
      useExistingCutout = false;
      cutoutMode = 'original';
      cutoutUserChoice = null;
      originalVideoUrl = null;
      useExistingVideo = false;
      selectedStickers = [];
      var d = presetDate || todayStr();
      fDate.value = d;
      modalOverline.textContent = 'NEW ENTRY · 오늘의 다꾸';
      modalTitle.textContent = (d === todayStr()) ? '오늘 일기 쓰기' : '그날 일기 쓰기';
      modalSubmit.innerHTML = '일기 저장하기 <span aria-hidden="true">→</span>';
    }
  }

  function openModal(entry, presetDate) {
    if (!isAdmin()) { openAdminModal(); return; }
    lastFocus = document.activeElement;
    form.reset();
    photoData = null;
    uploadPreview.hidden = true;
    uploadImg.removeAttribute('src');
    resetVideoPick();
    resetCutoutState();
    cutoutMode = 'original';
    charCount.textContent = '0';
    hideError();
    applyModalMode(entry || null, presetDate || null);
    syncStickerUI();
    syncPreview();
    modal.hidden = false;
    modal.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    window.setTimeout(function () { fText.focus(); }, 60);
  }
  function closeModal(opts) {
    modal.hidden = true;
    cutoutJobId++;
    cutoutProcessing = false;
    revokeVideoPreview();
    if (opts && opts.skipReturn) {
      syncBodyScrollLock();
      return;
    }
    var backDate = formCancelDay;
    formReturnDate = null;
    formCancelDay = null;
    if (backDate) { openDayModal(backDate, 'diary'); return; }
    syncBodyScrollLock();
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-open-modal]'), function (b) {
    b.addEventListener('click', function () { formReturnDate = null; formCancelDay = null; openModal(null); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close-modal]'), function (b) {
    b.addEventListener('click', function () { closeModal(); });
  });
  modal.addEventListener('mousedown', function (ev) {
    if (ev.target === modal) closeModal();
  });

  fText.addEventListener('input', function () {
    charCount.textContent = String(fText.value.length);
    hideError();
    syncPreview();
  });
  fTitle.addEventListener('input', syncPreview);
  fDate.addEventListener('input', syncPreview);
  fDate.addEventListener('change', syncPreview);
  function showError(msg) { formError.textContent = msg; formError.hidden = false; }
  function hideError() { formError.hidden = true; formError.textContent = ''; }

  /* photo upload → preview + downscale (Storage 에 올릴 용량 줄이기) */
  function downscale(dataURL, maxSide, quality) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight;
        var scale = Math.min(1, maxSide / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
        var canvas = document.createElement('canvas');
        canvas.width = cw; canvas.height = ch;
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, cw, ch);
        try { resolve(canvas.toDataURL('image/jpeg', quality)); }
        catch (e) { resolve(dataURL); }
      };
      img.onerror = function () { resolve(null); };
      img.src = dataURL;
    });
  }

  fPhoto.addEventListener('change', function () {
    var file = fPhoto.files && fPhoto.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { showError('이미지 파일만 올릴 수 있어요.'); fPhoto.value = ''; return; }
    if (file.size > 5 * 1024 * 1024) { showError('사진은 5MB 이하만 올릴 수 있어요.'); fPhoto.value = ''; return; }
    var reader = new FileReader();
    reader.onload = function () {
      downscale(reader.result, 1100, 0.84).then(function (out) {
        if (!out) { showError('사진을 읽지 못했어요. 다른 사진으로 해 주세요.'); return; }
        photoData = out;
        useExistingPhoto = false;
        uploadImg.src = out;
        uploadPreview.hidden = false;
        hideError();
        syncPreview();
        /* 사진을 고르면 바로 자동 누끼(하늘색 배경) 시작 — 실패해도 저장은 원본으로 가능 */
        startCutoutForPhoto(out);
      });
    };
    reader.readAsDataURL(file);
  });
  uploadRemove.addEventListener('click', function () {
    photoData = null;
    useExistingPhoto = false;
    uploadPreview.hidden = true;
    uploadImg.removeAttribute('src');
    fPhoto.value = '';
    resetCutoutState();
    cutoutMode = 'original';
    syncPreview();
  });

  /* ---------- 영상 첨부 (선택 · 최대 50MB · mp4/mov/webm) ---------- */
  function formatBytes(n) {
    if (!(n >= 0)) return '';
    if (n >= 1024 * 1024) return (Math.round((n / (1024 * 1024)) * 10) / 10) + 'MB';
    if (n >= 1024) return Math.round(n / 1024) + 'KB';
    return n + 'B';
  }
  function videoExtOf(file) {
    var name = String((file && file.name) || '');
    var ext = (name.split('.').pop() || '').toLowerCase();
    if (ext === 'qt') ext = 'mov';
    return ext;
  }
  function isAllowedVideo(file) {
    var type = String((file && file.type) || '').toLowerCase();
    if (type) return VIDEO_TYPES.indexOf(type) !== -1;
    return ['mp4', 'mov', 'webm'].indexOf(videoExtOf(file)) !== -1;
  }
  function revokeVideoPreview() {
    if (videoPreviewUrl) {
      try { URL.revokeObjectURL(videoPreviewUrl); } catch (e) {}
      videoPreviewUrl = null;
    }
  }
  function resetVideoPick() {
    videoFile = null;
    revokeVideoPreview();
    if (fVideo) fVideo.value = '';
    if (videoPreviewEl) videoPreviewEl.removeAttribute('src');
    if (videoPreview) videoPreview.hidden = true;
    if (videoRemoveBtn) videoRemoveBtn.hidden = true;
    if (videoStatus) { videoStatus.hidden = true; videoStatus.textContent = ''; }
  }
  function removeVideoPick() {
    resetVideoPick();
    useExistingVideo = false;
    hideError();
  }
  if (fVideo) {
    fVideo.addEventListener('change', function () {
      var file = fVideo.files && fVideo.files[0];
      if (!file) return;
      if (!isAllowedVideo(file)) {
        showError('영상은 mp4 · mov · webm 형식만 올릴 수 있어요. 다른 영상으로 골라 주세요.');
        fVideo.value = '';
        return;
      }
      if (file.size > VIDEO_MAX_BYTES) {
        showError('영상은 최대 50MB까지 올릴 수 있어요. (고른 영상 ' + formatBytes(file.size) + ') 더 짧거나 가벼운 영상으로 골라 주세요.');
        fVideo.value = '';
        return;
      }
      if (file.size === 0) { showError('빈 영상 파일이에요. 다른 영상으로 골라 주세요.'); fVideo.value = ''; return; }
      hideError();
      revokeVideoPreview();
      videoFile = file;
      useExistingVideo = false;
      videoPreviewUrl = URL.createObjectURL(file);
      videoPreviewEl.src = videoPreviewUrl;
      videoPreview.hidden = false;
      videoRemoveBtn.hidden = false;
      videoStatus.hidden = false;
      videoStatus.textContent = '영상 준비 완료 · ' + (file.name || '영상') + ' (' + formatBytes(file.size) + ') · 저장하면 ‘영상 업로드 중...’ 이라고 표시돼요.';
    });
  }
  if (videoRemove) videoRemove.addEventListener('click', removeVideoPick);
  if (videoRemoveBtn) videoRemoveBtn.addEventListener('click', removeVideoPick);

  /* ---------- 자동 누끼 + 하늘색(#86CEE7) 배경 (무료 브라우저 AI, @imgly/background-removal) ---------- */
  function setCutoutRadio(mode) {
    if (!cutoutToggle) return;
    Array.prototype.forEach.call(cutoutToggle.querySelectorAll('input[name="cutoutMode"]'), function (r) {
      r.checked = (r.value === mode);
    });
  }
  function resetCutoutState() {
    cutoutJobId++;
    cutoutProcessing = false;
    cutoutBlob = null;
    cutoutDataUrl = null;
    cutoutUserChoice = null;
    activeCutoutPromise = null;
    if (cutoutBox) cutoutBox.hidden = true;
    if (cutoutPreviewImg) { cutoutPreviewImg.hidden = true; cutoutPreviewImg.removeAttribute('src'); }
    if (cutoutSpinner) cutoutSpinner.hidden = true;
    if (cutoutToggle) cutoutToggle.hidden = true;
    if (cutoutStatus) cutoutStatus.textContent = '';
  }
  function beginCutoutUI() {
    if (!cutoutBox) return;
    cutoutBox.hidden = false;
    cutoutPreviewImg.hidden = true;
    cutoutPreviewImg.removeAttribute('src');
    cutoutSpinner.hidden = false;
    cutoutToggle.hidden = true;
    cutoutStatus.textContent = '단비 누끼 따는 중... (처음 한 번만 10~20초 걸려요)';
  }
  function cutoutProgressText(key, cur, total) {
    var pct = (total > 0 && cur >= 0) ? Math.min(100, Math.round((cur / total) * 100)) : null;
    var base = (key && String(key).indexOf('compute') === 0) ? '단비 누끼 다듬는 중... ' : '단비 누끼 따는 중... ';
    return base + (pct != null ? pct + '% ' : '') + '(처음 한 번만 10~20초 걸려요)';
  }
  function showCutoutDone() {
    cutoutPreviewImg.src = cutoutDataUrl;
    cutoutPreviewImg.hidden = false;
    cutoutSpinner.hidden = true;
    cutoutToggle.hidden = false;
    setCutoutRadio(cutoutMode === 'cutout' ? 'cutout' : 'original');
    cutoutStatus.textContent = cutoutMode === 'cutout'
      ? '누끼를 땄어요! 마음에 안 들면 ‘원본으로 쓰기’를 눌러 주세요.'
      : '원본으로 쓰기로 골라 뒀어요. 마음이 바뀌면 ‘누끼 (하늘색 배경)’을 누르세요.';
  }
  function showCutoutFailed() {
    cutoutBox.hidden = false;
    cutoutPreviewImg.hidden = true;
    cutoutPreviewImg.removeAttribute('src');
    cutoutSpinner.hidden = true;
    cutoutToggle.hidden = true;
    cutoutStatus.textContent = '자동 누끼에 실패해서 원본으로 올릴게요.';
  }
  if (cutoutToggle) {
    cutoutToggle.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t || t.name !== 'cutoutMode') return;
      cutoutMode = (t.value === 'cutout') ? 'cutout' : 'original';
      cutoutUserChoice = cutoutMode;
      if (cutoutProcessing) {
        cutoutStatus.textContent = cutoutMode === 'cutout'
          ? '단비 누끼 따는 중... (처음 한 번만 10~20초 걸려요)'
          : '원본으로 저장할게요. 누끼가 나오면 다시 ‘누끼 (하늘색 배경)’을 고를 수 있어요.';
      } else if (cutoutDataUrl) {
        cutoutStatus.textContent = cutoutMode === 'cutout'
          ? '누끼를 땄어요! 마음에 안 들면 ‘원본으로 쓰기’를 눌러 주세요.'
          : '원본으로 쓰기로 골라 뒀어요. 저장하면 홈·달력에도 원본 사진이 보여요.';
      }
    });
  }
  function withTimeout(promise, ms, label) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var timer = window.setTimeout(function () {
        if (done) return;
        done = true;
        reject(new Error(label || 'timeout'));
      }, ms);
      Promise.resolve(promise).then(function (v) {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        resolve(v);
      }, function (e) {
        if (done) return;
        done = true;
        window.clearTimeout(timer);
        reject(e);
      });
    });
  }
  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error('read failed')); };
      r.readAsDataURL(blob);
    });
  }
  function loadBlobImage(blob) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image decode failed')); };
      img.src = url;
    });
  }
  function loadCutoutModule() {
    if (!cutoutModulePromise) {
      cutoutModulePromise = import(/* webpackIgnore: true */ CUTOUT_IMG_MODULE).catch(function (e) {
        cutoutModulePromise = null;
        throw e;
      });
    }
    return cutoutModulePromise;
  }
  /* 투명 PNG(배경 제거 결과) → #86CEE7 하늘색 정사각 배경 + 가운데 정렬 + 흰 스티커 테두리 PNG */
  async function composeSkyCutout(sourceBlob) {
    var img = await loadBlobImage(sourceBlob);
    var nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height;
    if (!(nw > 0) || !(nh > 0)) throw new Error('empty image');
    var maxSrc = 1024;
    var sc = Math.min(1, maxSrc / Math.max(nw, nh));
    var sw = Math.max(1, Math.round(nw * sc)), sh = Math.max(1, Math.round(nh * sc));
    var tmp = document.createElement('canvas');
    tmp.width = sw; tmp.height = sh;
    var tctx = tmp.getContext('2d');
    tctx.clearRect(0, 0, sw, sh);
    tctx.imageSmoothingEnabled = true;
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(img, 0, 0, sw, sh);
    var data = tctx.getImageData(0, 0, sw, sh).data;
    var minX = sw, minY = sh, maxX = -1, maxY = -1;
    for (var y = 0; y < sh; y++) {
      var row = y * sw * 4;
      for (var x = 0; x < sw; x++) {
        if (data[row + x * 4 + 3] > 48) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) throw new Error('no subject');
    var bw = maxX - minX + 1, bh = maxY - minY + 1;
    var S = CUTOUT_SIZE;
    var margin = S * 0.075;
    var avail = S - margin * 2;
    var k = Math.min(avail / bw, avail / bh);
    var dw = Math.max(1, Math.round(bw * k)), dh = Math.max(1, Math.round(bh * k));
    var dx = Math.round((S - dw) / 2), dy = Math.round((S - dh) / 2);
    var subj = document.createElement('canvas');
    subj.width = S; subj.height = S;
    var sctx = subj.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(tmp, minX, minY, bw, bh, dx, dy, dw, dh);
    var out = document.createElement('canvas');
    out.width = S; out.height = S;
    var octx = out.getContext('2d');
    octx.fillStyle = CUTOUT_BG;
    octx.fillRect(0, 0, S, S);
    /* 은은한 흰색 스티커 테두리: 누끼 실루엣을 흰색으로 칠해 살짝 번지게 깐다 */
    var white = document.createElement('canvas');
    white.width = S; white.height = S;
    var wctx = white.getContext('2d');
    wctx.drawImage(subj, 0, 0);
    wctx.globalCompositeOperation = 'source-in';
    wctx.fillStyle = '#FFFFFF';
    wctx.fillRect(0, 0, S, S);
    var R = Math.max(4, Math.round(S * 0.009));
    var steps = 20;
    for (var i = 0; i < steps; i++) {
      var ang = (Math.PI * 2 * i) / steps;
      octx.drawImage(white, Math.round(Math.cos(ang) * R), Math.round(Math.sin(ang) * R));
    }
    octx.drawImage(subj, 0, 0);
    return await new Promise(function (resolve, reject) {
      out.toBlob(function (b) { if (b) resolve(b); else reject(new Error('toBlob failed')); }, 'image/png');
    });
  }
  function startCutoutForPhoto(dataUrl) {
    var job = ++cutoutJobId;
    cutoutBlob = null;
    cutoutDataUrl = null;
    cutoutUserChoice = null;
    cutoutMode = 'cutout';
    cutoutProcessing = true;
    beginCutoutUI();
    var p = (async function () {
      var mod = await withTimeout(loadCutoutModule(), CUTOUT_TIMEOUT_MS, 'cdn timeout');
      if (job !== cutoutJobId) return false;
      var srcBlob = dataUrlToBlob(dataUrl);
      var rawBlob = await withTimeout(mod.removeBackground(srcBlob, {
        model: 'small',
        output: { format: 'image/png' },
        progress: function (key, cur, total) {
          if (job !== cutoutJobId) return;
          cutoutStatus.textContent = cutoutProgressText(key, cur, total);
        }
      }), CUTOUT_TIMEOUT_MS, 'ai timeout');
      if (job !== cutoutJobId) return false;
      var skyBlob = await composeSkyCutout(rawBlob);
      if (job !== cutoutJobId) return false;
      var du = await blobToDataUrl(skyBlob);
      if (job !== cutoutJobId) return false;
      cutoutBlob = skyBlob;
      cutoutDataUrl = du;
      cutoutProcessing = false;
      if (cutoutUserChoice !== 'original') cutoutMode = 'cutout';
      showCutoutDone();
      return true;
    })().catch(function () {
      if (job !== cutoutJobId) return false;
      cutoutProcessing = false;
      cutoutBlob = null;
      cutoutDataUrl = null;
      cutoutMode = 'original';
      showCutoutFailed();
      return false;
    });
    activeCutoutPromise = p;
    return p;
  }
  /* 검증용 훅(화면 동작에는 영향 없음) */
  window.__dearDanbiCutout = { composeSkyCutout: composeSkyCutout, bg: CUTOUT_BG, size: CUTOUT_SIZE };

  function parseTags(raw) {
    var out = [];
    String(raw || '').split(/[,\n]+/).forEach(function (chunk) {
      chunk.split(/\s+/).forEach(function (t) {
        t = t.replace(/^#+/, '').trim();
        if (t && out.indexOf(t) === -1 && out.length < 5) out.push(t);
      });
    });
    return out;
  }

  form.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    if (saving) return;
    hideError();
    if (!isAdmin()) { closeModal(); openAdminModal(); return; }

    var dateVal = fDate.value || todayStr();
    var text = fText.value.trim();
    var moodInput = form.querySelector('input[name="mood"]:checked');
    if (!moodInput) { showError('오늘의 기분 스티커를 하나 골라 주세요.'); return; }
    if (!text) { showError('짧은 일기를 한 줄만 써 주세요.'); fText.focus(); return; }

    var moodKey = moodInput.value;
    var title = fTitle.value.trim();
    if (!title) {
      title = text.replace(/\s+/g, ' ').slice(0, 16).trim();
      if (text.length > 16) title += '…';
    }
    var tags = parseTags(fTags.value);
    if (!tags.length) tags = ['일상'];

    var session = await freshAdminSession();
    if (!session) return;

    saving = true;
    var prevSubmitHTML = modalSubmit.innerHTML;
    modalSubmit.disabled = true;
    modalSubmit.textContent = '저장 중...';
    var wasEditing = !!editingId;
    var targetId = editingId || ('u-' + Date.now());
    var saved = false;
    try {
      /* 누끼를 아직 따고 있으면 잠깐(최대 20초)만 기다리고, 안 끝났으면 원본으로 저장 — 저장을 막지 않는다 */
      if (photoData && cutoutMode === 'cutout' && cutoutProcessing && activeCutoutPromise) {
        modalSubmit.textContent = '누끼 마무리 중...';
        try { await withTimeout(activeCutoutPromise, 20000, 'cutout wait'); } catch (e) {}
        if (cutoutProcessing) cutoutMode = 'original';
        modalSubmit.textContent = '저장 중...';
      }
      var photoUrl = useExistingPhoto ? originalPhotoUrl : null;
      if (photoData) {
        try {
          photoUrl = await uploadPhoto(photoData, targetId);
        } catch (e) {
          showError('사진 업로드에 실패했어요. 잠시 후 다시 시도해 주세요.');
          return;
        }
      }
      /* 누끼(하늘색 배경) — 새 사진이면 방금 만든 누끼, 수정이면 기존 누끼 유지 / 원본 전환 */
      var cutoutUrl = null;
      if (photoUrl) {
        if (photoData) {
          if (cutoutMode === 'cutout' && cutoutBlob) {
            try {
              modalSubmit.textContent = '누끼 업로드 중...';
              cutoutUrl = await uploadCutout(cutoutBlob);
            } catch (e) {
              cutoutUrl = null;
            }
          }
        } else if (cutoutMode === 'cutout' && useExistingCutout && originalCutoutUrl) {
          cutoutUrl = originalCutoutUrl;
        }
      }
      /* 영상(선택) — 있으면 Storage 에 먼저 올리고 그 주소를 저장 */
      var videoUrl = useExistingVideo ? originalVideoUrl : null;
      if (videoFile) {
        try {
          modalSubmit.textContent = '영상 업로드 중...';
          videoUrl = await uploadVideo(videoFile, targetId);
        } catch (e) {
          showError(e && (e.status === 413 || e.status === 400)
            ? '영상 업로드에 실패했어요. 50MB 이하 mp4 · mov · webm 영상인지 확인해 주세요.'
            : '영상 업로드에 실패했어요. 잠시 후 다시 시도해 주세요.');
          return;
        }
      }
      modalSubmit.textContent = '저장 중...';
      var nowIso = new Date().toISOString();
      var row = {
        entry_date: dateVal,
        title: title,
        body: text,
        mood: moodKey,
        mood_sticker: stickerSrc(moodKey),
        photo_url: photoUrl,
        cutout_url: cutoutUrl,
        video_url: videoUrl,
        tags: tags,
        stickers: selectedStickers.slice(0, STICKER_MAX),
        updated_at: nowIso
      };
      if (wasEditing) {
        await apiUpdateEntry(editingId, row);
        if (originalPhotoUrl && originalPhotoUrl !== photoUrl) await removeStoredPhoto(originalPhotoUrl);
        if (originalCutoutUrl && originalCutoutUrl !== cutoutUrl) await removeStoredCutout(originalCutoutUrl);
        if (originalVideoUrl && originalVideoUrl !== videoUrl) await removeStoredVideo(originalVideoUrl);
        showToast('일기를 수정했어요! ✎');
      } else {
        row.id = targetId;
        row.created_at = nowIso;
        await apiInsertEntry(row);
        justCreatedId = targetId;
        showToast('오늘 일기를 저장했어요! ✎');
      }
      saved = true;
      cutoutJobId++;
      cutoutProcessing = false;
      setFilter('all');
      var returnDate = formReturnDate;
      formReturnDate = null;
      formCancelDay = null;
      await reloadEntries();
      closeModal({ skipReturn: true });
      if (returnDate) {
        jumpCalendarToDate(returnDate);
        openDayModal(returnDate, 'diary');
      } else if (currentView === 'home') {
        if (calMode !== 'diary') setCalendarMode('diary');   // v19: 방금 쓴 일기가 보이도록 일기 달력으로
        jumpCalendarToDate(dateVal);
        showToast('달력에 일기를 붙였어요! 날짜를 누르면 다시 볼 수 있어요.');
      } else if (!wasEditing) {
        window.setTimeout(function () {
          var card = diaryList.querySelector('[data-id="' + targetId + '"]');
          if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
      }
    } catch (e) {
      if (e && (e.status === 401 || e.status === 403)) {
        clearAuthSession();
        updateAdminUI();
        renderDiary();
        showError('관리자 로그인이 만료됐어요. 다시 로그인해 주세요.');
      } else {
        showError('저장에 실패했어요. 잠시 후 다시 시도해 주세요.');
      }
    } finally {
      saving = false;
      modalSubmit.disabled = false;
      if (!saved) modalSubmit.innerHTML = prevSubmitHTML;
    }
  });

  /* ---------- admin login modal ---------- */
  var adminModal = document.getElementById('adminModal');
  var adminForm = document.getElementById('adminForm');
  var adminPw = document.getElementById('adminPw');
  var adminError = document.getElementById('adminError');
  var adminBtn = document.getElementById('adminBtn');

  function openAdminModal() {
    adminForm.reset();
    adminError.hidden = true;
    adminError.textContent = '';
    adminModal.hidden = false;
    document.body.style.overflow = 'hidden';
    window.setTimeout(function () { adminPw.focus(); }, 80);
  }
  function closeAdminModal() {
    adminModal.hidden = true;
    syncBodyScrollLock();
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-close-admin]'), function (b) {
    b.addEventListener('click', closeAdminModal);
  });
  adminModal.addEventListener('mousedown', function (ev) {
    if (ev.target === adminModal) closeAdminModal();
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if (!adminModal.hidden) { closeAdminModal(); return; }
    if (!todayModal.hidden) { closeTodayModal(); return; }
    if (!modal.hidden) { closeModal(); return; }
    if (schedModal && !schedModal.hidden) { closeSchedModal(); return; }
    if (!dayModal.hidden) closeDayModal();
  });

  adminForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    adminError.hidden = true;
    var email = (document.getElementById('adminEmail').value || '').trim().toLowerCase();
    var pw = adminPw.value || '';
    if (email !== ADMIN_EMAIL) {
      adminError.textContent = '관리자 이메일이 맞지 않아요.';
      adminError.hidden = false;
      return;
    }
    if (!pw) {
      adminError.textContent = '비밀번호를 입력해 주세요.';
      adminError.hidden = false;
      adminPw.focus();
      return;
    }
    var submitBtn = adminForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    try {
      var res = await fetch(SUPABASE_URL + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: ADMIN_EMAIL, password: pw })
      });
      var data = await res.json().catch(function () { return null; });
      var session = res.ok ? authSessionToStore(data) : null;
      if (!session) {
        adminError.textContent = '이메일 또는 비밀번호가 맞지 않아요.';
        adminError.hidden = false;
        adminPw.select();
        return;
      }
      saveAuthSession(session);
      adminPw.value = '';
      closeAdminModal();
      updateAdminUI();
      renderDiary();
      showToast('관리자로 로그인되었어요.');
    } catch (e) {
      adminError.textContent = '로그인 요청에 실패했어요. 잠시 후 다시 시도해 주세요.';
      adminError.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  });

  adminBtn.addEventListener('click', async function () {
    if (!isAdmin()) { openAdminModal(); return; }
    var session = loadAuthSession();
    if (session && session.access_token) {
      try {
        await fetch(SUPABASE_URL + '/auth/v1/logout', {
          method: 'POST',
          headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + session.access_token }
        });
      } catch (e) {}
    }
    clearAuthSession();
    updateAdminUI();
    renderDiary();
    showToast('관리자 로그아웃되었어요.');
  });

  function updateAdminUI() {
    var loggedIn = isAdmin();
    document.body.classList.toggle('is-admin', loggedIn);
    Array.prototype.forEach.call(document.querySelectorAll('.admin-only'), function (el) {
      el.hidden = !loggedIn;
    });
    syncCalModeUI();   // v19: 달력 상단 단축 버튼(+ 일기 쓰기 / 📌 일정 추가)은 지금 모드의 것만
    adminBtn.textContent = loggedIn ? '로그아웃' : '관리자';
    adminBtn.setAttribute('aria-label', loggedIn ? '관리자 로그아웃' : '관리자 로그인');
    if (!loggedIn && schedModal && !schedModal.hidden) closeSchedModal(true);
    if (dayModalDate && !dayModal.hidden) {
      dayAddBtn.hidden = !loggedIn;
      if (loggedIn) reinitDayTodos(); else dayTodos = [];
      renderDayModal();
    }
    renderToday();
  }

  /* ---------- toast ---------- */
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    window.clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.hidden = false;
    toastTimer = window.setTimeout(function () { toastEl.hidden = true; }, 2600);
  }

  /* ---------- view routing (홈 / #howto / #diary) ---------- */
  var views = {
    home: document.getElementById('viewHome'),
    howto: document.getElementById('viewHowto'),
    diary: document.getElementById('viewDiary')
  };
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav a[data-route]'));

  function scrollToTarget(el) {
    if (!el) return;
    var y = el.getBoundingClientRect().top + window.scrollY - 64;
    window.scrollTo(0, Math.max(0, y));
  }
  function showView(name) {
    if (!views[name]) name = 'home';
    currentView = name;
    Object.keys(views).forEach(function (k) { if (views[k]) views[k].hidden = (k !== name); });
    navLinks.forEach(function (a) {
      var on = a.getAttribute('data-route') === name;
      a.classList.toggle('is-current', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    if (name !== 'home' && dayModalDate) closeDayModal();
    var hash = (location.hash || '').replace(/^#/, '');
    var target = hash ? document.getElementById(hash) : null;
    if (name === 'home' && hash && hash !== 'home' && hash !== 'cover' && target) {
      scrollToTarget(target);
    } else if (name === 'howto' && (hash === 'profile' || hash === 'toys') && target) {
      scrollToTarget(target);
    } else {
      window.scrollTo(0, 0);
    }
  }
  function routeFromLocation() {
    var hash = (location.hash || '').replace(/^#/, '');
    var name = 'home';
    if (hash === 'howto' || hash === 'profile' || hash === 'toys') name = 'howto';
    else if (hash === 'diary') name = 'diary';
    showView(name);
  }
  window.addEventListener('hashchange', routeFromLocation);

  /* ---------- init ---------- */
  var nowDate = kstNow();
  calYear = nowDate.getUTCFullYear();
  calMonth = nowDate.getUTCMonth();
  routeFromLocation();
  updateAdminUI();
  renderDiary();
  setCalendarMode('diary');   // v19: 기본은 📓 일기 달력
  renderToday();
  reloadToday();
  filterBtns.forEach(function (b) {
    b.setAttribute('aria-pressed', b.classList.contains('is-active') ? 'true' : 'false');
  });
  reloadEntries().then(async function () {
    if (!isAdmin()) return;
    await ensureFreshAuth();
    updateAdminUI();
    renderDiary();
  });
})();
