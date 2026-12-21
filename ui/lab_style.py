"""Shared CFU typography, optical accent palette, and vector controls."""
import ctypes
from pathlib import Path
import sys

import customtkinter as ctk
from PIL import Image, ImageDraw

ASSETS = Path(__file__).resolve().parents[1] / "assets"
NIGHT = "#0a1422"
PANEL = "#14263b"
SURFACE = "#1e344d"
EDGE = "#354e69"
INK = "#edf6ff"
MUTED = "#acbed4"
ACCENT = "#70def6"
ACTION = "#155e78"
HOVER = "#267d97"
AMBER = "#ffd185"
MINT = "#94f0c4"

# Line art in a common 24-unit view box. Keep instrument directions physical.
GLYPHS = {
    "language": (((12,3),(18,5),(21,12),(18,19),(12,21),(6,19),(3,12),(6,5),(12,3)),
                 ((3,12),(21,12)), ((12,3),(9,7),(8,12),(9,17),(12,21)),
                 ((12,3),(15,7),(16,12),(15,17),(12,21))),
    "expand": (((9,4),(4,4),(4,9)), ((15,4),(20,4),(20,9)),
               ((4,15),(4,20),(9,20)), ((20,15),(20,20),(15,20))),
    "theater": (((4,5),(20,5),(20,16),(4,16),(4,5)), ((9,20),(15,20)), ((12,16),(12,20))),
    "lesson": (((5,5),(10,5),(12,7),(14,5),(19,5),(19,18),(14,18),(12,20),(10,18),(5,18),(5,5)),
               ((12,7),(12,20))),
    "theme": (((17,3),(11,4),(7,8),(6,14),(9,18),(15,20),(20,16),(21,11),(16,12),(13,10),(12,7),(17,3)),),
    "launch": (((5,19),(19,5)), ((10,5),(19,5),(19,14))),
    "plus": (((5,12),(19,12)), ((12,5),(12,19))),
    "info": (((12,3),(18,5),(21,12),(18,19),(12,21),(6,19),(3,12),(6,5),(12,3)),
             ((12,10),(12,17)), ((12,7),(12,7.5))),
}


def family(rtl):
    return "Vazirmatn" if rtl else "Space Grotesk"


def glyph(name, size=16):
    image = Image.new("RGBA", (96, 96))
    draw = ImageDraw.Draw(image)
    for stroke in GLYPHS[name]:
        draw.line([(x * 4, y * 4) for x, y in stroke], fill="#d8f5ff", width=7, joint="curve")
    return ctk.CTkImage(light_image=image, dark_image=image, size=(size, size))


def brand_mark(size=36):
    with Image.open(ASSETS / "identity.png") as src:
        image = src.convert("RGBA")
    return ctk.CTkImage(light_image=image, dark_image=image, size=(size, size))


def spectral_strip():
    image = Image.new("RGB", (360, 4))
    draw = ImageDraw.Draw(image)
    stops = ((40, 64, 105), (65, 189, 224), (135, 230, 205), (252, 187, 116))
    for x in range(360):
        part = min(x // 120, 2)
        t = (x - part * 120) / 119
        color = tuple(round(a + t * (b - a)) for a, b in zip(stops[part], stops[part + 1]))
        draw.line((x, 0, x, 3), fill=color)
    return ctk.CTkImage(light_image=image, dark_image=image, size=(120, 3))


def register_identity(window, app_id):
    """Use the same source artwork in the native window and Windows shell."""
    if sys.platform == "win32":
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(app_id)
        window.iconbitmap(str(ASSETS / "identity.ico"))


def decorate_button(button, name=None, rtl=False):
    if name:
        button.configure(image=glyph(name), compound="right" if rtl else "left")
    canvas = button._canvas
    canvas.configure(takefocus=1, highlightthickness=0, borderwidth=0)
    normal_border = None

    def focus_in(_event):
        nonlocal normal_border
        normal_border = (button.cget("border_width"), button.cget("border_color"))
        button.configure(border_width=max(1, normal_border[0]), border_color=ACCENT)

    def focus_out(_event):
        nonlocal normal_border
        if normal_border is not None:
            width, color = normal_border
            button.configure(border_width=width, border_color=color)
            normal_border = None

    canvas.bind("<FocusIn>", focus_in, add="+")
    canvas.bind("<FocusOut>", focus_out, add="+")
    for event in ("<Return>", "<space>"):
        canvas.bind(event, lambda _event: button.invoke())


class LabTabView(ctk.CTkTabview):
    """Keep a previous tab's delayed hide from blanking the active panel."""

    def set(self, name):
        if name not in self._tab_dict:
            raise ValueError(f"Unknown lab tab {name!r}")
        self._current_name = name
        self._segmented_button.set(name)
        self._set_grid_current_tab()
        self._grid_forget_all_tabs(exclude_name=name)


def style_tabs(tabview, ordered_names, rtl):
    """Mirror tab navigation while retaining the active stable tab key."""
    selected = tabview.get()
    names = list(reversed(ordered_names)) if rtl else ordered_names
    tabview.configure(
        corner_radius=14, border_width=1, border_color=EDGE, fg_color=PANEL,
        segmented_button_fg_color=NIGHT, segmented_button_selected_color=ACTION,
        segmented_button_selected_hover_color=HOVER, segmented_button_unselected_color=NIGHT,
        segmented_button_unselected_hover_color=SURFACE, text_color=INK,
    )
    segment = tabview._segmented_button
    if list(segment.cget("values")) != names:
        for index, name in enumerate(names):
            if segment.cget("values")[index] != name:
                tabview.move(index, name)
        tabview.set(selected)
    segment.configure(font=(family(rtl), 11, "bold"), border_width=0, corner_radius=12)
    # Navigation crosses the top of the panel. Its top corners match the
    # window, and the bottom corners match the card under the tab strip.
    tabview._configure_segmented_button_background_corners()
    segment._canvas.configure(highlightthickness=0, borderwidth=0)


def tone_header(frame):
    frame.configure(fg_color=PANEL, border_width=1, border_color=EDGE, corner_radius=12)


class DragHandles:
    """Small instrument handles with hover, selection and keyboard adjustment."""

    def __init__(self, canvas, change, redraw, start=None):
        self.canvas = canvas
        self.change = change
        self.redraw = redraw
        self.start = start
        self.points = {}
        self.active = None
        self.hover = None
        self.origin = None
        canvas.configure(takefocus=True)
        canvas.bind("<Motion>", self._hover, add="+")
        canvas.bind("<Leave>", self._leave, add="+")
        canvas.bind("<ButtonRelease-1>", self._release, add="+")
        for key, dx, dy in (("Left", -4, 0), ("Right", 4, 0), ("Up", 0, -4), ("Down", 0, 4)):
            canvas.bind(f"<{key}>", lambda event, dx=dx, dy=dy: self._nudge(dx, dy))

    def draw(self, positions):
        self.points = positions
        for key, (x, y) in positions.items():
            color = AMBER if key == self.active else ACCENT if key == self.hover else MUTED
            self.canvas.create_oval(x-9, y-9, x+9, y+9, fill=PANEL, outline=color, width=2)
            self.canvas.create_oval(x-2, y-2, x+2, y+2, fill=color, outline="")

    def _near(self, event):
        for key, (x, y) in self.points.items():
            if (event.x-x)**2 + (event.y-y)**2 <= 17**2:
                return key
        return None

    def _hover(self, event):
        key = self._near(event)
        if key != self.hover:
            self.hover = key
            self.canvas.configure(cursor="hand2" if key else "")
            self.redraw()

    def _leave(self, _event):
        if self.hover:
            self.hover = None
            self.redraw()

    def press(self, event):
        self.active = self._near(event)
        self.origin = (event.x, event.y) if self.active else None
        if self.active:
            self.canvas.focus_set()
            if self.start:
                self.start(self.active)
        self.redraw()
        return self.active is not None

    def drag(self, event):
        if not self.origin:
            return False
        self.change(self.active, event.x-self.origin[0], event.y-self.origin[1])
        return True

    def _release(self, _event):
        self.origin = None

    def _nudge(self, dx, dy):
        if self.active:
            if self.start:
                self.start(self.active)
            self.change(self.active, dx, dy)
            return "break"
