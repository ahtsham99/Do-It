"""Generate app + PWA icons. Run: python3 scripts/generate-icons.py

The mark: three green steps rising, with an orange sun behind them and a tick
in the sun. Geometry is on a 1024 grid and matches src/features/intro/LogoMark.tsx.
"""
from PIL import Image, ImageDraw
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = 2048  # supersample
K = S / 1024

BG = (36, 69, 58, 255)  # #24453A
SUN = (239, 138, 59, 255)  # #EF8A3B
TICK = (255, 246, 232, 255)  # #FFF6E8
STEP_TOP = (185, 221, 166, 255)  # #B9DDA6
STEP_MID = (134, 190, 125, 255)  # #86BE7D
STEP_LOW = (90, 154, 99, 255)  # #5A9A63
WHITE = (255, 255, 255, 255)
CLEAR = (0, 0, 0, 0)

SUN_C, SUN_R = (500, 360), 210
TICK_PTS = [(388, 348), (452, 412), (568, 280)]
TICK_W = 58
# (x0, y0, x1, y1, top-left, top-right, bottom-right, bottom-left radii)
STEPS = [
    ((540, 360, 830, 830, 56, 56, 90, 0), STEP_TOP),
    ((370, 520, 830, 830, 56, 0, 90, 0), STEP_MID),
    ((194, 680, 830, 830, 56, 0, 90, 56), STEP_LOW),
]


def rrect(x0, y0, x1, y1, tl, tr, br, bl, n=24):
    """Polygon for a rectangle with its own radius on each corner."""
    pts = []

    def arc(cx, cy, r, a0):
        if r == 0:
            pts.append((cx, cy))
            return
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))

    arc(x0 + tl, y0 + tl, tl, 180) if tl else pts.append((x0, y0))
    arc(x1 - tr, y0 + tr, tr, 270) if tr else pts.append((x1, y0))
    arc(x1 - br, y1 - br, br, 0) if br else pts.append((x1, y1))
    arc(x0 + bl, y1 - bl, bl, 90) if bl else pts.append((x0, y1))
    return pts


def art(d, scale=1.0, sun=True, tick=True, mono=None):
    """Draw the mark. `scale` shrinks it around the centre (for safe zones).
    `mono` draws everything in one colour with the tick cut out."""
    o = 512 * (1 - scale)

    def P(x, y):
        return ((o + x * scale) * K, (o + y * scale) * K)

    if sun:
        cx, cy = P(*SUN_C)
        r = SUN_R * scale * K
        d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=mono or SUN)
    for box, colour in STEPS:
        poly = [P(x, y) for x, y in rrect(*box)]
        if mono:
            # A clear outline keeps the steps apart when everything is one colour.
            d.polygon(poly, fill=mono, outline=CLEAR, width=int(22 * scale * K))
        else:
            d.polygon(poly, fill=colour)
    if sun and tick:
        w = TICK_W * scale * K
        pts = [P(x, y) for x, y in TICK_PTS]
        fg = CLEAR if mono else TICK
        d.line(pts, fill=fg, width=int(w), joint="curve")
        for p in (pts[0], pts[-1]):
            d.ellipse([p[0] - w / 2, p[1] - w / 2, p[0] + w / 2, p[1] + w / 2], fill=fg)


def save(img, size, path):
    img.resize((size, size), Image.LANCZOS).save(os.path.join(ROOT, path))


def icon(size, path, scale=1.0, rounded=False, transparent=False, sun=True):
    img = Image.new("RGBA", (S, S), CLEAR if (rounded or transparent) else BG)
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.225), fill=BG)
    art(d, scale, sun=sun)
    save(img, size, path)


# Native (Expo). iOS masks the corners itself, so icon.png is a full square.
icon(1024, "assets/images/icon.png")
# Splash: the tile with the steps only. The opening animation (src/features/intro)
# raises the sun behind them and draws the tick.
icon(1024, "assets/images/splash-icon.png", rounded=True, sun=False)
# Android adaptive icon: keep the mark inside the 66% safe circle.
icon(1024, "assets/images/android-icon-foreground.png", scale=0.62, transparent=True)
Image.new("RGBA", (1024, 1024), BG).save(os.path.join(ROOT, "assets/images/android-icon-background.png"))
img = Image.new("RGBA", (S, S), CLEAR)
art(ImageDraw.Draw(img), 0.62, mono=WHITE)
save(img, 1024, "assets/images/android-icon-monochrome.png")
icon(64, "assets/images/favicon.png", rounded=True)

# PWA / web
icon(192, "public/icons/icon-192.png")
icon(512, "public/icons/icon-512.png")
icon(512, "public/icons/maskable-512.png", scale=0.78)
icon(180, "public/icons/apple-touch-icon.png")
icon(32, "public/favicon-32.png", rounded=True)
print("icons written")
