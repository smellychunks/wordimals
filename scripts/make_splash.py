"""Draws the launch screens iPhones show while the installed app opens.

    pip install pillow && python3 scripts/make_splash.py

Writes public/splash/*.png and the matching <link> tags in public/index.html.
iOS only uses an image that fits the screen exactly, so a new iPhone size needs
a line in SIZES. Phones read these tags when the icon is added to the Home
Screen.
"""
import re
from pathlib import Path

from PIL import Image, ImageDraw

# width, height, pixels per point
SIZES = [
    (440, 956, 3),  # 16/17 Pro Max
    (430, 932, 3),  # 14 Pro Max, 15/16 Plus
    (428, 926, 3),  # 12/13 Pro Max, 14 Plus
    (420, 912, 3),  # Air
    (414, 896, 3),  # XS Max, 11 Pro Max
    (414, 896, 2),  # XR, 11
    (402, 874, 3),  # 16/17 Pro, 17
    (393, 852, 3),  # 14 Pro, 15, 16
    (390, 844, 3),  # 12, 13, 14, 16e
    (375, 812, 3),  # X, XS, 11 Pro, 12/13 mini
    (414, 736, 3),  # 8 Plus
    (375, 667, 2),  # 8, SE
]
COLORS = {"light": "#ffffff", "dark": "#0f172a"}  # as in index.html
LOGO = 72  # points, as on the loading screen that follows

public = Path(__file__).resolve().parent.parent / "public"
logo = Image.open(public / "logo512.png").convert("RGBA")
links = []
for w, h, scale in SIZES:
    for theme, color in COLORS.items():
        image = Image.new("RGB", (w * scale, h * scale), color)
        size = LOGO * scale
        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (0, 0, size - 1, size - 1), 16 * scale, fill=255
        )
        mark = Image.new("RGB", (size, size), color)
        scaled = logo.resize((size, size), Image.LANCZOS)
        mark.paste(scaled, mask=scaled.getchannel("A"))
        image.paste(mark, ((w * scale - size) // 2, (h * scale - size) // 2), mask)
        name = f"{w}x{h}@{scale}-{theme}.png"
        image.quantize(64).save(public / "splash" / name, optimize=True)
        links.append(
            f'    <link rel="apple-touch-startup-image" href="%PUBLIC_URL%/splash/{name}" '
            f'media="(device-width: {w}px) and (device-height: {h}px) and '
            f"(-webkit-device-pixel-ratio: {scale}) and (orientation: portrait) and "
            f'(prefers-color-scheme: {theme})" />'
        )

page = public / "index.html"
html = page.read_text()
html, n = re.subn(
    r"(<!-- splash:start.*?-->\n).*?( *<!-- splash:end -->)",
    lambda m: m.group(1) + "\n".join(links) + "\n" + m.group(2),
    html,
    flags=re.S,
)
assert n == 1, "splash markers not found in index.html"
page.write_text(html)
