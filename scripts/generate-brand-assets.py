import math
from pathlib import Path
from PIL import Image, ImageDraw

workspace = Path(__file__).resolve().parent.parent
out_dir = workspace / "assets" / "images"
out_dir.mkdir(parents=True, exist_ok=True)


def draw_rotasync_mark(size: int, bg_rounded: bool = True, scale_factor: float = 1.0) -> Image.Image:
    s = size * 2
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    bg = Image.new("RGBA", (s, s), (9, 13, 22, 255))
    bg_draw = ImageDraw.Draw(bg)
    for i in range(60):
        t = i / 59.0
        r = int(9 + (22 - 9) * t)
        g = int(13 + (38 - 13) * t)
        b = int(22 + (62 - 22) * t)
        rad = int(s * (0.95 - 0.65 * t))
        cx, cy = int(s * 0.25), int(s * 0.20)
        bg_draw.ellipse((cx - rad, cy - rad, cx + rad, cy + rad), fill=(r, g, b, 255))

    if bg_rounded:
        mask = Image.new("L", (s, s), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.22), fill=255)
        img.paste(bg, (0, 0), mask)
        draw.rounded_rectangle(
            (int(s * 0.015), int(s * 0.015), s - int(s * 0.015), s - int(s * 0.015)),
            radius=int(s * 0.21),
            outline=(16, 185, 129, 150),
            width=max(4, int(s * 0.012)),
        )
    else:
        img.paste(bg, (0, 0))

    cx = s / 2.0
    cy = s / 2.0
    u = (s / 2.0) * 0.72 * scale_factor

    emerald = (16, 185, 129, 255)
    cyan = (56, 189, 248, 255)
    white = (248, 250, 252, 255)
    navy = (9, 13, 22, 255)
    stroke_w = max(8, int(u * 0.17))

    bbox_ring = [cx - u * 0.82, cy - u * 0.82, cx + u * 0.82, cy + u * 0.82]
    draw.arc(bbox_ring, start=205, end=340, fill=cyan, width=stroke_w)
    draw.arc(bbox_ring, start=25, end=160, fill=emerald, width=stroke_w)

    def draw_arrow_head(angle_deg: float, color, tangent_sign: int = 1):
        rad = math.radians(angle_deg)
        r_mid = u * 0.82 - stroke_w * 0.5
        px = cx + math.cos(rad) * r_mid
        py = cy + math.sin(rad) * r_mid
        tx = -math.sin(rad) * tangent_sign
        ty = math.cos(rad) * tangent_sign
        nx = math.cos(rad)
        ny = math.sin(rad)
        head_len = stroke_w * 1.45
        head_w = stroke_w * 1.15
        tip = (px + tx * head_len * 0.55, py + ty * head_len * 0.55)
        left = (px - tx * head_len * 0.45 + nx * head_w, py - ty * head_len * 0.45 + ny * head_w)
        right = (px - tx * head_len * 0.45 - nx * head_w, py - ty * head_len * 0.45 - ny * head_w)
        draw.polygon([tip, left, right], fill=color)

    draw_arrow_head(342, cyan, tangent_sign=1)
    draw_arrow_head(162, emerald, tangent_sign=1)

    pin_r = u * 0.36
    pin_cy = cy - u * 0.09
    draw.ellipse((cx - pin_r, pin_cy - pin_r, cx + pin_r, pin_cy + pin_r), fill=white)
    tip_y = cy + u * 0.52
    draw.polygon(
        [
            (cx - pin_r * 0.86, pin_cy + pin_r * 0.44),
            (cx + pin_r * 0.86, pin_cy + pin_r * 0.44),
            (cx, tip_y),
        ],
        fill=white,
    )
    inner_r = pin_r * 0.52
    draw.ellipse((cx - inner_r, pin_cy - inner_r, cx + inner_r, pin_cy + inner_r), fill=emerald)
    dot_r = pin_r * 0.22
    draw.ellipse((cx - dot_r, pin_cy - dot_r, cx + dot_r, pin_cy + dot_r), fill=navy)

    node_r = u * 0.11
    nx, ny = cx + u * 0.44, cy + u * 0.42
    draw.ellipse((nx - node_r, ny - node_r, nx + node_r, ny + node_r), fill=cyan)

    return img.resize((size, size), Image.Resampling.LANCZOS)


icon = draw_rotasync_mark(1024, bg_rounded=False, scale_factor=0.95).convert("RGB")
icon.save(out_dir / "icon.png", "PNG", optimize=True)
draw_rotasync_mark(1024, bg_rounded=False, scale_factor=0.68).save(out_dir / "adaptive-icon.png", "PNG", optimize=True)
draw_rotasync_mark(1024, bg_rounded=True, scale_factor=0.84).save(out_dir / "splash-icon.png", "PNG", optimize=True)
draw_rotasync_mark(512, bg_rounded=True, scale_factor=0.92).save(out_dir / "logo.png", "PNG", optimize=True)
icon.resize((48, 48), Image.Resampling.LANCZOS).save(out_dir / "favicon.png", "PNG", optimize=True)
print("RotaSync icons generated in:", out_dir)
