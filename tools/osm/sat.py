"""Fetch an Esri World Imagery mosaic around a point (reference only; not shipped)."""
import math, urllib.request, io, sys
from PIL import Image, ImageDraw
def tile(lat, lon, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2 * n
def mosaic(lat, lon, out, z=18, R=2, marks=()):
    cx, cy = tile(lat, lon, z)
    img = Image.new('RGB', ((2 * R + 1) * 256,) * 2)
    for dx in range(-R, R + 1):
        for dy in range(-R, R + 1):
            u = f'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{int(cy)+dy}/{int(cx)+dx}'
            t = Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'KumbhYatra/1.0'}), timeout=30).read())).convert('RGB')
            img.paste(t, ((dx + R) * 256, (dy + R) * 256))
    d = ImageDraw.Draw(img)
    x0, y0 = int(cx) - R, int(cy) - R
    for la, lo, s in marks:
        x, y = tile(la, lo, z); x, y = (x - x0) * 256, (y - y0) * 256
        d.ellipse((x - 6, y - 6, x + 6, y + 6), outline=(255, 0, 0), width=3); d.text((x + 8, y - 4), s, fill=(255, 255, 0))
    mpp = 156543.03 * math.cos(math.radians(lat)) / 2 ** z
    d.text((6, 6), f'N up, {mpp*img.size[0]:.0f} m across', fill=(255, 255, 255))
    img.save(out, quality=85)
if __name__ == '__main__':
    lat, lon = float(sys.argv[1]), float(sys.argv[2])
    mosaic(lat, lon, sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 18)
