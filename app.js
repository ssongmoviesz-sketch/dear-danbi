/* =====================================================================
   DEAR DANBI — 단비의 하루하루 다꾸 다이어리
   · 누구나 읽기 : Supabase public.dear_danbi_entries (공개 조회)
   · 관리자만 쓰기 : 로그인 후 일기 쓰기 · 수정 · 삭제 · 사진 업로드
     (Supabase Auth + RLS, 공개 publishable 키만 사용)
   · 스티커 시트 → 통통 튀는 반응 + 말풍선
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- Supabase (공개 publishable 키만 사용) ---------- */
  var SUPABASE_URL = 'https://ebjoysuktdjevqepgzlf.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_QP2SBLuFrPuJre2j0owDTA_mcW7HhZ5';
  var ADMIN_EMAIL = 'ssongmovie.sz@gmail.com';
  var AUTH_KEY = 'dear_danbi_admin_auth_v1';
  var ENTRIES_TABLE = 'dear_danbi_entries';
  var PHOTO_BUCKET = 'dear-danbi-photos';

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

  /* ---------- 스티커 시트 14종 ---------- */
  var STICKERS = [
    { key: '01', name: '쭈굴쭈굴', line: '쭈굴... 간식 주면 풀려' },
    { key: '02', name: '흐린눈', line: '흐린눈... 아직 안 깼어' },
    { key: '03', name: '뭐해?', line: '뭐해? 나 여기 있어' },
    { key: '04', name: '아이씬나', line: '아이씬나~ 신난다!' },
    { key: '05', name: '엄마!', line: '엄마! 엄마!!' },
    { key: '06', name: '헤헿', line: '헤헿, 또 불러줘~' },
    { key: '07', name: '놀아줘', line: '놀아줘! 지금 당장!' },
    { key: '09', name: 'DEAR DANBI', line: '디어 단비 ♥' },
    { key: '11', name: '오잉?', line: '오잉? 뭐지?' },
    { key: '12', name: '으하핳', line: '으하핳! 웃음 폭발' },
    { key: '15', name: '삐졌어', line: '삐졌어... 3분만' },
    { key: '19', name: '간식줘', line: '간식 줘!!' },
    { key: '21', name: '좋아해', line: '좋아해, 엄마!' },
    { key: '22', name: '산책가자', line: '산책 가자!!' }
  ];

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
  var justCreatedId = null;
  var saving = false;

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
  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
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
  function rowToEntry(r) {
    var moodKey = normMoodKey(r.mood);
    var decor = SEED_DECOR[r.id] || {};
    var h = hashStr(r.id || r.entry_date || '');
    var tapeList = ['tape-yellow', 'tape-coral', 'tape-mint', 'tape-pink', 'tape-sky'];
    var photo = r.photo_url || null;
    return {
      id: r.id,
      date: r.entry_date,
      title: r.title || '',
      text: r.body || '',
      mood: moodKey,
      tags: Array.isArray(r.tags) ? r.tags : [],
      photo: photo,
      photoAlt: decor.photoAlt || (r.title ? r.title + ' — 단비 사진' : '단비 사진'),
      photoPos: decor.photoPos || '50% 50%',
      photoIsSticker: !photo,
      peek: decor.peek || moodKey,
      tilt: decor.tilt || (((h % 17) - 8) / 10).toFixed(1) + 'deg',
      tape: decor.tape || tapeList[h % tapeList.length],
      isNew: r.id === justCreatedId
    };
  }

  /* ---------- diary render ---------- */
  var diaryList = document.getElementById('diaryList');
  var diaryCount = document.getElementById('diaryCount');

  function cardHTML(entry) {
    var mood = MOOD_BY_KEY[entry.mood] || MOOD_BY_KEY['06'];
    var tags = (entry.tags || []).map(function (t) { return '<li>#' + esc(t) + '</li>'; }).join('');
    var isStickerPhoto = entry.photoIsSticker;
    var photoSrc = entry.photo || stickerSrc(mood.key);
    var peekSrc = stickerSrc(entry.peek || mood.key);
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
          '<figure class="diary-photo' + (isStickerPhoto ? ' is-sticker' : '') + '">' +
            '<img src="' + esc(photoSrc) + '" alt="' + esc(entry.photoAlt || (entry.title + ' — 단비 사진')) + '" loading="lazy" style="--pos:' + esc(entry.photoPos || '50% 50%') + '">' +
            '<img class="photo-peek" src="' + peekSrc + '" alt="" aria-hidden="true">' +
          '</figure>' +
          '<h3 class="diary-title">' + esc(entry.title) + '</h3>' +
          '<p class="diary-text">' + esc(entry.text) + '</p>' +
          '<ul class="diary-tags">' + tags + '</ul>' +
          adminBtns +
          '<svg class="doodle card-doodle cd-star" aria-hidden="true"><use href="#i-star"/></svg>' +
          '<svg class="doodle card-doodle cd-heart" aria-hidden="true"><use href="#i-heart"/></svg>' +
        '</div>' +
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
      return true;
    } catch (e) {
      if (!entriesLoaded) {
        entriesError = '일기를 불러오지 못했어요.';
        renderDiary();
      } else {
        showToast('일기를 새로 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
      }
      return false;
    }
  }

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

  /* ---------- edit / delete / retry (event delegation) ---------- */
  diaryList.addEventListener('click', async function (ev) {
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
      if (target) openModal(target);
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
      if (justCreatedId === id) justCreatedId = null;
      await reloadEntries();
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
  });

  /* ---------- sticker sheet ---------- */
  var stickerGrid = document.getElementById('stickerGrid');
  stickerGrid.innerHTML = STICKERS.map(function (s) {
    return '<button class="sticker-btn" type="button" data-sticker="' + s.key + '" data-line="' + esc(s.line) + '" aria-label="' + esc(s.name) + ' 스티커" title="' + esc(s.name) + '">' +
      '<img src="' + stickerSrc(s.key) + '" alt="" loading="lazy">' +
    '</button>';
  }).join('');

  stickerGrid.addEventListener('click', function (ev) {
    var btn = ev.target.closest('.sticker-btn');
    if (!btn) return;
    var line = btn.getAttribute('data-line');
    btn.classList.remove('is-boing');
    void btn.offsetWidth;
    btn.classList.add('is-boing');
    window.setTimeout(function () { btn.classList.remove('is-boing'); }, 680);

    var old = btn.parentNode.querySelectorAll('.sticker-bubble');
    Array.prototype.forEach.call(old, function (b) { b.remove(); });
    var bubble = document.createElement('span');
    bubble.className = 'sticker-bubble';
    bubble.textContent = line;
    btn.appendChild(bubble);
    window.setTimeout(function () { if (bubble.parentNode) bubble.remove(); }, 1750);
  });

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
  var formError = document.getElementById('formError');
  var charCount = document.getElementById('charCount');
  var moodOptions = document.getElementById('moodOptions');
  var lastFocus = null;

  moodOptions.innerHTML = MOODS.map(function (m) {
    return '<label class="mood-opt">' +
      '<input class="sr-only" type="radio" name="mood" value="' + m.key + '">' +
      '<span class="mood-pill"><img src="' + stickerSrc(m.key) + '" alt="" aria-hidden="true"><span>' + esc(m.label) + '</span></span>' +
    '</label>';
  }).join('');
  moodOptions.addEventListener('change', function () { hideError(); });

  function applyModalMode(entry) {
    if (entry) {
      editingId = entry.id;
      originalPhotoUrl = entry.photo || null;
      useExistingPhoto = !!entry.photo;
      modalOverline.textContent = 'EDIT ENTRY · 오늘의 다꾸';
      modalTitle.textContent = '일기 수정';
      fDate.value = entry.date || todayStr();
      fTitle.value = entry.title || '';
      fText.value = entry.text || '';
      fTags.value = (entry.tags || []).join(', ');
      charCount.textContent = String(fText.value.length);
      var radio = form.querySelector('input[name="mood"][value="' + normMoodKey(entry.mood) + '"]');
      if (radio) radio.checked = true;
      if (entry.photo) {
        uploadImg.src = entry.photo;
        uploadPreview.hidden = false;
      }
      modalSubmit.innerHTML = '수정 저장하기 <span aria-hidden="true">→</span>';
    } else {
      editingId = null;
      originalPhotoUrl = null;
      useExistingPhoto = false;
      modalOverline.textContent = 'NEW ENTRY · 오늘의 다꾸';
      modalTitle.textContent = '오늘 일기 쓰기';
      fDate.value = todayStr();
      modalSubmit.innerHTML = '일기 저장하기 <span aria-hidden="true">→</span>';
    }
  }

  function openModal(entry) {
    if (!isAdmin()) { openAdminModal(); return; }
    lastFocus = document.activeElement;
    form.reset();
    photoData = null;
    uploadPreview.hidden = true;
    uploadImg.removeAttribute('src');
    charCount.textContent = '0';
    hideError();
    applyModalMode(entry || null);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    window.setTimeout(function () { fText.focus(); }, 60);
  }
  function closeModal() {
    modal.hidden = true;
    if (adminModal.hidden) document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-open-modal]'), function (b) {
    b.addEventListener('click', function () { openModal(null); });
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-close-modal]'), function (b) {
    b.addEventListener('click', closeModal);
  });
  modal.addEventListener('mousedown', function (ev) {
    if (ev.target === modal) closeModal();
  });

  fText.addEventListener('input', function () {
    charCount.textContent = String(fText.value.length);
    hideError();
  });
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
  });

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
      var photoUrl = useExistingPhoto ? originalPhotoUrl : null;
      if (photoData) {
        try {
          photoUrl = await uploadPhoto(photoData, targetId);
        } catch (e) {
          showError('사진 업로드에 실패했어요. 잠시 후 다시 시도해 주세요.');
          return;
        }
      }
      var nowIso = new Date().toISOString();
      var row = {
        entry_date: dateVal,
        title: title,
        body: text,
        mood: moodKey,
        mood_sticker: stickerSrc(moodKey),
        photo_url: photoUrl,
        tags: tags,
        updated_at: nowIso
      };
      if (wasEditing) {
        await apiUpdateEntry(editingId, row);
        if (originalPhotoUrl && originalPhotoUrl !== photoUrl) await removeStoredPhoto(originalPhotoUrl);
        showToast('일기를 수정했어요! ✎');
      } else {
        row.id = targetId;
        row.created_at = nowIso;
        await apiInsertEntry(row);
        justCreatedId = targetId;
        showToast('오늘 일기를 저장했어요! ✎');
      }
      saved = true;
      setFilter('all');
      await reloadEntries();
      closeModal();
      if (!wasEditing) {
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
    if (modal.hidden) document.body.style.overflow = '';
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
    if (!modal.hidden) closeModal();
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
    adminBtn.textContent = loggedIn ? '로그아웃' : '관리자';
    adminBtn.setAttribute('aria-label', loggedIn ? '관리자 로그아웃' : '관리자 로그인');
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

  /* ---------- init ---------- */
  updateAdminUI();
  renderDiary();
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
