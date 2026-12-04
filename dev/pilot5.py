# Ученик 5 класса начал раньше, чем в курс добавили темы 1 четверти.
# Проверка: его дроби не закрываются, по новым темам короткая разведка, потом своя тема.
# Запуск из корня репозитория: python dev/pilot5.py
import os, sys, time, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
APPDIR = os.environ.get('APP', os.path.join(HERE, '..'))
SHOTS = os.environ.get('SHOTS', os.path.join(__import__('tempfile').gettempdir(), 'mbp-shots'))
def _chrome():
    for c in [os.environ.get('CHROME', ''), '/usr/bin/google-chrome', '/usr/bin/chromium',
              r'C:\Program Files\Google\Chrome\Application\chrome.exe',
              r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
              '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']:
        if c and os.path.exists(c):
            return c
    return None
LAUNCH = {'args': ['--no-sandbox']}
if _chrome():
    LAUNCH['executable_path'] = _chrome()
os.makedirs(SHOTS, exist_ok=True)
from playwright.sync_api import sync_playwright

SEED = r"""() => {
  const E = window.MBP.E, M = window.MBP.M, now = Date.now();
  const st = E.newState('math');
  E.onboard(st, { nick: 'Пилот', grade: 5, g: 'm', interests: ['football'], subj: 'math' }, now);
  st.diag.done = true;
  ['frac-basic', 'frac-property', 'mixed', 'frac-ray', 'frac-compare', 'frac-addsame', 'frac-adddiff', 'mixed-add', 'frac-mul', 'reciprocal'].forEach(function (id) { E._.ts(st, id).status = 'closed'; });
  st.ch['5.1C'] = { pass: '2026-10-25', best: 95, tries: 1, hist: [], test: null, fix: null };
  const s = E._.ts(st, 'frac-div'); s.status = 'learning'; s.step = 2; s.explain = false; st.current = 'frac-div';
  E._.ts(st, 'frac-of-number');
  M.chaptersOf(5).slice(0, 2).forEach(function (ch) { ch.topics.forEach(function (id) { delete st.topics[id]; }); });
  E.save(st); E.setLastSubj('math');
  return Object.keys(st.topics).length;
}"""

srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8802', '--bind', '127.0.0.1'], cwd=APPDIR, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)
errors, log = [], []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(**LAUNCH)
        pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
        pg.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' and 'fonts.g' not in m.text else None)
        pg.goto('http://127.0.0.1:8802/index.html')
        pg.wait_for_timeout(600)
        log.append('topics before: %s' % pg.evaluate(SEED))
        pg.reload()
        pg.wait_for_timeout(600)
        # приложение само открывает карту, если ученик уже есть; иначе выбираем математику
        if pg.locator('[data-act="subj"][data-s="math"]').count():
            pg.click('[data-act="subj"][data-s="math"]')
            pg.wait_for_timeout(500)
        st = pg.evaluate("JSON.stringify({d2: !!window.MBP.U.st.diag2, ids: window.MBP.U.st.diag2 && window.MBP.U.st.diag2.ids.length, waived: Object.keys(window.MBP.U.st.ch).filter(k => window.MBP.U.st.ch[k].waived), open: window.MBP.E.topicOpen(window.MBP.U.st, 'frac-div')})")
        log.append('after load: ' + st)
        if '"d2":true' not in st or '"open":true' not in st:
            errors.append('migration did not run: ' + st)
        pg.screenshot(path=SHOTS + '/p5_map_top.png')
        pg.screenshot(path=SHOTS + '/p5_map_full.png', full_page=True)
        pg.click('.dock .btn')
        pg.wait_for_timeout(500)
        intro = pg.inner_text('#app')
        log.append('intro: ' + intro.replace('\n', ' ')[:160])
        if 'новые темы' not in intro:
            errors.append('no intro card')
        pg.screenshot(path=SHOTS + '/p5_intro.png')
        pg.click('#next-btn')
        pg.wait_for_timeout(500)
        n = 0
        for i in range(10):
            if pg.locator('[data-act="dk"]').count() == 0:
                break
            if i == 0:
                pg.screenshot(path=SHOTS + '/p5_task.png')
            pg.click('[data-act="dk"]')
            pg.wait_for_timeout(450)
            n += 1
        log.append('diagnostic tasks: %d' % n)
        if not (1 <= n <= 7):
            errors.append('diagnostic tasks %d' % n)
        done = pg.inner_text('#app')
        log.append('done: ' + done.replace('\n', ' ')[:160])
        if 'Разведка готова' not in done:
            errors.append('no summary card')
        pg.screenshot(path=SHOTS + '/p5_done.png')
        pg.click('#next-btn')
        pg.wait_for_timeout(500)
        cur = pg.evaluate("window.MBP.U.card && window.MBP.U.card.topic")
        log.append('next card topic: %s' % cur)
        if cur != 'frac-div':
            errors.append('current topic changed: %s' % cur)
        pg.screenshot(path=SHOTS + '/p5_back.png')
        b.close()
finally:
    srv.terminate()
for line in log:
    print(line)
print('errors', errors)
