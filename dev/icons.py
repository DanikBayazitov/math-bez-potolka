# Значки PNG из icon.svg. Запуск из корня репозитория: py dev/icons.py
# icon-192.png и icon-512.png - со скруглёнными углами.
# icon-maskable-512.png - квадрат, эмблема меньше: Android сам обрежет края.
# apple-touch-icon.png - квадрат 180: iPhone сам скругляет углы.
import os, re
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
SVG = open(os.path.join(ROOT, 'icon.svg'), encoding='utf-8').read()
JOBS = [('icon-192.png', 192, ''), ('icon-512.png', 512, ''), ('icon-maskable-512.png', 512, 'mask'), ('apple-touch-icon.png', 180, 'full')]


def svg_for(mode):
    s = SVG
    if mode:
        k = '0.84' if mode == 'mask' else '1'
        s = re.sub(r'<rect width="512" height="512" rx="\d+"( fill="[^"]+"/>)',
                   r'<rect width="512" height="512"\1<g transform="translate(256 256) scale(' + k + r') translate(-256 -256)">', s, count=1)
        s = s.replace('</svg>', '</g></svg>')
    return s


def chrome():
    for c in [os.environ.get('CHROME', ''), r'C:\Program Files\Google\Chrome\Application\chrome.exe',
              r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe', '/usr/bin/google-chrome',
              '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome']:
        if c and os.path.exists(c):
            return c
    return None


with sync_playwright() as p:
    kw = {'args': ['--no-sandbox']}
    if chrome():
        kw['executable_path'] = chrome()
    b = p.chromium.launch(**kw)
    for name, size, mode in JOBS:
        pg = b.new_page(viewport={'width': size, 'height': size}, device_scale_factor=1)
        svg = svg_for(mode).replace('<svg ', '<svg width="%d" height="%d" ' % (size, size), 1)
        pg.set_content('<html><body style="margin:0;background:transparent">' + svg + '</body></html>')
        pg.screenshot(path=os.path.join(ROOT, name), omit_background=True, clip={'x': 0, 'y': 0, 'width': size, 'height': size})
        pg.close()
        print('ok', name, size)
    b.close()
