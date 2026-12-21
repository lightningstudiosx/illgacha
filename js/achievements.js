// Achievements: worked out from your save (nothing extra is stored), each worth points.
// Many unlock a player icon or a title. Titles and icons are saved in your profile; the list below must only ever grow
// (title numbers and icon numbers are stored, so never reorder or remove entries).
(function (ILL) {
  'use strict';
  const { h, fmt } = ILL.u;
  const D = ILL.data;

  const TITLES = [null, 'Pack Rat', 'Tear Machine', 'Archivist', 'The Impossible', 'Mythic', 'Top Ten', 'Holo Hunter', 'Googologist',
    'Theoretically Possible', 'Forgemaster', 'Superfan', 'Time Traveller', 'So Close', 'Collector', 'Ordinal', 'Dust Devil', 'Rookie'];

  const GROUPS = [['packs', 'Packs', '▣'], ['ill', 'ILL collection', '◆'], ['rarity', 'Rarity', '✦'], ['holo', 'Holo', '✧'],
    ['tpll', 'TPLL', 'ω'], ['craft', 'Crafting', '⚒'], ['quirk', 'Oddities', '!']];

  // [id, group, name, description, need, value(ctx), points, reward]   reward: {icon: n} or {title: n}
  const LIST = [
    ['p1', 'packs', 'First Tear', 'Open your first pack', 1, (c) => c.opened, 10, { title: 17 }],
    ['p2', 'packs', 'Snack Pack', 'Open 10 packs', 10, (c) => c.opened, 15, { icon: 16 }],
    ['p3', 'packs', 'Pack Rat', 'Open 50 packs', 50, (c) => c.opened, 30, { title: 1 }],
    ['p4', 'packs', 'Shredder', 'Open 150 packs', 150, (c) => c.opened, 50, { icon: 17 }],
    ['p5', 'packs', 'Tear Machine', 'Open 500 packs', 500, (c) => c.opened, 100, { title: 2 }],
    ['p6', 'packs', 'Wrapper Mountain', 'Open 1,000 packs', 1000, (c) => c.opened, 200, { icon: 18 }],
    ['c1', 'ill', 'Getting Started', 'Own 10 different ILL cards', 10, (c) => c.ill, 10],
    ['c2', 'ill', 'Binder Filler', 'Own 50 different ILL cards', 50, (c) => c.ill, 20, { icon: 19 }],
    ['c3', 'ill', 'Collector', 'Own 150 different ILL cards', 150, (c) => c.ill, 30, { title: 14 }],
    ['c4', 'ill', 'Deep Archive', 'Own 400 different ILL cards', 400, (c) => c.ill, 60, { icon: 20 }],
    ['c5', 'ill', 'Archivist', 'Own 900 different ILL cards', 900, (c) => c.ill, 100, { title: 3 }],
    ['c6', 'ill', 'Most of the List', 'Own 1,500 different ILL cards', 1500, (c) => c.ill, 200, { icon: 21 }],
    ['c7', 'ill', 'The Impossible', 'Own every card in the ILL set', () => D.levels.length, (c) => c.ill, 500, { title: 4 }],
    ['r1', 'rarity', 'Rare Find', 'Own a Rare card', 1, (c) => c.rar.rare, 10],
    ['r2', 'rarity', 'Epic Moment', 'Own an Epic card', 1, (c) => c.rar.epic, 20, { icon: 22 }],
    ['r3', 'rarity', 'Legend', 'Own a Legendary card', 1, (c) => c.rar.legendary, 40, { icon: 23 }],
    ['r4', 'rarity', 'Mythic', 'Own a Mythic card', 1, (c) => c.rar.mythic, 80, { title: 5 }],
    ['r5', 'rarity', 'Top Ten', 'Own all 10 ILL Mythics', 10, (c) => c.illMythic, 300, { title: 6 }],
    ['r6', 'rarity', 'Number One', 'Own ILL #1', 1, (c) => c.illOne, 150, { icon: 24 }],
    ['r7', 'rarity', 'Gold Rush', 'Own 10 Legendary ILL cards', 10, (c) => c.illLegendary, 80, { icon: 25 }],
    ['h1', 'holo', 'Shiny!', 'Own a holo card', 1, (c) => c.holo, 15, { icon: 26 }],
    ['h2', 'holo', 'Prism', 'Own 10 holo cards', 10, (c) => c.holo, 30],
    ['h3', 'holo', 'Holo Hunter', 'Own 50 holo cards', 50, (c) => c.holo, 80, { title: 7 }],
    ['h4', 'holo', 'Blinding', 'Own a holo Legendary or Mythic', 1, (c) => c.holoTop, 120, { icon: 27 }],
    ['t1', 'tpll', 'Beyond Impossible', 'Unlock TPLL packs (own ' + D.TPLL_UNLOCK + ' ILL cards)', D.TPLL_UNLOCK, (c) => c.ill, 20, { icon: 28 }],
    ['t2', 'tpll', 'First Ordinal', 'Pull your first TPLL card', 1, (c) => c.tp, 20, { title: 15 }],
    ['t3', 'tpll', 'Fast-Growing', 'Own 25 different TPLL cards', 25, (c) => c.tp, 40, { icon: 29 }],
    ['t4', 'tpll', 'Googologist', 'Own 80 different TPLL cards', 80, (c) => c.tp, 80, { title: 8 }],
    ['t5', 'tpll', 'Theoretically Possible', 'Own every card in the TPLL set', () => D.tpll.length, (c) => c.tp, 400, { title: 9 }],
    ['t6', 'tpll', 'Top of Everything', 'Own TPLL #1', 1, (c) => c.tpOne, 150, { icon: 30 }],
    ['t7', 'tpll', 'Transfinite', 'Own a TPLL Mythic', 1, (c) => c.tpMythic, 80, { icon: 31 }],
    ['k1', 'craft', 'Dust to Dust', 'Turn a duplicate into dust', 1, (c) => c.dusted, 10],
    ['k2', 'craft', 'Dust Devil', 'Dust 100 duplicate copies', 100, (c) => c.dusted, 40, { title: 16 }],
    ['k3', 'craft', 'Hand-Made', 'Craft a card', 1, (c) => c.crafted, 20, { icon: 32 }],
    ['k4', 'craft', 'Forgemaster', 'Craft 10 cards', 10, (c) => c.crafted, 60, { title: 10 }],
    ['k5', 'craft', 'Savings', 'Have 1,000 dust at once', 1000, (c) => c.dust, 40, { icon: 33 }],
    ['q1', 'quirk', 'Stack of Ten', 'Own 10 copies of one card', 10, (c) => c.maxN, 30, { icon: 34 }],
    ['q2', 'quirk', 'Unbeaten Gallery', 'Own 100 unbeaten ILL levels', 100, (c) => c.unbeaten, 40, { icon: 35 }],
    ['q3', 'quirk', 'Somebody Did It', 'Own 25 ILL levels that were cleared', 25, (c) => c.cleared, 30, { icon: 36 }],
    ['q4', 'quirk', '6000 FPS', 'Own an ILL level listed at 6,000 FPS or more', 1, (c) => c.fps6k, 30, { icon: 37 }],
    ['q5', 'quirk', 'Time Traveller', 'Own ILL levels from 10 different years', 10, (c) => c.years, 40, { title: 12 }],
    ['q6', 'quirk', 'Superfan', 'Own 10 levels by the same creator', 10, (c) => c.fan, 50, { title: 11 }],
    ['q7', 'quirk', 'Zero Point', 'Own an unbeaten level whose best run is under 1%', 1, (c) => c.under1, 20, { icon: 38 }],
    ['q8', 'quirk', 'So Close', 'Own an unbeaten level with a best run of 75% or more', 1, (c) => c.over75, 60, { title: 13 }],
    ['q9', 'quirk', 'Code Breaker', 'Redeem a code', 1, (c) => c.codes, 15, { icon: 39 }]
  ].map(([id, group, name, desc, need, val, pts, reward]) => ({ id, group, name, desc, need, val, pts, reward: reward || null }));

  // Icons 40-47 come from achievement points.
  const POINT_ICONS = [[100, 40], [250, 41], [500, 42], [750, 43], [1000, 44], [1500, 45], [2000, 46], [3000, 47]];
  const FREE_ICONS = 16;
  const tierOf = (pts) => (pts <= 15 ? 'bronze' : pts <= 40 ? 'silver' : pts <= 100 ? 'gold' : 'diamond');
  const glyphOf = (a) => GROUPS.find((g) => g[0] === a.group)[2];
  const needOf = (a) => (typeof a.need === 'function' ? a.need() : a.need);
  const MAX_POINTS = LIST.reduce((s, a) => s + a.pts, 0);

  function context(doc) {
    const cards = (doc && doc.cards) || {}, st = (doc && doc.stats) || {};
    const c = { opened: st.opened || 0, crafted: st.crafted || 0, dusted: st.dusted || 0, dust: (doc && doc.dust) || 0,
      codes: Object.keys((doc && doc.redeemed) || {}).length, ill: 0, tp: 0, holo: 0, holoTop: 0, maxN: 0,
      rar: { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0, mythic: 0 }, illMythic: 0, illLegendary: 0, illOne: 0,
      tpOne: 0, tpMythic: 0, unbeaten: 0, cleared: 0, fps6k: 0, under1: 0, over75: 0, years: 0, fan: 0 };
    const years = new Set(), fans = new Map();
    for (const id in cards) {
      const lv = D.get(id), m = cards[id];
      if (!lv) continue;
      const rk = lv.rarity.key;
      c.rar[rk]++;
      c.maxN = Math.max(c.maxN, m.n || 0);
      if (m.holo > 0) { c.holo++; if (rk === 'legendary' || rk === 'mythic') c.holoTop = 1; }
      (lv.creators || []).forEach((n) => fans.set(n, (fans.get(n) || 0) + 1));
      if (lv.set === 'tpll') {
        c.tp++;
        if (lv.rank === 1) c.tpOne = 1;
        if (rk === 'mythic') c.tpMythic = 1;
        continue;
      }
      c.ill++;
      if (rk === 'mythic') c.illMythic++;
      if (rk === 'legendary') c.illLegendary++;
      if (lv.rank === 1) c.illOne = 1;
      if (lv.unbeaten) c.unbeaten++; else c.cleared++;
      if ((lv.fps || 0) >= 6000) c.fps6k = 1;
      if (lv.year) years.add(lv.year);
      if (lv.unbeaten && lv.best) {
        const span = lv.best[2] - lv.best[1];
        if (span < 1) c.under1 = 1;
        if (span >= 75) c.over75 = 1;
      }
    }
    c.years = years.size;
    fans.forEach((n) => { if (n > c.fan) c.fan = n; });
    return c;
  }

  function compute(doc) {
    const c = context(doc);
    let points = 0;
    const icons = new Set(Array.from({ length: FREE_ICONS }, (_, i) => i)), titles = new Set([0]);
    const list = LIST.map((a) => {
      const need = needOf(a), have = Math.min(need, a.val(c) || 0), done = need > 0 && have >= need;
      if (done) {
        points += a.pts;
        if (a.reward && a.reward.icon != null) icons.add(a.reward.icon);
        if (a.reward && a.reward.title != null) titles.add(a.reward.title);
      }
      return { a, need, have, done };
    });
    POINT_ICONS.forEach(([p, i]) => { if (points >= p) icons.add(i); });
    return { list, points, icons, titles, done: list.filter((x) => x.done).length };
  }

  // What unlocks each icon (for the profile icon picker).
  function iconReq(i) {
    if (i < FREE_ICONS) return null;
    const a = LIST.find((x) => x.reward && x.reward.icon === i);
    if (a) return 'Achievement: ' + a.name;
    const p = POINT_ICONS.find((x) => x[1] === i);
    return p ? fmt(p[0]) + ' achievement points' : 'Locked';
  }
  function titleReq(t) {
    const a = LIST.find((x) => x.reward && x.reward.title === t);
    return a ? 'Achievement: ' + a.name : '';
  }

  // Little pop-ups in the corner when something new unlocks.
  function pop(a) {
    let box = document.getElementById('achPops');
    if (!box) { box = h('div', { id: 'achPops', 'aria-live': 'polite' }); document.body.appendChild(box); }
    const reward = a.reward ? (a.reward.icon != null ? 'New icon unlocked' : 'New title: ' + TITLES[a.reward.title]) : null;
    const el = h('a.ach-pop.t-' + tierOf(a.pts), { href: '#/awards' }, ILL.art.medal(tierOf(a.pts), glyphOf(a), 46),
      h('span', h('small', 'Achievement unlocked · +' + a.pts), h('b', a.name), reward ? h('em', reward) : null));
    box.appendChild(el);
    setTimeout(() => el.classList.add('out'), 4600);
    setTimeout(() => el.remove(), 5200);
  }

  const seenKey = (uid) => 'illgacha.ach.' + uid;
  // force: called by the pack show once every card is face up (until then a pop-up would spoil the pull).
  function check(force) {
    const s = ILL.store, doc = s && s.doc;
    if (!s || !s.user || !doc || !doc.profile) return;
    if (ILL.ui && ILL.ui.packOpen && !force) return;
    const r = compute(doc), done = r.list.filter((x) => x.done).map((x) => x.a.id);
    const seen = ILL.u.store.get(seenKey(s.user.uid), null);
    ILL.u.store.set(seenKey(s.user.uid), done);
    if (!seen) return;                       // first visit with achievements: no flood of pop-ups for old progress
    const fresh = r.list.filter((x) => x.done && !seen.includes(x.a.id));
    fresh.slice(0, 4).forEach((x, i) => setTimeout(() => { pop(x.a); ILL.sound.reveal(i ? 'rare' : 'epic', false); }, 700 + i * 900));
    if (fresh.length) ILL.paintHeader && ILL.paintHeader();
  }

  ILL.ach = { LIST, GROUPS, TITLES, POINT_ICONS, FREE_ICONS, MAX_POINTS, compute, check, iconReq, titleReq, tierOf, glyphOf,
    points: (doc) => compute(doc).points, title: (i) => TITLES[i | 0] || null };
})(window.ILL);
