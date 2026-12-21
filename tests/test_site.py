"""Browser tests for ILL Gacha in demo mode (Python Playwright).   python -I tests/test_site.py
Starts a local static server, runs Chromium headless, saves screenshots to shots/ and finally replays every
write the site made through the real database rules (tests/rules_db.py) to prove the rules would accept them.
?demo&admin pretends the demo player is the admin, so the admin panel is tested here too (its writes are replayed
with the admin's verified-email token, and must be refused without it).
YouTube thumbnails and Google Fonts are fetched for real when online; if offline they are faked, so no errors.
"""
import copy, functools, hashlib, json, re, sys, tempfile, threading, unittest
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
HERE = Path(__file__).resolve().parent; ROOT = HERE.parent
sys.path.insert(0, str(HERE)); sys.path.insert(0, str(ROOT / 'tools'))
from playwright.sync_api import sync_playwright, expect
from rules_db import RulesDB
import build_rules

SHOTS = ROOT / 'shots'
TEST_CODE = 'demo-test-3'          # the plaintext of the test-only hash in js/config.js (demo mode only)
T0 = '2026-11-22T12:00:00Z'
PNG = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000'
                    '1f15c4890000000d49444154789c6360f8cfc0f01f0005fe02fea7d6a4c40000000049454e44ae426082')
SEGMENTS = []          # one per page load: {seed: demo database at load, writes: [...]}


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self): self.send_header('Cache-Control', 'no-store'); super().end_headers()


def external(route):
    """Real thumbnails/fonts when online, harmless stand-ins when offline. Anything else external is blocked."""
    url = route.request.url
    try:   # (a page/context may close while a thumbnail is still loading - then the route is already gone)
        if 'i.ytimg.com' in url or 'fonts.googleapis.com' in url or 'fonts.gstatic.com' in url:
            try:
                resp = route.fetch(timeout=5000)
                if resp.ok: return route.fulfill(response=resp)
            except Exception: pass
            if 'ytimg' in url: return route.fulfill(status=200, content_type='image/png', body=PNG)
            return route.fulfill(status=200, content_type='text/css', body='')
        return route.abort()
    except Exception:
        pass


class Site(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.base = 'http://127.0.0.1:%d/' % cls.srv.server_address[1]
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch()
        SHOTS.mkdir(exist_ok=True)

    @classmethod
    def tearDownClass(cls):
        cls.browser.close(); cls.pw.stop(); cls.srv.shutdown(); cls.srv.server_close()

    def setUp(self):
        self.errors = []

    def open(self, hashpath='', phone=False, seeded=False, query='demo'):
        ctx = self.browser.new_context(viewport={'width': 390, 'height': 844} if phone else {'width': 1440, 'height': 900},
                                       device_scale_factor=2 if phone else 1, is_mobile=phone, has_touch=phone)
        ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1)'), external)
        if seeded:   # a tiny repeating "random" sequence -> lots of duplicates, so crafting can be tested
            ctx.add_init_script("""(() => { let i = 0; const seq = [0.93, 0.12, 0.5, 0.97, 0.31, 0.77, 0.05];
              crypto.getRandomValues = (a) => { for (let k = 0; k < a.length; k++) a[k] = Math.floor(seq[i++ % seq.length] * 4294967295); return a; }; })();""")
        page = ctx.new_page()
        page.set_default_timeout(60000)
        page.clock.install(time=T0)
        page.on('console', lambda m: m.type == 'error' and self.errors.append(m.text))
        page.on('pageerror', lambda e: self.errors.append(str(e)))
        page.goto(self.base + '?' + query + '#/' + hashpath)
        try: page.wait_for_selector('#view section', timeout=120000)
        except Exception:
            ctx.close(); raise AssertionError('page never rendered; errors: %r' % self.errors)
        self.addCleanup(lambda: self.collect(page, ctx))
        return page

    def grab(self, page):
        """Keep this page load's writes (call before anything that reloads the page)."""
        SEGMENTS.append(page.evaluate('({ seed: window.__illSeed, writes: window.__illWrites || [] })'))

    def collect(self, page, ctx):
        try: self.grab(page)
        finally: ctx.close()
        self.assertEqual(self.errors, [], 'console errors')

    def doc(self, page):
        return page.evaluate("JSON.parse(localStorage.getItem('illgacha.demo.v1')).illgacha.users.demoPlayer01")

    def open_pack_ui(self, page, shot=None):
        page.click('#openBtn')
        page.wait_for_selector('.pack-overlay[data-phase=pack]')
        page.click('.po-stage .pack')
        page.wait_for_selector('.pack-overlay[data-phase=cards]')
        page.click('.po-stage'); page.wait_for_timeout(250)
        page.click('.po-stage'); page.wait_for_timeout(900)
        if shot: page.screenshot(path=str(SHOTS / shot))
        for _ in range(3):
            page.click('.po-stage'); page.wait_for_timeout(120)
        page.wait_for_selector('.pack-overlay[data-phase=done]')
        self.assertEqual(page.locator('.po-row .card').count(), 5)
        page.click('#doneBtn')
        expect(page.locator('.pack-overlay')).to_have_count(0)

    def test_1_boot_and_open_pack(self):
        page = self.open()
        expect(page.locator('.demo-banner')).to_be_visible()
        expect(page.locator('#packCount b')).to_have_text('10')
        page.wait_for_timeout(600)
        page.screenshot(path=str(SHOTS / 'home-new.png'))
        self.open_pack_ui(page, 'pack-opening.png')
        d = self.doc(page)
        self.assertEqual(d['stats']['opened'], 1)
        self.assertEqual(sum(c['n'] for c in d['cards'].values()), 5)
        expect(page.locator('#packCount b')).to_have_text('9')
        expect(page.locator('#statOpened')).to_have_text('1')
        for _ in range(3): self.open_pack_ui(page)
        expect(page.locator('#packCount b')).to_have_text('6')
        page.wait_for_timeout(800)
        page.screenshot(path=str(SHOTS / 'home.png'))
        page.click('.recent .card'); expect(page.locator('.modal .card-info')).to_be_visible()
        expect(page.locator('.modal a', has_text='View on the ILL')).to_have_attribute('href', re.compile(r'^https://impossiblelevels\.com/level/\d+$'))
        page.keyboard.press('Escape'); expect(page.locator('.modal')).to_have_count(0)

    def test_2_timer_refill(self):
        page = self.open()
        page.evaluate('async () => { for (let i = 0; i < 10; i++) await ILL.game.openPack(); ILL.render(); }')
        expect(page.locator('#packCount b')).to_have_text('0')
        expect(page.locator('#openBtn')).to_be_disabled()
        expect(page.locator('#ringTxt b')).to_have_text(re.compile(r'^(10:0\d|9:5\d)$'))
        page.clock.fast_forward('09:00'); expect(page.locator('#packCount b')).to_have_text('0')
        page.clock.fast_forward('01:05'); expect(page.locator('#packCount b')).to_have_text('1')
        expect(page.locator('#openBtn')).to_be_enabled()
        page.clock.fast_forward('25:00'); expect(page.locator('#packCount b')).to_have_text('3')
        page.clock.fast_forward('05:00:00'); expect(page.locator('#packCount b')).to_have_text('10')
        expect(page.locator('#ringTxt b')).to_have_text('FULL')
        page.evaluate('() => ILL.game.openPack()')
        page.clock.fast_forward('10:05'); expect(page.locator('#packCount b')).to_have_text('10')

    def test_3_pages_and_crafting(self):
        page = self.open(seeded=True)
        for _ in range(4):
            page.evaluate('async () => { for (let i = 0; i < 10; i++) await ILL.game.openPack(); }')
            page.clock.fast_forward('02:00:00')
        page.evaluate('() => ILL.render()')
        d = self.doc(page); owned = len(d['cards'])
        page.goto(self.base + '?demo#/collection'); page.wait_for_selector('#collectionGrid .card')
        expect(page.locator('#collectionGrid .card')).to_have_count(min(48, owned))
        expect(page.locator('#collectionGrid .count').first).to_be_visible()
        page.wait_for_timeout(700); page.screenshot(path=str(SHOTS / 'collection.png'))
        page.goto(self.base + '?demo#/index'); page.wait_for_selector('#indexGrid .card')
        expect(page.locator('#indexGrid .card')).to_have_count(48)
        expect(page.locator('.pager .pg')).to_have_text(re.compile(r'^1 / \d+$'))
        page.fill('input[type=search]', 'Tax Evasion'); expect(page.locator('#indexGrid .card').first).to_contain_text('Tax Evasion')
        page.fill('input[type=search]', '')
        page.click('.pager button:has-text("Next")'); expect(page.locator('.pager .pg')).to_have_text(re.compile(r'^2 / '))
        page.click('.pager button:has-text("Prev")')
        page.mouse.move(5, 5); page.wait_for_timeout(700); page.evaluate('window.scrollTo(0, 0)'); page.wait_for_timeout(300)
        page.screenshot(path=str(SHOTS / 'index.png'))
        page.goto(self.base + '?demo#/craft'); page.wait_for_selector('.craft-panel')
        before = self.doc(page)['dust']
        page.click('#dustAll'); page.click('#dustYes')
        page.wait_for_function('() => !document.querySelector(".modal")', polling=100)
        d = self.doc(page)
        self.assertGreater(d['dust'], before)
        self.assertTrue(all(c['n'] == 1 for c in d['cards'].values()))
        self.assertGreaterEqual(d['dust'], 40, 'seeded pulls should give enough dust to craft a common')
        n_before = len(d['cards'])
        page.select_option('.craft-panel select', 'common')
        page.locator('.craft-item button.btn:not([disabled])').first.click()
        page.wait_for_function('n => Object.keys(JSON.parse(localStorage.getItem("illgacha.demo.v1")).illgacha.users.demoPlayer01.cards).length > n', arg=n_before, polling=100)
        self.assertEqual(self.doc(page)['stats']['crafted'], 1)
        page.select_option('.craft-panel select', 'all')
        page.wait_for_timeout(700); page.screenshot(path=str(SHOTS / 'crafting.png'))
        page.goto(self.base + '?demo#/leaderboard'); page.wait_for_selector('.board .row.me')
        self.assertGreaterEqual(page.locator('.board .row').count(), 10)
        page.click('.tab:has-text("Rarest pull")'); page.wait_for_selector('.board .row')
        page.click('.tab:has-text("Completion")'); page.wait_for_selector('.board .row.me')
        page.screenshot(path=str(SHOTS / 'leaderboard.png'))
        page.goto(self.base + '?demo#/profile'); page.wait_for_selector('#nameInput')
        page.fill('#nameInput', 'Wave Rider'); page.click('.icon-opt >> nth=5'); page.click('#saveProfile')
        expect(page.locator('#userChip')).to_contain_text('Wave Rider')
        self.assertEqual(self.doc(page)['profile'], {'name': 'Wave Rider', 'icon': 5})
        page.fill('#nameInput', '<script>'); page.click('#saveProfile')
        expect(page.locator('#toast')).to_contain_text('Names are')
        page.screenshot(path=str(SHOTS / 'profile.png'))
        page.goto(self.base + '?demo#/about'); expect(page.locator('.about a[href="https://impossiblelevels.com"]')).to_be_visible()

    def test_4_codes(self):
        page = self.open()
        page.fill('#codeInput', 'NOT-A-REAL-CODE'); page.click('.code-row button')
        expect(page.locator('#codeMsg')).to_have_text('That code is not valid.')
        page.fill('#codeInput', TEST_CODE); page.click('.code-row button')
        expect(page.locator('#codeMsg')).to_have_text('+3 bonus packs!')
        expect(page.locator('#packCount b')).to_have_text('13')
        page.fill('#codeInput', ' Demo-Test-3 '); page.click('.code-row button')
        expect(page.locator('#codeMsg')).to_have_text('You already used that code.')
        page.evaluate('async () => { for (let i = 0; i < 12; i++) await ILL.game.openPack(); }')
        expect(page.locator('#packCount b')).to_have_text('1')
        self.assertEqual(self.doc(page)['packs']['extra'], 1)

    def test_5_phone(self):
        page = self.open(phone=True)
        expect(page.locator('nav.tabs')).to_be_visible()
        expect(page.locator('nav.main-nav')).to_be_hidden()
        page.wait_for_timeout(600)
        self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), 390)
        page.screenshot(path=str(SHOTS / 'phone-home.png'))
        page.screenshot(path=str(SHOTS / 'phone-home-full.png'), full_page=True)
        page.click('#openBtn'); page.click('.po-stage .pack'); page.wait_for_selector('.pack-overlay[data-phase=cards]')
        for _ in range(3): page.click('.po-stage'); page.wait_for_timeout(200)
        page.wait_for_timeout(800); page.screenshot(path=str(SHOTS / 'phone-pack.png'))
        page.click('button:has-text("Reveal all")'); page.wait_for_selector('.pack-overlay[data-phase=done]'); page.click('#doneBtn')
        for route in ['collection', 'index', 'craft', 'awards', 'leaderboard', 'profile', 'about']:
            if route == 'about': page.goto(self.base + '?demo#/about')
            elif route == 'profile': page.click('a.user-chip')          # the phone tab bar has Awards; Profile is the player button
            else: page.click('nav.tabs a[data-route="%s"]' % route)
            page.wait_for_selector('#view section')
            page.wait_for_timeout(250)
            self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), 390, 'sideways scroll on ' + route)
            if route in ('index', 'craft', 'awards'): page.screenshot(path=str(SHOTS / ('phone-%s.png' % route)))

    def test_6_firebase_mode_smoke(self):
        """With a filled-in (FAKE) config the site loads the pinned Firebase SDK and shows Google sign-in.
        The fake config points at a made-up project and every Firebase/Google network call is blocked,
        so this never touches the real database or signs in to anything."""
        cfg = (ROOT / 'js/config.js').read_text(encoding='utf-8')
        fake = re.sub(r"'PASTE_[A-Z_]+_HERE'", "'fake-for-tests'", cfg).replace(
            'https://kaifun-wall-default-rtdb.firebaseio.com', 'https://illgacha-fake-test.firebaseio.com')
        self.assertNotIn('kaifun-wall-default-rtdb', fake)
        ctx = self.browser.new_context(viewport={'width': 1440, 'height': 900})
        self.addCleanup(ctx.close)
        def route(r):
            url = r.request.url
            if url.endswith('/js/config.js'): return r.fulfill(status=200, content_type='text/javascript', body=fake)
            if '127.0.0.1' in url: return r.continue_()
            if 'www.gstatic.com/firebasejs/' in url and url.endswith('-compat.js'): return r.continue_()
            return r.abort()
        ctx.route('**/*', route)
        page = ctx.new_page(); page.set_default_timeout(60000)
        errs = []; page.on('pageerror', lambda e: errs.append(str(e)))
        page.goto(self.base + '#/')
        page.wait_for_selector('#view section')
        try:
            page.wait_for_function('() => window.firebase && window.firebase.apps && window.firebase.apps.length === 1', timeout=30000, polling=200)
        except Exception:
            self.skipTest('could not download the Firebase SDK (offline?)')
        expect(page.locator('#openBtn')).to_have_text('Sign in with Google')
        expect(page.locator('.demo-banner')).to_have_count(0)
        self.assertEqual(page.evaluate('ILL.store.mode'), 'firebase')
        self.assertEqual(page.evaluate('firebase.SDK_VERSION'), json.loads('"%s"' % re.search(r"firebaseSdk: '([\d.]+)'", cfg).group(1)))
        page.goto(self.base + '#/index'); page.wait_for_selector('#indexGrid .card.locked')
        self.assertEqual(errs, [])

    def test_9_rules_accept_every_write(self):
        """Every multi-path write the site made in the tests above (players AND admin) must pass the real rules."""
        writes = [w for seg in SEGMENTS for w in seg['writes']]
        self.assertGreater(len(writes), 60)
        self.assertGreaterEqual(sum(1 for w in writes if any(k.startswith('adminlog/') for k in w['patch'])), 15)
        codes = [{'hash': hashlib.sha256(('illgacha:' + TEST_CODE.upper()).encode()).hexdigest(), 'packs': 3}]
        f = Path(tempfile.mkdtemp()) / 'rules.json'; f.write_text(json.dumps(build_rules.merged(codes)))
        self.assertEqual(sorted(set(w['uid'] for w in writes)), ['demoPlayer01'])
        admin = lambda uid: {'uid': uid, 'token': {'email': build_rules.ADMIN_EMAIL, 'email_verified': True}}
        for seg in SEGMENTS:        # each page load starts from the demo database it loaded
            db = RulesDB(f); db.root = {'illgacha': seg['seed']} if seg['seed'] else {}
            for w in seg['writes']:
                auth = admin(w['uid']) if w.get('admin') else {'uid': w['uid']}
                if any(k.startswith('adminlog/') for k in w['patch']):   # an admin action: the same write as a plain player is refused
                    probe = RulesDB(f); probe.root = copy.deepcopy(db.root)
                    bare = {k: v for k, v in w['patch'].items() if not k.startswith('adminlog/')}
                    self.assertFalse(probe.update('illgacha', bare, {'uid': w['uid']}, w['now'])[0], 'works without admin: %s' % sorted(bare)[:3])
                ok, why = db.update('illgacha', w['patch'], auth, w['now'])
                self.assertTrue(ok, '%s refused: %s' % (sorted(w['patch'])[:4], why))

    # ------------------------------------------------------------------ admin panel (demo: ?demo&admin)
    def il(self, page):
        return page.evaluate("JSON.parse(localStorage.getItem('illgacha.demo.v1')).illgacha")

    def wait_il(self, page, js):
        """Wait until a condition on the saved demo database (as `il`) is true."""
        page.wait_for_function('() => { const il = JSON.parse(localStorage.getItem("illgacha.demo.v1")).illgacha; return %s; }' % js, polling=100)

    def test_7a_normal_player_has_no_admin(self):
        page = self.open()
        expect(page.locator('nav.main-nav a[data-route=admin]')).to_be_hidden()
        expect(page.locator('nav.tabs a[data-route=admin]')).to_have_attribute('hidden', '')
        self.assertFalse(page.evaluate('ILL.admin.is()'))
        page.goto(self.base + '?demo#/admin')
        expect(page.locator('.admin-denied')).to_contain_text('Admin only')
        expect(page.locator('.admin-denied')).to_contain_text('doesn’t have admin access')
        expect(page.locator('#admBody')).to_have_count(0)
        expect(page.locator('nav.main-nav a[data-route=admin]')).to_be_hidden()

    def test_7b_admin_panel(self):
        page = self.open('admin', query='demo&admin')
        expect(page.locator('nav.main-nav a[data-route=admin]')).to_be_visible()
        expect(page.locator('#admStatPlayers')).to_have_text('16')           # 15 demo bots + you
        expect(page.locator('.adm-mini li')).to_have_count(18)
        page.wait_for_timeout(500); page.screenshot(path=str(SHOTS / 'admin-overview.png'))

        # players: list, search, open one
        page.click('.adm-tabs a[data-tab=players]')
        rows = page.locator('#admPlayerRows a.adm-row')
        expect(rows).to_have_count(16)
        page.fill('#admSearch', 'spider'); expect(rows).to_have_count(1)
        page.fill('#admSearch', 'bot0003'); expect(rows).to_have_count(1); expect(rows.first).to_contain_text('OrbHopper')
        page.fill('#admSearch', ''); expect(rows).to_have_count(16)
        page.select_option('#admSort', 'owned'); expect(rows.first).to_contain_text('NeonWaveKid')
        page.wait_for_timeout(300); page.screenshot(path=str(SHOTS / 'admin-players.png'))
        page.click('a.adm-row[data-uid=bot0001xx]')
        expect(page.locator('#admPlayerName')).to_have_text('SpiderSam')
        bot = lambda: self.il(page)['users']['bot0001xx']

        # give packs (and the 100 cap)
        page.fill('#admPacks', '4'); page.click('#admGivePacks')
        expect(page.locator('#admPExtra')).to_have_text('4')
        self.assertEqual((bot()['packs']['extra'], bot()['packs']['granted']), (4, 4))
        page.fill('#admPacks', '97'); page.click('#admGivePacks')
        expect(page.locator('#toast')).to_contain_text('100 is the most')
        self.assertEqual(bot()['packs']['extra'], 4)

        # give a holo card by name
        tax = page.evaluate('ILL.data.levels.find((l) => l.name === "Tax Evasion").id')
        page.fill('#admCardSearch', 'Tax Evasion')
        page.click('#admCardResults .adm-result[data-id="%s"]' % tax)
        expect(page.locator('#admCardChosen')).to_contain_text('Tax Evasion')
        had = bot()['cards'].get(tax, {'n': 0, 'holo': 0})               # the pretend player may own it already
        page.check('#admCardHolo'); page.click('#admGiveCard')
        expect(page.locator('#admPGifted')).to_have_text('1')
        b = bot()
        self.assertEqual((b['cards'][tax]['n'], b['cards'][tax]['holo']), (had['n'] + 1, had['holo'] + 1))
        self.assertEqual(b['stats']['gifted'], 1)
        lb = self.il(page)['leaderboard']['bot0001xx']
        self.assertEqual(lb['owned'], sum(1 for k in b['cards'] if not k.startswith('t')))   # ILL cards; TPLL ids start with t
        self.assertEqual(lb['tp'], sum(1 for k in b['cards'] if k.startswith('t')))
        self.assertEqual(lb['holo'], sum(1 for c in b['cards'].values() if c['holo'] > 0))
        # and by rank
        page.fill('#admCardSearch', '#5'); page.click('#admCardResults .adm-result >> nth=0')
        expect(page.locator('#admCardChosen')).to_contain_text('#5 ')
        page.uncheck('#admCardHolo'); page.click('#admGiveCard')
        expect(page.locator('#admPGifted')).to_have_text('2')
        # and a TPLL card (the hardest one, which the pretend players don't have)
        tp0, top = self.il(page)['leaderboard']['bot0001xx'].get('tp', 0), page.evaluate('ILL.data.tpll[0]')
        page.fill('#admCardSearch', top['name']); page.click('#admCardResults .adm-result[data-id="%s"]' % top['id'])
        expect(page.locator('#admCardChosen')).to_contain_text('TPLL')
        page.click('#admGiveCard'); expect(page.locator('#admPGifted')).to_have_text('3')
        self.assertEqual(bot()['cards'][top['id']]['n'], 1)
        self.assertEqual(self.il(page)['leaderboard']['bot0001xx']['tp'], tp0 + 1)
        self.assertEqual(bot()['stats']['bestRank'], 5)
        page.evaluate('window.scrollTo(0, 0)'); page.wait_for_timeout(400)
        page.screenshot(path=str(SHOTS / 'admin-player.png'), full_page=True)

        # ban (confirm dialog) and unban
        page.fill('#admBanReason', 'testing bans'); page.click('#admBan'); page.click('#admConfirmYes')
        expect(page.locator('#admBannedBadge')).to_contain_text('testing bans')
        il = self.il(page)
        self.assertEqual(il['bans']['bot0001xx']['reason'], 'testing bans')
        self.assertNotIn('bot0001xx', il['leaderboard'])
        page.click('#admUnban'); expect(page.locator('#admBan')).to_be_visible()
        self.assertNotIn('bot0001xx', self.il(page).get('bans', {}))

        # remove a leaderboard row, then reset (cancel first)
        page.goto(self.base + '?demo&admin#/admin/player/bot0002xx'); expect(page.locator('#admPlayerName')).to_have_text('ShipLord')
        page.click('#admRemoveBoard'); page.click('#admConfirmYes')
        self.wait_il(page, '!il.leaderboard.bot0002xx')
        expect(page.locator('#admRemoveBoard')).to_be_disabled()
        page.click('#admReset'); page.click('#admConfirmNo')
        expect(page.locator('.modal')).to_have_count(0)
        self.assertIn('bot0002xx', self.il(page)['users'])
        page.click('#admReset'); expect(page.locator('.modal')).to_contain_text('cannot be undone'); page.click('#admConfirmYes')
        self.wait_il(page, '!il.users.bot0002xx')
        expect(page.locator('#admPlayerRows a.adm-row')).to_have_count(15)          # back on the list, one fewer

        # codes: too short, generated, listed, hashed
        page.click('.adm-tabs a[data-tab=codes]')
        page.fill('#admCode', 'abc123'); page.click('#admCodeCreate')
        expect(page.locator('#admCodeHint')).to_contain_text('at least 8')
        self.assertNotIn('codes', self.il(page))
        page.click('#admGen'); code = page.input_value('#admCode')
        self.assertRegex(code, r'^ILL-[A-HJ-NP-Z2-9]{4}(-[A-HJ-NP-Z2-9]{4}){3}$')
        expect(page.locator('#admCodeHint')).to_have_text('Good length.')
        page.select_option('#admCodePacks', '5'); page.fill('#admCodeMax', '1'); page.fill('#admCodeLabel', 'Test video')
        page.click('#admCodeCreate')
        expect(page.locator('#admMadeCode')).to_have_text(code)
        h1 = hashlib.sha256(('illgacha:' + code.upper()).encode()).hexdigest()
        c = self.il(page)['codes'][h1]
        self.assertEqual((c['packs'], c['maxUses'], c['uses'], c['expires'], c['label']), (5, 1, 0, 0, 'Test video'))
        self.assertNotIn(code, json.dumps(self.il(page)))                       # only the fingerprint is saved
        expect(page.locator('#admCodeList .adm-code')).to_have_count(1)
        page.click('#admGen'); code2 = page.input_value('#admCode')
        soon = page.evaluate('(() => { const d = new Date(Date.now() + 3600e3); d.setSeconds(0, 0); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); })()')
        page.fill('#admCodeExp', soon); page.fill('#admCodeLabel', 'One hour only'); page.click('#admCodeCreate')
        expect(page.locator('#admMadeCode')).to_have_text(code2)
        expect(page.locator('#admCodeList .adm-code')).to_have_count(2)
        page.fill('#admCode', 'SHORTISH9'); page.dispatch_event('#admCode', 'input')
        expect(page.locator('#admCodeHint')).to_contain_text('short codes can be guessed')
        page.fill('#admCode', '')
        page.evaluate('window.scrollTo(0, 0)'); page.wait_for_timeout(400)
        page.screenshot(path=str(SHOTS / 'admin-codes.png'), full_page=True)

        # ...and a player redeems them on the home page
        page.goto(self.base + '?demo&admin#/'); page.wait_for_selector('#codeInput')
        page.fill('#codeInput', code.lower()); page.click('.code-row button')
        expect(page.locator('#codeMsg')).to_have_text('+5 bonus packs!')
        expect(page.locator('#packCount b')).to_have_text('15')
        page.fill('#codeInput', code); page.click('.code-row button')
        expect(page.locator('#codeMsg')).to_have_text('You already used that code.')
        c = self.il(page)['codes'][h1]
        self.assertEqual(c['uses'], 1); self.assertIn('demoPlayer01', c['by'])
        page.clock.fast_forward('02:00:00')
        page.fill('#codeInput', code2); page.click('.code-row button')
        expect(page.locator('#codeMsg')).to_have_text('That code has expired.')

        # announcement + free pack for everyone
        page.goto(self.base + '?demo&admin#/admin/site'); page.wait_for_selector('#admAnnText')
        page.fill('#admAnnText', 'Double holo weekend! New codes in tonight’s video.')
        page.click('.swatch[data-color="#ffb52e"]')
        expect(page.locator('#admAnnPreview')).to_contain_text('Double holo weekend!')
        page.click('#admAnnSet')
        expect(page.locator('#announceBanner')).to_contain_text('Double holo weekend!')
        self.assertEqual(self.il(page)['announce']['color'], '#ffb52e')
        page.select_option('#admFreePacks', '2'); page.click('#admFreeStart')
        expect(page.locator('#admFreeStatus')).to_contain_text('Running')
        expect(page.locator('#giftBanner')).to_contain_text('2 bonus packs')
        page.wait_for_timeout(400); page.screenshot(path=str(SHOTS / 'admin-site.png'), full_page=True)
        extra = self.doc(page)['packs']['extra']
        page.click('#claimGift')
        expect(page.locator('#giftBanner')).to_have_count(0)
        self.assertEqual((self.doc(page)['packs']['extra'], self.doc(page)['packs']['freeId']), (extra + 2, 1))
        page.goto(self.base + '?demo&admin#/collection'); expect(page.locator('#announceBanner')).to_be_visible()
        page.click('#announceBanner .banner-x'); expect(page.locator('#announceBanner')).to_have_count(0)   # players can hide it
        page.goto(self.base + '?demo&admin#/admin/site')
        expect(page.locator('#admFreeStatus')).to_contain_text('claimed by 1 player')
        page.click('#admAnnClear'); self.wait_il(page, '!il.announce')
        page.click('#admFreeStop'); expect(page.locator('#admFreeStatus')).to_contain_text('Not running')

        # the log has every action, and never a plaintext code
        page.click('.adm-tabs a[data-tab=log]')
        log = self.il(page)['adminlog']
        actions = [e['action'] for e in log.values()]
        for a in ['give packs', 'give card', 'ban', 'unban', 'remove from leaderboard', 'reset progress', 'create code',
                  'announcement', 'free pack for everyone', 'clear announcement', 'stop free pack']:
            self.assertIn(a, actions)
        expect(page.locator('.adm-log li')).to_have_count(len(log))
        self.assertNotIn(code, json.dumps(log)); self.assertNotIn(code2, json.dumps(log))
        page.screenshot(path=str(SHOTS / 'admin-log.png'))

        # delete a code (confirm)
        page.click('.adm-tabs a[data-tab=codes]')
        page.click('.adm-code[data-hash="%s"] button' % h1); page.click('#admConfirmYes')
        expect(page.locator('#admCodeList .adm-code')).to_have_count(1)
        self.assertNotIn(h1, self.il(page)['codes'])

        # ban yourself, then look at the site as a normal (banned) player
        page.goto(self.base + '?demo&admin#/admin/player/demoPlayer01'); page.wait_for_selector('#admBan')
        page.fill('#admBanReason', 'test ban'); page.click('#admBan'); page.click('#admConfirmYes')
        expect(page.locator('#admBannedBadge')).to_be_visible()
        self.grab(page)
        page.goto(self.base + '?demo#/'); page.wait_for_selector('#view section')
        expect(page.locator('#banBanner')).to_contain_text('test ban')
        expect(page.locator('#openBtn')).to_be_disabled(); expect(page.locator('#openBtn')).to_have_text('Account banned')
        expect(page.locator('nav.main-nav a[data-route=admin]')).to_be_hidden()
        err = page.evaluate('ILL.game.openPack().then(() => "opened", (e) => e.message)')
        self.assertIn('banned', err)
        err = page.evaluate('ILL.store.update({"users/demoPlayer01/profile/name": "Sneaky"}).then(() => "saved", (e) => e.code)')
        self.assertEqual(err, 'PERMISSION_DENIED')
        page.fill('#codeInput', 'demo-test-3'); page.click('.code-row button')
        expect(page.locator('#codeMsg')).to_contain_text('banned')

    def test_7c_admin_phone(self):
        page = self.open('admin/players', phone=True, query='demo&admin')
        expect(page.locator('nav.tabs a[data-route=admin]')).to_be_visible()
        page.wait_for_selector('#admPlayerRows a.adm-row')
        for route in ['admin', 'admin/players', 'admin/player/bot0004xx', 'admin/codes', 'admin/site', 'admin/log']:
            page.goto(self.base + '?demo&admin#/' + route); page.wait_for_selector('#admBody > *')
            page.wait_for_timeout(250)
            self.assertLessEqual(page.evaluate('document.documentElement.scrollWidth'), 390, 'sideways scroll on ' + route)
            if route == 'admin/players': page.screenshot(path=str(SHOTS / 'admin-phone.png'))
            if route == 'admin/player/bot0004xx': page.screenshot(path=str(SHOTS / 'admin-phone-player.png'), full_page=True)

    def test_8_admin_email_not_published(self):
        """The admin's email may only be in the private-by-design rules inputs/outputs (firebase/*.json) and the tests."""
        email = build_rules.ADMIN_EMAIL.encode()
        self.assertIn(b'@', email)
        bad = []
        for f in ROOT.rglob('*'):
            rel = f.relative_to(ROOT).parts
            if not f.is_file() or rel[0] in ('.git', 'tests') or '__pycache__' in rel: continue
            if rel[0] == 'firebase' and f.suffix == '.json': continue
            if email in f.read_bytes().lower(): bad.append('/'.join(rel))
        self.assertEqual(bad, [])
        cfg = (ROOT / 'js/config.js').read_text(encoding='utf-8')
        self.assertIn("adminHash: '%s'" % hashlib.sha256(email).hexdigest(), cfg)

if __name__ == '__main__':
    unittest.main(verbosity=2)
