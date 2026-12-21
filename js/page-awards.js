// Awards: every achievement, grouped, with progress and what it unlocks.
(function (ILL) {
  'use strict';
  const { h, fmt } = ILL.u;
  let filter = 'all';

  function reward(a) {
    if (!a.reward) return null;
    if (a.reward.icon != null) return h('span.aw-reward', ILL.art.cube(a.reward.icon, 22), 'Icon');
    return h('span.aw-reward', h('b', '“' + ILL.ach.TITLES[a.reward.title] + '”'), ' title');
  }

  function tile(x) {
    const a = x.a, tier = ILL.ach.tierOf(a.pts), p = x.need ? x.have / x.need : 0;
    return h('li.aw.t-' + tier + (x.done ? '.done' : ''), { 'data-ach': a.id },
      ILL.art.medal(tier, ILL.ach.glyphOf(a), 54, !x.done),
      h('div.aw-body',
        h('div.aw-top', h('b', a.name), h('span.aw-pts', '★ ' + a.pts)),
        h('p', a.desc),
        x.done ? h('p.aw-done', '✓ Unlocked') : h('div.aw-prog', h('div.bar', h('i', { style: { width: (p * 100).toFixed(1) + '%' } })), h('span', fmt(x.have) + ' / ' + fmt(x.need))),
        reward(a)));
  }

  function render(view) {
    const s = ILL.store, doc = s.doc;
    if (!s.user || !doc) {
      view.append(h('section.page', h('div.page-head', h('h1', 'Awards'), h('p.muted', 'Sign in on the Home page to start earning achievements.')),
        h('ul.aw-grid', ILL.ach.compute(null).list.map(tile))));
      return;
    }
    const r = ILL.ach.compute(doc);
    const pct = Math.round(r.points / ILL.ach.MAX_POINTS * 100);
    const counts = ['bronze', 'silver', 'gold', 'diamond'].map((t) => [t, r.list.filter((x) => x.done && ILL.ach.tierOf(x.a.pts) === t).length]);
    const filters = [['all', 'All'], ['todo', 'To do'], ['done', 'Unlocked']].concat(ILL.ach.GROUPS.map((g) => [g[0], g[1]]));
    const shown = r.list.filter((x) => filter === 'all' || (filter === 'done' ? x.done : filter === 'todo' ? !x.done : x.a.group === filter));
    const nextIcon = ILL.ach.POINT_ICONS.find(([p]) => r.points < p);
    view.append(h('section.page.awards-page',
      h('div.aw-hero.panel',
        h('div.aw-score', h('span.kicker', 'Achievement points'), h('b', { id: 'apTotal' }, '★ ' + fmt(r.points)), h('span.muted', 'of ' + fmt(ILL.ach.MAX_POINTS) + ' · ' + pct + '%'),
          h('div.bar.main', h('i', { style: { width: pct + '%' } }))),
        h('div.aw-counts', counts.map(([t, n]) => h('div', ILL.art.medal(t, '★', 40, !n), h('b', String(n)), h('span', t)))),
        h('div.aw-next', h('span.kicker', 'Point rewards'),
          h('div.pt-icons', ILL.ach.POINT_ICONS.map(([p, i]) => h('div.pt-icon' + (r.points >= p ? '.on' : ''), { title: fmt(p) + ' points' },
            ILL.art.cube(i, 34), h('small', fmt(p))))),
          h('p.muted', nextIcon ? fmt(nextIcon[0] - r.points) + ' more points for the next icon.' : 'Every point icon unlocked!'))),
      h('div.tabs-row', { role: 'tablist' }, filters.map(([k, label]) => h('button.tab' + (k === filter ? '.on' : ''),
        { type: 'button', role: 'tab', 'aria-selected': String(k === filter), onclick: () => { filter = k; view.textContent = ''; render(view); } }, label))),
      h('p.count', r.done + ' of ' + ILL.ach.LIST.length + ' unlocked'),
      h('ul.aw-grid', shown.map(tile))));
  }

  ILL.pages.awards = { title: 'Awards', render };
})(window.ILL);
