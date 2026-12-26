/* 청소전문가의모임 -결- 공식 홈페이지 프로토타입 — Vanilla JS (Firebase SDK 없음) */
(function () {
  'use strict';

  document.documentElement.classList.add('js');

  document.addEventListener('DOMContentLoaded', function () {
    initMobileNav();
    initScopeTabs();
    initBeforeAfter();
    initLightbox();
  });

  /* 1. 모바일 메뉴 */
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
      if (window.innerWidth >= 960) setOpen(false);
    });
  }

  /* 2. 서비스 · 작업범위 선택형 패널 (접근성 탭 패턴) */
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
    var hash = window.location.hash.replace('#', '');
    if (hash.indexOf('scope-') === 0) {
      var key = hash.slice('scope-'.length);
      var target = tabs.filter(function (t) {
        return t.getAttribute('data-scope') === key;
      })[0];
      if (target) activate(target, false);
    }
  }

  /* 3. 비포·애프터 비교 슬라이더 */
  function initBeforeAfter() {
    var ranges = document.querySelectorAll('.ba-range');
    Array.prototype.forEach.call(ranges, function (range) {
      var ba = range.closest('.ba');
      if (!ba) return;

      function update() {
        ba.style.setProperty('--pos', range.value + '%');
      }
      range.addEventListener('input', update);
      range.addEventListener('change', update);
      update();
    });
  }

  /* 4. 현장 사진 크게 보기 */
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
})();
