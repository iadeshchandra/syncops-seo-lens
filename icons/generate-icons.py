"""Generate SEO Lens icons: emerald magnifier on deep navy, rounded square."""
from PIL import Image, ImageDraw

NAVY = (2, 6, 23, 255)
EMERALD = (52, 211, 153, 255)

def make(size):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    r = max(2, size // 8)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=r, fill=NAVY)
    # magnifier: circle + handle, scaled to size
    cx, cy = size * 0.44, size * 0.44
    rad = size * 0.19
    w = max(2, size // 16)
    d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], outline=EMERALD, width=w)
    x1, y1 = cx + rad * 0.7, cy + rad * 0.7
    x2, y2 = size * 0.84, size * 0.84
    d.line([x1, y1, x2, y2], fill=EMERALD, width=w)
    return img

for s in (16, 32, 48, 128):
    make(s).save(f"/home/hatch/workspace/syncops-seo-lens/icons/icon{s}.png")
    print("icon", s)
