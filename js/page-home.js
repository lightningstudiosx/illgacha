// Home: the two packs (ILL + TPLL), the countdown ring, progress for both sets, next achievements, codes, recent pulls.
(function (ILL) {
  'use strict';
  const { h, fmt, clock } = ILL.u;
  const D = ILL.data;
  const R = 52, C = 2 * Math.PI * R;

  function ring() {
    return ILL.art.svg('<svg viewBox="0 0 120 120" class="ring" aria-hidden="true"><circle cx="60" cy="60" r="' + R + '" class="ring-bg"/>' +
      '<circle cx="60" cy="60" r="' + R + '" class="ring-fg" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/></svg>');
  }

  function setBlock(doc, set) {
    const S = D.set(set), sm = ILL.game.summary(doc), tp = set === 'tpll';
    const own = tp ? sm.tpOwned : sm.owned, total = tp ? sm.tpTotal : sm.total, pc = tp ? sm.tpPct : sm.pct;
    const cards = (doc && doc.cards) || {};
    const tiers = D.RARITIES.map((r) => {
      const all = S.tiers[r.key] || [], got = all.filter((lv) => cards[lv.id]).length;
      return h('div.tier-row', h('span.tier-name', { style: { color: r.color } }, r.name),
        h('div.bar', h('i', { style: { width: (all.length ? got / all.length * 100 : 0) + '%', background: r.color } })),
        h('span.tier-num', got + '/' + all.length));
    });
    const best = !tp && sm.bestRank && D.byRank.get(sm.bestRank);
    return h('div.set-block.sb-' + set,
      h('div.sb-head', ILL.art.setMark(set, 22), h('b', S.short), h('span.muted', S.name)),
      h('div.big-pct', h('b', { id: tp ? 'tpPct' : 'pct' }, pc + '%'), h('span', fmt(own) + ' / ' + fmt(total) + ' cards')),
      h('div.bar.main', h('i', { style: { width: pc + '%' } })),
      best ? h('p.best-pull', 'Rarest pull: ', h('b', { style: { color: best.rarity.color } }, '#' + best.rank + ' ' + best.name)) : null,
      h('div.tiers', tiers));
  }

  function progressPanel(doc) {
    const sm = ILL.game.summary(doc);
    return h('section.panel.progress', { 'aria-label': 'Your progress' },
      h('div.panel-head', h('h2', 'Your collection'),
        h('div.mini-stats',
          h('span', h('b', { id: 'statOpened' }, fmt(sm.opened)), ' packs'),
          h('span', h('b', { id: 'statHolo' }, fmt(sm.allHolo)), ' holo'),
          h('span', h('b', fmt(sm.dust)), ' dust'))),
      h('span', { id: 'statOwned', hidden: true }, fmt(sm.owned)),
      h('div.sets-2', setBlock(doc, 'ill'), setBlock(doc, 'tpll')));
  }

  function nextAwards(doc) {
    const r = ILL.ach.compute(doc);
    const next = r.list.filter((x) => !x.done).sort((a, b) => (b.have / b.need) - (a.have / a.need) || a.a.pts - b.a.pts).slice(0, 3);
    return h('section.panel.next-awards',
      h('div.panel-head', h('h2', 'Next achievements'), h('a.more', { href: '#/awards' }, r.done + ' / ' + ILL.ach.LIST.length + ' · ★ ' + fmt(r.points))),
      next.length ? h('ul.aw-mini', next.map((x) => h('li',
        ILL.art.medal(ILL.ach.tierOf(x.a.pts), ILL.ach.glyphOf(x.a), 38, true),
        h('div', h('b', x.a.name), h('span.muted', x.a.desc),
          h('div.bar', h('i', { style: { width: (x.have / x.need * 100) + '%' } }))),
        h('span.aw-n', fmt(x.have) + '/' + fmt(x.need)))))
        : h('p.muted', 'You have every achievement. Impossible!'));
  }

  function redeemPanel() {
    const input = h('input', { id: 'codeInput', type: 'text', maxlength: '40', autocomplete: 'off', spellcheck: 'false',
      placeholder: 'Enter a code', 'aria-label': 'Redeem code' });
    const msg = h('p.code-msg', { id: 'codeMsg', 'aria-live': 'polite' });
    const go = async (e) => {
      e.preventDefault();
      btn.disabled = true; msg.textContent = 'Checking…'; msg.className = 'code-msg';
      try {
        const r = await ILL.game.redeem(input.value);
        msg.textContent = r.msg; msg.className = 'code-msg ' + (r.ok ? 'good' : 'bad');
        if (r.ok) { input.value = ''; ILL.sound.coin(); } else ILL.sound.error();
      } catch (err) { msg.textContent = 'Something went wrong. Try again.'; msg.className = 'code-msg bad'; }
      btn.disabled = false;
    };
    const btn = h('button.btn', { type: 'submit' }, 'Redeem');
    return h('section.panel.redeem', h('h2', 'Redeem a code'),
      h('p.muted', 'Codes give free bonus packs. Watch for them on Kai.fun!'),
      h('form.code-row', { onsubmit: go }, input, btn), msg);
  }

  function recentPanel(doc) {
    const cards = (doc && doc.cards) || {};
    const ids = Object.keys(cards).filter((id) => D.get(id)).sort((a, b) => (cards[b].t || 0) - (cards[a].t || 0)).slice(0, 8);
    return h('section.panel.recent', h('div.panel-head', h('h2', 'Recently collected'), h('a.more', { href: '#/collection' }, 'All my cards ›')),
      ids.length ? h('div.card-row', ids.map((id) => ILL.art.card(D.get(id), { holo: cards[id].holo > 0, count: cards[id].n,
        onclick: () => ILL.ui.cardInfo(id) })))
        : h('p.muted', 'Nothing yet — open your first pack!'));
  }

  // Signed out: a fan of the rarest cards from both sets, to show what is waiting.
  function showcase() {
    const picks = [D.byRank.get(1), D.byRank.get(2), D.SETS.tpll.byRank.get(1), D.byRank.get(3), D.SETS.tpll.byRank.get(2)].filter(Boolean);
    return h('section.panel.showcase',
      h('div.panel-head', h('h2', 'The rarest cards'), h('span.muted', 'Mythic · ' + D.HOLO_CHANCE * 100 + '% of cards are holo')),
      h('div.fan', picks.map((lv, i) => h('div.fan-card', { style: { '--i': i - (picks.length - 1) / 2 } },
        ILL.art.card(lv, { holo: i === 2, onclick: () => ILL.ui.cardInfo(lv.id) })))));
  }

  function packSlot(set, signedOut, onOpen) {
    const S = D.set(set);
    const lockBox = h('div.pack-lock', { hidden: true });
    const btn = h('button.pack-hit', { type: 'button', 'aria-label': 'Open a ' + S.short + ' pack', 'data-set': set, onclick: () => onOpen(set) }, ILL.ui.packEl(set), lockBox);
    return { el: h('div.pack-slot.ps-' + set, btn, h('span.pack-cap', ILL.art.setMark(set, 14), S.short + ' pack')), btn, lockBox };
  }

  function render(view) {
    const s = ILL.store, doc = s.doc;
    const signedOut = !s.user;
    const count = h('div.pack-count', { id: 'packCount' });
    const open = (set) => {
      if (signedOut) return s.signIn().catch((e) => ILL.u.toast(e.message, 'bad'));
      if (set === 'tpll' && !ILL.game.tpllUnlocked(s.doc)) {
        ILL.sound.error();
        return ILL.u.toast('TPLL packs unlock when you own ' + D.TPLL_UNLOCK + ' different ILL cards.', 'bad');
      }
      ILL.ui.openPackFlow(set);
    };
    const openBtn = h('button.btn.primary.big', { id: 'openBtn', type: 'button', onclick: () => open('ill') }, signedOut ? 'Sign in with Google' : 'Open an ILL pack');
    const tpBtn = h('button.btn.tp.big', { id: 'openTpBtn', type: 'button', hidden: signedOut ? true : null, onclick: () => open('tpll') }, 'Open a TPLL pack');
    const timerTxt = h('div.ring-txt', { id: 'ringTxt' });
    const ill = packSlot('ill', signedOut, open), tpl = packSlot('tpll', signedOut, open);
    view.append(h('section.home',
      h('div.hero',
        h('div.hero-info',
          h('p.kicker', 'Geometry Dash · card collection'),
          h('h1', 'Collect the ', h('span.glitch', { 'data-text': 'impossible' }, 'impossible'), '.'),
          h('p.lead', fmt(D.levels.length) + ' levels from the Impossible Levels List, plus ' + fmt(D.tpll.length) +
            ' from the TPLL — the levels that are only possible in theory. The higher a level sits on its list, the rarer its card.'),
          h('p.free', h('b', 'Packs are free.'), ' 1 pack every 10 minutes, up to 10 wait for you. No money, ever.'),
          signedOut ? null : count,
          h('div.cta', openBtn, tpBtn)),
        h('div.pack-stage', ill.el, h('div.ring-wrap', ring(), timerTxt), tpl.el)),
      signedOut
        ? h('div.home-grid.out', h('section.panel.signin', h('h2', 'Save your cards'),
          h('p', 'Sign in with Google to keep your collection on every device. We only save a nickname you choose — never your email.'),
          h('ul.ticks', h('li', 'Two sets: ' + fmt(D.levels.length) + ' ILL cards and ' + fmt(D.tpll.length) + ' TPLL cards'),
            h('li', ILL.ach.LIST.length + ' achievements with icons and titles to unlock'),
            h('li', 'Holo cards, crafting and a leaderboard'))), showcase())
        : h('div.home-grid', progressPanel(doc), h('div.side', nextAwards(doc), redeemPanel())),
      signedOut ? null : recentPanel(doc)));

    const fg = view.querySelector('.ring-fg');
    function tick() {
      const st = s.doc && s.doc.packs ? ILL.game.packState(s.doc, s.now()) : null;
      if (!st) { timerTxt.textContent = signedOut ? 'Sign in' : '…'; return; }
      fg.setAttribute('stroke-dashoffset', (C * (1 - st.progress)).toFixed(1));
      timerTxt.textContent = '';
      timerTxt.append(st.capped ? h('b', 'FULL') : h('b', clock(st.nextAt - s.now())), h('span', st.capped ? '10 / 10' : 'next pack'));
      count.textContent = '';
      count.append(h('b', String(st.total)), ' pack' + (st.total === 1 ? '' : 's') + ' ready');
      if (st.extra) count.append(h('small', ' (incl. ' + st.extra + ' bonus)'));
      const banned = ILL.game.banned(), locked = !ILL.game.tpllUnlocked(s.doc);
      openBtn.disabled = st.total < 1 || banned;
      openBtn.textContent = banned ? 'Account banned' : st.total < 1 ? 'Next pack in ' + clock(st.nextAt - s.now()) : 'Open an ILL pack';
      tpBtn.disabled = st.total < 1 || banned || locked;
      tpBtn.textContent = locked ? 'TPLL unlocks at ' + D.TPLL_UNLOCK + ' ILL cards' : 'Open a TPLL pack';
      ill.btn.classList.toggle('dry', st.total < 1);
      tpl.btn.classList.toggle('dry', st.total < 1 || locked);
      tpl.lockBox.hidden = !locked;
      if (locked) {
        const have = ILL.game.summary(s.doc).owned;
        tpl.lockBox.textContent = '';
        tpl.lockBox.append(h('b', '🔒'), h('span', have + ' / ' + D.TPLL_UNLOCK + ' ILL cards'));
      }
    }
    tick();
    const t = setInterval(tick, 250);
    return () => clearInterval(t);
  }

  ILL.pages[''] = { title: '', render, still: true };
})(window.ILL);
