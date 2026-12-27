/* 청소전문가의모임 -결- 공식 홈페이지 프로토타입 — Vanilla JS (Firebase SDK 없음) */
(function () {
  'use strict';

  var STORE_KEYS = {
    gallery: 'gyeol-preview-gallery-v1',
    notices: 'gyeol-preview-notices-v1',
    board: 'gyeol-preview-board-v1'
  };
  var KAKAO_URL = 'https://open.kakao.com/o/sKZT1Wpi';
  var PHONE_TEL = 'tel:01098806415';

  document.documentElement.classList.add('js');

  document.addEventListener('DOMContentLoaded', function () {
    initMobileNav();
    initScopeTabs();
    initBeforeAfterDelegation();
    initLightbox();
    initDialogs();
    initGalleryPage();
    initNoticePage();
    initBoardPage();
  });

  /* ==========================================================================
     공통 유틸
     ========================================================================== */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function loadList(key) {
    try {
      var raw = window.localStorage.getItem(key);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveList(key, list) {
    try {
      window.localStorage.setItem(key, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function dateOf(item) {
    if (item.createdAt) return String(item.createdAt).slice(0, 10);
    return item.date || '';
  }

  function makeId(prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  var toastTimer = null;
  function showToast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 4200);
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  /* 원본 이미지 파일 → 최대 1100px JPEG 데이터 URL (localStorage 용량 보호) */
  function readImageFile(file, maxDim, quality) {
    maxDim = maxDim || 1100;
    quality = quality || 0.8;
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || '')) {
        reject(new Error('not-image'));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('read-error')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('decode-error')); };
        img.onload = function () {
          try {
            var scale = Math.min(1, maxDim / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
            var w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
            var h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
            var canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            var ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality));
          } catch (err) {
            reject(err);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function bindDeleteButton(root, selector, handler) {
    var btn = root.querySelector(selector);
    if (!btn) return;
    btn.addEventListener('click', function () { handler(btn); });
  }

  /* ==========================================================================
     1. 모바일 메뉴
     ========================================================================== */
  function initMobileNav() {
    var toggle = document.querySelector('.nav-toggle');
    var nav = document.getElementById('primary-nav');
    if (!toggle || !nav) return;

    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') !== 'true';
      setOpen(open);
    });

    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });

    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1024) setOpen(false);
    });
  }

  /* ==========================================================================
     2. 서비스 · 작업범위 선택형 패널 (접근성 탭 패턴)
     ========================================================================== */
  function initScopeTabs() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.scope-tab'));
    if (!tabs.length) return;

    function panelFor(tab) {
      return document.getElementById(tab.getAttribute('aria-controls'));
    }

    function activate(tab, moveFocus) {
      tabs.forEach(function (t) {
        var selected = t === tab;
        t.setAttribute('aria-selected', selected ? 'true' : 'false');
        t.setAttribute('tabindex', selected ? '0' : '-1');
        t.classList.toggle('is-active', selected);

        var panel = panelFor(t);
        if (!panel) return;
        panel.hidden = !selected;
        panel.classList.toggle('is-active', selected);
      });

      if (moveFocus) tab.focus();
    }

    tabs.forEach(function (tab, index) {
      tab.addEventListener('click', function () {
        activate(tab, false);
      });

      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          next = tabs[(index + 1) % tabs.length];
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          next = tabs[(index - 1 + tabs.length) % tabs.length];
        } else if (e.key === 'Home') {
          next = tabs[0];
        } else if (e.key === 'End') {
          next = tabs[tabs.length - 1];
        }
        if (next) {
          e.preventDefault();
          activate(next, true);
        }
      });
    });

    /* 외부 해시(#scope-floor 등)로 진입할 때 해당 서비스 열기 */
    function applyHash(hash) {
      hash = String(hash || '').replace('#', '');
      if (hash.indexOf('scope-') !== 0) return false;
      var key = hash.slice('scope-'.length);
      var target = tabs.filter(function (t) {
        return t.getAttribute('data-scope') === key;
      })[0];
      if (!target) return false;
      activate(target, false);
      var section = document.getElementById('scope');
      if (section) {
        setTimeout(function () {
          section.scrollIntoView({ behavior: 'auto', block: 'start' });
        }, 30);
      }
      return true;
    }

    applyHash(window.location.hash);
    window.addEventListener('hashchange', function () {
      applyHash(window.location.hash);
    });
  }

  /* ==========================================================================
     3. 비포·애프터 비교 슬라이더 (정적·동적 요소 모두 대응: 이벤트 위임)
     ========================================================================== */
  function initBeforeAfterDelegation() {
    function update(range) {
      var ba = range.closest('.ba');
      if (ba) ba.style.setProperty('--pos', range.value + '%');
    }

    document.addEventListener('input', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('ba-range')) update(t);
    });
    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('ba-range')) update(t);
    });
  }

  /* ==========================================================================
     4. 현장 사진 크게 보기 (정적 라이트박스가 있는 페이지용)
     ========================================================================== */
  function initLightbox() {
    var dialog = document.getElementById('lightbox');
    if (!dialog || typeof dialog.showModal !== 'function') return;

    var img = dialog.querySelector('.lightbox-img');
    var cap = dialog.querySelector('.lightbox-cap');
    var closeBtn = dialog.querySelector('.lightbox-close');
    var items = document.querySelectorAll('.gallery-item');

    Array.prototype.forEach.call(items, function (btn) {
      btn.addEventListener('click', function () {
        var src = btn.getAttribute('data-lightbox');
        var caption = btn.getAttribute('data-caption') || '';
        if (!src) return;
        img.src = src;
        img.alt = caption + ' 사진';
        cap.textContent = caption;
        dialog.showModal();
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        dialog.close();
      });
    }

    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) dialog.close();
    });
  }

  /* 상세 시트 공통 닫기 처리 */
  function initDialogs() {
    var dialogs = document.querySelectorAll('.sheet-dialog, dialog.lightbox');
    Array.prototype.forEach.call(dialogs, function (dialog) {
      var closeBtn = dialog.querySelector('.sheet-close, .lightbox-close');
      if (closeBtn) {
        closeBtn.addEventListener('click', function () {
          closeDialog(dialog);
        });
      }
      dialog.addEventListener('click', function (e) {
        if (e.target === dialog) closeDialog(dialog);
      });
    });
  }

  /* ==========================================================================
     5. 현장 사진첩 · 작업사례 게시판
     ========================================================================== */
  var GALLERY_CATS = {
    commercial: { label: '상업·사무' },
    construction: { label: '준공·인테리어' },
    hood: { label: '주방·후드' },
    floor: { label: '바닥 왁스' }
  };

  /* 실제 작업 현장 사진 (work/landing-page 실사진) — 과장·허위 문구 없음 */
  var SAMPLE_GALLERY = [
    {
      id: 'cmp-01', cat: 'floor',
      title: '부산 녹산동 · 공단 구내식당',
      region: '부산 녹산동', work: '바닥 세척 + 왁스코팅',
      desc: '공단 구내식당 바닥을 기계세척으로 세척한 뒤 왁스코팅까지 마무리한 현장입니다. 같은 구역의 작업 전·후 모습을 슬라이더로 비교할 수 있습니다.',
      before: '../images/compare/cmp-01-before.webp', after: '../images/compare/cmp-01-after.webp'
    },
    {
      id: 'cmp-02', cat: 'floor',
      title: '빈 사무실 · 바닥 왁스코팅',
      region: '빈 사무실', work: '바닥 왁스코팅',
      desc: '비어 있는 사무실 바닥에 왁스코팅을 진행한 현장입니다. 바닥 상태를 확인한 뒤 세척·건조 후 코팅을 마무리했습니다.',
      before: '../images/compare/cmp-02-before.webp', after: '../images/compare/cmp-02-after.webp'
    },
    {
      id: 'cmp-03', cat: 'hood',
      title: '음식점 · 주방 후드 청소',
      region: '음식점', work: '주방 후드 청소',
      desc: '음식점 주방 후드 내부를 분해 세척한 현장입니다. 후드망과 내부에 쌓인 기름때를 제거한 전·후 모습입니다.',
      before: '../images/compare/cmp-03-before.webp', after: '../images/compare/cmp-03-after.webp'
    },
    {
      id: 'cmp-04', cat: 'commercial',
      title: '공장 · 컨테이너 사무실',
      region: '공장', work: '컨테이너 사무실 바닥 청소',
      desc: '공장 내 컨테이너 사무실 바닥을 청소한 현장입니다. 작업 전·후 바닥 상태를 비교할 수 있습니다.',
      before: '../images/compare/cmp-04-before.webp', after: '../images/compare/cmp-04-after.webp'
    },
    {
      id: 'cmp-05', cat: 'construction',
      title: '백화점 매장 · rough side',
      region: '백화점 매장', work: '준공청소',
      desc: '백화점 매장 rough side 구역의 준공청소 현장입니다. 공사 잔여물과 분진을 정리한 전·후 모습입니다.',
      before: '../images/compare/cmp-05-before.webp', after: '../images/compare/cmp-05-after.webp'
    },
    {
      id: 'case-01', cat: 'commercial',
      title: '부산 해운대 · 사무실',
      region: '부산 해운대', work: '복도·공용공간 청소 완료',
      desc: '부산 해운대 사무실 복도·공용공간 청소를 완료한 현장입니다.',
      photo: '../images/cases/case-01-office-hallway.webp'
    },
    {
      id: 'case-02', cat: 'floor',
      title: '부산 해운대 · 사무실',
      region: '부산 해운대', work: '유리 파티션 바닥 광택',
      desc: '부산 해운대 사무실 유리 파티션 공간의 바닥 광택 작업 후 모습입니다.',
      photo: '../images/cases/case-02-office-partition.webp'
    },
    {
      id: 'case-03', cat: 'commercial',
      title: '부산 해운대 · 사무실',
      region: '부산 해운대', work: '탕비실·카페테리아 청소 완료',
      desc: '부산 해운대 사무실 탕비실·카페테리아 청소를 완료한 현장입니다.',
      photo: '../images/cases/case-03-office-pantry.webp'
    },
    {
      id: 'case-04', cat: 'commercial',
      title: '부산 사상구 · 화장실·창고',
      region: '부산 사상구', work: '타일 바닥 청소 완료',
      desc: '부산 사상구 화장실·창고 타일 바닥 청소를 완료한 현장입니다.',
      photo: '../images/cases/case-04-storage-tile.webp'
    },
    {
      id: 'case-05', cat: 'commercial',
      title: '부산 사상구 · 화장실',
      region: '부산 사상구', work: '화장실 청소 완료',
      desc: '부산 사상구 화장실 청소를 완료한 현장입니다.',
      photo: '../images/cases/case-05-restroom.webp'
    },
    {
      id: 'case-07', cat: 'hood',
      title: '양산 물금읍 · 음식점',
      region: '양산 물금읍', work: '홀 내부청소 완료',
      desc: '양산 물금읍 음식점 홀 내부청소를 완료한 현장입니다.',
      photo: '../images/cases/case-07-restaurant-hall.webp'
    },
    {
      id: 'case-09', cat: 'hood',
      title: '양산 물금읍 · 음식점',
      region: '양산 물금읍', work: '간택기 분해 청소 완료',
      desc: '양산 물금읍 음식점 간택기 분해 청소를 완료한 현장입니다.',
      photo: '../images/cases/case-09-hood-tray.webp'
    },
    {
      id: 'case-10', cat: 'floor',
      title: '매장 · 바닥 기계세척',
      region: '매장', work: '바닥 기계세척 완료',
      desc: '매장 바닥 기계세척을 완료한 현장입니다.',
      photo: '../images/cases/case-10-store-floor.webp'
    },
    {
      id: 'case-13', cat: 'commercial',
      title: '부산 동구 · 카페·매장',
      region: '부산 동구', work: '내부 청소 후',
      desc: '부산 동구 카페·매장 내부 청소 후 모습입니다.',
      photo: '../images/cases/case-13-cafe-interior.webp'
    },
    {
      id: 'case-14', cat: 'floor',
      title: '유흥·라운지 · 타일 바닥',
      region: '유흥·라운지', work: '타일 바닥 광택',
      desc: '유흥·라운지 타일 바닥 광택 작업 후 모습입니다.',
      photo: '../images/cases/case-14-lounge-floor.webp'
    },
    {
      id: 'case-16', cat: 'hood',
      title: '양산 물금읍 · 음식점',
      region: '양산 물금읍', work: '스테인리스 선반 청소 완료',
      desc: '양산 물금읍 음식점 스테인리스 선반 청소를 완료한 현장입니다.',
      photo: '../images/cases/case-16-kitchen-shelf.webp'
    },
    {
      id: 'case-17', cat: 'construction',
      title: '신세계 센텀시티 · 백화점 팝업매장',
      region: '신세계 센텀시티', work: '준공청소 완료',
      desc: '신세계 센텀시티 백화점 팝업매장 준공청소를 완료한 현장입니다.',
      photo: '../images/cases/case-17-deptstore-popup.webp'
    }
  ];

  function initGalleryPage() {
    var grid = document.getElementById('gallery-grid');
    if (!grid) return;

    var filterWrap = document.getElementById('gallery-filters');
    var bannerClear = document.getElementById('gallery-clear');
    var writePanel = document.getElementById('gallery-write');
    var openBtn = document.getElementById('gallery-write-open');
    var closeBtn = document.getElementById('gallery-write-close');
    var form = document.getElementById('gallery-form');
    var errEl = document.getElementById('gw-error');
    var detail = document.getElementById('gallery-detail');
    var detailTitle = document.getElementById('gallery-detail-title');
    var detailBody = document.getElementById('gallery-detail-body');
    var beforeInput = document.getElementById('gw-before');
    var afterInput = document.getElementById('gw-after');
    var beforePrev = document.getElementById('gw-before-preview');
    var afterPrev = document.getElementById('gw-after-preview');

    var state = { filter: 'all' };
    var objectUrls = [];

    function allItems() {
      var local = loadList(STORE_KEYS.gallery).filter(function (it) { return it && it.id && it.cat; });
      return local.concat(SAMPLE_GALLERY);
    }

    function countFor(items, key) {
      if (key === 'all') return items.length;
      return items.filter(function (it) { return it.cat === key; }).length;
    }

    function renderFilters(items) {
      if (!filterWrap) return;
      var keys = ['all'].concat(Object.keys(GALLERY_CATS));
      filterWrap.innerHTML = keys.map(function (key) {
        var label = key === 'all' ? '전체' : GALLERY_CATS[key].label;
        return '<button class="filter-tab" type="button" data-filter="' + esc(key) + '" aria-pressed="' +
          (state.filter === key ? 'true' : 'false') + '">' + esc(label) +
          ' <span class="filter-count">' + countFor(items, key) + '</span></button>';
      }).join('');
    }

    function cardHtml(it) {
      var cat = GALLERY_CATS[it.cat] || { label: '기타' };
      var thumb = it.after || it.photo || it.before || '';
      var badges = '<span class="g-badge is-cat cat-' + esc(it.cat) + '">' + esc(cat.label) + '</span>';
      if (it.before && it.after) badges += '<span class="g-badge is-compare">BEFORE · AFTER</span>';
      if (it.local) badges += '<span class="g-badge is-local">미리보기 임시저장</span>';
      var sub = it.local
        ? (it.region ? it.region + ' · ' : '') + cat.label
        : [it.region, it.work].filter(Boolean).join(' · ');
      return '<li class="gallery-cell">' +
        '<button class="g-card" type="button" data-gallery-id="' + esc(it.id) + '" aria-label="' + esc(it.title + ' 작업사례 자세히 보기') + '">' +
          '<span class="g-card-media">' + badges +
            (thumb ? '<img src="' + esc(thumb) + '" alt="' + esc(it.title + ' ' + (it.work || '현장 사진')) + '" loading="lazy">' : '') +
          '</span>' +
          '<span class="g-card-body">' +
            '<span class="g-card-title">' + esc(it.title) + '</span>' +
            '<span class="g-card-work">' + esc(sub || '') + '</span>' +
          '</span>' +
        '</button>' +
      '</li>';
    }

    function render() {
      var items = allItems();
      renderFilters(items);
      var shown = state.filter === 'all' ? items : items.filter(function (it) { return it.cat === state.filter; });
      if (!shown.length) {
        grid.innerHTML = '<li class="empty-state">이 분류의 작업사진이 아직 없습니다.<br>“+ 작업사진 등록하기”로 첫 사진을 등록해 보세요.</li>';
      } else {
        grid.innerHTML = shown.map(cardHtml).join('');
      }
      if (bannerClear) {
        bannerClear.hidden = loadList(STORE_KEYS.gallery).length === 0;
      }
    }

    function openDetail(id) {
      var it = allItems().filter(function (x) { return x.id === id; })[0];
      if (!it || !detail) return;
      var cat = GALLERY_CATS[it.cat] || { label: '기타' };
      detailTitle.textContent = it.title;

      var media = '';
      if (it.before && it.after) {
        media = '<div class="ba">' +
          '<img class="ba-before" src="' + esc(it.before) + '" alt="' + esc(it.title + ' 작업 전 사진') + '">' +
          '<img class="ba-after" src="' + esc(it.after) + '" alt="' + esc(it.title + ' 작업 후 사진') + '">' +
          '<span class="ba-badge before">BEFORE · 작업 전</span>' +
          '<span class="ba-badge after">AFTER · 작업 후</span>' +
          '<span class="ba-handle" aria-hidden="true"></span>' +
          '<input class="ba-range" type="range" min="0" max="100" value="50" step="1" aria-label="' + esc(it.title + ' 작업 전후 비교 슬라이더') + '">' +
        '</div>';
      } else {
        var src = it.after || it.photo || it.before || '';
        if (src) media = '<img class="detail-single" src="' + esc(src) + '" alt="' + esc(it.title + ' 현장 사진') + '">';
      }

      var html = '<div class="detail-media">' + media + '</div>';
      if (it.local) {
        html += '<p class="local-tag">미리보기 임시저장 — 백엔드(F4) 연결 시 영구 반영</p>';
      }
      html += '<dl class="detail-meta">' +
        '<div><dt>지역</dt><dd>' + esc(it.region || '미기재') + '</dd></div>' +
        '<div><dt>업종·서비스</dt><dd>' + esc(cat.label) + '</dd></div>' +
        (it.work ? '<div><dt>작업내용</dt><dd>' + esc(it.work) + '</dd></div>' : '') +
        (it.local ? '<div><dt>등록일</dt><dd>' + esc(dateOf(it)) + '</dd></div>' : '') +
      '</dl>';
      html += '<p class="detail-desc">' + esc(it.desc || it.work || '') + '</p>';

      if (it.extraPhotos && it.extraPhotos.length) {
        html += '<ul class="detail-extra">' + it.extraPhotos.map(function (p, i) {
          return '<li><img src="' + esc(p) + '" alt="' + esc(it.title + ' 추가 사진 ' + (i + 1)) + '" loading="lazy"></li>';
        }).join('') + '</ul>';
      }

      if (it.local) {
        html += '<button class="detail-delete" type="button" data-gallery-delete="' + esc(it.id) + '">이 미리보기 항목 삭제</button>';
      }

      html += '<div class="detail-actions">' +
        '<a class="btn btn-mint btn-sm" href="' + KAKAO_URL + '" target="_blank" rel="noopener">카카오톡 사진견적</a>' +
        '<a class="btn btn-outline btn-sm" href="' + PHONE_TEL + '">전화 상담 010-9880-6415</a>' +
      '</div>';

      detailBody.innerHTML = html;
      openDialog(detail);

      bindDeleteButton(detailBody, '[data-gallery-delete]', function (btn) {
        var delId = btn.getAttribute('data-gallery-delete');
        saveList(STORE_KEYS.gallery, loadList(STORE_KEYS.gallery).filter(function (x) { return x.id !== delId; }));
        closeDialog(detail);
        render();
        showToast('미리보기 임시저장 항목을 삭제했습니다.');
      });
    }

    grid.addEventListener('click', function (e) {
      var card = e.target.closest('[data-gallery-id]');
      if (card) openDetail(card.getAttribute('data-gallery-id'));
    });

    if (filterWrap) {
      filterWrap.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-filter]');
        if (!btn) return;
        state.filter = btn.getAttribute('data-filter');
        render();
      });
    }

    if (bannerClear) {
      bannerClear.addEventListener('click', function () {
        saveList(STORE_KEYS.gallery, []);
        state.filter = 'all';
        render();
        showToast('미리보기 임시저장 항목을 모두 비웠습니다.');
      });
    }

    function setWriteOpen(open) {
      if (!writePanel || !openBtn) return;
      writePanel.hidden = !open;
      openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      openBtn.textContent = open ? '− 등록 패널 닫기' : '+ 작업사진 등록하기';
      if (open) {
        writePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var titleInput = document.getElementById('gw-title');
        if (titleInput) setTimeout(function () { titleInput.focus({ preventScroll: true }); }, 250);
      }
    }

    if (openBtn) {
      openBtn.addEventListener('click', function () {
        setWriteOpen(writePanel.hidden);
      });
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        setWriteOpen(false);
      });
    }

    function clearPreview(listEl) {
      objectUrls.forEach(function (u) { URL.revokeObjectURL(u); });
      objectUrls = [];
      if (beforePrev) beforePrev.innerHTML = '';
      if (afterPrev) afterPrev.innerHTML = '';
      if (listEl) listEl.innerHTML = '';
    }

    function renderPreview(input, target, label) {
      if (!target) return;
      target.innerHTML = '';
      var files = Array.prototype.slice.call(input.files || []).slice(0, 4);
      files.forEach(function (file, i) {
        var url = URL.createObjectURL(file);
        objectUrls.push(url);
        var li = document.createElement('li');
        li.innerHTML = '<img src="' + url + '" alt="' + esc(label + ' 미리보기 ' + (i + 1)) + '"><span>' + esc(label + ' ' + (i + 1)) + '</span>';
        target.appendChild(li);
      });
    }

    if (beforeInput) {
      beforeInput.addEventListener('change', function () {
        if (beforePrev) beforePrev.innerHTML = '';
        renderPreview(beforeInput, beforePrev, '비포');
      });
    }
    if (afterInput) {
      afterInput.addEventListener('change', function () {
        if (afterPrev) afterPrev.innerHTML = '';
        renderPreview(afterInput, afterPrev, '애프터');
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = form.elements.title.value.trim();
        var region = form.elements.region.value.trim();
        var cat = form.elements.category.value;
        var desc = form.elements.desc.value.trim();
        var beforeFiles = Array.prototype.slice.call(form.elements.before.files || []);
        var afterFiles = Array.prototype.slice.call(form.elements.after.files || []);

        function fail(msg, field) {
          if (errEl) {
            errEl.textContent = msg;
            errEl.hidden = false;
          }
          if (field && field.focus) field.focus();
        }
        if (!title) { fail('현장명을 입력해 주세요.', form.elements.title); return; }
        if (!cat || !GALLERY_CATS[cat]) { fail('업종·서비스를 선택해 주세요.', form.elements.category); return; }
        if (!beforeFiles.length && !afterFiles.length) {
          fail('비포 또는 애프터 사진을 1장 이상 선택해 주세요.', form.elements.after);
          return;
        }
        for (var i = 0; i < beforeFiles.length + afterFiles.length; i++) {
          var f = beforeFiles[i] || afterFiles[i - beforeFiles.length];
          if (f && f.type && !/^image\//.test(f.type)) {
            fail('이미지 파일(jpg·png·webp 등)만 등록할 수 있습니다.');
            return;
          }
        }
        if (errEl) errEl.hidden = true;

        var submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = '사진을 저장하는 중…';
        }

        var pool = beforeFiles.slice(0, 1).concat(afterFiles.slice(0, 4));
        Promise.all(pool.map(function (file) { return readImageFile(file); })).then(function (urls) {
          var before = beforeFiles.length ? urls[0] : '';
          var afterUrls = beforeFiles.length ? urls.slice(1) : urls.slice(0);
          var after = afterUrls[0] || '';
          var extras = afterUrls.slice(1);

          var item = {
            id: makeId('local-g'),
            local: true,
            cat: cat,
            title: title,
            region: region,
            desc: desc,
            work: desc ? desc.split('\n')[0].slice(0, 60) : '',
            before: before,
            after: after,
            extraPhotos: extras,
            date: todayStr(),
            createdAt: new Date().toISOString()
          };
          var list = loadList(STORE_KEYS.gallery);
          list.unshift(item);
          var ok = saveList(STORE_KEYS.gallery, list);
          if (!ok) {
            fail('브라우저 저장 공간이 부족해 임시저장하지 못했습니다. 사진 수를 줄이거나 미리보기 임시저장 항목을 비운 뒤 다시 시도해 주세요.');
            return;
          }
          form.reset();
          clearPreview();
          setWriteOpen(false);
          state.filter = 'all';
          render();
          showToast('현장 사진첩에 등록했습니다. (미리보기 임시저장 — 백엔드(F4) 연결 시 영구 반영)');
          setTimeout(function () {
            grid.scrollIntoView({ behavior: 'auto', block: 'start' });
          }, 60);
        }).catch(function () {
          fail('사진을 불러오지 못했습니다. 다른 이미지 파일로 다시 시도해 주세요.');
        }).then(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = '사진첩에 등록하기 (미리보기)';
          }
        });
      });
    }

    render();
  }

  /* ==========================================================================
     6. 공지사항 게시판
     ========================================================================== */
  var SAMPLE_NOTICES = [
    {
      id: 'notice-1', fixed: true, date: '2026-12-27', views: 156,
      title: '결 공식 홈페이지 개편 안내',
      body: '청소전문가의모임 -결- 공식 홈페이지를 홈 · 서비스·작업범위 · 현장 사진첩 · 공지사항 · 고객 게시판 메뉴로 오가는 멀티페이지 구조로 개편했습니다.\n\n' +
        '· 서비스·작업범위: 5개 서비스의 기본 포함 · 조건부 포함 · 별도 협의 · 제외 · 작업 보류 범위를 선택해서 확인하실 수 있습니다.\n' +
        '· 현장 사진첩: 실제 작업 현장의 비포·애프터 비교와 완료 사진을 업종·서비스별로 볼 수 있습니다.\n' +
        '· 공지사항 · 고객 게시판: 운영 공지와 자주 묻는 문의·답변을 확인하실 수 있습니다.\n\n' +
        '현재는 오픈 전 검토용 미리보기(프로토타입)이며, 게시판의 글·사진 등록 기능은 이 브라우저에만 임시저장됩니다. 정식 오픈과 백엔드 연결 시 영구 반영됩니다.'
    },
    {
      id: 'notice-2', fixed: false, date: '2026-12-22', views: 96,
      title: '양산·부산·김해·울산·경남 무료 방문견적 및 사진견적 안내',
      body: '양산 · 부산 전 지역 · 김해 · 울산 · 경남 전 지역에서 카카오톡 사진견적과 무료 방문견적을 진행합니다.\n\n' +
        '[카카오톡 사진견적]\n전체 사진 1장, 근접 사진 1장과 지역·면적·희망일을 카카오톡 오픈채팅(open.kakao.com/o/sKZT1Wpi)으로 보내주시면 확인 후 작업 가능 범위와 견적을 안내드립니다.\n\n' +
        '[무료 방문견적]\n현장 구조와 오염 상태, 바닥재와 작업 동선을 직접 확인합니다. 방문 일정은 상담으로 협의합니다.\n\n' +
        '[전화 상담]\n대표번호 010-9880-6415\n\n' +
        '작업 범위와 비용은 견적 단계에서 먼저 안내드리고, 고객님이 동의한 범위 안에서만 작업합니다.'
    },
    {
      id: 'notice-3', fixed: false, date: '2026-12-15', views: 74,
      title: '연말·연초 상업공간 대청소·바닥 왁스코팅 예약 안내',
      body: '연말·연초에는 상업·사무공간 대청소와 바닥 왁스코팅 문의가 몰립니다.\n\n' +
        '희망 작업일이 정해져 있으신 경우 일정이 차기 전에 미리 상담해 주시길 권해드립니다.\n\n' +
        '· 상업·사무공간 대청소 · 준공·인테리어 후 청소 · 카페·음식점(주방·후드) · 바닥 기계세척·왁스코팅 · 입주·이사청소\n' +
        '· 영업시간 이후·야간 작업은 일정 협의가 필요합니다.\n\n' +
        '카카오톡 사진견적: open.kakao.com/o/sKZT1Wpi\n전화 상담: 010-9880-6415'
    }
  ];

  function initNoticePage() {
    var listEl = document.getElementById('notice-list');
    if (!listEl) return;

    var bannerClear = document.getElementById('notice-clear');
    var writePanel = document.getElementById('notice-write');
    var openBtn = document.getElementById('notice-write-open');
    var closeBtn = document.getElementById('notice-write-close');
    var form = document.getElementById('notice-form');
    var errEl = document.getElementById('nw-error');
    var detail = document.getElementById('notice-detail');
    var detailTitle = document.getElementById('notice-detail-title');
    var detailBody = document.getElementById('notice-detail-body');

    function allNotices() {
      var local = loadList(STORE_KEYS.notices).filter(function (n) { return n && n.id && n.title; }).map(function (n) {
        n.local = true;
        return n;
      });
      return local.concat(SAMPLE_NOTICES).sort(function (a, b) {
        if (!!a.fixed !== !!b.fixed) return a.fixed ? -1 : 1;
        var ka = a.createdAt || a.date || '';
        var kb = b.createdAt || b.date || '';
        return ka < kb ? 1 : ka > kb ? -1 : 0;
      });
    }

    function render() {
      var list = allNotices();
      var num = list.filter(function (n) { return !n.fixed; }).length;
      listEl.innerHTML = list.map(function (n) {
        var flag = n.fixed
          ? '<span class="notice-flag is-fixed">고정</span>'
          : '<span class="notice-flag is-num">' + (num--) + '</span>';
        var date = dateOf(n);
        var views = n.local ? '—' : (n.views || 0);
        return '<li><button class="notice-row" type="button" data-notice-id="' + esc(n.id) + '">' +
          flag +
          '<span class="notice-main">' +
            '<span class="notice-title">' + esc(n.title) + (n.local ? ' <span class="pill is-amber">미리보기 임시저장</span>' : '') + '</span>' +
            '<span class="notice-meta"><span>' + esc(date) + '</span><span>조회 ' + esc(views) + '</span></span>' +
          '</span>' +
          '<span class="notice-date">' + esc(date) + '</span>' +
          '<span class="notice-views">' + esc(views) + '</span>' +
        '</button></li>';
      }).join('');
      if (bannerClear) bannerClear.hidden = loadList(STORE_KEYS.notices).length === 0;
    }

    function openNotice(id) {
      var n = allNotices().filter(function (x) { return x.id === id; })[0];
      if (!n || !detail) return;
      detailTitle.textContent = n.title;
      var date = dateOf(n);
      detailBody.innerHTML =
        '<div class="notice-view-meta">' +
          (n.fixed ? '<span class="pill is-amber">고정 공지</span>' : '') +
          '<span>' + esc(date) + '</span>' +
          '<span>조회 ' + esc(n.local ? '—' : (n.views || 0)) + '</span>' +
          (n.local ? '<span class="pill is-amber">미리보기 임시저장</span>' : '') +
        '</div>' +
        '<div class="notice-view-body">' + esc(n.body || '') + '</div>' +
        (n.local ? '<button class="detail-delete" type="button" data-notice-delete="' + esc(n.id) + '">이 미리보기 공지 삭제</button>' : '');
      openDialog(detail);
      bindDeleteButton(detailBody, '[data-notice-delete]', function (btn) {
        var delId = btn.getAttribute('data-notice-delete');
        saveList(STORE_KEYS.notices, loadList(STORE_KEYS.notices).filter(function (x) { return x.id !== delId; }));
        closeDialog(detail);
        render();
        showToast('미리보기 임시저장 공지를 삭제했습니다.');
      });
    }

    listEl.addEventListener('click', function (e) {
      var row = e.target.closest('[data-notice-id]');
      if (row) openNotice(row.getAttribute('data-notice-id'));
    });

    function setWriteOpen(open) {
      if (!writePanel || !openBtn) return;
      writePanel.hidden = !open;
      openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      openBtn.textContent = open ? '− 작성 패널 닫기' : '+ 공지글 작성하기';
      if (open) {
        writePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var t = document.getElementById('nw-title');
        if (t) setTimeout(function () { t.focus({ preventScroll: true }); }, 250);
      }
    }
    if (openBtn) openBtn.addEventListener('click', function () { setWriteOpen(writePanel.hidden); });
    if (closeBtn) closeBtn.addEventListener('click', function () { setWriteOpen(false); });

    if (bannerClear) {
      bannerClear.addEventListener('click', function () {
        saveList(STORE_KEYS.notices, []);
        render();
        showToast('미리보기 임시저장 공지를 모두 비웠습니다.');
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = form.elements.title.value.trim();
        var body = form.elements.body.value.trim();
        var fixed = !!form.elements.fixed.checked;

        function fail(msg, field) {
          if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
          if (field && field.focus) field.focus();
        }
        if (!title) { fail('공지 제목을 입력해 주세요.', form.elements.title); return; }
        if (!body) { fail('공지 내용을 입력해 주세요.', form.elements.body); return; }
        if (errEl) errEl.hidden = true;

        var now = new Date();
        var item = {
          id: makeId('local-n'),
          local: true,
          fixed: fixed,
          title: title,
          body: body,
          date: todayStr(),
          views: 0,
          createdAt: now.toISOString()
        };
        var list = loadList(STORE_KEYS.notices);
        list.unshift(item);
        if (!saveList(STORE_KEYS.notices, list)) {
          fail('브라우저 저장 공간이 부족해 임시저장하지 못했습니다.');
          return;
        }
        form.reset();
        setWriteOpen(false);
        render();
        showToast('공지글을 등록했습니다. (미리보기 임시저장 — 백엔드 연결 시 영구 반영)');
        openNotice(item.id);
      });
    }

    render();

    /* 홈 등에서 notice/#notice-1 링크로 진입하면 해당 공지 상세 열기 */
    function openFromHash() {
      var hash = '';
      try { hash = decodeURIComponent(window.location.hash.replace('#', '')); } catch (e) { hash = window.location.hash.replace('#', ''); }
      if (!hash) return;
      var found = allNotices().filter(function (n) { return n.id === hash; })[0];
      if (found) openNotice(hash);
    }
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
  }

  /* ==========================================================================
     7. 고객 문의·후기 게시판
     ========================================================================== */
  var BOARD_CATS = ['견적문의', '작업범위 질문', '일정문의'];

  /* 화면 구성을 위한 예시 문의·답변 (실제 고객 후기 아님 — FAQ·작업범위 기준 문구) */
  var SAMPLE_BOARD = [
    {
      id: 'board-1', cat: '견적문의', status: 'done', date: '2026-12-26',
      title: '양산 상가 40평 바닥 왁스코팅 견적 문의',
      content: '양산 물금읍 쪽 40평 상가 바닥 왁스코팅을 생각하고 있습니다. 사진으로도 견적이 가능한가요?',
      answer: '네, 전체 사진 1장과 근접 사진 1장, 지역·면적·희망일을 카카오톡으로 보내주시면 사진 상담을 먼저 진행합니다. 현장 상태에 따라 무료 방문견적으로 세부 범위를 확인합니다.'
    },
    {
      id: 'board-2', cat: '작업범위 질문', status: 'done', date: '2026-12-24',
      title: '준공청소에 창틀·내부 유리창도 포함되나요?',
      content: '신축 상가 준공청소를 알아보고 있습니다. 창틀과 내부 유리창 청소도 기본 범위에 들어가나요?',
      answer: '준공·인테리어 후 청소 기본 범위에 창틀 두꺼운 먼지 제거와 내부 유리창 닦기가 포함됩니다. 외벽 청소나 로프 작업이 필요한 고소 구역 유리창은 안전 조건을 확인한 뒤 별도 협의합니다.'
    },
    {
      id: 'board-3', cat: '일정문의', status: 'done', date: '2026-12-22',
      title: '연말 상업공간 대청소·바닥 왁스코팅 예약 문의',
      content: '연말에 사무실 대청소와 바닥 왁스코팅을 같이 하려고 합니다. 예약이 가능할까요?',
      answer: '연말·연초에는 문의가 몰리는 시기입니다. 희망 작업일이 있으시면 일정이 차기 전에 미리 상담해 주세요. 영업시간 이후·야간 작업은 일정 협의가 필요합니다.'
    },
    {
      id: 'board-4', cat: '견적문의', status: 'wait', date: '2026-12-20',
      title: '음식점 주방 후드 내부 청소 견적 문의',
      content: '음식점 주방 후드 내부 기름때가 오래돼서 분해 세척이 필요할 것 같습니다. 사진으로 견적 가능할까요?',
      answer: ''
    }
  ];

  function initBoardPage() {
    var listEl = document.getElementById('board-list');
    if (!listEl) return;

    var filterWrap = document.getElementById('board-filters');
    var bannerClear = document.getElementById('board-clear');
    var writePanel = document.getElementById('board-write');
    var openBtn = document.getElementById('board-write-open');
    var closeBtn = document.getElementById('board-write-close');
    var form = document.getElementById('board-form');
    var errEl = document.getElementById('bw-error');
    var detail = document.getElementById('board-detail');
    var detailTitle = document.getElementById('board-detail-title');
    var detailBody = document.getElementById('board-detail-body');

    var state = { filter: 'all' };

    function allPosts() {
      var local = loadList(STORE_KEYS.board).filter(function (p) { return p && p.id && p.title; }).map(function (p) {
        p.local = true;
        return p;
      });
      return local.concat(SAMPLE_BOARD).sort(function (a, b) {
        var ka = a.createdAt || a.date || '';
        var kb = b.createdAt || b.date || '';
        return ka < kb ? 1 : ka > kb ? -1 : 0;
      });
    }

    function statusPill(status) {
      return status === 'done'
        ? '<span class="pill is-mint">답변 완료</span>'
        : '<span class="pill is-amber">답변 대기</span>';
    }

    function renderFilters(posts) {
      if (!filterWrap) return;
      var keys = ['all'].concat(BOARD_CATS);
      filterWrap.innerHTML = keys.map(function (key) {
        var label = key === 'all' ? '전체' : key;
        var count = key === 'all' ? posts.length : posts.filter(function (p) { return p.cat === key; }).length;
        return '<button class="filter-tab" type="button" data-board-filter="' + esc(key) + '" aria-pressed="' +
          (state.filter === key ? 'true' : 'false') + '">' + esc(label) +
          ' <span class="filter-count">' + count + '</span></button>';
      }).join('');
    }

    function render() {
      var posts = allPosts();
      renderFilters(posts);
      var shown = state.filter === 'all' ? posts : posts.filter(function (p) { return p.cat === state.filter; });
      if (!shown.length) {
        listEl.innerHTML = '<li class="empty-state">이 카테고리의 문의글이 아직 없습니다.</li>';
      } else {
        listEl.innerHTML = shown.map(function (p) {
          return '<li><button class="board-card" type="button" data-board-id="' + esc(p.id) + '">' +
            '<span class="board-card-top">' +
              '<span class="pill is-line">' + esc(p.cat) + '</span>' +
              statusPill(p.status) +
              (p.local ? '<span class="pill is-amber">미리보기 임시저장</span>' : '') +
            '</span>' +
            '<span class="board-card-title">' + esc(p.title) + '</span>' +
            '<span class="board-card-excerpt">' + esc(p.content || '') + '</span>' +
            '<span class="board-card-meta"><span>' + esc(dateOf(p)) + '</span><span>' + (p.local ? '내가 임시저장' : '고객 문의 예시') + '</span></span>' +
          '</button></li>';
        }).join('');
      }
      if (bannerClear) bannerClear.hidden = loadList(STORE_KEYS.board).length === 0;
    }

    function openPost(id) {
      var p = allPosts().filter(function (x) { return x.id === id; })[0];
      if (!p || !detail) return;
      detailTitle.textContent = p.title;
      var html = '<div class="tag-row">' +
          '<span class="pill is-line">' + esc(p.cat) + '</span>' +
          statusPill(p.status) +
          '<span class="pill is-line">' + esc(dateOf(p)) + '</span>' +
          (p.local ? '<span class="pill is-amber">미리보기 임시저장</span>' : '') +
        '</div>' +
        '<div class="qa-block is-q"><h3>문의</h3><p>' + esc(p.content || '') + '</p></div>';
      if (p.answer) {
        html += '<div class="qa-block is-a"><h3>✓ 답변</h3><p>' + esc(p.answer) + '</p></div>';
      } else {
        html += '<div class="qa-block is-wait"><h3>답변 대기</h3><p>아직 답변이 등록되지 않았습니다. 빠른 상담은 카카오톡 사진견적 또는 전화로 문의해 주세요.</p></div>';
      }
      if (p.local) {
        html += '<button class="detail-delete" type="button" data-board-delete="' + esc(p.id) + '">이 미리보기 글 삭제</button>';
      }
      html += '<div class="detail-actions">' +
        '<a class="btn btn-mint btn-sm" href="' + KAKAO_URL + '" target="_blank" rel="noopener">카카오톡 사진견적</a>' +
        '<a class="btn btn-outline btn-sm" href="' + PHONE_TEL + '">전화 상담 010-9880-6415</a>' +
      '</div>';
      detailBody.innerHTML = html;
      openDialog(detail);
      bindDeleteButton(detailBody, '[data-board-delete]', function (btn) {
        var delId = btn.getAttribute('data-board-delete');
        saveList(STORE_KEYS.board, loadList(STORE_KEYS.board).filter(function (x) { return x.id !== delId; }));
        closeDialog(detail);
        render();
        showToast('미리보기 임시저장 문의글을 삭제했습니다.');
      });
    }

    listEl.addEventListener('click', function (e) {
      var card = e.target.closest('[data-board-id]');
      if (card) openPost(card.getAttribute('data-board-id'));
    });

    if (filterWrap) {
      filterWrap.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-board-filter]');
        if (!btn) return;
        state.filter = btn.getAttribute('data-board-filter');
        render();
      });
    }

    function setWriteOpen(open) {
      if (!writePanel || !openBtn) return;
      writePanel.hidden = !open;
      openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      openBtn.textContent = open ? '− 작성 패널 닫기' : '문의글 남기기';
      if (open) {
        writePanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        var t = document.getElementById('bw-title');
        if (t) setTimeout(function () { t.focus({ preventScroll: true }); }, 250);
      }
    }
    if (openBtn) openBtn.addEventListener('click', function () { setWriteOpen(writePanel.hidden); });
    if (closeBtn) closeBtn.addEventListener('click', function () { setWriteOpen(false); });

    if (bannerClear) {
      bannerClear.addEventListener('click', function () {
        saveList(STORE_KEYS.board, []);
        render();
        showToast('미리보기 임시저장 문의글을 모두 비웠습니다.');
      });
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var cat = form.elements.category.value;
        var title = form.elements.title.value.trim();
        var content = form.elements.content.value.trim();

        function fail(msg, field) {
          if (errEl) { errEl.textContent = msg; errEl.hidden = false; }
          if (field && field.focus) field.focus();
        }
        if (!cat || BOARD_CATS.indexOf(cat) === -1) { fail('문의 카테고리를 선택해 주세요.', form.elements.category); return; }
        if (!title) { fail('문의 제목을 입력해 주세요.', form.elements.title); return; }
        if (!content) { fail('문의 내용을 입력해 주세요.', form.elements.content); return; }
        if (errEl) errEl.hidden = true;

        var item = {
          id: makeId('local-b'),
          local: true,
          cat: cat,
          status: 'wait',
          title: title,
          content: content,
          answer: '',
          date: todayStr(),
          createdAt: new Date().toISOString()
        };
        var list = loadList(STORE_KEYS.board);
        list.unshift(item);
        if (!saveList(STORE_KEYS.board, list)) {
          fail('브라우저 저장 공간이 부족해 임시저장하지 못했습니다.');
          return;
        }
        form.reset();
        setWriteOpen(false);
        state.filter = 'all';
        render();
        showToast('문의글이 미리보기 게시판에 임시저장되었습니다. 실제 문의는 카카오톡·전화로 연락해 주세요.');
        setTimeout(function () { listEl.scrollIntoView({ behavior: 'auto', block: 'start' }); }, 60);
      });
    }

    render();
  }
})();
