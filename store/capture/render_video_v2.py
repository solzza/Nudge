from __future__ import annotations

import math
import sys
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[2]
ASSETS = ROOT / "store" / "assets"
SOURCE = ASSETS / "source"
V2_SOURCE = ASSETS / "v2" / "source"
OUTPUT = ASSETS / "video-v2"
LOGO = ROOT / "public" / "icons" / "nudge-logo.png"

WIDTH = 1920
HEIGHT = 1080
FPS = 30
DURATION = 40.0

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


def fade_window(t: float, start: float, end: float, fade: float = 0.45) -> float:
    return min(smooth((t - start) / fade), smooth((end - t) / fade))


def cover(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    scale = max(size[0] / image.width, size[1] / image.height)
    resized = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
    left = (resized.width - size[0]) // 2
    top = (resized.height - size[1]) // 2
    return resized.crop((left, top, left + size[0], top + size[1]))


def rounded(draw: ImageDraw.ImageDraw, box, radius: int, fill, outline=None, width: int = 1) -> None:
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def draw_wrapped(draw: ImageDraw.ImageDraw, xy, text: str, face, fill, max_width: int, gap: int = 5) -> int:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = word if not current else f"{current} {word}"
        if draw.textbbox((0, 0), candidate, font=face)[2] <= max_width:
            current = candidate
        else:
            lines.append(current)
            current = word
    if current:
        lines.append(current)
    x, y = xy
    step = face.size + gap
    for index, line in enumerate(lines):
        draw.text((x, y + index * step), line, font=face, fill=fill)
    return y + len(lines) * step


def with_opacity(image: Image.Image, opacity: float) -> Image.Image:
    result = image.copy()
    alpha = result.getchannel("A").point(lambda value: round(value * clamp(opacity)))
    result.putalpha(alpha)
    return result


def paste_scaled(canvas: Image.Image, image: Image.Image, box: tuple[int, int, int, int], opacity: float = 1.0) -> None:
    x, y, width, height = box
    scaled = image.resize((width, height), Image.Resampling.LANCZOS)
    if opacity < 1:
        scaled = with_opacity(scaled, opacity)
    canvas.alpha_composite(scaled, (x, y))


def glow_ellipse(canvas: Image.Image, box, color, blur: int, opacity: int) -> None:
    layer = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(layer)
    draw.ellipse(box, fill=(*color, opacity))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    canvas.alpha_composite(layer)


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
PANELS = {
    "today": Image.open(SOURCE / "raw-today.png").convert("RGBA"),
    "followup": Image.open(SOURCE / "raw-followup.png").convert("RGBA"),
    "note": Image.open(SOURCE / "raw-note.png").convert("RGBA"),
    "heat": Image.open(SOURCE / "raw-heat.png").convert("RGBA"),
    "search": Image.open(SOURCE / "raw-search.png").convert("RGBA"),
}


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
    logo = LOGO_IMAGE.resize((58, 58), Image.Resampling.LANCZOS)
    frame.alpha_composite(logo, (76, 52))
    draw_wordmark(ImageDraw.Draw(frame), (150, 58), 35)


def headline(frame: Image.Image, kicker: str, title: str, subtitle: str | None = None, y: int = 150) -> None:
    draw = ImageDraw.Draw(frame)
    draw.text((82, y), kicker.upper(), font=font(19, True), fill=YELLOW)
    lines = title.split("\n")
    for index, line in enumerate(lines):
        draw.text((82, y + 50 + index * 76), line, font=font(68, True), fill=WHITE)
    if subtitle:
        draw_wrapped(draw, (82, y + 62 + len(lines) * 76), subtitle, font(25), "#C8D3E2", 970, 7)


def draw_glowing_flow(frame: Image.Image, progress: float) -> None:
    progress = clamp(progress)
    points: list[tuple[int, int]] = []
    for index in range(181):
        u = index / 180
        x = 55 + 1810 * u
        y = 805 - 560 * u + 145 * math.sin(u * math.pi * 2.15)
        points.append((round(x), round(y)))
    visible = points[: max(2, round(len(points) * progress))]
    glow = Image.new("RGBA", frame.size, (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.line(visible, fill=(255, 112, 24, 140), width=24, joint="curve")
    glow = glow.filter(ImageFilter.GaussianBlur(18))
    frame.alpha_composite(glow)
    draw = ImageDraw.Draw(frame)
    for width, fill in ((11, RED_ORANGE), (6, ORANGE), (3, YELLOW)):
        draw.line(visible, fill=fill, width=width, joint="curve")


def conversation_card(scale: float = 1.0, bubble_progress: float = 1.0, fading_step: float = 1.0) -> Image.Image:
    width, height = 1120, 650
    card = Image.new("RGBA", (width, height), PAPER)
    draw = ImageDraw.Draw(card)
    rounded(draw, (0, 0, width - 1, height - 1), 38, "#F6F8FB", "#D7E0E8", 2)
    draw.rounded_rectangle((0, 0, width, 98), radius=38, fill=WHITE)
    draw.rectangle((0, 55, width, 98), fill=WHITE)
    draw.line((0, 97, width, 97), fill=LINE, width=1)
    draw.ellipse((34, 22, 88, 76), fill="#FFF0B6")
    draw.text((55, 37), "J", font=font(17, True), fill=INK)
    draw.text((108, 24), "Johan Nilsson", font=font(21, True), fill=INK)
    draw.text((108, 55), "CIO · Company AB", font=font(14), fill=MUTED)

    bubbles = [
        ((510, 145, 1058, 225), "Thanks for the conversation. Here is the case study we discussed.", "#DCEEFE"),
        ((58, 267, 610, 347), "Great, thank you. I’ll review it with the team.", WHITE),
        ((572, 397, 1058, 477), "Perfect — shall we reconnect next week?", "#DCEEFE"),
    ]
    for index, (box, text, fill) in enumerate(bubbles):
        opacity = smooth((bubble_progress - index * 0.25) / 0.25)
        if opacity <= 0:
            continue
        bubble = Image.new("RGBA", (box[2] - box[0], box[3] - box[1]), (0, 0, 0, 0))
        bd = ImageDraw.Draw(bubble)
        rounded(bd, (0, 0, bubble.width - 1, bubble.height - 1), 18, fill, "#C7D6E4")
        draw_wrapped(bd, (20, 16), text, font(19), INK, bubble.width - 40, 3)
        card.alpha_composite(with_opacity(bubble, opacity), (box[0], box[1]))

    rounded(draw, (34, 548, 1086, 622), 20, WHITE, "#B9C8D7")
    draw.text((58, 571), "Write a message…", font=font(18), fill="#8997A7")
    rounded(draw, (958, 558, 1014, 614), 16, "#FFF4D0", ORANGE, 2)
    logo = LOGO_IMAGE.resize((42, 42), Image.Resampling.LANCZOS)
    card.alpha_composite(logo, (965, 565))
    draw.ellipse((1032, 566, 1072, 606), fill=BLUE)
    draw.polygon([(1047, 577), (1062, 586), (1047, 595)], fill=WHITE)
    if fading_step > 0:
        chip = Image.new("RGBA", (270, 50), (0, 0, 0, 0))
        cd = ImageDraw.Draw(chip)
        rounded(cd, (0, 0, 269, 49), 25, NAVY_2)
        cd.text((23, 14), "NEXT STEP / NEXT WEEK", font=font(14, True), fill="#FFE47A")
        card.alpha_composite(with_opacity(chip, fading_step), (790, 112))
    if scale != 1:
        card = card.resize((round(width * scale), round(height * scale)), Image.Resampling.LANCZOS)
    return card


def panel_card(name: str, pulse: float, box: tuple[int, int, int, int]) -> Image.Image:
    width, height = 483, 920
    panel = Image.new("RGBA", (width + 70, height + 70), (0, 0, 0, 0))
    shadow = Image.new("RGBA", panel.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    rounded(sd, (35, 24, 35 + width, 24 + height), 31, (0, 0, 0, 185))
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    panel.alpha_composite(shadow)
    source = PANELS[name].resize((width, height), Image.Resampling.LANCZOS)
    mask = Image.new("L", (width, height), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, width, height), radius=31, fill=255)
    panel.paste(source, (35, 24), mask)
    draw = ImageDraw.Draw(panel)
    x, y, w, h = box
    for expansion, color, line_width in ((10, (255, 122, 24, 60), 7), (3, (255, 210, 28, 255), 4)):
        draw.rounded_rectangle(
            (35 + x - expansion, 24 + y - expansion, 35 + x + w + expansion, 24 + y + h + expansion),
            radius=18 + expansion,
            outline=color,
            width=line_width,
        )
    if pulse > 0:
        glow = Image.new("RGBA", panel.size, (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.rounded_rectangle((35 + x, 24 + y, 35 + x + w, 24 + y + h), radius=18, outline=(255, 122, 24, round(110 * pulse)), width=18)
        glow = glow.filter(ImageFilter.GaussianBlur(18))
        panel.alpha_composite(glow)
    return panel


PANEL_BOXES = {
    "today": (18, 102, 445, 93),
    "followup": (22, 525, 438, 160),
    "note": (23, 600, 438, 116),
    "heat": (20, 470, 442, 210),
    "search": (14, 265, 455, 60),
}


def scene_hook(t: float) -> Image.Image:
    frame = base_frame()
    progress = smooth(t / 3.2)
    draw_glowing_flow(frame, progress)
    logo = LOGO_IMAGE.resize((238, 238), Image.Resampling.LANCZOS)
    frame.alpha_composite(logo, (126, 298))
    draw = ImageDraw.Draw(frame)
    draw_wordmark(draw, (406, 324), 114)
    draw.text((410, 462), "YOUR FOLLOW-UP DESK", font=font(21, True), fill=YELLOW)
    draw.text((404, 624), "Great conversations create opportunities.", font=font(66, True), fill=WHITE)
    return frame


def scene_problem(t: float) -> Image.Image:
    frame = base_frame()
    headline(frame, "Momentum matters", "Don’t lose the next step.", "A clear follow-up keeps every opportunity moving.", 86)
    card = conversation_card(bubble_progress=clamp(t / 1.65), fading_step=1 - smooth((t - 2.15) / 1.2))
    frame.alpha_composite(card, (400, 345))
    return frame


def scene_intro(t: float) -> Image.Image:
    frame = base_frame()
    top_brand(frame)
    headline(frame, "From conversation to follow-up", "A focused follow-up desk\nin Chrome.", None, 150)
    card = conversation_card(scale=0.70, bubble_progress=1.0, fading_step=0.0)
    frame.alpha_composite(card, (10, 385))
    slide = smooth(t / 0.8)
    panel = panel_card("today", abs(math.sin(t * 3.5)), PANEL_BOXES["today"])
    frame.alpha_composite(panel, (round(1360 + (1 - slide) * 560), 56))
    return frame


def scene_today(t: float) -> Image.Image:
    frame = base_frame()
    top_brand(frame)
    headline(frame, "Focused follow-up", "One click to save.\nToday, sorted.", None, 160)
    draw = ImageDraw.Draw(frame)
    pills = ("Due now", "Most overdue", "Ready to act")
    x = 84
    for label in pills:
        width = draw.textbbox((0, 0), label, font=font(18, True))[2] + 46
        rounded(draw, (x, 828, x + width, 878), 25, NAVY_2, "#344761")
        draw.text((x + 23, 843), label, font=font(18, True), fill="#EAF0F7")
        x += width + 15
    panel = panel_card("today", 0.55 + 0.45 * math.sin(t * 4) ** 2, PANEL_BOXES["today"])
    frame.alpha_composite(panel, (1332, 56))
    return frame


def scene_feature(name: str, kicker: str, title: str, labels: tuple[str, ...], t: float) -> Image.Image:
    frame = base_frame()
    top_brand(frame)
    headline(frame, kicker, title, None, 160)
    draw = ImageDraw.Draw(frame)
    x = 84
    for label in labels:
        width = draw.textbbox((0, 0), label, font=font(18, True))[2] + 46
        rounded(draw, (x, 840, x + width, 890), 25, NAVY_2, "#344761")
        draw.text((x + 23, 855), label, font=font(18, True), fill="#EDF2F8")
        x += width + 15
    panel = panel_card(name, 0.55 + 0.45 * math.sin(t * 4.2) ** 2, PANEL_BOXES[name])
    frame.alpha_composite(panel, (1332, 56))
    return frame


def scene_search(t: float) -> Image.Image:
    frame = base_frame()
    top_brand(frame)
    headline(frame, "Right back to the conversation", "Find anyone in seconds.", None, 160)
    card = conversation_card(scale=0.64, bubble_progress=1.0, fading_step=0.0)
    frame.alpha_composite(card, (50, 405))
    panel = panel_card("search", 0.55 + 0.45 * math.sin(t * 4.2) ** 2, PANEL_BOXES["search"])
    frame.alpha_composite(panel, (1332, 56))
    return frame


def scene_privacy(t: float) -> Image.Image:
    frame = base_frame(0.24)
    glow_ellipse(frame, (610, 100, 1310, 900), (255, 112, 24), 90, 42)
    card = Image.new("RGBA", (1120, 660), (5, 17, 39, 226))
    draw = ImageDraw.Draw(card)
    rounded(draw, (0, 0, 1119, 659), 44, (5, 17, 39, 226), (255, 255, 255, 32), 2)
    shield = [(560, 74), (640, 108), (626, 214), (560, 270), (494, 214), (480, 108)]
    draw.polygon(shield, fill=ORANGE)
    draw.text((535, 121), "✓", font=font(58, True), fill=NAVY)
    title = "Private follow-up, close at hand."
    width = draw.textbbox((0, 0), title, font=font(60, True))[2]
    draw.text(((1120 - width) / 2, 310), title, font=font(60, True), fill=WHITE)
    labels = ("Local-only data", "No message text stored")
    x = 270
    for label in labels:
        width = draw.textbbox((0, 0), label, font=font(21, True))[2] + 54
        rounded(draw, (x, 445, x + width, 505), 30, (255, 255, 255, 19), (255, 255, 255, 43))
        draw.text((x + 27, 463), label, font=font(21, True), fill="#EDF2F8")
        x += width + 20
    frame.alpha_composite(card, (400, 210))
    return frame


def scene_outro(t: float) -> Image.Image:
    frame = base_frame(0.34)
    glow_ellipse(frame, (10, 80, 890, 980), (255, 112, 24), 120, 30)
    logo = LOGO_IMAGE.resize((238, 238), Image.Resampling.LANCZOS)
    frame.alpha_composite(logo, (250, 344))
    draw = ImageDraw.Draw(frame)
    draw_wordmark(draw, (548, 332), 114)
    draw.text((554, 472), "Never miss the next step.", font=font(58, True), fill=WHITE)
    rounded(draw, (554, 570, 870, 638), 34, YELLOW)
    draw.text((603, 590), "Add Nudge to Chrome", font=font(22, True), fill=NAVY)
    return frame


SCENES = [
    (0.0, 4.0, scene_hook),
    (4.0, 8.0, scene_problem),
    (8.0, 14.0, scene_intro),
    (14.0, 20.0, scene_today),
    (20.0, 23.2, lambda t: scene_feature("followup", "Plan the next move", "Set the next date.", ("Follow-up date", "Quick presets"), t)),
    (23.2, 25.8, lambda t: scene_feature("note", "Keep the context", "Add a concise note.", ("Private note", "Always close at hand"), t)),
    (25.8, 29.0, lambda t: scene_feature("heat", "Built around your workflow", "Organize every relationship.", ("Status", "Tags", "Heat"), t)),
    (29.0, 33.4, scene_search),
    (33.4, 37.7, scene_privacy),
    (37.7, 40.0, scene_outro),
]


def render_at(t: float) -> Image.Image:
    for index, (start, end, renderer) in enumerate(SCENES):
        if start <= t < end or index == len(SCENES) - 1:
            current = renderer(t - start)
            transition = 0.48
            if index > 0 and t < start + transition:
                previous_start, previous_end, previous_renderer = SCENES[index - 1]
                previous = previous_renderer(previous_end - previous_start - 1 / FPS)
                current = Image.blend(previous.convert("RGB"), current.convert("RGB"), smooth((t - start) / transition)).convert("RGBA")
            return current
    return base_frame()


def render_frames(output_directory: Path) -> None:
    output_directory.mkdir(parents=True, exist_ok=True)
    total = round(DURATION * FPS)
    for index in range(total):
        frame = render_at(index / FPS).convert("RGB")
        frame.save(output_directory / f"frame-{index:05d}.jpg", quality=90, optimize=True)
        if index % 60 == 0:
            print(f"Rendered frame {index + 1} of {total}", flush=True)
    print(f"Wrote {total} frames to {output_directory}")


def render_keyframes(output_directory: Path) -> None:
    output_directory.mkdir(parents=True, exist_ok=True)
    for index, seconds in enumerate((1.6, 5.7, 10.5, 16.4, 21.5, 24.2, 27.0, 30.7, 35.0, 38.7), 1):
        render_at(seconds).convert("RGB").save(output_directory / f"{index:02d}-{seconds:04.1f}s.jpg", quality=92)
    render_at(38.7).convert("RGB").resize((1280, 720), Image.Resampling.LANCZOS).save(
        OUTPUT / "nudge-youtube-thumbnail-1280x720.jpg", quality=94
    )
    print(f"Wrote keyframes and thumbnail under {OUTPUT}")


def main() -> None:
    if len(sys.argv) != 3 or sys.argv[1] not in {"frames", "keyframes"}:
        raise SystemExit("usage: render_video_v2.py <frames|keyframes> <output-directory>")
    destination = Path(sys.argv[2])
    if sys.argv[1] == "frames":
        render_frames(destination)
    else:
        render_keyframes(destination)


if __name__ == "__main__":
    main()
