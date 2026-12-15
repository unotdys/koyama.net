/* thenandthem: viewer. Reads site.json next to this file. No build step, no dependencies. */
(function () {
  'use strict';

  var data = null;
  var selected = [];          // person ids, in the order they were picked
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
    else selected.push(id);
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

  /* ---------- compare (two or more people) ---------- */
  function renderCompare() {
    var box = $('compare');
    box.innerHTML = '';
    var ps = selected.map(person);
    var n = ps.length;
    var many = n >= 3;
    var size = many ? 'thumb' : 'display';
    box.style.setProperty('--n', n);
    box.classList.toggle('many', many);
    var inner = el('div', { class: 'cmp-inner' });
    inner.appendChild(el('div', { class: 'cmp-head' }, ps.map(function (p) { return el('div', { text: p.name }); })));
    var shown = 0;
    data.ages.forEach(function (ag) {
      var have = ps.filter(function (p) { return photo(p.id, ag.id); }).length;
      if (!have) return;
      if (onlyBoth && have < n) return;
      shown++;
      inner.appendChild(el('div', { class: 'cmp-age' }, [el('span', { text: ag.label })]));
      inner.appendChild(el('div', { class: 'cmp-row' }, ps.map(function (p) { return frame(p, ag, size, many); })));
    });
    if (!shown) inner.appendChild(el('p', { class: 'empty-note', text: 'No matching ages yet.' }));
    box.appendChild(inner);
    fitCompare();
  }
  function fitCompare() {
    var box = $('compare');
    box.classList.remove('scrolls');
    var inner = box.querySelector('.cmp-inner');
    if (inner && inner.scrollWidth > box.clientWidth + 1) box.classList.add('scrolls');
  }
  function frame(p, ag, size, caption) {
    var im = img(p.id, ag.id, size);
    var f = im
      ? el('button', {
          class: 'frame', type: 'button', 'aria-label': p.name + ', ' + ag.label,
          onclick: function () { openLightbox(p.id, ag.id); }
        }, [im])
      : el('div', { class: 'frame', text: 'No photo yet' });
    if (!caption) return f;
    return el('div', { class: 'cell' }, [f, el('div', { class: 'cell-name', text: p.name })]);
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
    var comparing = selected.length >= 2;
    $('grid').hidden = comparing;
    $('compare').hidden = !comparing;
    $('only-both-wrap').hidden = !comparing;
    $('show-all').disabled = !comparing && selected.length === 0;
    $('show-all').textContent = comparing ? 'Show everyone' : (selected.length ? 'Clear selection' : 'Showing everyone');
    $('hint').textContent = comparing
      ? 'Tap a photo to see it larger. Tap a name to add or remove someone.'
      : (selected.length === 1 ? 'Now pick at least one more person.' : 'Pick two or more people to see them side by side at the same ages.');
    $('only-both-text').textContent = selected.length > 2 ? 'Only ages where everyone picked has a photo' : 'Only ages where both have a photo';
    if (comparing) renderCompare();
    var h = comparing ? '#compare=' + selected.join(',') : '';
    if (location.hash !== h) history.replaceState(null, '', h || location.pathname + location.search);
  }

  function readHash() {
    var m = /compare=([^&]+)/.exec(location.hash);
    if (!m) return;
    selected = m[1].split(',').filter(function (id, i, a) { return person(id) && a.indexOf(id) === i; });
  }

  $('show-all').addEventListener('click', function () { selected = []; update(); });
  $('only-both').addEventListener('change', function (e) { onlyBoth = e.target.checked; update(); });
  $('lb-close').addEventListener('click', closeLightbox);
  $('lightbox').addEventListener('click', function (e) { if (e.target.id === 'lightbox') closeLightbox(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeLightbox(); });
  window.addEventListener('resize', function () { if (!$('compare').hidden) fitCompare(); });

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
