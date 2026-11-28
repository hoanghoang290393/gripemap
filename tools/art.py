# Icon + favicon + OG image for Gripemap. python3 tools/art.py
from PIL import Image, ImageDraw, ImageFont
import os
D = os.path.join(os.path.dirname(__file__), "..", "docs")
RED, PAPER, INK, OCHRE = (214, 64, 43), (251, 250, 246), (30, 28, 23), (227, 176, 75)
def icon(n):
    S = n * 4
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * .23), fill=PAPER)
    # three review "cards" lines
    for i, w in enumerate([.62, .48, .55]):
        y = S * (.30 + i * .17)
        d.rounded_rectangle([S * .14, y, S * (.14 + w), y + S * .075], radius=int(S * .04), fill=(225, 219, 205))
    # red pin
    cx, cy, r = S * .66, S * .50, S * .20
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=RED)
    d.polygon([(cx - r * .62, cy + r * .72), (cx + r * .62, cy + r * .72), (cx, cy + r * 1.95)], fill=RED)
    d.ellipse([cx - r * .42, cy - r * .42, cx + r * .42, cy + r * .42], fill=PAPER)
    d.rectangle([cx - r * .1, cy - r * .28, cx + r * .1, cy + r * .08], fill=RED)
    d.ellipse([cx - r * .11, cy + r * .16, cx + r * .11, cy + r * .36], fill=RED)
    return im.resize((n, n), Image.LANCZOS)
icon(256).save(os.path.join(D, "icon.png")); icon(64).save(os.path.join(D, "favicon.png"))
def font(size, bold=True):
    for p, idx in [("/System/Library/Fonts/Supplemental/Georgia Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Georgia.ttf", 0), ("/System/Library/Fonts/Helvetica.ttc", 1 if bold else 0)]:
        try: return ImageFont.truetype(p, size, index=idx)
        except Exception: pass
    return ImageFont.load_default()
og = Image.new("RGB", (1200, 630), PAPER); d = ImageDraw.Draw(og)
og.paste(icon(120), (70, 70), icon(120))
d.text((210, 98), "Gripemap", font=font(54), fill=INK)
d.text((70, 240), "The real complaints behind", font=font(64), fill=INK)
d.text((70, 320), "any App Store rating.", font=font(64), fill=INK)
d.rectangle([70, 398, 70 + d.textlength("any App Store rating.", font=font(64)), 410], fill=(251, 210, 200))
rows = [("Bugs & glitches", .35), ("Slow & performance", .13), ("Crashes & freezes", .12)]
f = font(30, False)
for i, (t, w) in enumerate(rows):
    y = 450 + i * 52
    d.text((70, y), t, font=f, fill=INK)
    d.rounded_rectangle([420, y + 8, 420 + int(w * 1600), y + 30], radius=10, fill=RED)
og.save(os.path.join(D, "og.png"))
print("ok")
