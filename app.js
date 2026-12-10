/* Toque e Sabor do Lar: scripts comuns a todas as páginas.
   Segurança: modo estrito, nada no escopo global além de window.TSL (congelado),
   nenhum eval/innerHTML com dados de visitantes, links externos sem acesso à página. */
(function () {
  'use strict';

  var PHONE = '5511965560737';

  // Remove caracteres de controle e de marcação; corta no tamanho máximo.
  function clean(value, max) {
    return String(value == null ? '' : value)
      .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, ' ')
      .replace(/[<>]/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, max || 200);
  }
  // Escapa texto antes de qualquer inserção em HTML.
  function esc(value) {
    return String(value).replace(/[&<>"'`=\/]/g, function (c) {
      return '&#' + c.charCodeAt(0) + ';';
    });
  }
  function waLink(text) {
    return 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(clean(text, 1500));
  }

  window.TSL = Object.freeze({ PHONE: PHONE, clean: clean, esc: esc, waLink: waLink });

  // Links de WhatsApp e externos: abrem fora, sem acesso à página de origem.
  document.querySelectorAll('.wa').forEach(function (a) {
    a.href = waLink(a.dataset.msg || 'Olá!');
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
  });
  document.querySelectorAll('a[target="_blank"]').forEach(function (a) {
    a.rel = 'noopener noreferrer';
  });

  var y = document.getElementById('y');
  if (y) y.textContent = String(new Date().getFullYear());

  // Animação de entrada
  if ('IntersectionObserver' in window) {
    var rio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); }
      });
    }, { threshold: 0.12 });
    document.querySelectorAll('.rv').forEach(function (el) { rio.observe(el); });

    // Vídeos: carregam só ao aparecer (apenas arquivos do próprio site) e pausam fora da tela
    var LOCAL_VIDEO = /^vid\/[a-z0-9-]+\.mp4$/;
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) {
          if (!v.getAttribute('src') && LOCAL_VIDEO.test(v.dataset.src || '')) v.src = v.dataset.src;
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        } else { v.pause(); }
      });
    }, { threshold: 0.25 });
    document.querySelectorAll('video[data-src]').forEach(function (v) { vio.observe(v); });
  } else {
    document.querySelectorAll('.rv').forEach(function (el) { el.classList.add('in'); });
  }

  // Galeria em tela cheia (só abre imagens do próprio site)
  var lb = document.getElementById('lb');
  if (!lb) return;
  var lbi = lb.querySelector('img'), cap = lb.querySelector('.cap');
  var figs = Array.prototype.slice.call(document.querySelectorAll('.gal figure'));
  var LOCAL_IMG = /^img\/[a-z0-9-]+\.webp$/;
  var cur = 0;
  function big(img) {
    var set = (img.getAttribute('srcset') || '').split(',').map(function (x) { return x.trim().split(' ')[0]; });
    var last = set[set.length - 1];
    return LOCAL_IMG.test(last) ? last : (LOCAL_IMG.test(img.getAttribute('src') || '') ? img.getAttribute('src') : '');
  }
  function show(n) {
    if (!figs.length) return;
    cur = (n + figs.length) % figs.length;
    var i = figs[cur].querySelector('img'), src = big(i);
    if (!src) return;
    lbi.src = src; lbi.alt = i.alt;
    cap.textContent = figs[cur].dataset.cap || '';
    lb.classList.add('open');
  }
  figs.forEach(function (f, n) { f.addEventListener('click', function () { show(n); }); });
  lb.querySelector('.prev').addEventListener('click', function (e) { e.stopPropagation(); show(cur - 1); });
  lb.querySelector('.next').addEventListener('click', function (e) { e.stopPropagation(); show(cur + 1); });
  lb.addEventListener('click', function (e) {
    if (e.target === lb || e.target.classList.contains('x')) lb.classList.remove('open');
  });
  addEventListener('keydown', function (e) {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') lb.classList.remove('open');
    if (e.key === 'ArrowRight') show(cur + 1);
    if (e.key === 'ArrowLeft') show(cur - 1);
  });
  var tx = null;
  lb.addEventListener('touchstart', function (e) { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', function (e) {
    if (tx === null) return;
    var d = e.changedTouches[0].clientX - tx;
    if (Math.abs(d) > 50) show(cur + (d < 0 ? 1 : -1));
    tx = null;
  });
})();
