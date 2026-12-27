"""Draws the icons of the app into public/: a pentagon whose corners are the five elements, in the order of the radar of the
chart (wood at the top, then clockwise fire, earth, metal, water); a side of the pentagon is the generating cycle.

    pip install pillow
    python3 tools/make-icons.py

Writes public/favicon.svg and public/icons/*.png. The icons are plain geometry, so that no font is needed; swap them for a
logo by replacing the files (the names and sizes are listed in public/manifest.webmanifest).
"""
import math
import pathlib

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parent.parent / "public"
BG = "#f6f4ee"
INK = "#1e1d1a"
MID = "#6c6a62"
ELEMENTS = ["#287a42", "#bd3c37", "#8b6420", "#626b78", "#2b6cb0"]  # wood, fire, earth, metal, water


def corners(size: float, radius: float) -> list[tuple[float, float]]:
    c = size / 2
    return [
        (c + radius * math.sin(math.radians(72 * i)), c - radius * math.cos(math.radians(72 * i))) for i in range(5)
    ]


def png(path: pathlib.Path, size: int, radius: float, dot: float, background: str | None) -> None:
    scale = 4  # drawn four times as large, then reduced: smooth edges
    big = size * scale
    img = Image.new("RGBA", (big, big), background or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pts = corners(big, radius * big)
    d.line(pts + [pts[0]], fill=INK, width=max(2, round(0.014 * big)), joint="curve")
    for (x, y), colour in zip(pts, ELEMENTS):
        r = dot * big
        d.ellipse((x - r, y - r, x + r, y + r), fill=colour)
    img.resize((size, size), Image.LANCZOS).save(path)


def svg(path: pathlib.Path) -> None:
    size = 64
    pts = corners(size, 22)
    poly = " ".join(f"{x:.2f},{y:.2f}" for x, y in pts)
    dots = "".join(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="6" fill="{c}"/>' for (x, y), c in zip(pts, ELEMENTS))
    path.write_text(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}"><title>auspex</title>'
        f'<polygon points="{poly}" fill="none" stroke="{MID}" stroke-width="1.6" stroke-linejoin="round"/>{dots}</svg>\n'
    )


if __name__ == "__main__":
    (ROOT / "icons").mkdir(parents=True, exist_ok=True)
    svg(ROOT / "favicon.svg")
    png(ROOT / "icons/icon-192.png", 192, 0.30, 0.075, BG)
    png(ROOT / "icons/icon-512.png", 512, 0.30, 0.075, BG)
    png(ROOT / "icons/icon-maskable-512.png", 512, 0.24, 0.06, BG)  # inside the 80% safe zone of a mask
    png(ROOT / "icons/apple-touch-icon.png", 180, 0.30, 0.075, BG)
    print("ok")
