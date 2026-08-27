from __future__ import annotations

import json
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "store" / "assets"
SOURCE = ASSETS / "source"
V2_SOURCE = ASSETS / "v2" / "source"
OUTPUT = ASSETS / "video-v3"
LOGO = ROOT / "public" / "icons" / "nudge-logo.png"
TARGET_FILE = Path(__file__).with_name("video_v3_targets.json")

WIDTH = 1920
HEIGHT = 1080
FPS = 30
DURATION = 40.0
PANEL_WIDTH = 483
PANEL_HEIGHT = 920
PANEL_SCALE = PANEL_WIDTH / 420

NAVY = "#061329"
NAVY_2 = "#102542"
INK = "#12233D"
MUTED = "#65758B"
LINE = "#DCE3EA"
PAPER = "#F4F6F8"
WHITE = "#FFFFFF"
YELLOW = "#FFD21C"
ORANGE = "#FF7A18"
RED_ORANGE = "#FF532F"
BLUE = "#1F78C8"

FONT_REGULAR = "/System/Library/Fonts/SFNS.ttf"
FONT_ROUNDED = "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf"


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONT_ROUNDED if bold else FONT_REGULAR, size=size)


def clamp(value: float) -> float:
    return max(0.0, min(1.0, value))


def smooth(value: float) -> float:
    value = clamp(value)
    return value * value * (3 - 2 * value)


def ease_out(value: float) -> float:
    value = clamp(value)
    return 1 - (1 - value) ** 3


def fade_window(t: float, start: float, end: float, fade: float = 0.4) -> float:
    return min(smooth((t - start) / fade), smooth((end - t) / fade))


def rounded(draw: ImageDraw.ImageDraw, box, radius: int, fill, outline=None, width: int = 1) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def with_opacity(image: Image.Image, opacity: float) -> Image.Image:
    result = image.copy()
    result.putalpha(result.getchannel("A").point(lambda value: round(value * clamp(opacity))))
    return result


def draw_wrapped(
    draw: ImageDraw.ImageDraw,
    xy,
    text: str,
    face,
    fill,
    max_width: int,
    gap: int = 5,
    max_lines: int | None = None,
) -> int:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = word if not current else f"{current} {word}"
        if draw.textbbox((0, 0), candidate, font=face)[2] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    if max_lines:
        lines = lines[:max_lines]
    x, y = xy
    step = face.size + gap
    for index, line in enumerate(lines):
        draw.text((x, y + index * step), line, font=face, fill=fill)
    return y + len(lines) * step


def cover(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    scale = max(size[0] / image.width, size[1] / image.height)
    resized = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
    left = (resized.width - size[0]) // 2
    top = (resized.height - size[1]) // 2
    return resized.crop((left, top, left + size[0], top + size[1]))


def build_background() -> Image.Image:
    image = Image.new("RGBA", (WIDTH, HEIGHT), NAVY)
    pixels = image.load()
    for y in range(HEIGHT):
        for x in range(WIDTH):
            horizontal = x / WIDTH
            vertical = y / HEIGHT
            warm = max(0.0, 1 - math.hypot((horizontal - 0.79) / 0.37, (vertical - 0.50) / 0.52))
            cool = max(0.0, 1 - math.hypot((horizontal - 0.30) / 0.50, (vertical - 0.24) / 0.60))
            pixels[x, y] = (
                round(5 + 8 * cool + 13 * warm),
                round(17 + 17 * cool + 5 * warm),
                round(38 + 30 * cool + 3 * warm),
                255,
            )
    grid = Image.new("RGBA", image.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(grid)
    for x in range(0, WIDTH, 72):
        gd.line((x, 0, x, HEIGHT), fill=(255, 255, 255, 7), width=1)
    for y in range(0, HEIGHT, 72):
        gd.line((0, y, WIDTH, y), fill=(255, 255, 255, 7), width=1)
    image.alpha_composite(grid)
    return image


BACKGROUND = build_background()
LOGO_IMAGE = Image.open(LOGO).convert("RGBA")
FUNCTION_ART = cover(Image.open(V2_SOURCE / "store-preview-functional-background.png").convert("RGBA"), (WIDTH, HEIGHT))
TARGETS = json.loads(TARGET_FILE.read_text())["targets"]
PANELS = {
    "today": Image.open(SOURCE / "raw-today.png").convert("RGBA"),
    "followup": Image.open(SOURCE / "raw-followup.png").convert("RGBA"),
    "note": Image.open(SOURCE / "raw-note.png").convert("RGBA"),
    "heat": Image.open(SOURCE / "raw-heat.png").convert("RGBA"),
    "search": Image.open(SOURCE / "raw-search.png").convert("RGBA"),
}


def build_tags_panel() -> Image.Image:
    """Build the film-only expanded state from the real panel capture and ContactCard styling."""
    source = PANELS["today"]
    image = Image.new("RGBA", source.size, PAPER)
    image.alpha_composite(source.crop((0, 0, 420, 397)), (0, 0))
    image.alpha_composite(source.crop((0, 397, 420, 672)), (0, 525))
    draw = ImageDraw.Draw(image)
    rounded(draw, (27, 397, 393, 521), 9, "#F1F4F8", "#D8E0EC", 1)
    draw.text((36, 408), "EDIT TAGS", font=font(9, True), fill=MUTED)
    chips = [(36, 433, 92, "CIO", True), (98, 433, 179, "Priority", True), (185, 433, 248, "Legal", False)]
    for x1, y1, x2, label, selected in chips:
        rounded(
            draw,
            (x1, y1, x2, y1 + 27),
            14,
            "#FFF2C2" if selected else WHITE,
            "#F59A0A" if selected else "#D8E0EC",
            1,
        )
        tw = draw.textbbox((0, 0), label, font=font(10, True))[2]
        draw.text(((x1 + x2 - tw) / 2, y1 + 7), label, font=font(10, True), fill="#7A4B00" if selected else MUTED)
    rounded(draw, (36, 471, 316, 505), 6, WHITE, "#D8E0EC", 1)
    draw.text((47, 481), "New tag", font=font(11), fill="#8997A7")
    rounded(draw, (323, 471, 384, 505), 6, NAVY)
    draw.text((341, 481), "Add", font=font(11, True), fill=WHITE)
    return image


PANELS["tags"] = build_tags_panel()


def base_frame(art_opacity: float = 0.0) -> Image.Image:
    frame = BACKGROUND.copy()
    if art_opacity:
        art = ImageEnhance.Color(FUNCTION_ART).enhance(1.06)
        frame = Image.blend(frame, art, clamp(art_opacity))
        shade = Image.new("RGBA", frame.size, (3, 11, 27, 0))
        sd = ImageDraw.Draw(shade)
        for x in range(WIDTH):
            alpha = round(230 * max(0.0, 1 - x / 1450) ** 1.5)
            sd.line((x, 0, x, HEIGHT), fill=(3, 11, 27, alpha))
        frame.alpha_composite(shade)
    return frame


def draw_wordmark(draw: ImageDraw.ImageDraw, xy, size: int) -> None:
    x, y = xy
    face = font(size, True)
    draw.text((x, y), "Nudge", font=face, fill=WHITE)
    width = draw.textbbox((x, y), "Nudge", font=face)[2] - x
    draw.text((x + width - 4, y), ".", font=face, fill=YELLOW)


def top_brand(frame: Image.Image) -> None:
    frame.alpha_composite(LOGO_IMAGE.resize((58, 58), Image.Resampling.LANCZOS), (76, 52))
    draw_wordmark(ImageDraw.Draw(frame), (150, 58), 35)


def headline(frame: Image.Image, kicker: str, title: str, subtitle: str | None = None, y: int = 150) -> None:
    draw = ImageDraw.Draw(frame)
    draw.text((82, y), kicker.upper(), font=font(19, True), fill=YELLOW)
    lines = title.split("\n")
    for index, line in enumerate(lines):
        draw.text((82, y + 50 + index * 76), line, font=font(68, True), fill=WHITE)
    if subtitle:
        draw_wrapped(draw, (82, y + 62 + len(lines) * 76), subtitle, font(25), "#C8D3E2", 940, 7)


def draw_glowing_flow(frame: Image.Image, progress: float, phase: float = 0.0) -> None:
    points: list[tuple[int, int]] = []
    for index in range(181):
        u = index / 180
        x = 55 + 1810 * u
        y = 805 - 560 * u + 145 * math.sin(u * math.pi * 2.15 + phase)
        points.append((round(x), round(y)))
    visible = points[: max(2, round(len(points) * clamp(progress)))]
    glow = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.line(visible, fill=(255, 112, 24, 140), width=24, joint="curve")
    frame.alpha_composite(glow.filter(ImageFilter.GaussianBlur(18)))
    draw = ImageDraw.Draw(frame)
    for width, fill in ((11, RED_ORANGE), (6, ORANGE), (3, YELLOW)):
        draw.line(visible, fill=fill, width=width, joint="curve")


def particles(frame: Image.Image, t: float, count: int = 16) -> None:
    draw = ImageDraw.Draw(frame)
    for index in range(count):
        phase = index * 1.73
        x = 90 + ((index * 137 + t * (26 + index % 4 * 8)) % 1720)
        y = 170 + ((index * 83 + math.sin(t * 0.8 + phase) * 65) % 700)
        radius = 2 + index % 3
        alpha = round(30 + 45 * (0.5 + 0.5 * math.sin(t * 1.4 + phase)))
        draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=(255, 199, 66, alpha))


MESSAGES = [
    ("Thanks for the conversation — I’ll send the case study.", True),
    ("Perfect. I’ll review it with the team.", False),
    ("Great — shall we reconnect next week?", True),
]


def chat_bubbles(progress: float, width: int = 760, compact: bool = False) -> Image.Image:
    height = 430 if not compact else 360
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    bubble_width = 540 if not compact else 450
    bubble_height = 92 if not compact else 76
    gap = 24 if not compact else 17
    text_face = font(22 if not compact else 17)
    for index, (message, outgoing) in enumerate(MESSAGES):
        local = smooth((progress - index * 0.27) / 0.26)
        if local <= 0:
            continue
        x = width - bubble_width - 8 if outgoing else 8
        y = 8 + index * (bubble_height + gap)
        slide_x = round((1 - local) * (45 if outgoing else -45))
        bubble = Image.new("RGBA", (bubble_width, bubble_height), (0, 0, 0, 0))
        bd = ImageDraw.Draw(bubble)
        fill = "#E3F1FF" if outgoing else WHITE
        rounded(bd, (1, 1, bubble_width - 2, bubble_height - 2), 23, fill, "#C6D6E6", 2)
        tail_x = bubble_width - 22 if outgoing else 10
        bd.polygon(
            [(tail_x, bubble_height - 9), (tail_x + (18 if outgoing else -5), bubble_height + 1), (tail_x + 4, bubble_height - 22)],
            fill=fill,
        )
        visible_chars = max(1, round(len(message) * smooth((local - 0.16) / 0.72)))
        visible = message[:visible_chars]
        draw_wrapped(bd, (22, 17 if compact else 20), visible, text_face, INK, bubble_width - 44, 4, 2)
        layer.alpha_composite(with_opacity(bubble, local), (x + slide_x, y))
        if local < 0.92:
            dots = ImageDraw.Draw(layer)
            for dot in range(3):
                dx = x + slide_x + 25 + dot * 12
                dots.ellipse((dx, y + bubble_height - 18, dx + 5, y + bubble_height - 13), fill=(101, 117, 139, round(150 * local)))
    return layer


def animate_panel_source(name: str, t: float) -> Image.Image:
    source = PANELS[name].copy()
    draw = ImageDraw.Draw(source)
    if name == "followup":
        click = smooth((t - 0.55) / 0.35) * (1 - smooth((t - 1.35) / 0.25))
        if click > 0:
            rounded(draw, (160, 507, 212, 545), 8, (11, 35, 70, round(255 * click)))
            draw.text((173, 517), "+7d", font=font(13, True), fill=WHITE)
        date_progress = smooth((t - 1.15) / 0.5)
        if date_progress > 0:
            rounded(draw, (36, 553, 331, 590), 7, WHITE)
            date_text = "2026-08-19" if date_progress > 0.65 else "2026-08-1"
            draw.text((47, 563), date_text, font=font(13), fill=INK)
    elif name == "note":
        progress = smooth((t - 0.15) / 1.35)
        rounded(draw, (36, 487, 384, 554), 7, WHITE, BLUE, 1)
        message = "Send the security case study and confirm a 30-minute follow-up next week."
        visible = message[: round(len(message) * progress)]
        draw_wrapped(draw, (47, 496), visible, font(12), INK, 326, 3, 3)
        if 0 < progress < 0.98:
            cursor_x = 47 + min(305, draw.textbbox((0, 0), visible.split(" ")[-1], font=font(12))[2])
            draw.line((cursor_x, 535, cursor_x, 548), fill=BLUE, width=1)
        save = smooth((t - 1.55) / 0.2) * (1 - smooth((t - 2.15) / 0.2))
        if save > 0:
            rounded(draw, (338, 563, 386, 594), 7, "#243E66" if save > 0.6 else NAVY)
            draw.text((347, 573), "Save", font=font(9, True), fill=WHITE)
    elif name == "today" and 0 <= t <= 2.0:
        progress = smooth(t / 0.65)
        if progress > 0:
            draw.text((54, 124), str(round(2 * progress)), font=font(9), fill="#7A4B00")
    elif name == "tags":
        selection = smooth((t - 0.72) / 0.35)
        if selection > 0:
            rounded(draw, (185, 433, 248, 460), 14, "#FFF2C2", "#F59A0A", 1)
            tw = draw.textbbox((0, 0), "Legal", font=font(10, True))[2]
            draw.text(((185 + 248 - tw) / 2, 440), "Legal", font=font(10, True), fill="#7A4B00")
    elif name == "heat":
        selection = smooth((t - 0.55) / 0.3)
        if selection > 0:
            glow = Image.new("RGBA", source.size, (0, 0, 0, 0))
            gd = ImageDraw.Draw(glow)
            gd.rounded_rectangle((35, 508, 208, 542), radius=17, outline=(255, 122, 24, round(170 * selection)), width=5)
            source.alpha_composite(glow.filter(ImageFilter.GaussianBlur(5)))
    elif name == "search":
        progress = smooth(t / 1.35)
        rounded(draw, (14, 233, 406, 279), 8, WHITE, "#E8BDA8", 2)
        draw.ellipse((28, 247, 39, 258), outline=MUTED, width=2)
        draw.line((37, 257, 43, 263), fill=MUTED, width=2)
        value = "Johan"[: round(5 * progress)]
        draw.text((55, 247), value, font=font(15), fill=INK)
        if 0 < progress < 0.98:
            x = 55 + draw.textbbox((0, 0), value, font=font(15))[2] + 1
            draw.line((x, 246, x, 265), fill=BLUE, width=2)
    return source


def panel_card(name: str, target: str | None, pulse: float, t: float = 0.0) -> Image.Image:
    width, height = PANEL_WIDTH, PANEL_HEIGHT
    panel = Image.new("RGBA", (width + 70, height + 70), (0, 0, 0, 0))
    shadow = Image.new("RGBA", panel.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    rounded(sd, (35, 24, 35 + width, 24 + height), 31, (0, 0, 0, 185))
    panel.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(24)))
    source = animate_panel_source(name, t).resize((width, height), Image.Resampling.LANCZOS)
    mask = Image.new("L", (width, height), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, width, height), radius=31, fill=255)
    panel.paste(source, (35, 24), mask)
    if not target:
        return panel

    spec = TARGETS[target]
    x, y, w, h = [round(value * PANEL_SCALE) for value in spec["box"]]
    radius = round(spec["radius"] * PANEL_SCALE)
    pad = 7
    left, top = 35 + x - pad, 24 + y - pad
    right, bottom = 35 + x + w + pad, 24 + y + h + pad

    dim = Image.new("RGBA", panel.size, (0, 0, 0, 0))
    dd = ImageDraw.Draw(dim)
    dd.rounded_rectangle((35, 24, 35 + width, 24 + height), radius=31, fill=(3, 11, 27, 34))
    panel.alpha_composite(dim)
    crop = source.crop((max(0, x - pad), max(0, y - pad), min(width, x + w + pad), min(height, y + h + pad)))
    crop_mask = Image.new("L", crop.size, 0)
    ImageDraw.Draw(crop_mask).rounded_rectangle((0, 0, crop.width - 1, crop.height - 1), radius=radius + pad, fill=255)
    panel.paste(crop, (left, top), crop_mask)

    ring = Image.new("RGBA", panel.size, (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rd.rounded_rectangle((left, top, right, bottom), radius=radius + pad, outline=(255, 122, 24, round(125 * pulse)), width=12)
    panel.alpha_composite(ring.filter(ImageFilter.GaussianBlur(10)))
    draw = ImageDraw.Draw(panel)
    draw.rounded_rectangle((left, top, right, bottom), radius=radius + pad, outline=YELLOW, width=3)

    cursor_progress = 0.5 + 0.5 * math.sin(t * math.pi * 2.0)
    cx, cy = right - 4, bottom - 4
    draw.ellipse((cx - 5 - cursor_progress * 3, cy - 5 - cursor_progress * 3, cx + 5 + cursor_progress * 3, cy + 5 + cursor_progress * 3), outline=(255, 255, 255, 180), width=2)
    return panel


def draw_pills(frame: Image.Image, labels: tuple[str, ...], y: int, progress: float = 1.0) -> None:
    draw = ImageDraw.Draw(frame)
    x = 84
    for index, label in enumerate(labels):
        local = smooth((progress - index * 0.16) / 0.38)
        if local <= 0:
            continue
        width = draw.textbbox((0, 0), label, font=font(18, True))[2] + 46
        offset = round((1 - local) * 18)
        rounded(draw, (x, y + offset, x + width, y + 50 + offset), 25, NAVY_2, "#344761")
        draw.text((x + 23, y + 15 + offset), label, font=font(18, True), fill="#EDF2F8")
        x += width + 15


def scene_hook(t: float) -> Image.Image:
    frame = base_frame()
    draw_glowing_flow(frame, smooth(t / 3.1), t * 0.04)
    particles(frame, t)
    logo_progress = ease_out(t / 1.15)
    size = round(205 + 33 * logo_progress)
    logo = LOGO_IMAGE.resize((size, size), Image.Resampling.LANCZOS)
    frame.alpha_composite(with_opacity(logo, logo_progress), (126 + (238 - size) // 2, 298 + (238 - size) // 2))
    draw = ImageDraw.Draw(frame)
    text_y = round(324 + (1 - smooth((t - 0.45) / 0.75)) * 26)
    draw_wordmark(draw, (406, text_y), 114)
    draw.text((410, 462), "YOUR FOLLOW-UP DESK", font=font(21, True), fill=YELLOW)
    copy = with_opacity(Image.new("RGBA", frame.size, (0, 0, 0, 0)), 1)
    cd = ImageDraw.Draw(copy)
    cd.text((404, 624), "Great conversations create opportunities.", font=font(66, True), fill=WHITE)
    frame.alpha_composite(with_opacity(copy, smooth((t - 1.1) / 0.8)))
    return frame


def scene_problem(t: float) -> Image.Image:
    frame = base_frame()
    headline(frame, "Momentum matters", "Don’t lose the next step.", "A clear follow-up keeps every opportunity moving.", 86)
    bubbles = chat_bubbles(clamp(t / 3.25))
    frame.alpha_composite(bubbles, (560, 395))
    if t > 2.85:
        fade = smooth((t - 2.85) / 0.7)
        draw = ImageDraw.Draw(frame)
        draw.text((1370, 830), "NEXT STEP?", font=font(18, True), fill=(255, 210, 28, round(255 * (1 - fade))))
    return frame


def nudge_save_button(frame: Image.Image, xy: tuple[int, int], pulse: float, click: float) -> None:
    x, y = xy
    glow = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    radius = 50 + round(5 * pulse)
    gd.ellipse((x - radius, y - radius, x + radius, y + radius), fill=(255, 112, 24, 80))
    frame.alpha_composite(glow.filter(ImageFilter.GaussianBlur(24)))
    draw = ImageDraw.Draw(frame)
    radius = 43 - round(4 * click)
    draw.ellipse((x - radius, y - radius, x + radius, y + radius), fill=NAVY_2, outline=YELLOW, width=3)
    logo = LOGO_IMAGE.resize((58, 58), Image.Resampling.LANCZOS)
    frame.alpha_composite(logo, (x - 29, y - 29))
    draw.text((x - 61, y + 58), "SAVE TO NUDGE", font=font(14, True), fill=YELLOW)


def scene_intro(t: float) -> Image.Image:
    frame = base_frame()
    top_brand(frame)
    headline(frame, "From conversation to follow-up", "A focused follow-up desk\nin Chrome.", None, 145)
    frame.alpha_composite(chat_bubbles(1.0, width=690, compact=True), (54, 505))
    click = smooth((t - 1.05) / 0.18) * (1 - smooth((t - 1.45) / 0.22))
    nudge_save_button(frame, (780, 752), 0.5 + 0.5 * math.sin(t * 4.2) ** 2, click)
    transfer = smooth((t - 1.3) / 1.6)
    if transfer > 0:
        layer = Image.new("RGBA", frame.size, (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        start, end = (835, 730), (1365, 508)
        points = []
        for index in range(61):
            u = index / 60
            if u > transfer:
                break
            x = start[0] + (end[0] - start[0]) * u
            y = start[1] + (end[1] - start[1]) * u - math.sin(u * math.pi) * 95
            points.append((x, y))
        if len(points) > 1:
            ld.line(points, fill=(255, 122, 24, 210), width=7)
            ex, ey = points[-1]
            ld.ellipse((ex - 8, ey - 8, ex + 8, ey + 8), fill=YELLOW)
        frame.alpha_composite(layer.filter(ImageFilter.GaussianBlur(1.5)))
    slide = smooth((t - 1.75) / 0.9)
    target = "new_contact" if t >= 2.65 else None
    panel = panel_card("today", target, 0.55 + 0.45 * math.sin(t * 4) ** 2, t)
    frame.alpha_composite(panel, (round(1350 + (1 - slide) * 560), 56))
    return frame


def scene_today(t: float) -> Image.Image:
    frame = base_frame()
    top_brand(frame)
    headline(frame, "Focused follow-up", "One click to save.\nToday, sorted.", None, 160)
    draw_pills(frame, ("Due now", "Most overdue", "Ready to act"), 828, smooth(t / 1.5))
    target = "today_tab" if t < 2.7 else "overdue_row"
    panel = panel_card("today", target, 0.55 + 0.45 * math.sin(t * 4) ** 2, t)
    frame.alpha_composite(panel, (1332, 56))
    return frame


ORGANIZE_STEPS = (
    (0.15, 0.15, "NEXT DATE", "Set the next date"),
    (1.35, 1.35, "NOTE", "Add a concise note"),
    (2.45, 2.45, "STATUS", "Choose a status"),
    (4.95, 4.95, "TAGS", "Add the tags that matter"),
    (5.65, 6.10, "HEAT", "Set relationship heat"),
)


def draw_organize_cards(frame: Image.Image, t: float) -> None:
    active_index = 0
    for index, (_, activation, _, _) in enumerate(ORGANIZE_STEPS):
        if t >= activation:
            active_index = index

    card_width, card_height = 1070, 86
    for index, (entry, _, label, title) in enumerate(ORGANIZE_STEPS):
        progress = smooth((t - entry) / 0.42)
        if progress <= 0:
            continue

        active = index == active_index
        completed = index < active_index
        card = Image.new("RGBA", (card_width, card_height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(card)
        fill = (17, 39, 67, 245) if active else (13, 31, 55, 226)
        outline = (255, 210, 28, 245) if active else (69, 89, 117, 205)
        rounded(draw, (1, 1, card_width - 2, card_height - 2), 20, fill, outline, 2)
        if active:
            rounded(draw, (1, 1, 9, card_height - 2), 4, YELLOW)

        badge_fill = (255, 210, 28, 255) if active else (38, 58, 84, 255)
        draw.ellipse((24, 19, 72, 67), fill=badge_fill, outline=(255, 255, 255, 38), width=1)
        if completed:
            draw.line((37, 44, 45, 52), fill=YELLOW, width=4)
            draw.line((45, 52, 60, 34), fill=YELLOW, width=4)
        else:
            number = str(index + 1)
            number_face = font(18, True)
            bbox = draw.textbbox((0, 0), number, font=number_face)
            draw.text((48 - (bbox[2] - bbox[0]) / 2, 43 - (bbox[3] - bbox[1]) / 2 - 2), number, font=number_face, fill=NAVY if active else WHITE)

        draw.text((96, 15), label, font=font(13, True), fill=YELLOW if active else "#8FA1B8")
        draw.text((96, 38), title, font=font(28, True), fill=WHITE)
        if completed:
            draw.text((936, 31), "READY", font=font(13, True), fill="#8FA1B8")
        elif active:
            draw.text((922, 31), "IN FOCUS", font=font(13, True), fill=YELLOW)

        opacity = progress * (1.0 if active else 0.88 if completed else 0.74)
        scale = 0.965 + 0.035 * ease_out(progress)
        resized = card.resize((round(card_width * scale), round(card_height * scale)), Image.Resampling.LANCZOS)
        x = 82 + (card_width - resized.width) // 2
        y = 382 + index * 106 + round((1 - progress) * 18) + (card_height - resized.height) // 2
        frame.alpha_composite(with_opacity(resized, opacity), (x, y))


def organize_panel_spec(t: float) -> tuple[int, float, str, str, float]:
    if t < 1.35:
        target = "followup_presets" if t < 0.78 else "followup_date"
        return 0, 0.0, "followup", target, t
    if t < 2.45:
        local = t - 1.35
        target = "note_text" if local < 0.72 else "note_save"
        return 1, 1.35, "note", target, local * 2.0
    if t < 4.95:
        local = t - 2.45
        return 2, 2.45, "today", "status_select", local + 2.2
    if t < 6.10:
        local = t - 4.95
        target = "tags_button" if local < 0.38 else "tags_editor"
        return 3, 4.95, "tags", target, local * 1.3
    local = t - 6.10
    target = "heat_button" if local < 0.40 else "heat_choices"
    return 4, 6.10, "heat", target, local


def organize_panel(frame: Image.Image, t: float) -> tuple[int, float]:
    index, stage_start, name, target, animation_time = organize_panel_spec(t)
    pulse = 0.62 + 0.38 * math.sin(t * 3.0) ** 2
    current = panel_card(name, target, pulse, animation_time)
    local = t - stage_start
    if index > 0 and local < 0.35:
        previous_names = ("followup", "note", "today", "tags", "heat")
        previous_times = (1.55, 2.20, 4.60, 1.45, 2.50)
        previous = panel_card(previous_names[index - 1], None, 0.0, previous_times[index - 1])
        current = Image.blend(previous, current, smooth(local / 0.35))
    frame.alpha_composite(current, (1332, 56))
    return index, local


def draw_organize_status_popup(frame: Image.Image, local: float) -> None:
    opacity = smooth((local - 0.20) / 0.28) * (1 - smooth((local - 2.18) / 0.25))
    if opacity <= 0:
        return
    popup = Image.new("RGBA", (330, 150), (0, 0, 0, 0))
    draw = ImageDraw.Draw(popup)
    rounded(draw, (0, 0, 329, 149), 14, WHITE, LINE, 2)
    choices = (("Contacted", "#F4C84A"), ("Waiting", "#F59A0A"), ("In process", "#7D8FA8"))
    for index, (label, colour) in enumerate(choices):
        if index == 1 and local > 0.72:
            rounded(draw, (10, 48, 319, 96), 9, "#FFF2C2")
        cy = 25 + index * 47
        draw.ellipse((22, cy - 6, 34, cy + 6), fill=colour)
        draw.text((45, 16 + index * 47), label, font=font(17, index == 1), fill=INK)
    frame.alpha_composite(with_opacity(popup, opacity), (1392, 535))


def scene_organize(t: float) -> Image.Image:
    frame = base_frame()
    top_brand(frame)
    headline(frame, "Built around your workflow", "Plan and organise\nevery relationship.", None, 128)
    draw_organize_cards(frame, t)
    panel_index, panel_local = organize_panel(frame, t)
    if panel_index == 2:
        draw_organize_status_popup(frame, panel_local)
    return frame


def scene_search(t: float) -> Image.Image:
    frame = base_frame()
    top_brand(frame)
    headline(frame, "Right back to the conversation", "Find anyone in seconds.", None, 160)
    if t > 2.7:
        bubble_progress = smooth((t - 2.7) / 0.8)
        frame.alpha_composite(with_opacity(chat_bubbles(1.0, width=720, compact=True), bubble_progress), (40, 540))
    target = "search_field" if t < 2.45 else "chat_button"
    panel = panel_card("search", target, 0.55 + 0.45 * math.sin(t * 4.2) ** 2, t)
    frame.alpha_composite(panel, (1332, 56))
    if t >= 2.45:
        draw = ImageDraw.Draw(frame)
        progress = smooth((t - 2.45) / 0.55)
        x1, y1 = 1720, 468
        x2, y2 = 735, 630
        x = x1 + (x2 - x1) * progress
        y = y1 + (y2 - y1) * progress - math.sin(progress * math.pi) * 80
        draw.ellipse((x - 8, y - 8, x + 8, y + 8), fill=YELLOW)
    return frame


def scene_privacy(t: float) -> Image.Image:
    frame = base_frame(0.24)
    glow = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((610, 100, 1310, 900), fill=(255, 112, 24, 42))
    frame.alpha_composite(glow.filter(ImageFilter.GaussianBlur(90)))
    card = Image.new("RGBA", (1120, 660), (5, 17, 39, 226))
    draw = ImageDraw.Draw(card)
    rounded(draw, (0, 0, 1119, 659), 44, (5, 17, 39, 226), (255, 255, 255, 32), 2)
    shield_progress = ease_out(t / 0.7)
    size = round(160 * shield_progress)
    cx, cy = 560, 160
    shield = [(cx, cy - size // 2), (cx + size // 2, cy - size // 3), (cx + size * 2 // 5, cy + size // 3), (cx, cy + size * 2 // 3), (cx - size * 2 // 5, cy + size // 3), (cx - size // 2, cy - size // 3)]
    draw.polygon(shield, fill=ORANGE)
    if t > 0.45:
        check = smooth((t - 0.45) / 0.45)
        points = [(530, 158), (552, 181), (596, 128)]
        if check < 0.5:
            u = check * 2
            end = (points[0][0] + (points[1][0] - points[0][0]) * u, points[0][1] + (points[1][1] - points[0][1]) * u)
            draw.line((points[0], end), fill=NAVY, width=13)
        else:
            draw.line((points[0], points[1]), fill=NAVY, width=13)
            u = (check - 0.5) * 2
            end = (points[1][0] + (points[2][0] - points[1][0]) * u, points[1][1] + (points[2][1] - points[1][1]) * u)
            draw.line((points[1], end), fill=NAVY, width=13)
    title = "Private follow-up, close at hand."
    title_width = draw.textbbox((0, 0), title, font=font(60, True))[2]
    draw.text(((1120 - title_width) / 2, 310), title, font=font(60, True), fill=WHITE)
    x = 270
    for index, label in enumerate(("Local-only data", "No message text stored")):
        local = smooth((t - 1.05 - index * 0.38) / 0.5)
        width = draw.textbbox((0, 0), label, font=font(21, True))[2] + 66
        offset = round((1 - local) * 30)
        rounded(draw, (x, 445 + offset, x + width, 505 + offset), 30, (255, 255, 255, round(19 * local)), (255, 255, 255, round(43 * local)))
        draw.text((x + 42, 463 + offset), label, font=font(21, True), fill=(237, 242, 248, round(255 * local)))
        check_colour = (255, 210, 28, round(255 * local))
        draw.line((x + 17, 475 + offset, x + 23, 481 + offset), fill=check_colour, width=3)
        draw.line((x + 23, 481 + offset, x + 33, 468 + offset), fill=check_colour, width=3)
        x += width + 20
    frame.alpha_composite(card, (400, 210))
    return frame


def scene_outro(t: float) -> Image.Image:
    frame = base_frame(0.34)
    glow = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((10, 80, 890, 980), fill=(255, 112, 24, 30))
    frame.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))
    progress = ease_out(t / 0.65)
    size = round(205 + 33 * progress)
    logo = LOGO_IMAGE.resize((size, size), Image.Resampling.LANCZOS)
    frame.alpha_composite(logo, (250 + (238 - size) // 2, 344 + (238 - size) // 2))
    draw = ImageDraw.Draw(frame)
    draw_wordmark(draw, (548, 332), 114)
    draw.text((554, 472), "Never miss the next step.", font=font(58, True), fill=WHITE)
    rounded(draw, (554, 570, 870, 638), 34, YELLOW)
    draw.text((603, 590), "Add Nudge to Chrome", font=font(22, True), fill=NAVY)
    shimmer = smooth((t - 0.55) / 1.0)
    if 0 < shimmer < 1:
        x = 530 + round(380 * shimmer)
        shine = Image.new("RGBA", frame.size, (0, 0, 0, 0))
        sd = ImageDraw.Draw(shine)
        sd.polygon([(x, 570), (x + 36, 570), (x - 2, 638), (x - 38, 638)], fill=(255, 255, 255, 95))
        frame.alpha_composite(shine.filter(ImageFilter.GaussianBlur(8)))
    return frame


SCENES = [
    (0.0, 4.0, scene_hook),
    (4.0, 8.0, scene_problem),
    (8.0, 14.0, scene_intro),
    (14.0, 20.0, scene_today),
    (20.0, 29.0, scene_organize),
    (29.0, 33.8, scene_search),
    (33.8, 37.0, scene_privacy),
    (37.0, 40.0, scene_outro),
]


def horizontal_wipe(previous: Image.Image, current: Image.Image, progress: float) -> Image.Image:
    feather = 96
    cutoff = round(-feather + (WIDTH + feather * 2) * smooth(progress))
    mask = Image.new("L", (WIDTH, HEIGHT), 0)
    draw = ImageDraw.Draw(mask)
    if cutoff - feather >= 0:
        draw.rectangle((0, 0, cutoff - feather, HEIGHT), fill=255)
    for offset in range(feather):
        alpha = round(255 * (1 - offset / feather))
        x = cutoff - feather + offset
        if 0 <= x < WIDTH:
            draw.line((x, 0, x, HEIGHT), fill=alpha)
    return Image.composite(current.convert("RGBA"), previous.convert("RGBA"), mask)


def render_at(t: float) -> Image.Image:
    for index, (start, end, renderer) in enumerate(SCENES):
        if start <= t < end or index == len(SCENES) - 1:
            current = renderer(t - start)
            transition = 0.42
            if index > 0 and t < start + transition:
                previous_start, previous_end, previous_renderer = SCENES[index - 1]
                previous = previous_renderer(previous_end - previous_start - 1 / FPS)
                if start in (20.0, 29.0):
                    return horizontal_wipe(previous, current, (t - start) / transition)
                return Image.blend(previous.convert("RGB"), current.convert("RGB"), smooth((t - start) / transition)).convert("RGBA")
            return current
    return base_frame()


KEYFRAME_TIMES = (1.7, 5.4, 9.6, 11.6, 15.4, 18.1, 20.2, 21.4, 22.5, 25.0, 25.7, 27.0, 28.8, 30.2, 32.4, 35.5, 38.8)


def render_frames(output_directory: Path) -> None:
    output_directory.mkdir(parents=True, exist_ok=True)
    total = round(DURATION * FPS)
    for index in range(total):
        render_at(index / FPS).convert("RGB").save(output_directory / f"frame-{index:05d}.jpg", quality=90, optimize=True)
        if index % 60 == 0:
            print(f"Rendered frame {index + 1} of {total}", flush=True)
    print(f"Wrote {total} frames to {output_directory}")


def render_keyframes(output_directory: Path) -> None:
    output_directory.mkdir(parents=True, exist_ok=True)
    for index, seconds in enumerate(KEYFRAME_TIMES, 1):
        render_at(seconds).convert("RGB").save(output_directory / f"{index:02d}-{seconds:04.1f}s.jpg", quality=92)
    render_at(38.8).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS).save(
        OUTPUT / "nudge-youtube-thumbnail-1280x720.jpg", quality=94
    )
    PANELS["tags"].convert("RGB").save(OUTPUT / "raw-tags-demo.png", quality=96)
    print(f"Wrote keyframes, thumbnail, and tag state under {OUTPUT}")


def main() -> None:
    if len(sys.argv) != 3 or sys.argv[1] not in {"frames", "keyframes"}:
        raise SystemExit("usage: render_video_v3.py <frames|keyframes> <output-directory>")
    destination = Path(sys.argv[2])
    if sys.argv[1] == "frames":
        render_frames(destination)
    else:
        render_keyframes(destination)


if __name__ == "__main__":
    main()
