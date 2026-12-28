# SPDX-License-Identifier: Apache-2.0
# Makes the JPEG 2000 test files of MW.1520 once (Pillow writes JPEG 2000): python3 -I tools/cadcraft-test/make-jp2.py
# -> tools/cadcraft-test/jp2-fixtures/ (small: color.jp2 .j2k, gray16.jp2, big.jp2 12000 x 9000 flat, color.png/.jpg to compare).
import os, sys
from PIL import Image, ImageDraw

out = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'jp2-fixtures'))
os.makedirs(out, exist_ok=True)

def quadrants(w, h):
    im = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, w // 2 - 1, h // 2 - 1], fill=(220, 30, 30))        # top left: red
    d.rectangle([w // 2, 0, w - 1, h // 2 - 1], fill=(30, 180, 60))        # top right: green
    d.rectangle([0, h // 2, w // 2 - 1, h - 1], fill=(40, 70, 210))        # bottom left: blue
    d.rectangle([w // 2, h // 2, w - 1, h - 1], fill=(240, 200, 20))       # bottom right: yellow
    return im

def save(name, make, **kw):
    p = os.path.join(out, name)
    if not os.path.exists(p):
        make().save(p, **kw)
    print(p, os.path.getsize(p))

color = lambda: quadrants(600, 400)
save('color.jp2', color, irreversible=False)
save('color.j2k', color, irreversible=False)
save('gray16.jp2', lambda: Image.new('I;16', (300, 200), 40000))
save('color.png', color)
save('color.jpg', color, quality=95)
save('big.jp2', lambda: quadrants(12000, 9000), irreversible=False, tile_size=(2048, 2048))
