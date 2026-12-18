"""Generates the PWA icons from the upstream (MIT) icon, with nearest-neighbour scaling.
Usage: python3 tools/gen-icons.py  (needs Pillow). Output is committed in web/public/icons."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
src = Image.open(root / "SpaceCadetPinball" / "Icon_192x192.png").convert("RGBA")
out = root / "web" / "public" / "icons"
out.mkdir(parents=True, exist_ok=True)

for size in (192, 512):
    src.resize((size, size), Image.NEAREST).save(out / f"icon-{size}.png")

# Maskable: content inside the central 80% safe zone, on an opaque background.
size = 512
canvas = Image.new("RGBA", (size, size), (0, 0, 0, 255))
inner = int(size * 0.8)
icon = src.resize((inner, inner), Image.NEAREST)
canvas.alpha_composite(icon, ((size - inner) // 2, (size - inner) // 2))
canvas.save(out / "icon-maskable-512.png")
src.resize((180, 180), Image.NEAREST).save(out / "apple-touch-icon.png")
print("icons written to", out)
