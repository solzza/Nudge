from __future__ import annotations

import math
import sys
import textwrap
from pathlib import Path

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont


ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "store" / "assets" / "source"
SCREENSHOTS = ROOT / "store" / "assets" / "screenshots"
VIDEO = ROOT / "store" / "assets" / "video"
LOGO = ROOT / "public" / "icons" / "nudge-logo.png"

NAVY = "#07152D"
NAVY_2 = "#102542"
INK = "#12233D"
MUTED = "#65758B"
LINE = "#DCE3EA"
PAPER = "#F4F6F8"
WHITE = "#FFFFFF"
YELLOW = "#FFD21C"
ORANGE = "#FF7A18"
RED_ORANGE = "#FF532F"
BLUE = "#0A66C2"

FONT_REGULAR = "/System/Library/Fonts/SFNS.ttf"
FONT_ROUNDED = "/System/Library/Fonts/SFNSRounded.ttf"


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    path = FONT_ROUNDED if bold else FONT_REGULAR
    return ImageFont.truetype(path, size=size)


def rounded(draw: ImageDraw.ImageDraw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def cover(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    target_w, target_h = size
    scale = max(target_w / image.width, target_h / image.height)
    resized = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
    left = (resized.width - target_w) // 2
    top = (resized.height - target_h) // 2
    return resized.crop((left, top, left + target_w, top + target_h))


def fit(image: Image.Image, size: tuple[int, int]) -> Image.Image:
    result = image.copy()
    result.thumbnail(size, Image.Resampling.LANCZOS)
    return result


def shadow_card(canvas: Image.Image, image: Image.Image, xy: tuple[int, int], radius=18, shadow=18):
    x, y = xy
    mask = Image.new("L", image.size, 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle((0, 0, image.width, image.height), radius=radius, fill=255)
    glow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    glow_mask = Image.new("L", canvas.size, 0)
    glow_mask.paste(mask, (x, y))
    glow_mask = glow_mask.filter(ImageFilter.GaussianBlur(shadow))
    glow.putalpha(glow_mask.point(lambda p: round(p * 0.28)))
    canvas.alpha_composite(glow)
    canvas.paste(image, (x, y), mask)


def draw_wrapped(draw: ImageDraw.ImageDraw, xy, text, font_obj, fill, max_width, line_gap=4):
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        candidate = word if not current else f"{current} {word}"
        if draw.textbbox((0, 0), candidate, font=font_obj)[2] <= max_width:
            current = candidate
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    x, y = xy
    height = font_obj.size + line_gap
    for index, line in enumerate(lines):
        draw.text((x, y + index * height), line, font=font_obj, fill=fill)
    return y + len(lines) * height


def title_card(canvas: Image.Image, step: int, title: str, subtitle: str, x=332, y=92, width=478):
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    rounded(od, (x + 8, y + 10, x + width + 8, y + 152), 22, (7, 21, 45, 65))
    rounded(od, (x, y, x + width, y + 142), 22, (7, 21, 45, 242), (255, 255, 255, 24), 1)
    rounded(od, (x + 22, y + 18, x + 120, y + 44), 13, YELLOW)
    od.text((x + 38, y + 23), f"STEP {step} OF 5", font=font(12, True), fill=NAVY)
    od.text((x + 22, y + 56), title, font=font(30, True), fill=WHITE)
    draw_wrapped(od, (x + 22, y + 99), subtitle, font(17), "#D8E2F0", width - 44, 3)
    canvas.alpha_composite(overlay)


def draw_message(draw: ImageDraw.ImageDraw, x, y, width, text, outgoing=False):
    fill = "#DCEEFE" if outgoing else WHITE
    outline = "#C5D6E5"
    rounded(draw, (x, y, x + width, y + 62), 14, fill, outline)
    draw_wrapped(draw, (x + 15, y + 13), text, font(14), INK, width - 28, 2)


def mock_messaging(selected="Johan Nilsson", show_nudge=True) -> Image.Image:
    image = Image.new("RGBA", (860, 800), PAPER)
    draw = ImageDraw.Draw(image)

    draw.rectangle((0, 0, 860, 62), fill=WHITE)
    draw.line((0, 61, 860, 61), fill=LINE, width=1)
    rounded(draw, (24, 14, 58, 48), 6, BLUE)
    draw.text((34, 17), "in", font=font(18, True), fill=WHITE)
    rounded(draw, (82, 13, 330, 49), 18, "#EDF3F8")
    draw.ellipse((98, 24, 108, 34), outline=MUTED, width=2)
    draw.line((106, 32, 113, 39), fill=MUTED, width=2)
    draw.text((121, 21), "Search", font=font(15), fill=MUTED)
    for idx, label in enumerate(("Home", "Network", "Jobs", "Messaging")):
        x = 430 + idx * 92
        draw.ellipse((x + 22, 12, x + 36, 26), outline=MUTED, width=2)
        draw.text((x, 34), label, font=font(10), fill=MUTED)

    draw.rectangle((0, 62, 290, 800), fill=WHITE)
    draw.line((289, 62, 289, 800), fill=LINE, width=1)
    draw.text((24, 80), "Messaging", font=font(24, True), fill=INK)
    rounded(draw, (20, 119, 270, 157), 19, "#F0F3F6")
    draw.text((43, 130), "Search messages", font=font(14), fill=MUTED)

    contacts = [
        ("J", "Johan Nilsson", "Thanks — I will review it.", "10:42"),
        ("A", "Anna Svensson", "Tuesday works for me.", "Yesterday"),
        ("M", "Marcus Lind", "Let's reconnect next month.", "Mon"),
        ("S", "Sara Berg", "Appreciate the introduction.", "Fri"),
    ]
    for index, (initial, name, preview, timestamp) in enumerate(contacts):
        y = 174 + index * 104
        active = name == selected
        draw.rectangle((0, y, 290, y + 96), fill="#EAF3FB" if active else WHITE)
        if active:
            draw.rectangle((0, y, 4, y + 96), fill=BLUE)
        draw.ellipse((20, y + 18, 68, y + 66), fill="#FFF0B6" if index < 2 else "#DFE8F2")
        draw.text((38, y + 31), initial, font=font(14, True), fill=INK)
        draw.text((82, y + 17), name, font=font(15, True), fill=INK)
        draw.text((230, y + 18), timestamp, font=font(9), fill=MUTED)
        draw.text((82, y + 43), preview, font=font(12), fill=MUTED)
        if index in (0, 1):
            draw.ellipse((254, y + 67, 262, y + 75), fill=ORANGE)

    draw.rectangle((290, 62, 860, 800), fill="#F7F9FB")
    draw.rectangle((290, 62, 860, 130), fill=WHITE)
    draw.line((290, 129, 860, 129), fill=LINE, width=1)
    draw.ellipse((314, 76, 356, 118), fill="#FFF0B6")
    draw.text((330, 88), selected[0], font=font(14, True), fill=INK)
    draw.text((372, 76), selected, font=font(18, True), fill=INK)
    role = "CIO · Company AB" if selected.startswith("Johan") else "Head of Legal · North Group"
    draw.text((372, 101), role, font=font(12), fill=MUTED)

    draw.text((554, 150), "Today", font=font(11, True), fill=MUTED)
    draw_message(draw, 334, 190, 330, "Thanks for the conversation. Here is the case study we discussed.", outgoing=True)
    draw_message(draw, 465, 280, 340, "Great, thank you. I will review it with the team and get back to you.")
    draw_message(draw, 370, 378, 390, "Perfect — shall we reconnect next week?", outgoing=True)
    draw_message(draw, 470, 468, 300, "Yes, that sounds good.")

    draw.rectangle((290, 662, 860, 800), fill=WHITE)
    draw.line((290, 661, 860, 661), fill=LINE, width=1)
    rounded(draw, (318, 683, 830, 753), 14, WHITE, "#B7C6D4")
    draw.text((340, 704), "Write a message…", font=font(15), fill="#8693A3")
    draw.ellipse((336, 766, 350, 780), outline=MUTED, width=2)
    draw.line((374, 766, 389, 781), fill=MUTED, width=2)
    draw.ellipse((416, 765, 432, 781), outline=MUTED, width=2)
    if show_nudge:
        logo = Image.open(LOGO).convert("RGBA").resize((28, 28), Image.Resampling.LANCZOS)
        rounded(draw, (768, 760, 806, 791), 9, "#FFF4D0", ORANGE, 2)
        image.alpha_composite(logo, (773, 762))
    rounded(draw, (812, 760, 842, 790), 15, BLUE)
    draw.polygon([(822, 769), (835, 775), (822, 781)], fill=WHITE)
    return image


def focus_rect(canvas: Image.Image, box, label: str | None = None, label_xy=None):
    overlay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    x0, y0, x1, y1 = box
    for expansion, alpha in ((12, 28), (7, 70), (2, 255)):
        rounded(draw, (x0 - expansion, y0 - expansion, x1 + expansion, y1 + expansion), 16 + expansion, None, (*ImageColor_ORANGE, alpha), max(2, expansion // 3))
    if label and label_xy:
        lx, ly = label_xy
        label_width = draw.textbbox((0, 0), label, font=font(14, True))[2] + 30
        rounded(draw, (lx, ly, lx + label_width, ly + 34), 17, NAVY)
        draw.text((lx + 15, ly + 8), label, font=font(14, True), fill=WHITE)
    canvas.alpha_composite(overlay)


ImageColor_ORANGE = (255, 122, 24)


def place_sidepanel(canvas: Image.Image, filename: str):
    panel = Image.open(SOURCE / filename).convert("RGBA")
    panel = cover(panel, (420, 800))
    shadow = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow)
    shadow_draw.rectangle((842, 0, 878, 800), fill=(4, 17, 36, 90))
    shadow = shadow.filter(ImageFilter.GaussianBlur(16))
    canvas.alpha_composite(shadow)
    canvas.alpha_composite(panel, (860, 0))
    ImageDraw.Draw(canvas).line((859, 0, 859, 800), fill="#AAB7C7", width=1)


def render_screenshot(step: int, title: str, subtitle: str, panel_name: str, selected="Johan Nilsson") -> Image.Image:
    canvas = Image.new("RGBA", (1280, 800), WHITE)
    canvas.alpha_composite(mock_messaging(selected=selected), (0, 0))
    place_sidepanel(canvas, panel_name)
    title_card(canvas, step, title, subtitle)
    draw = ImageDraw.Draw(canvas)
    rounded(draw, (24, 736, 262, 779), 21, (255, 255, 255, 238), "#CBD6E1")
    logo = Image.open(LOGO).convert("RGBA").resize((30, 30), Image.Resampling.LANCZOS)
    canvas.alpha_composite(logo, (36, 742))
    draw.text((76, 746), "Nudge for LinkedIn Messaging", font=font(13, True), fill=INK)
    return canvas


def render_all_screenshots():
    SCREENSHOTS.mkdir(parents=True, exist_ok=True)

    slide1 = render_screenshot(
        1,
        "Save the conversation",
        "Click Nudge beside the message composer.",
        "raw-today.png",
    )
    d1 = ImageDraw.Draw(slide1)
    for radius, color, width in ((34, "#FFD21C", 7), (48, "#FF7A18", 3)):
        d1.ellipse((787 - radius, 775 - radius, 787 + radius, 775 + radius), outline=color, width=width)
    rounded(d1, (554, 700, 739, 742), 21, NAVY)
    d1.text((577, 711), "Click the Nudge button", font=font(14, True), fill=WHITE)
    d1.line((738, 721, 760, 756), fill=ORANGE, width=5)
    d1.polygon([(754, 751), (765, 762), (748, 760)], fill=ORANGE)
    slide1.convert("RGB").save(SCREENSHOTS / "01-save-conversation.png", quality=96)

    slide2 = render_screenshot(
        2,
        "See what needs attention",
        "Today surfaces due and overdue follow-ups.",
        "raw-today.png",
    )
    focus_rect(slide2, (876, 76, 957, 148), "DUE NOW", (718, 196))
    slide2.convert("RGB").save(SCREENSHOTS / "02-today-overview.png", quality=96)

    slide3 = render_screenshot(
        3,
        "Organize every relationship",
        "Use statuses, tags and Heat to stay focused.",
        "raw-heat.png",
    )
    focus_rect(slide3, (884, 440, 1264, 595), "STATUS · TAGS · HEAT", (608, 620))
    slide3.convert("RGB").save(SCREENSHOTS / "03-organize-contacts.png", quality=96)

    slide4 = render_screenshot(
        4,
        "Plan the next move",
        "Choose a follow-up date and keep a concise note.",
        "raw-followup.png",
    )
    focus_rect(slide4, (884, 470, 1264, 612), "FOLLOW-UP DATE", (653, 628))
    raw_note = Image.open(SOURCE / "raw-note.png").convert("RGBA")
    note_crop = raw_note.crop((18, 448, 404, 614)).resize((405, 174), Image.Resampling.LANCZOS)
    shadow_card(slide4, note_crop, (390, 552), radius=14, shadow=12)
    d4 = ImageDraw.Draw(slide4)
    rounded(d4, (409, 527, 624, 561), 17, NAVY)
    d4.text((425, 535), "Notes stay with the contact", font=font(13, True), fill=WHITE)
    slide4.convert("RGB").save(SCREENSHOTS / "04-plan-next-step.png", quality=96)

    slide5 = render_screenshot(
        5,
        "Find anyone in seconds",
        "Search, filter and reopen the LinkedIn conversation.",
        "raw-search.png",
    )
    focus_rect(slide5, (874, 230, 1268, 283), "SEARCH", (712, 305))
    filters = Image.open(SOURCE / "raw-filters.png").convert("RGBA").crop((18, 94, 404, 595))
    filters = filters.resize((292, 379), Image.Resampling.LANCZOS)
    shadow_card(slide5, filters, (524, 350), radius=16, shadow=14)
    d5 = ImageDraw.Draw(slide5)
    rounded(d5, (539, 330, 704, 364), 17, NAVY)
    d5.text((556, 339), "Precise filters", font=font(13, True), fill=WHITE)
    slide5.convert("RGB").save(SCREENSHOTS / "05-search-filter-reopen.png", quality=96)


def render_promo():
    background = Image.open(SOURCE / "promo-background.png").convert("RGBA")
    tile = cover(background, (440, 280))
    shade = Image.new("RGBA", tile.size, (0, 0, 0, 0))
    shade_draw = ImageDraw.Draw(shade)
    for x in range(300):
        alpha = round(185 * (1 - x / 300) ** 1.7)
        shade_draw.line((x, 0, x, 280), fill=(2, 12, 30, alpha))
    tile.alpha_composite(shade)
    logo = Image.open(LOGO).convert("RGBA").resize((92, 92), Image.Resampling.LANCZOS)
    tile.alpha_composite(logo, (28, 34))
    draw = ImageDraw.Draw(tile)
    draw.text((28, 145), "Nudge.", font=font(40, True), fill=WHITE)
    draw_wrapped(draw, (28, 198), "Follow up. Right on time.", font(19, True), "#FFE47A", 250, 2)
    rounded(draw, (28, 242, 175, 268), 13, "#162844", "#4A5F7C")
    draw.text((43, 248), "Private · Local-first", font=font(11, True), fill="#E8EEF7")
    tile.convert("RGB").save(ROOT / "store" / "assets" / "promo-440x280.png", quality=96)


def make_video_frame(slide: Image.Image, frame_index: int, total: int) -> Image.Image:
    target = Image.new("RGB", (1280, 720), NAVY)
    progress = frame_index / max(1, total - 1)
    eased = 0.5 - 0.5 * math.cos(progress * math.pi)
    base = slide.convert("RGB").resize((1152, 720), Image.Resampling.LANCZOS)
    zoom = 1 + 0.018 * eased
    zoomed = base.resize((round(base.width * zoom), round(base.height * zoom)), Image.Resampling.LANCZOS)
    left = (zoomed.width - 1152) // 2
    top = (zoomed.height - 720) // 2
    base = zoomed.crop((left, top, left + 1152, top + 720))
    target.paste(base, (64, 0))
    draw = ImageDraw.Draw(target)
    draw.rectangle((0, 0, 64, 720), fill=NAVY)
    draw.rectangle((1216, 0, 1280, 720), fill=NAVY)
    return target


def render_video_frames(frames_dir: Path, fps: int = 20):
    frames_dir.mkdir(parents=True, exist_ok=True)
    slides = [Image.open(path).convert("RGB") for path in sorted(SCREENSHOTS.glob("0*.png"))]
    logo = Image.open(LOGO).convert("RGBA").resize((136, 136), Image.Resampling.LANCZOS)
    promo = Image.open(ROOT / "store" / "assets" / "promo-440x280.png").convert("RGB")
    frames: list[Image.Image] = []

    intro_count = fps * 3
    for index in range(intro_count):
        frame = Image.new("RGBA", (1280, 720), NAVY)
        glow = Image.new("RGBA", frame.size, (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse((670, 40, 1290, 660), fill=(255, 122, 24, 78))
        glow = glow.filter(ImageFilter.GaussianBlur(100))
        frame.alpha_composite(glow)
        frame.alpha_composite(logo, (142, 205))
        fd = ImageDraw.Draw(frame)
        fd.text((318, 215), "Nudge.", font=font(76, True), fill=WHITE)
        fd.text((320, 310), "Your private follow-up desk", font=font(34, True), fill="#FFE47A")
        fd.text((320, 364), "for LinkedIn Messaging", font=font(32), fill="#D5E0EE")
        fd.text((320, 448), "Save · prioritize · follow up", font=font(22, True), fill="#AFC0D4")
        if index < fps:
            alpha = round(255 * index / fps)
            fade = Image.new("RGBA", frame.size, (7, 21, 45, 255 - alpha))
            frame.alpha_composite(fade)
        frames.append(frame.convert("RGB"))

    scene_count = fps * 4
    transition_count = round(fps * 0.55)
    previous = frames[-1]
    for slide in slides:
        scene_frames = [make_video_frame(slide, i, scene_count) for i in range(scene_count)]
        for i in range(transition_count):
            alpha = (i + 1) / transition_count
            frames.append(Image.blend(previous, scene_frames[i], alpha))
        frames.extend(scene_frames[transition_count:])
        previous = scene_frames[-1]

    outro_count = fps * 3
    for index in range(outro_count):
        frame = Image.new("RGBA", (1280, 720), NAVY)
        frame.alpha_composite(logo, (572, 120))
        fd = ImageDraw.Draw(frame)
        headline = "Never lose the next step."
        box = fd.textbbox((0, 0), headline, font=font(48, True))
        fd.text(((1280 - (box[2] - box[0])) / 2, 300), headline, font=font(48, True), fill=WHITE)
        sub = "Nudge keeps follow-ups private and close at hand."
        sbox = fd.textbbox((0, 0), sub, font=font(24))
        fd.text(((1280 - (sbox[2] - sbox[0])) / 2, 382), sub, font=font(24), fill="#C9D6E5")
        rounded(fd, (462, 452, 818, 510), 29, YELLOW)
        fd.text((515, 467), "Follow up. Right on time.", font=font(20, True), fill=NAVY)
        if index > outro_count - fps:
            alpha = round(255 * (index - (outro_count - fps)) / fps)
            frame.alpha_composite(Image.new("RGBA", frame.size, (7, 21, 45, alpha)))
        frames.append(frame.convert("RGB"))

    for index, frame in enumerate(frames):
        frame.save(frames_dir / f"frame-{index:05d}.jpg", quality=91, optimize=True)
    print(f"Wrote {len(frames)} frames at {fps} fps to {frames_dir}")


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "video-frames":
        if len(sys.argv) != 3:
            raise SystemExit("usage: render_assets.py video-frames <output-directory>")
        render_video_frames(Path(sys.argv[2]))
        return
    render_all_screenshots()
    render_promo()
    print(f"Rendered promotional image and five screenshots under {ROOT / 'store' / 'assets'}")


if __name__ == "__main__":
    main()
