/* 청소전문가의모임 -결- 공식 홈페이지 — Vanilla JS (Firebase SDK 없음) */
(function () {
  'use strict';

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

  function excerptOf(text, max) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    max = max || 88;
    return t.length > max ? t.slice(0, max - 1) + '…' : t;
  }

  function actionButtons(extraLink) {
    return '<div class="detail-actions">' +
      '<a class="btn btn-mint btn-sm" href="' + KAKAO_URL + '" target="_blank" rel="noopener">카카오톡 사진견적</a>' +
      '<a class="btn btn-outline btn-sm" href="' + PHONE_TEL + '">전화 상담 010-9880-6415</a>' +
      (extraLink || '') +
    '</div>';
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
     5. 현장 사진첩 · 작업사례
     ========================================================================== */
  var GALLERY_CATS = {
    commercial: { label: '상가·사무실' },
    floor: { label: '바닥세척·왁스' },
    hood: { label: '주방·후드' }
  };

  /* 승인 현장 3건 — 기존 랜딩페이지에 공개 사용 중인 실제 작업 사진만 사용 */
  var GALLERY_SITES = [
    {
      id: 'site-office',
      cat: 'commercial',
      title: '부산 해운대 · 사무실',
      region: '부산 해운대',
      work: '유리 파티션 청소 · 카펫 청소 · 바닥 광택',
      desc: '유리 파티션으로 나뉜 사무실에서 유리 파티션 청소, 카펫 청소기 작업, 바닥 광택을 진행한 현장입니다. 작업 과정과 완료된 바닥·파티션 모습을 함께 담았습니다.',
      cover: '../images/cases/case-02-office-partition.webp',
      coverAlt: '부산 해운대 사무실 유리 파티션 공간 바닥 광택 완료 사진',
      photos: [
        { src: '../images/cases/case-02-office-partition.webp', cap: '유리 파티션 사무실 바닥 광택 완료' },
        { src: '../images/process/process-03.webp', cap: '유리 파티션 청소 작업' },
        { src: '../images/services/service-04-carpet.webp', cap: '카펫 청소기 작업' }
      ]
    },
    {
      id: 'site-webnam',
      cat: 'floor',
      title: '창원 웅남동 · 상가',
      region: '창원 웅남동',
      work: '바닥 세척 · 테라조 광택(왁스코팅)',
      desc: '비어 있는 상가 공간의 테라조 바닥을 세척하고 버퍼(광택기)로 광택을 낸 뒤 왁스코팅까지 마무리한 현장입니다. 같은 구역의 작업 전·후 모습을 슬라이더로 비교할 수 있습니다.',
      cover: '../images/compare/cmp-02-after.webp',
      coverAlt: '창원 웅남동 상가 테라조 바닥 왁스코팅 작업 후 사진',
      before: '../images/compare/cmp-02-before.webp',
      after: '../images/compare/cmp-02-after.webp',
      photos: [
        { src: '../images/compare/cmp-02-before.webp', cap: '작업 전 — 바닥 오염 상태' },
        { src: '../images/compare/cmp-02-after.webp', cap: '작업 후 — 바닥 광택·코팅 완료' },
        { src: '../images/floor/floor-02.webp', cap: '테라조 바닥 광택 완료' },
        { src: '../images/process/process-02.webp', cap: '바닥 버퍼(광택기) 작업' }
      ]
    },
    {
      id: 'site-food',
      cat: 'hood',
      title: '양산 물금읍 · 음식점',
      region: '양산 물금읍',
      work: '홀 내부청소 · 주방 후드·간택기 분해 · 주방 바닥·선반',
      desc: '양산 물금읍 음식점의 홀 내부청소와 주방 후드 내부·간택기 분해 청소, 주방 타일 바닥 세척, 스테인리스 선반 청소를 진행한 현장입니다.',
      cover: '../images/cases/case-07-restaurant-hall.webp',
      coverAlt: '양산 물금읍 음식점 홀 내부청소 완료 사진',
      photos: [
        { src: '../images/cases/case-07-restaurant-hall.webp', cap: '홀 내부청소 완료' },
        { src: '../images/services/service-05-hood.webp', cap: '주방 후드 내부 청소 완료' },
        { src: '../images/cases/case-09-hood-tray.webp', cap: '간택기 분해 청소 완료' },
        { src: '../images/process/process-05.webp', cap: '주방 후드 내부 작업' },
        { src: '../images/process/process-04.webp', cap: '주방 타일 바닥 스크러버 작업' },
        { src: '../images/cases/case-16-kitchen-shelf.webp', cap: '스테인리스 선반 청소 완료' }
      ]
    }
  ];

  function initGalleryPage() {
    var grid = document.getElementById('gallery-grid');
    if (!grid) return;

    var filterWrap = document.getElementById('gallery-filters');
    var detail = document.getElementById('gallery-detail');
    var detailTitle = document.getElementById('gallery-detail-title');
    var detailBody = document.getElementById('gallery-detail-body');

    var state = { filter: 'all' };

    function countFor(key) {
      if (key === 'all') return GALLERY_SITES.length;
      return GALLERY_SITES.filter(function (it) { return it.cat === key; }).length;
    }

    function renderFilters() {
      if (!filterWrap) return;
      var keys = ['all'].concat(Object.keys(GALLERY_CATS));
      filterWrap.innerHTML = keys.map(function (key) {
        var label = key === 'all' ? '전체' : GALLERY_CATS[key].label;
        return '<button class="filter-tab" type="button" data-filter="' + esc(key) + '" aria-pressed="' +
          (state.filter === key ? 'true' : 'false') + '">' + esc(label) +
          ' <span class="filter-count">' + countFor(key) + '</span></button>';
      }).join('');
    }

    function cardHtml(it) {
      var cat = GALLERY_CATS[it.cat] || { label: '기타' };
      var badges = '<span class="g-badge is-cat cat-' + esc(it.cat) + '">' + esc(cat.label) + '</span>' +
        '<span class="g-badge is-count">사진 ' + it.photos.length + '장</span>';
      if (it.before && it.after) badges += '<span class="g-badge is-compare">BEFORE · AFTER</span>';
      return '<li class="gallery-cell">' +
        '<button class="g-card" type="button" data-gallery-id="' + esc(it.id) + '" aria-label="' + esc(it.title + ' 작업사례 자세히 보기') + '">' +
          '<span class="g-card-media">' + badges +
            '<img src="' + esc(it.cover) + '" alt="' + esc(it.coverAlt || (it.title + ' 현장 사진')) + '" loading="lazy">' +
          '</span>' +
          '<span class="g-card-body">' +
            '<span class="g-card-title">' + esc(it.title) + '</span>' +
            '<span class="g-card-work">' + esc(it.work || '') + '</span>' +
          '</span>' +
        '</button>' +
      '</li>';
    }

    function render() {
      renderFilters();
      var shown = state.filter === 'all' ? GALLERY_SITES : GALLERY_SITES.filter(function (it) { return it.cat === state.filter; });
      if (!shown.length) {
        grid.innerHTML = '<li class="empty-state">이 분류의 작업사진이 아직 없습니다.</li>';
      } else {
        grid.innerHTML = shown.map(cardHtml).join('');
      }
    }

    function openDetail(id) {
      var it = GALLERY_SITES.filter(function (x) { return x.id === id; })[0];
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
        media = '<img class="detail-single" src="' + esc(it.cover) + '" alt="' + esc(it.coverAlt || (it.title + ' 현장 사진')) + '">';
      }

      var html = '<div class="detail-media">' + media + '</div>';
      html += '<dl class="detail-meta">' +
        '<div><dt>지역</dt><dd>' + esc(it.region) + '</dd></div>' +
        '<div><dt>업종·서비스</dt><dd>' + esc(cat.label) + '</dd></div>' +
        '<div><dt>작업내용</dt><dd>' + esc(it.work) + '</dd></div>' +
        '<div><dt>현장 사진</dt><dd>' + it.photos.length + '장</dd></div>' +
      '</dl>';
      html += '<p class="detail-desc">' + esc(it.desc || '') + '</p>';

      html += '<h3 class="detail-photos-title">현장 사진 <span>' + it.photos.length + '장</span></h3>' +
        '<ul class="detail-photos">' + it.photos.map(function (p, i) {
          return '<li><figure>' +
            '<img src="' + esc(p.src) + '" alt="' + esc(it.title + ' ' + p.cap + ' 사진') + '" loading="lazy">' +
            '<figcaption>' + esc(p.cap) + '</figcaption>' +
          '</figure></li>';
        }).join('') + '</ul>';

      html += actionButtons('<a class="btn btn-outline btn-sm" href="../services/">서비스·작업범위 보기</a>');

      detailBody.innerHTML = html;
      openDialog(detail);
      var body = detail.querySelector('.sheet-body');
      if (body) body.scrollTop = 0;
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

    render();

    /* 홈 등에서 gallery/#site-office 링크로 진입하면 해당 현장 상세 열기 */
    function openFromHash() {
      var hash = '';
      try { hash = decodeURIComponent(window.location.hash.replace('#', '')); } catch (e) { hash = window.location.hash.replace('#', ''); }
      if (!hash) return;
      var found = GALLERY_SITES.filter(function (x) { return x.id === hash; })[0];
      if (found) openDetail(hash);
    }
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
  }

  /* ==========================================================================
     6. 공지사항
     ========================================================================== */
  var NOTICES = [
    {
      id: 'notice-1', fixed: true, date: '2026-12-27',
      title: '홈페이지 개편 및 이용 안내',
      body: [
        '청소전문가의모임 -결- 홈페이지를 새로 단장했습니다.',
        '· 홈 — 결의 4대 원칙과 5대 서비스, 최신 현장 사진, 공지·상담 안내를 한눈에 보실 수 있습니다.',
        '· 서비스·작업범위 — 상업·사무공간 대청소, 준공·인테리어 후 청소, 카페·음식점(주방·후드), 바닥 기계세척·왁스코팅, 입주·이사청소의 기본 포함·조건부 포함·별도 협의·제외·작업 보류 범위를 서비스별로 확인하실 수 있습니다.',
        '· 현장 사진첩 — 실제 작업 현장의 사진을 업종·서비스별로 모았습니다.',
        '· 공지사항 — 운영 공지와 견적 안내를 올립니다.',
        '· 상담 Q&A — 청소 범위와 견적에 관해 자주 묻는 질문을 -결-이 직접 정리했습니다.',
        '상담은 카카오톡 사진견적(open.kakao.com/o/sKZT1Wpi) 또는 전화(010-9880-6415)로 받고 있습니다. 작성해야 하는 문의 폼은 없으며, 작업 범위와 비용은 견적 단계에서 먼저 안내드립니다.'
      ].join('\n\n')
    },
    {
      id: 'notice-2', fixed: false, date: '2026-12-27',
      title: '사진견적·무료 방문견적 안내',
      body: [
        '양산 · 부산 전 지역 · 김해 · 울산 · 경남 전 지역에서 카카오톡 사진견적과 무료 방문견적을 진행합니다.',
        '[카카오톡 사진견적]\n전체 사진 1장, 근접 사진 1장과 지역·면적·희망일을 카카오톡 오픈채팅(open.kakao.com/o/sKZT1Wpi)으로 보내주시면 확인 후 작업 가능 범위와 견적을 안내드립니다.',
        '[무료 방문견적]\n현장 구조와 오염 상태, 바닥재와 작업 동선을 직접 확인한 뒤 작업 범위와 비용을 안내드립니다. 방문 일정은 상담으로 협의합니다.',
        '[전화 상담]\n대표번호 010-9880-6415',
        '작업 범위와 비용은 견적 단계에서 먼저 안내드리고, 고객님이 동의한 범위 안에서만 작업합니다.'
      ].join('\n\n')
    }
  ];

  function initNoticePage() {
    var listEl = document.getElementById('notice-list');
    if (!listEl) return;

    var detail = document.getElementById('notice-detail');
    var detailTitle = document.getElementById('notice-detail-title');
    var detailBody = document.getElementById('notice-detail-body');

    var sorted = NOTICES.slice().sort(function (a, b) {
      if (!!a.fixed !== !!b.fixed) return a.fixed ? -1 : 1;
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });

    function render() {
      var num = sorted.filter(function (n) { return !n.fixed; }).length;
      listEl.innerHTML = sorted.map(function (n) {
        var flag = n.fixed
          ? '<span class="notice-flag is-fixed">고정</span>'
          : '<span class="notice-flag is-num">' + (num--) + '</span>';
        return '<li><button class="notice-row" type="button" data-notice-id="' + esc(n.id) + '">' +
          flag +
          '<span class="notice-main">' +
            '<span class="notice-title">' + esc(n.title) + '</span>' +
            '<span class="notice-meta"><span>' + esc(n.date) + '</span><span>운영 공지</span></span>' +
          '</span>' +
          '<span class="notice-date">' + esc(n.date) + '</span>' +
        '</button></li>';
      }).join('');
    }

    function openNotice(id) {
      var n = sorted.filter(function (x) { return x.id === id; })[0];
      if (!n || !detail) return;
      detailTitle.textContent = n.title;
      detailBody.innerHTML =
        '<div class="notice-view-meta">' +
          (n.fixed ? '<span class="pill is-amber">고정 공지</span>' : '') +
          '<span>' + esc(n.date) + '</span>' +
        '</div>' +
        '<div class="notice-view-body">' + esc(n.body || '') + '</div>' +
        actionButtons('<a class="btn btn-outline btn-sm" href="../board/">상담 Q&amp;A 보기</a>');
      openDialog(detail);
      var body = detail.querySelector('.sheet-body');
      if (body) body.scrollTop = 0;
    }

    listEl.addEventListener('click', function (e) {
      var row = e.target.closest('[data-notice-id]');
      if (row) openNotice(row.getAttribute('data-notice-id'));
    });

    render();

    /* 홈 등에서 notice/#notice-1 링크로 진입하면 해당 공지 상세 열기 */
    function openFromHash() {
      var hash = '';
      try { hash = decodeURIComponent(window.location.hash.replace('#', '')); } catch (e) { hash = window.location.hash.replace('#', ''); }
      if (!hash) return;
      var found = sorted.filter(function (n) { return n.id === hash; })[0];
      if (found) openNotice(hash);
    }
    openFromHash();
    window.addEventListener('hashchange', openFromHash);
  }

  /* ==========================================================================
     7. 상담 Q&A — -결-이 직접 작성한 이용 안내
     ========================================================================== */
  var QA_LIST = [
    {
      id: 'qa-1', cat: '사진견적', date: '2026-12-27',
      title: '사진견적에는 무엇을 보내나요?',
      answer: [
        '카카오톡 오픈채팅(open.kakao.com/o/sKZT1Wpi)으로 아래 내용을 보내주시면 됩니다.',
        '· 전체 사진 1장 — 공간 전체가 보이도록 멀리서 찍은 사진\n· 근접 사진 1장 — 오염이 심한 부분이나 걱정되는 구역을 가까이에서 찍은 사진\n· 지역·면적(평수)·공간 유형·희망 작업일',
        '사진과 정보를 확인한 뒤 작업 가능 범위와 견적을 안내드립니다. 사진만으로 확인이 어려운 부분은 무료 방문견적으로 세부 범위를 확인합니다. 사진은 2장을 기본으로 하며, 현장 상태에 따라 추가 사진을 요청드릴 수 있습니다.'
      ].join('\n\n')
    },
    {
      id: 'qa-2', cat: '작업범위', date: '2026-12-27',
      title: '기본 범위와 별도 작업은 어떻게 나뉘나요?',
      answer: [
        '작업 범위는 기본 포함 · 조건부 포함 · 별도 협의 · 제외 · 작업 보류의 5가지로 나눠 견적 단계에서 먼저 안내합니다.',
        '· 기본 포함 — 별도 협의 없이 기본 견적에 포함되는 작업\n· 조건부 포함 — 현장 구조와 오염 상태를 확인한 뒤 포함 여부가 정해지는 작업 (예: 탈거 가능한 후드 필터의 가벼운 기름때 제거)\n· 별도 협의 — 기본 범위 밖으로, 필요할 때 추가 비용·일정을 협의하는 작업 (예: 후드 내부·덕트 분해 세척, 수지 왁스 2~3코트 등 다회 코팅, 버퍼(광택기)를 이용한 광택 마무리, 외벽·로프 고소 작업)\n· 제외 — 병원 정기청소, 에어컨 내부 분해청소 등 수행하지 않는 작업\n· 작업 보류 — 제빙기 분해세척 등 준비 중인 서비스',
        "서비스별 상세 범위는 '서비스·작업범위' 페이지에서 확인하실 수 있습니다. 포함 범위 밖의 작업은 고객님 동의 없이 진행하지 않습니다."
      ].join('\n\n')
    },
    {
      id: 'qa-3', cat: '방문견적', date: '2026-12-27',
      title: '방문견적이 필요한 경우는 언제인가요?',
      answer: [
        '사진만으로 작업 범위와 비용을 정하기 어려운 경우 무료 방문견적을 진행합니다. 예를 들어 다음과 같습니다.',
        '· 바닥재와 기존 코팅 상태에 따라 세척·박리·코팅 공정이 달라지는 바닥 왁스코팅\n· 후드 내부·덕트처럼 구조와 접근 조건을 직접 봐야 하는 주방·후드 청소\n· 인테리어 직후 공사 잔여물과 분진 정도를 확인해야 하는 준공·인테리어 후 청소\n· 넓은 면적이거나 가구·집기가 많은 사무실·상가',
        '방문견적은 무료이며, 현장 구조와 오염 상태, 바닥재와 작업 동선을 직접 확인한 뒤 작업 범위와 비용을 안내드립니다. 방문 일정은 상담으로 협의하고, 양산·부산 전 지역·김해·울산·경남 전 지역에서 진행합니다.'
      ].join('\n\n')
    },
    {
      id: 'qa-4', cat: '예산·범위 조정', date: '2026-12-27',
      title: '예산에 맞춰 작업 범위를 조정할 수 있나요?',
      answer: [
        '네. 작업 범위를 기본 포함·조건부 포함·별도 협의로 나눠 안내하고 있기 때문에, 예산에 맞춰 우선순위가 높은 구역부터 범위를 조정할 수 있습니다.',
        '예를 들어 바닥 왁스코팅은 오염 상태에 따라 기계세척과 코팅 범위를 나눠 진행할 수 있고, 카페·음식점은 홀·주방 기본 청소와 후드 내부 분해 세척을 나눠서 진행할 수 있습니다. 포함 범위 밖의 작업은 견적 단계에서 따로 안내드리고, 고객님 동의 없이 추가하지 않습니다.',
        '원하시는 예산과 꼭 필요한 구역을 알려 주시면 가능한 범위와 방법을 함께 정리해 드립니다. 카카오톡 사진견적 또는 전화(010-9880-6415)로 문의해 주세요.'
      ].join('\n\n')
    }
  ];

  function initBoardPage() {
    var listEl = document.getElementById('board-list');
    if (!listEl) return;

    var detail = document.getElementById('board-detail');
    var detailTitle = document.getElementById('board-detail-title');
    var detailBody = document.getElementById('board-detail-body');

    function render() {
      listEl.innerHTML = QA_LIST.map(function (q) {
        return '<li><button class="board-card" type="button" data-board-id="' + esc(q.id) + '">' +
          '<span class="board-card-top">' +
            '<span class="pill is-line">' + esc(q.cat) + '</span>' +
            '<span class="pill is-mint">-결- 직접 작성 이용 안내</span>' +
          '</span>' +
          '<span class="board-card-title">' + esc(q.title) + '</span>' +
          '<span class="board-card-excerpt">' + esc(excerptOf(q.answer)) + '</span>' +
          '<span class="board-card-meta"><span>' + esc(q.date) + '</span><span>청소전문가의모임 -결-</span></span>' +
        '</button></li>';
      }).join('');
    }

    function openPost(id) {
      var q = QA_LIST.filter(function (x) { return x.id === id; })[0];
      if (!q || !detail) return;
      detailTitle.textContent = q.title;
      detailBody.innerHTML =
        '<div class="tag-row">' +
          '<span class="pill is-line">' + esc(q.cat) + '</span>' +
          '<span class="pill is-mint">-결- 직접 작성 이용 안내</span>' +
          '<span class="pill is-line">' + esc(q.date) + '</span>' +
        '</div>' +
        '<div class="qa-block is-q"><h3>질문</h3><p>' + esc(q.title) + '</p></div>' +
        '<div class="qa-block is-a"><h3>답변 · 청소전문가의모임 -결-</h3><p>' + esc(q.answer) + '</p></div>' +
        actionButtons('<a class="btn btn-outline btn-sm" href="../services/">서비스·작업범위 보기</a>');
      openDialog(detail);
      var body = detail.querySelector('.sheet-body');
      if (body) body.scrollTop = 0;
    }

    listEl.addEventListener('click', function (e) {
      var card = e.target.closest('[data-board-id]');
      if (card) openPost(card.getAttribute('data-board-id'));
    });

    render();
  }
})();
