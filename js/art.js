// Drawn-in-code art: the logo, player cube icons, card faces, card backs, set symbols, medals and placeholder thumbnails.
(function (ILL) {
  'use strict';
  const { h, hashStr } = ILL.u;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = (markup, cls) => {
    const t = document.createElement('template');
    t.innerHTML = markup.trim();
    const el = t.content.firstChild;
    if (cls) el.setAttribute('class', cls);
    return el;
  };

  // The ILL Gacha mark: a cracked cube with an RGB-split glitch, plus the word mark.
  const MARK = '<g><rect x="6" y="6" width="52" height="52" rx="9" fill="#0d0a1c" stroke="currentColor" stroke-width="4"/>' +
    '<rect x="18" y="18" width="28" height="28" rx="4" fill="none" stroke="currentColor" stroke-width="3" opacity=".8"/>' +
    '<path d="M36 4 L28 24 L38 30 L24 60" fill="none" stroke="#07050f" stroke-width="6" stroke-linejoin="round"/>' +
    '<path d="M36 4 L28 24 L38 30 L24 60" fill="none" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></g>';
  function logo(withText) {
    const w = withText ? 236 : 64;
    return svg('<svg xmlns="' + NS + '" viewBox="0 0 ' + w + ' 64" role="img" aria-label="ILL Gacha">' +
      '<g transform="translate(-2 1)" style="color:#2ef2ff" opacity=".85">' + MARK + '</g>' +
      '<g transform="translate(2 -1)" style="color:#ff2fb3" opacity=".85">' + MARK + '</g>' +
      '<g style="color:#f3f0ff">' + MARK + '</g>' +
      (withText ? '<text x="72" y="44" class="logo-ill" fill="#ff2fb3" transform="translate(2 0)">ILL</text>' +
        '<text x="72" y="44" class="logo-ill" fill="#2ef2ff" transform="translate(-2 0)">ILL</text>' +
        '<text x="72" y="44" class="logo-ill" fill="#f3f0ff">ILL</text>' +
        '<text x="140" y="43" class="logo-gacha" fill="#f3f0ff">GACHA</text>' +
        '<rect x="140" y="49" width="88" height="4" fill="url(#lg)"/><defs><linearGradient id="lg"><stop offset="0" stop-color="#2ef2ff"/>' +
        '<stop offset="1" stop-color="#ff2fb3"/></linearGradient></defs>' : '') + '</svg>', 'logo');
  }

  // Set symbols: ILL = the cracked cube, TPLL = an omega in a ring (the first infinite ordinal).
  function setMark(set, size) {
    const s = size || 20;
    if (set === 'tpll') {
      return svg('<svg xmlns="' + NS + '" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="2"/>' +
        '<path d="M6.5 16.5h3.2c-2-1.2-3-3-3-5 0-3 2.3-5 5.3-5s5.3 2 5.3 5c0 2-1 3.8-3 5h3.2" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>', 'set-mark');
    }
    return svg('<svg xmlns="' + NS + '" viewBox="0 0 24 24" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<rect x="2.5" y="2.5" width="19" height="19" rx="3.5" fill="none" stroke="currentColor" stroke-width="2"/>' +
      '<path d="M13.5 1.5 10.5 9l3.8 2.2L9 22.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>', 'set-mark');
  }

  // Player icons: 48 original cube faces (8 colour pairs x 6 faces). 0-15 are free, the rest come from achievements.
  const PAIRS = [['#2ef2ff', '#1b2a6b'], ['#ff2fb3', '#4a0d3b'], ['#ffd23f', '#6b3b00'], ['#33e08a', '#0b4a2a'],
    ['#b65cff', '#2a0f55'], ['#ff6a3d', '#5a1500'], ['#f3f0ff', '#33304a'], ['#3a9bff', '#0a2550']];
  const FACES = [
    (b) => '<rect x="17" y="22" width="8" height="10" fill="' + b + '"/><rect x="39" y="22" width="8" height="10" fill="' + b + '"/><rect x="20" y="40" width="24" height="5" fill="' + b + '"/>',
    (b) => '<path d="M15 26 l10 -5 v8 z M49 26 l-10 -5 v8 z" fill="' + b + '"/><path d="M20 42 q12 8 24 0" stroke="' + b + '" stroke-width="5" fill="none"/>',
    (b) => '<circle cx="22" cy="26" r="5" fill="' + b + '"/><circle cx="42" cy="26" r="5" fill="' + b + '"/><circle cx="32" cy="43" r="5" fill="none" stroke="' + b + '" stroke-width="4"/>',
    (b) => '<rect x="12" y="22" width="40" height="9" rx="2" fill="' + b + '"/><rect x="16" y="25" width="10" height="3" fill="#fff" opacity=".85"/><path d="M24 44h16" stroke="' + b + '" stroke-width="4"/>',
    (b) => '<path d="M16 20l10 10M26 20l-10 10M38 20l10 10M48 20l-10 10" stroke="' + b + '" stroke-width="4"/><path d="M16 44l6-5 5 5 5-5 5 5 5-5 6 5" stroke="' + b + '" stroke-width="4" fill="none" stroke-linejoin="round"/>',
    (b) => '<circle cx="32" cy="27" r="10" fill="' + b + '"/><circle cx="35" cy="24" r="3.5" fill="#fff"/><path d="M20 41h24v6H20z" fill="' + b + '"/><path d="M25 41v6M32 41v6M39 41v6" stroke="#fff" stroke-width="2" opacity=".8"/>'
  ];
  const ICON_COUNT = PAIRS.length * FACES.length;
  function cube(i, size) {
    i = Math.max(0, Math.min(ICON_COUNT - 1, i | 0));
    const [a, b] = PAIRS[i % 8];
    return svg('<svg xmlns="' + NS + '" viewBox="0 0 64 64" width="' + (size || 40) + '" height="' + (size || 40) + '" aria-hidden="true">' +
      '<rect x="3" y="3" width="58" height="58" rx="6" fill="' + b + '"/><rect x="8" y="8" width="48" height="48" rx="3" fill="' + a + '"/>' + FACES[Math.floor(i / 8)](b) + '</svg>', 'cube');
  }

  // Placeholder thumbnail when a level has no video (or the image fails): gradient + spikes + name.
  function placeholder(lv) {
    const x = hashStr(lv.name + lv.id);
    const tp = lv.set === 'tpll';
    const h1 = tp ? 205 + x % 30 : x % 360, h2 = tp ? 40 + (x >> 9) % 20 : (h1 + 40 + (x >> 9) % 120) % 360;
    const spikes = Array.from({ length: 9 }, (_, i) => {
      const s = 8 + ((x >> (i % 16)) & 7) * 3, px = i * 36 + ((x >> i) & 15);
      return '<path d="M' + px + ' 180 l' + s / 2 + ' -' + s * 1.6 + ' l' + s / 2 + ' ' + s * 1.6 + 'z" fill="#07050f" opacity=".75"/>';
    }).join('');
    const name = lv.name.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    return svg('<svg xmlns="' + NS + '" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      '<defs><linearGradient id="g' + x + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(' + h1 + ' 85% ' + (tp ? 30 : 45) + '%)"/>' +
      '<stop offset="1" stop-color="hsl(' + h2 + ' 80% ' + (tp ? 40 : 18) + '%)"/></linearGradient></defs><rect width="320" height="180" fill="url(#g' + x + ')"/>' +
      '<g opacity=".18" stroke="#fff">' + [40, 80, 120, 160, 200, 240, 280].map((v) => '<path d="M' + v + ' 0v180"/>').join('') + '</g>' + spikes +
      '<text x="160" y="92" text-anchor="middle" class="ph-text">' + name + '</text></svg>', 'ph');
  }

  function artFor(lv) {
    const box = h('div.card-art');
    const src = ILL.data.thumb(lv);
    if (!src) { box.appendChild(placeholder(lv)); return box; }
    const img = h('img', { src, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer', draggable: 'false' });
    img.addEventListener('error', () => { img.replaceWith(placeholder(lv)); }, { once: true });
    box.appendChild(img);
    return box;
  }

  // TPLL notation with real sub/superscripts.
  function note(lv) {
    return h('span.note', (lv.note || []).map(([k, t]) => (k === 'sub' ? h('sub', t) : k === 'sup' ? h('sup', t) : t)));
  }

  // The best run as a Geometry Dash style progress bar: the lit part is the run (from a% to b%).
  function runBar(lv) {
    const best = lv.best;
    const a = best ? Math.max(0, Math.min(100, best[1] || 0)) : 0, b = best ? Math.max(a, Math.min(100, best[2] || 0)) : 0;
    const label = !best ? 'No runs yet' : lv.unbeaten ? 'Best ' + (a ? a + '–' : '') + b + '%' : 'Cleared by ' + best[0];
    return h('div.run' + (lv.unbeaten ? '' : '.done'),
      h('div.run-bar', h('i', { style: { left: a + '%', width: Math.max(lv.unbeaten ? 1.2 : 100, b - a) + '%' } })),
      h('span.run-txt', label));
  }

  // A full card face. opts: {holo, count, locked, isNew, onclick}
  function card(lv, opts) {
    const o = opts || {};
    const r = lv.rarity, tp = lv.set === 'tpll', S = ILL.data.set(lv.set);
    const label = (o.locked ? 'Not collected: ' : '') + lv.name + ', ' + S.short + ' #' + lv.rank + ', ' + r.name + (o.holo ? ', holo' : '');
    const status = tp ? h('span.status.kind', lv.type || 'Counter')
      : lv.unbeaten ? h('span.status.unbeaten', 'Unbeaten') : h('span.status.cleared', 'Cleared');
    const el = h((o.onclick ? 'button' : 'div') + '.card.r-' + r.key + '.set-' + lv.set + (o.holo ? '.holo' : '') + (o.locked ? '.locked' : ''),
      { 'data-id': lv.id, type: o.onclick ? 'button' : null, onclick: o.onclick || null, 'aria-label': label },
      h('div.card-in',
        h('div.card-head', h('span.card-name', lv.name), h('span.gem', { title: r.name })),
        h('div.art-wrap', artFor(lv), h('span.rank', '#' + lv.rank)),
        h('div.card-type', setMark(lv.set, 12), h('span', S.short + ' · ' + r.name), h('span.type-r', tp ? (lv.unit || 'FPS') : lv.fps ? lv.fps + ' FPS' : '')),
        h('div.card-box',
          h('div.card-by', 'by ' + ILL.data.creators(lv)),
          tp ? h('div.card-note', note(lv)) : runBar(lv)),
        h('div.card-foot', status, h('span.num', ILL.data.num(lv)))),
      o.holo ? h('div.holo-layer') : null,
      o.count > 1 ? h('span.count', '×' + o.count) : null,
      o.isNew ? h('span.new', 'NEW') : null,
      o.locked ? h('span.lock', { 'aria-hidden': 'true' }, '?') : null);
    return el;
  }

  function back(rarityKey, set) {
    const tp = set === 'tpll';
    return h('div.card.back' + (tp ? '.back-tpll' : '') + (rarityKey ? '.hint-' + rarityKey : ''),
      h('div.card-in', tp ? h('span.back-omega', 'ω') : logo(false), h('span.back-txt', tp ? 'TPLL' : 'ILL GACHA')));
  }

  // Achievement medal: a hexagon in the tier colour with a glyph.
  const TIER = { bronze: ['#e3a06b', '#6b3a17'], silver: ['#e8ecf7', '#5a6378'], gold: ['#ffd76a', '#8a5a00'], diamond: ['#9ff9ff', '#1f5f8a'] };
  function medal(tier, glyph, size, locked) {
    const [a, b] = locked ? ['#3a3560', '#1a1630'] : TIER[tier] || TIER.bronze;
    const s = size || 48;
    const g = String(glyph || '★').replace(/[&<>]/g, '');
    return svg('<svg xmlns="' + NS + '" viewBox="0 0 64 64" width="' + s + '" height="' + s + '" aria-hidden="true">' +
      '<path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" fill="' + b + '"/>' +
      '<path d="M32 8 52.5 20v24L32 56 11.5 44V20z" fill="' + a + '"/>' +
      '<path d="M32 8 52.5 20v12H11.5V20z" fill="#fff" opacity=".18"/>' +
      '<text x="32" y="41" text-anchor="middle" class="medal-g" fill="' + b + '">' + g + '</text></svg>', 'medal' + (locked ? ' locked' : ''));
  }

  // Holo cards shimmer with the pointer.
  document.addEventListener('pointermove', (e) => {
    const c = e.target.closest && e.target.closest('.card.holo');
    if (!c) return;
    const b = c.getBoundingClientRect();
    c.style.setProperty('--mx', ((e.clientX - b.left) / b.width * 100).toFixed(1) + '%');
    c.style.setProperty('--my', ((e.clientY - b.top) / b.height * 100).toFixed(1) + '%');
  }, { passive: true });

  ILL.art = { logo, cube, card, back, placeholder, svg, setMark, note, medal, ICON_COUNT };
})(window.ILL);
