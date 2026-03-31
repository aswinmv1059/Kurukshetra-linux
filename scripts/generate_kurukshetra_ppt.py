from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_AUTO_SHAPE_TYPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt


ROOT = Path("/Users/aswinmv/Documents/INSB")
OUTPUT = ROOT / "Kurukshetra_Indian_Naval_Theme_Deck.pptx"

CREST = Path("/Users/aswinmv/Downloads/Crest_of_INS_Kamorta_(P28).jpg")
RIGHT_LOGO = Path("/Users/aswinmv/Downloads/images.jpeg")
SCREEN_1 = ROOT / "kurukshetra_capture.png"
SCREEN_2 = ROOT / "kurukshetra_capture_dual.png"
BG = ROOT / "assets" / "navy_intro_bg4.png"

NAVY = RGBColor(10, 31, 55)
NAVY_DARK = RGBColor(6, 22, 40)
NAVY_MID = RGBColor(20, 57, 92)
GOLD = RGBColor(194, 152, 72)
TEAL = RGBColor(33, 170, 171)
WHITE = RGBColor(255, 255, 255)
TEXT = RGBColor(31, 46, 61)
MUTED = RGBColor(88, 102, 117)
LIGHT = RGBColor(244, 247, 250)
LINE = RGBColor(214, 221, 228)


def set_run_font(run, size, color, bold=False):
    run.font.name = "Arial"
    run.font.size = Pt(size)
    run.font.color.rgb = color
    run.font.bold = bold


def add_textbox(slide, x, y, w, h, text, size=18, color=TEXT, bold=False, align=PP_ALIGN.LEFT):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = MSO_ANCHOR.TOP
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    set_run_font(run, size, color, bold)
    return tb


def add_bullets(slide, x, y, w, h, bullets, size=19, color=TEXT):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.clear()
    for idx, bullet in enumerate(bullets):
        p = tf.paragraphs[0] if idx == 0 else tf.add_paragraph()
        p.text = bullet
        p.level = 0
        p.bullet = True
        p.space_after = Pt(10)
        p.line_spacing = Pt(size * 1.35)
        p.alignment = PP_ALIGN.LEFT
        p.font.name = "Arial"
        p.font.size = Pt(size)
        p.font.color.rgb = color
    return tb


def add_rect(slide, x, y, w, h, fill, line=None, radius=False, transparency=0):
    shape_type = MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE if radius else MSO_AUTO_SHAPE_TYPE.RECTANGLE
    shape = slide.shapes.add_shape(shape_type, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    shape.fill.transparency = transparency
    if line:
        shape.line.color.rgb = line
        shape.line.width = Pt(1.2)
    else:
        shape.line.fill.background()
    return shape


def add_logo_pair(slide, page_no, total_pages):
    add_rect(slide, 0, 0, 13.333, 0.7, NAVY, None)
    add_rect(slide, 0, 7.1, 13.333, 0.4, NAVY_DARK, None)

    if CREST.exists():
        slide.shapes.add_picture(str(CREST), Inches(0.18), Inches(0.09), height=Inches(0.5))
    if RIGHT_LOGO.exists():
        slide.shapes.add_picture(str(RIGHT_LOGO), Inches(12.15), Inches(0.09), height=Inches(0.5))

    add_textbox(slide, 0.95, 0.16, 5.5, 0.25, "KURUKSHETRA", 24, WHITE, True)
    add_textbox(slide, 0.95, 0.39, 5.5, 0.18, "Indian Naval Tactical Support Concept", 10, RGBColor(203, 218, 229))
    add_textbox(slide, 12.55, 7.16, 0.45, 0.18, f"{page_no}", 11, WHITE, True, PP_ALIGN.RIGHT)
    add_textbox(slide, 11.35, 7.16, 1.0, 0.18, f"Page", 10, RGBColor(195, 207, 217), False, PP_ALIGN.RIGHT)


def add_title_band(slide, title, subtitle=None):
    add_rect(slide, 0.6, 0.95, 12.1, 0.8, NAVY_MID, None)
    add_textbox(slide, 0.9, 1.11, 9.0, 0.3, title, 26, WHITE, True)
    if subtitle:
        add_textbox(slide, 0.92, 1.42, 9.8, 0.18, subtitle, 11, RGBColor(221, 231, 239))


def add_footer(slide, text):
    add_textbox(slide, 0.65, 7.16, 5.4, 0.16, text, 9, RGBColor(204, 214, 223))


def make_title_slide(prs, page, total):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide.shapes.add_picture(str(BG), 0, 0, width=Inches(13.333), height=Inches(7.5))
    add_rect(slide, 0, 0, 13.333, 7.5, NAVY_DARK, transparency=0.28)
    add_logo_pair(slide, page, total)

    add_rect(slide, 0.8, 1.2, 7.0, 4.6, WHITE, None, radius=True, transparency=0.06)
    add_rect(slide, 7.95, 1.2, 4.6, 4.6, NAVY, GOLD, radius=True, transparency=0.14)

    add_textbox(slide, 1.15, 1.65, 5.7, 0.6, "KURUKSHETRA", 28, GOLD, True)
    add_textbox(slide, 1.17, 2.2, 5.9, 0.5, "A digital bridge support concept for tactical signal handling and manoeuvring assistance", 18, WHITE)
    add_textbox(
        slide,
        1.17,
        3.0,
        5.95,
        1.6,
        "This presentation introduces the purpose of Kurukshetra, explains why it is operationally relevant on the bridge, and outlines the planned digital roadmap after concurrence and WESEE clearance.",
        19,
        WHITE,
    )

    if SCREEN_1.exists():
        add_textbox(slide, 8.25, 1.45, 3.8, 0.25, "Application Snapshot", 14, GOLD, True, PP_ALIGN.CENTER)
        slide.shapes.add_picture(str(SCREEN_1), Inches(8.15), Inches(1.9), width=Inches(4.2), height=Inches(3.05))

    add_footer(slide, "Formal concept brief")


def make_intro_slide(prs, page, total):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_rect(slide, 0, 0, 13.333, 7.5, LIGHT)
    add_logo_pair(slide, page, total)
    add_title_band(slide, "1. Introduction", "What Kurukshetra is intended to do")

    add_rect(slide, 0.75, 2.0, 5.4, 4.45, WHITE, LINE, radius=True)
    add_rect(slide, 6.45, 2.0, 6.05, 4.45, WHITE, LINE, radius=True)

    bullets = [
        "Kurukshetra is conceived as a tactical support application for Indian Naval bridge operations.",
        "It is intended to help operators interpret, plot, and execute signal-based manoeuvring tasks with greater clarity.",
        "The application is meant to support command execution, not replace command judgement.",
    ]
    add_bullets(slide, 1.0, 2.35, 4.75, 3.7, bullets, 20)

    add_textbox(slide, 6.8, 2.32, 4.9, 0.28, "Operational Context", 18, NAVY, True)
    add_textbox(
        slide,
        6.8,
        2.75,
        5.15,
        2.2,
        "Kurukshetra is designed for a bridge environment where signal handling, formation awareness, and time-sensitive decision making must happen together. A structured digital interface helps convert those demands into a clearer tactical picture.",
        18,
        TEXT,
    )
    if SCREEN_2.exists():
        slide.shapes.add_picture(str(SCREEN_2), Inches(6.78), Inches(4.45), width=Inches(5.2), height=Inches(1.75))
    add_footer(slide, "Kurukshetra | Overview")


def make_need_slide(prs, page, total):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_rect(slide, 0, 0, 13.333, 7.5, WHITE)
    add_logo_pair(slide, page, total)
    add_title_band(slide, "2. Why Kurukshetra Is Needed", "Bridge-side mental workload and execution pressure")

    add_rect(slide, 0.75, 2.0, 12.0, 4.55, WHITE, LINE, radius=True)
    add_rect(slide, 0.95, 2.25, 3.1, 3.9, NAVY, None, radius=True)
    add_textbox(slide, 1.22, 2.55, 2.45, 0.3, "Bridge Reality", 18, GOLD, True, PP_ALIGN.CENTER)
    add_textbox(
        slide,
        1.15,
        3.05,
        2.62,
        2.7,
        "TAC sailors on the bridge work under sustained pressure. They must absorb incoming signals, maintain awareness of guide and station relationships, and act correctly within limited time.",
        18,
        WHITE,
    )

    bullets = [
        "Manual signal handling increases cognitive load during manoeuvring and tactical control.",
        "Repeated reading, interpretation, and typing can slow execution and create avoidable mistakes.",
        "A digital support layer helps bridge teams work with greater confidence during high-tempo evolutions.",
    ]
    add_bullets(slide, 4.45, 2.45, 7.8, 3.1, bullets, 20)

    add_rect(slide, 4.55, 5.55, 7.45, 0.58, RGBColor(233, 240, 246), None, radius=True)
    add_textbox(slide, 4.78, 5.72, 7.0, 0.2, "The need for Kurukshetra is operational support under pressure, not simple automation.", 15, NAVY, True)
    add_footer(slide, "Kurukshetra | Operational need")


def make_advantages_slide(prs, page, total):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_rect(slide, 0, 0, 13.333, 7.5, LIGHT)
    add_logo_pair(slide, page, total)
    add_title_band(slide, "3. Advantages", "Operational value expected from the application")

    cards = [
        ("Error Reduction", "Manual interpretation and repeated entry can create mistakes. Kurukshetra reduces that risk by presenting signals in a structured format.", GOLD),
        ("Standardisation", "A common interface and consistent logic improve standardisation across operators and bridge teams.", TEAL),
        ("Speed of Understanding", "A clear tactical display helps operators move from reading the signal to understanding the action more quickly.", NAVY_MID),
        ("Training Support", "The same digital workflow can support training, rehearsal, and better retention of manoeuvring procedures.", RGBColor(112, 138, 167)),
    ]

    positions = [(0.9, 2.15), (6.8, 2.15), (0.9, 4.35), (6.8, 4.35)]
    for (title, body, accent), (x, y) in zip(cards, positions):
        add_rect(slide, x, y, 5.55, 1.65, WHITE, LINE, radius=True)
        add_rect(slide, x, y, 0.18, 1.65, accent, None, radius=True)
        add_textbox(slide, x + 0.35, y + 0.2, 2.7, 0.2, title, 18, NAVY, True)
        add_textbox(slide, x + 0.35, y + 0.55, 4.8, 0.85, body, 16, TEXT)

    add_footer(slide, "Kurukshetra | Advantages")


def make_screens_slide(prs, page, total):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_rect(slide, 0, 0, 13.333, 7.5, WHITE)
    add_logo_pair(slide, page, total)
    add_title_band(slide, "4. Application Screens", "Current interface views from Kurukshetra")

    add_rect(slide, 0.75, 2.0, 12.0, 4.7, RGBColor(248, 250, 252), LINE, radius=True)
    add_textbox(slide, 0.95, 2.18, 3.4, 0.2, "Primary Tactical Board View", 17, NAVY, True)
    add_textbox(slide, 6.78, 2.18, 3.9, 0.2, "Dual-Board / Manoeuvring View", 17, NAVY, True)

    if SCREEN_1.exists():
        slide.shapes.add_picture(str(SCREEN_1), Inches(0.95), Inches(2.55), width=Inches(5.45), height=Inches(3.45))
    if SCREEN_2.exists():
        slide.shapes.add_picture(str(SCREEN_2), Inches(6.78), Inches(2.55), width=Inches(5.45), height=Inches(3.45))

    add_textbox(slide, 0.98, 6.18, 4.95, 0.35, "Single-board formation view with command entry, guide status, and tactical plotting.", 14, MUTED)
    add_textbox(slide, 6.82, 6.18, 5.1, 0.35, "Expanded layout showing present and future manoeuvre boards for comparative tactical assessment.", 14, MUTED)
    add_footer(slide, "Kurukshetra | Interface visuals")


def make_future_slide(prs, page, total):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    add_rect(slide, 0, 0, 13.333, 7.5, LIGHT)
    add_logo_pair(slide, page, total)
    add_title_band(slide, "5. Future Updates Planned", "After concurrence and VA clearance from WESEE")

    add_rect(slide, 0.85, 2.1, 11.7, 4.5, WHITE, LINE, radius=True)

    steps = [
        ("Step 1", "Obtain concurrence and VA clearance through WESEE.", NAVY),
        ("Step 2", "Integrate Kurukshetra with Link OC (PC).", TEAL),
        ("Step 3", "Remove the need for manual signal typing by fetching signals automatically.", GOLD),
        ("Step 4", "Move toward a fully coded signal workflow for cleaner and faster tactical handling.", NAVY_MID),
    ]

    x = 1.15
    for title, body, color in steps:
        add_rect(slide, x, 2.65, 2.55, 2.75, WHITE, color, radius=True)
        add_textbox(slide, x + 0.18, 2.92, 2.0, 0.22, title, 16, color, True, PP_ALIGN.CENTER)
        add_textbox(slide, x + 0.16, 3.4, 2.15, 1.45, body, 15, TEXT, False, PP_ALIGN.CENTER)
        x += 2.82

    add_rect(slide, 1.15, 5.8, 10.95, 0.45, RGBColor(230, 236, 241), None, radius=True)
    add_textbox(slide, 1.35, 5.94, 10.55, 0.18, "End state: a more connected tactical workflow in which signals are received, interpreted, and displayed digitally with less manual handling.", 14, NAVY, True, PP_ALIGN.CENTER)
    add_footer(slide, "Kurukshetra | Future roadmap")


def build_deck():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    total = 6

    make_title_slide(prs, 1, total)
    make_intro_slide(prs, 2, total)
    make_need_slide(prs, 3, total)
    make_advantages_slide(prs, 4, total)
    make_screens_slide(prs, 5, total)
    make_future_slide(prs, 6, total)

    prs.save(OUTPUT)


if __name__ == "__main__":
    build_deck()
    print(OUTPUT)
