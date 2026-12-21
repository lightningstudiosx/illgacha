// The two card sets - the ILL (data/levels.json) and the TPLL (data/tpll.json) - and everything about rarity.
(function (ILL) {
  'use strict';
  // Rarity comes from the level's place on its list: the higher (harder), the rarer.
  // weight = chance per card slot (out of 100). dust / craft are the same in both sets.
  const RARITIES = [
    { key: 'mythic',    name: 'Mythic',    weight: 0.05, dust: 400, craft: 3200, color: '#ff2f6d' },
    { key: 'legendary', name: 'Legendary', weight: 0.35, dust: 150, craft: 1200, color: '#ffb52e' },
    { key: 'epic',      name: 'Epic',      weight: 1.6,  dust: 60,  craft: 500,  color: '#b65cff' },
    { key: 'rare',      name: 'Rare',      weight: 5,    dust: 25,  craft: 200,  color: '#3a9bff' },
    { key: 'uncommon',  name: 'Uncommon',  weight: 28,   dust: 10,  craft: 80,   color: '#33e08a' },
    { key: 'common',    name: 'Common',    weight: 65,   dust: 5,   craft: 40,   color: '#97a3bd' }
  ];
  // Last list place in each tier, per set (same order as RARITIES).
  const CUTS = { ill: [10, 50, 150, 400, 900, Infinity], tpll: [3, 12, 35, 70, 115, Infinity] };
  const HOLO_CHANCE = 0.04;      // 4% of cards come out holographic
  const HOLO_DUST = 4;           // a holo copy is worth 4x dust
  const TPLL_UNLOCK = 25;        // own this many different ILL cards to open TPLL packs

  const SETS = {
    ill: { key: 'ill', short: 'ILL', name: 'Impossible Levels List', tag: 'Impossible', url: 'https://impossiblelevels.com',
      levels: [], tiers: {}, byRank: new Map(), meta: {} },
    tpll: { key: 'tpll', short: 'TPLL', name: 'Theoretically Possible Levels List', tag: 'Theoretically possible',
      url: 'https://docs.google.com/document/d/1aywNImW5MrDB8XZcqfYH71pyGGy7ZplA6kyaRGQQHWU', levels: [], tiers: {}, byRank: new Map(), meta: {} }
  };

  const D = { RARITIES, CUTS, HOLO_CHANCE, HOLO_DUST, TPLL_UNLOCK, SETS, levels: [], tpll: [], all: [], byId: new Map(),
    byRank: SETS.ill.byRank, tiers: SETS.ill.tiers, meta: SETS.ill.meta };

  D.rarityOf = (rank, set) => RARITIES[CUTS[set || 'ill'].findIndex((upTo) => rank <= upTo)];
  D.rarityKey = (key) => RARITIES.find((r) => r.key === key);
  D.get = (id) => D.byId.get(String(id));
  D.set = (key) => SETS[key] || SETS.ill;
  D.upTo = (set, i) => CUTS[set][i];

  function fill(set, doc) {
    const S = SETS[set];
    S.meta = { source: doc.source, fetched: doc.fetched, count: doc.levels.length };
    S.levels = doc.levels;
    S.levels.forEach((lv) => {
      lv.id = String(lv.id);
      lv.set = set;
      lv.rarity = D.rarityOf(lv.rank, set);
      D.byId.set(lv.id, lv);
      S.byRank.set(lv.rank, lv);
      (S.tiers[lv.rarity.key] = S.tiers[lv.rarity.key] || []).push(lv);
    });
  }

  D.load = async function () {
    const get = async (url) => {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) throw new Error('Could not load ' + url + ' (' + res.status + ')');
      return res.json();
    };
    const [ill, tpll] = await Promise.all([get('data/levels.json'), get('data/tpll.json').catch(() => ({ levels: [] }))]);
    fill('ill', ill);
    fill('tpll', tpll);
    D.levels = SETS.ill.levels;
    D.tpll = SETS.tpll.levels;
    D.all = D.levels.concat(D.tpll);
    D.meta = SETS.ill.meta;
    return D;
  };

  // Pick one card. worstAllowed = index into RARITIES of the WORST rarity allowed (for the guaranteed slot).
  D.roll = function (rand, worstAllowed, set) {
    const tiers = D.set(set).tiers;
    const pool = RARITIES.filter((r, i) => i <= worstAllowed && tiers[r.key] && tiers[r.key].length);
    const total = pool.reduce((s, r) => s + r.weight, 0);
    let x = rand() * total, tier = pool[pool.length - 1];
    for (const r of pool) { if ((x -= r.weight) < 0) { tier = r; break; } }
    const list = tiers[tier.key];
    const lv = list[Math.min(list.length - 1, Math.floor(rand() * list.length))];
    return { id: lv.id, holo: rand() < HOLO_CHANCE };
  };

  // A pack: 5 cards, the last one is always Uncommon or better.
  D.rollPack = function (rand, size, set) {
    const out = [];
    for (let i = 0; i < size; i++) out.push(D.roll(rand, i === size - 1 ? 4 : RARITIES.length - 1, set));
    return out;
  };

  D.thumb = (lv) => (lv && lv.yt ? 'https://i.ytimg.com/vi/' + lv.yt + '/mqdefault.jpg' : null);
  D.creators = (lv, max) => {
    const c = lv.creators || [];
    const n = max || 2;
    return c.length > n ? c.slice(0, n).join(', ') + ' +' + (c.length - n) : c.join(', ');
  };
  D.bestText = (lv) => {
    if (lv.set === 'tpll') return 'Needs ' + D.noteText(lv) + ' ' + (lv.unit || 'FPS');
    if (!lv.best) return 'No runs yet';
    const [who, a, b] = lv.best;
    const span = (a ? a + '–' : '') + b + '%';
    return (lv.unbeaten ? 'Best ' : 'Cleared ') + span + ' by ' + who;
  };
  // TPLL notation as plain text (sub/superscripts flattened) - for labels and search.
  D.noteText = (lv) => (lv.note || []).map(([k, t]) => (k === 'sub' ? '_' : k === 'sup' ? '^' : '') + t).join('');
  D.listUrl = (lv) => (lv.set === 'tpll' ? SETS.tpll.url : 'https://impossiblelevels.com/level/' + lv.id);
  D.num = (lv) => String(lv.rank).padStart(lv.set === 'tpll' ? 3 : 4, '0') + '/' + D.set(lv.set).levels.length;

  ILL.data = D;
})(window.ILL);
