// Leaderboard: ILL completion, TPLL cards, holo cards, rarest pull, achievement points.
(function (ILL) {
  'use strict';
  const { h, fmt, pct } = ILL.u;
  const D = ILL.data;
  const TABS = [['owned', 'Completion'], ['tp', 'TPLL'], ['holo', 'Holo cards'], ['best', 'Rarest pull'], ['ap', 'Awards']];
  let tab = 'owned';

  function value(row) {
    if (tab === 'owned') return [fmt(row.owned) + ' cards', pct(row.owned, D.levels.length) + '% of the ILL'];
    if (tab === 'tp') return [fmt(row.tp || 0) + ' cards', pct(row.tp || 0, D.tpll.length) + '% of the TPLL'];
    if (tab === 'holo') return [fmt(row.holo) + ' holo', fmt(row.owned) + ' ILL cards'];
    if (tab === 'ap') return ['★ ' + fmt(row.ap || 0), 'achievement points'];
    const lv = D.byRank.get(row.best);
    return lv ? ['#' + lv.rank, lv.name] : ['—', 'no pulls yet'];
  }

  function render(view) {
    const body = h('ol.board', { id: 'board', 'aria-live': 'polite' }, h('li.muted', 'Loading…'));
    const tabs = h('div.tabs-row', { role: 'tablist' }, TABS.map(([k, label]) => h('button.tab' + (k === tab ? '.on' : ''),
      { type: 'button', role: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; view.textContent = ''; render(view); } }, label)));
    view.append(h('section.page.board-page',
      h('div.page-head', h('h1', 'Leaderboard'), h('p.muted', 'Top 50 collectors. Only nicknames are shown.')),
      tabs, body));
    let alive = true;
    ILL.store.board(tab, 50).then((rows) => {
      if (!alive) return;
      rows = rows.filter((r) => (tab !== 'best' || r.best < 99999) && (tab !== 'tp' || r.tp > 0) && (tab !== 'ap' || r.ap > 0));
      body.textContent = '';
      if (!rows.length) body.appendChild(h('li.muted', 'Nobody here yet — be the first!'));
      const me = ILL.store.user && ILL.store.user.uid;
      rows.forEach((r, i) => {
        const [main, sub] = value(r), lv = tab === 'best' ? D.byRank.get(r.best) : null;
        const title = ILL.ach.title(r.title);
        body.appendChild(h('li.row' + (r.uid === me ? '.me' : '') + (i < 3 ? '.top' + (i + 1) : ''),
          h('span.pos', String(i + 1)), ILL.art.cube(r.icon | 0, 38),
          h('span.who', h('b', String(r.name || 'Player').slice(0, 20), r.uid === me ? h('small', ' (you)') : null), title ? h('em.ptitle', title) : null),
          h('span.val', h('b', { style: lv ? { color: lv.rarity.color } : null }, main), h('small', sub))));
      });
    }).catch((e) => { if (alive) { body.textContent = ''; body.appendChild(h('li.muted', 'Could not load the leaderboard (' + (e.code || e.message) + ').')); } });
    return () => { alive = false; };
  }

  ILL.pages.leaderboard = { title: 'Leaderboard', render, still: true };
})(window.ILL);
