/* thenandthem: viewer. Reads site.json next to this file. No build step, no dependencies. */
(function () {
  'use strict';

  var data = null;
  var selected = [];          // up to two person ids
  var onlyBoth = false;

  var $ = function (id) { return document.getElementById(id); };

  function photo(personId, ageId) {
    return data.photos[personId + '|' + ageId] || null;
  }
  function src(personId, ageId, size) {
    var p = photo(personId, ageId);
    if (!p) return null;
    return 'photos/' + size + '/' + personId + '_' + ageId + '_' + p.v + '.jpg';
  }
  function person(id) { return data.people.find(function (p) { return p.id === id; }); }
  function age(id) { return data.ages.find(function (a) { return a.id === id; }); }

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  function img(personId, ageId, size, eager) {
    var s = src(personId, ageId, size);
    if (!s) return null;
    var p = person(personId), a = age(ageId);
    return el('img', { src: s, alt: p.name + ', ' + a.label, loading: eager ? 'eager' : 'lazy', decoding: 'async' });
  }

  /* ---------- people picker ---------- */
  function renderPeople() {
    var box = $('people');
    box.innerHTML = '';
    data.people.forEach(function (p) {
      var face = data.faceAge ? img(p.id, data.faceAge, 'thumb', true) : null;
      var idx = selected.indexOf(p.id);
      var b = el('button', {
        class: 'person', type: 'button', 'aria-pressed': idx >= 0 ? 'true' : 'false',
        onclick: function () { toggle(p.id); }
      }, [
        face || el('span', { class: 'noface' }),
        el('span', { text: p.name }),
        el('span', { class: 'badge', text: idx >= 0 ? String(idx + 1) : '' })
      ]);
      box.appendChild(b);
    });
  }

  function toggle(id) {
    var i = selected.indexOf(id);
    if (i >= 0) selected.splice(i, 1);
    else {
      selected.push(id);
      if (selected.length > 2) selected.shift();
    }
    update();
  }

  /* ---------- everyone grid ---------- */
  function renderGrid() {
    var wrap = $('grid');
    wrap.innerHTML = '';
    var g = el('div', { class: 'grid' });
    g.style.gridTemplateColumns = 'auto repeat(' + data.people.length + ', var(--tile))';
    g.appendChild(el('div', { class: 'corner' }));
    data.people.forEach(function (p) {
      g.appendChild(el('div', {
        class: 'colhead', title: 'Compare ' + p.name, text: p.name,
        onclick: function () { toggle(p.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }
      }));
    });
    data.ages.forEach(function (a) {
      g.appendChild(el('div', { class: 'rowhead', text: a.label }));
      data.people.forEach(function (p) {
        var im = img(p.id, a.id, 'thumb');
        if (im) {
          g.appendChild(el('button', {
            class: 'tile', type: 'button', 'aria-label': p.name + ', ' + a.label,
            onclick: function () { openLightbox(p.id, a.id); }
          }, [im]));
        } else {
          g.appendChild(el('div', { class: 'tile', 'aria-hidden': 'true' }));
        }
      });
    });
    wrap.appendChild(g);
  }

  /* ---------- compare two ---------- */
  function renderCompare() {
    var box = $('compare');
    box.innerHTML = '';
    var a = person(selected[0]), b = person(selected[1]);
    box.appendChild(el('div', { class: 'cmp-head' }, [el('div', { text: a.name }), el('div', { text: b.name })]));
    var shown = 0;
    data.ages.forEach(function (ag) {
      var pa = photo(a.id, ag.id), pb = photo(b.id, ag.id);
      if (!pa && !pb) return;
      if (onlyBoth && !(pa && pb)) return;
      shown++;
      box.appendChild(el('div', { class: 'cmp-age', text: ag.label }));
      box.appendChild(el('div', { class: 'cmp-row' }, [frame(a, ag), frame(b, ag)]));
    });
    if (!shown) box.appendChild(el('p', { class: 'empty-note', text: 'No matching ages yet.' }));
  }
  function frame(p, ag) {
    var im = img(p.id, ag.id, 'display');
    if (!im) return el('div', { class: 'frame', text: 'No photo yet' });
    return el('button', {
      class: 'frame', type: 'button', 'aria-label': p.name + ', ' + ag.label,
      onclick: function () { openLightbox(p.id, ag.id); }
    }, [im]);
  }

  /* ---------- lightbox ---------- */
  function openLightbox(pid, aid) {
    $('lb-img').src = src(pid, aid, 'display');
    $('lb-img').alt = person(pid).name + ', ' + age(aid).label;
    $('lb-cap').textContent = person(pid).name + ' · ' + age(aid).label;
    $('lb-full').href = src(pid, aid, 'full');
    $('lightbox').hidden = false;
    $('lb-close').focus();
  }
  function closeLightbox() { $('lightbox').hidden = true; $('lb-img').removeAttribute('src'); }

  /* ---------- state ---------- */
  function update() {
    renderPeople();
    var comparing = selected.length === 2;
    $('grid').hidden = comparing;
    $('compare').hidden = !comparing;
    $('only-both-wrap').hidden = !comparing;
    $('show-all').disabled = !comparing && selected.length === 0;
    $('show-all').textContent = comparing ? 'Show everyone' : (selected.length ? 'Clear selection' : 'Showing everyone');
    $('hint').textContent = comparing
      ? 'Tap a photo to see it larger. Tap a name to swap someone out.'
      : (selected.length === 1 ? 'Now pick one more person.' : 'Pick any two people to see them side by side at the same ages.');
    if (comparing) renderCompare();
    var h = comparing ? '#compare=' + selected.join(',') : '';
    if (location.hash !== h) history.replaceState(null, '', h || location.pathname + location.search);
  }

  function readHash() {
    var m = /compare=([^&]+)/.exec(location.hash);
    if (!m) return;
    selected = m[1].split(',').filter(function (id) { return person(id); }).slice(0, 2);
  }

  $('show-all').addEventListener('click', function () { selected = []; update(); });
  $('only-both').addEventListener('change', function (e) { onlyBoth = e.target.checked; update(); });
  $('lb-close').addEventListener('click', closeLightbox);
  $('lightbox').addEventListener('click', function (e) { if (e.target.id === 'lightbox') closeLightbox(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLightbox(); });

  fetch('site.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
    data = d;
    data.photos = data.photos || {};
    document.title = d.title || document.title;
    $('title').textContent = d.title || '';
    $('caption').textContent = d.caption || '';
    $('credit').textContent = d.credit || '';
    if (d.editUrl) { $('edit-link').href = d.editUrl; $('edit-link').hidden = false; }
    $('loading').hidden = true;
    readHash();
    renderGrid();
    update();
  }).catch(function () {
    $('loading').textContent = 'Could not load the photos. Please try again later.';
  });
})();
