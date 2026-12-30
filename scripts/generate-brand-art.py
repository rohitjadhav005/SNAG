"""Generate SNAG's Android artwork from the original transparent mark (Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageOps

ROOT = Path(__file__).resolve().parents[1]
BRAND = ROOT / "assets" / "brand"
SIZE = 1024


def coral_mark(side):
    original = Image.open(BRAND / "snag-icon-foreground.png").convert("RGBA")
    alpha = original.getchannel("A").crop(original.getchannel("A").getbbox())
    alpha = alpha.resize((side, side), Image.Resampling.LANCZOS)
    vertical = Image.linear_gradient("L").resize((side, side))
    horizontal = vertical.transpose(Image.Transpose.TRANSPOSE)
    ramp = Image.blend(vertical, horizontal, .28)
    mark = ImageOps.colorize(ramp, "#FF929C", "#E95169", mid="#FF6978")
    mark.putalpha(alpha)
    return mark


def centered_mark(side):
    layer = Image.new("RGBA", (SIZE, SIZE))
    layer.alpha_composite(coral_mark(side), ((SIZE - side) // 2, (SIZE - side) // 2))
    return layer


# Keep the adaptive and startup artwork within Android's circular safe area.
foreground = centered_mark(458)
foreground.save(BRAND / "snag-launcher-foreground.png", optimize=True)
foreground.save(BRAND / "snag-android-splash.png", optimize=True)

# A softly lit, edge-to-edge background for the launcher icon.
radial = Image.radial_gradient("L").resize((SIZE, SIZE))
background = ImageOps.colorize(radial, "#304660", "#101A2A").convert("RGBA")
rings = Image.new("RGBA", background.size)
draw = ImageDraw.Draw(rings)
for radius in (355, 420, 485):
    draw.arc((512-radius, 512-radius, 512+radius, 512+radius),
             195, 322, fill=(177, 237, 232, 32), width=3)
    draw.arc((512-radius, 512-radius, 512+radius, 512+radius),
             15, 92, fill=(177, 237, 232, 20), width=3)
background = Image.alpha_composite(background, rings)
mark = centered_mark(640)
shadow = Image.new("RGBA", background.size, (5, 12, 22, 0))
shadow.putalpha(mark.getchannel("A").filter(ImageFilter.GaussianBlur(16)).point(lambda a: int(a * .65)))
shifted = Image.new("RGBA", background.size)
shifted.alpha_composite(shadow, (0, 12))
icon = Image.alpha_composite(Image.alpha_composite(background, shifted), mark)
icon.convert("RGB").save(BRAND / "snag-launcher.png", optimize=True)

# Rasterize the stage once to keep startup smooth on lower-end Android devices.
width, height = 900, 1800
stage = Image.new("RGB", (width, height), "#17243A")
for center, radius, color in [((.22, .32), 480, (177, 237, 232)),
                              ((.85, .68), 420, (255, 105, 120))]:
    mask = Image.new("L", stage.size)
    pixels = mask.load()
    cx, cy = center[0] * width, center[1] * height
    for y in range(max(0, int(cy-radius)), min(height, int(cy+radius))):
        for x in range(max(0, int(cx-radius)), min(width, int(cx+radius))):
            distance = ((x-cx)**2 + (y-cy)**2) ** .5 / radius
            if distance < 1:
                pixels[x, y] = int(33 * (1-distance)**2)
    stage = Image.composite(Image.new("RGB", stage.size, color), stage, mask)
draw = ImageDraw.Draw(stage, "RGBA")
for y in range(18, height, 54):
    for x in range(18, width, 54):
        draw.ellipse((x-2, y-2, x+2, y+2), fill=(177, 237, 232, 38))
stage.save(BRAND / "snag-splash-stage.png", optimize=True)
