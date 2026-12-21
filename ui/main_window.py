"""Desktop controller for a thin-film optics experiment."""
import csv
from dataclasses import replace
from math import pi
from time import perf_counter
from pathlib import Path
import webbrowser
import tkinter as tk
from tkinter import filedialog

import customtkinter as ctk
import numpy as np
from PIL import Image, ImageTk

from config import GITHUB_REPO_URL, KIND
from ui.lab_style import (
    LabTabView,
    ACCENT as BLUE, AMBER as GOLD, EDGE as LINE, INK, MUTED, NIGHT as BG,
    PANEL as CARD, ACTION, HOVER, SURFACE, DragHandles, decorate_button,
    brand_mark, family, register_identity, spectral_strip, style_tabs, tone_header,
)
from physics.film import Film, linear_fit
from ui.lessons import RINGS, WEDGE
from ui.render import pattern, scales
from utils.localization import shaped


TABS = {
    "scope": ("Eyepiece", "چشمی"),
    "setup": ("Apparatus", "دستگاه"),
    "waves": ("Intensity & Waves", "شدت و موج‌ها"),
    "data": ("Measurements", "اندازه‌گیری"),
    "fit": ("Calculations", "محاسبات"),
    "lesson": ("Presentation", "ارائه"),
}
SOURCES = (
    ("Sodium D", "سدیم", 589.3),
    ("He–Ne", "هلیوم‌نئون", 632.8),
    ("Mercury green", "جیوهٔ سبز", 546.1),
    ("Mercury blue", "جیوهٔ آبی", 435.8),
    ("White light", "نور سفید", None),
)
MEDIA = (
    ("Air", "هوا", 1.0), ("Water", "آب", 1.333),
    ("Glycerin", "گلیسیرین", 1.473), ("Cedar oil", "روغن سدر", 1.515),
)


class Lab(ctk.CTk):
    def __init__(self):
        super().__init__(fg_color=BG)
        self.fa = False
        self.rings = KIND == "rings"
        register_identity(self, "CFU.Optics.NewtonRings" if self.rings else "CFU.Optics.AirWedge")
        self.film = Film(KIND)
        self.position = 0.0
        self.wave_x = 0.0
        self.zoom = 1.0
        self.pan = 0.0
        self.order = 1
        self.step = 3
        self.active = "scope"
        self.readings = {}
        self.data_origin = ""
        self.slide = 0
        self.article = False
        self.running = True
        self.traces = [True, True, True]
        self.lesson_step = 1
        self.lesson_mode = "physics"
        self.scan_direction = 1
        self.scan_applied = 0
        self.backlash = False
        self.press = False
        self.full = None
        self._redraw_job = None
        self._photos = {}
        self._sliders = {}
        self._choice_buttons = []
        self.geometry("1240x820")
        self.minsize(940, 650)
        self.content = None
        self._message = None
        self._build()
        self._clock_job = self.after(15, self._animate)
        self.protocol("WM_DELETE_WINDOW", self._close)

    def t(self, english, persian):
        return persian if self.fa else english

    @property
    def title_text(self):
        return (self.t("Newton’s Rings Simulator", "شبیه‌ساز حلقه‌های نیوتون") if self.rings else
                self.t("Air Wedge Experiment Simulator", "شبیه‌ساز آزمایش گوه هوا"))

    def _button(self, parent, text, command, width=78, accent=False):
        button = ctk.CTkButton(
            parent, text=text, command=command, width=width, height=32,
            fg_color=ACTION if accent else SURFACE, hover_color=HOVER, corner_radius=8,
            font=(family(self.fa), 13),
        )
        return button

    def _label(self, parent, text="", size=13, weight="normal", color=INK, wrap=0):
        return ctk.CTkLabel(
            parent, text=text, font=(family(self.fa), size, weight),
            text_color=color, anchor=self.t("w", "e"), justify=self.t("left", "right"),
            wraplength=wrap,
        )

    def _section(self, parent, text):
        self._label(parent, text, 15, "bold", BLUE).pack(fill="x", padx=10, pady=(12, 3))

    def _row(self, parent, text, choices, columns=2, physical=False):
        if text:
            self._label(parent, text, color=MUTED).pack(fill="x", padx=10, pady=(6, 1))
        row = ctk.CTkFrame(parent, fg_color="transparent")
        row.pack(fill="x", padx=8, pady=2)
        for index, (label, command, *selected) in enumerate(choices):
            offset = index % columns
            col = columns - 1 - offset if self.fa and not physical else offset
            row.grid_columnconfigure(col, weight=1)
            button = self._button(row, label, command, width=25)
            if selected:
                self._choice_buttons.append((button, selected[0]))
            button.grid(
                row=index // columns, column=col, sticky="ew", padx=2, pady=2,
            )

    def _slider(self, parent, field, label, low, high, n, digits, unit):
        row = ctk.CTkFrame(parent, fg_color="transparent")
        row.pack(fill="x", padx=10, pady=(8, 2))
        side = self.t("left", "right")
        self._label(row, label).pack(side=side)
        value = self._label(row, size=12, color=BLUE)
        value.pack(side=self.t("right", "left"))
        slider = ctk.CTkSlider(parent, from_=low, to=high, number_of_steps=n,
                               command=lambda val: self._optics(**{field: round(val, digits)}))
        slider.pack(fill="x", padx=10, pady=(0, 4))
        self._sliders[field] = slider, value, digits, unit

    def _build(self):
        if self.content:
            self.content.destroy()
        self._photos.clear()
        self._sliders.clear()
        self._choice_buttons.clear()
        self._canvases = {}
        self._status = None
        self.title(self.title_text)
        self.content = ctk.CTkFrame(self, fg_color=BG)
        self.content.pack(fill="both", expand=True)
        header = ctk.CTkFrame(self.content, fg_color=CARD)
        tone_header(header)
        header.pack(fill="x", padx=16, pady=(14, 8))
        ctk.CTkLabel(header, text="", image=brand_mark(42)).pack(side=self.t("left", "right"), padx=(15, 4))
        self._label(header, self.title_text, 22, "bold").pack(
            side=self.t("left", "right"), padx=18, pady=14
        )
        lang_button = self._button(header, self.t("فارسی", "English"), self._toggle_language, 98, True)
        lang_button.configure(font=("Vazirmatn", 13, "bold"))
        decorate_button(lang_button, "language", self.fa)
        lang_button.pack(side=self.t("right", "left"), padx=15)
        ctk.CTkLabel(header, text="", image=spectral_strip(), height=4).place(
            relx=1 if self.fa else 0, x=-18 if self.fa else 18, rely=1, y=-4,
            anchor="se" if self.fa else "sw",
        )
        self._label(header, self.t("CFU Lab", "آزمایشگاه CFU"),
                    13, color=MUTED).pack(side=self.t("right", "left"), padx=4)

        body = ctk.CTkFrame(self.content, fg_color="transparent")
        body.pack(fill="both", expand=True, padx=16, pady=(0, 14))
        controls_col, tabs_col = (1, 0) if self.fa else (0, 1)
        body.grid_columnconfigure(tabs_col, weight=1)
        body.grid_rowconfigure(0, weight=1)

        controls = ctk.CTkScrollableFrame(body, width=290, fg_color=CARD)
        controls.grid(row=0, column=controls_col, sticky="nsew", padx=self.t((0, 8), (8, 0)))
        self._section(controls, self.t("Optical settings", "تنظیمات اپتیکی"))
        self._row(controls, self.t("Light source", "منبع نور"),
                  [(self.t(en, fa), lambda v=v: self._lamp(v),
                    lambda v=v: self.film.white if v is None else not self.film.white and self.film.wavelength_nm == v)
                   for en, fa, v in SOURCES])
        self._slider(controls, "wavelength_nm", self.t("Wavelength", "طول موج"), 380, 750, 3700, 1, "nm")
        self._row(controls, self.t("Observation", "شیوهٔ مشاهده"), [
            (self.t("Reflected", "بازتابی"), lambda: self._optics(transmitted=False), lambda: not self.film.transmitted),
            (self.t("Transmitted", "عبوری"), lambda: self._optics(transmitted=True), lambda: self.film.transmitted),
        ])
        self._row(controls, self.t("Film medium", "محیط لایه"), [
            (self.t(en, fa), lambda n=n: self._optics(index=n), lambda n=n: self.film.index == n) for en, fa, n in MEDIA
        ])
        self._slider(controls, "index", self.t("Refractive index", "ضریب شکست"), 1, 1.75, 750, 3, "")
        if self.rings:
            self._slider(controls, "radius_m", self.t("Curvature radius", "شعاع انحنا"), .4, 2.5, 42, 2, "m")
            self._slider(controls, "gap_nm", self.t("Central gap", "شکاف مرکزی"), 0, 350, 70, 0, "nm")
        else:
            self._row(controls, self.t("Spacer", "جسم فاصله‌گذار"), [
                (self.t(en, fa), lambda d=d: self._optics(spacer_um=d)) for en, fa, d in (
                    ("Foil", "فویل", 25), ("Hair", "تار مو", 60),
                    ("Paper", "کاغذ", 95), ("Copper wire", "سیم مسی", 130),
                )
            ])
            self._slider(controls, "spacer_um", self.t("Spacer thickness", "ضخامت فاصله‌گذار"), 10, 150, 280, 1, "μm")
            self._slider(controls, "length_mm", self.t("Plate length", "طول تیغه"), 20, 100, 80, 0, "mm")
            self._row(controls, self.t("Surface", "سطح"), [
                (self.t("Flat", "تخت"), lambda: self._optics(defect=0)),
                (self.t("Concave", "مقعر"), lambda: self._optics(defect=1)),
                (self.t("Convex", "محدب"), lambda: self._optics(defect=-1)),
            ], columns=3)
        self._row(controls, "", [(self.t("Reset optics", "بازنشانی اپتیک"), self._reset)], columns=1)
        self._summary = self._label(controls, color=MUTED, wrap=266)
        self._summary.pack(fill="x", padx=10, pady=10)

        self.tabs = LabTabView(body, command=self._change_tab)
        self.tabs.grid(row=0, column=tabs_col, sticky="nsew")
        self._tab_names = {key: self.t(*copy) for key, copy in TABS.items()}
        keys = reversed(TABS) if self.fa else TABS
        for key in keys:
            title = self._tab_names[key]
            tab = self.tabs.add(title)
            if key == self.active:
                self._build_tab(key, tab)
        self.tabs.set(self._tab_names[self.active])
        style_tabs(self.tabs, list(self._tab_names.values()), self.fa)
        footer = ctk.CTkFrame(self.content, fg_color="transparent")
        footer.pack(fill="x", padx=16, pady=(0, 8))
        footer.grid_columnconfigure(1 if self.fa else 0, weight=1)
        status = self._label(footer, size=12, color=MUTED)
        status.grid(row=0, column=1 if self.fa else 0, sticky="ew", padx=8)
        status.bind("<Configure>", lambda event: status.configure(
            wraplength=max(80, status._reverse_widget_scaling(event.width)-12)))
        self._status = status
        icon_path = Path(__file__).resolve().parents[1] / "assets" / "github-mark.png"
        with Image.open(icon_path) as asset:
            mark = ctk.CTkImage(light_image=asset.convert("RGBA"), size=(16, 16))
        self.btn_github = self._button(footer, "GitHub", self._open_github_repo, 92)
        self.btn_github.configure(image=mark, compound="right" if self.fa else "left")
        decorate_button(self.btn_github)
        self.btn_github.grid(row=0, column=0 if self.fa else 1)
        if self._message:
            self._notify(*self._message)
        self._update_controls()
        self._render_soon()

    @staticmethod
    def _open_github_repo():
        webbrowser.open_new_tab(GITHUB_REPO_URL)

    def _change_tab(self):
        selected = self.tabs.get()
        key = next(key for key, title in self._tab_names.items() if title == selected)
        self.active = key
        tab = self.tabs.tab(selected)
        if not tab.winfo_children():
            self._build_tab(key, tab)
        self._render_soon()

    def _go(self, key):
        self.tabs.set(self._tab_names[key])
        self._change_tab()

    def _toggle_language(self):
        had_full = self.full is not None
        if had_full:
            self._close_full()
        self.fa = not self.fa
        self._build()
        if had_full:
            self._open_full()

    def _notify(self, en, fa):
        self._message = en, fa
        if self._status:
            self._status.configure(text=self.t(en, fa))
        if self.full and "full_notice" in self._canvases:
            self._canvases["full_notice"].configure(text=self.t(en, fa))

    def _optics(self, **changes):
        if "wavelength_nm" in changes:
            changes.setdefault("white", False)
        updated = replace(self.film, **changes)
        if updated == self.film:
            return
        self.film = updated
        if self.data_origin == "generated":
            self._populate()
        elif self.readings:
            self.readings.clear()
            self.data_origin = ""
            self._notify("Optics changed. The previous readings were cleared.",
                         "تنظیمات اپتیکی تغییر کرد و خوانده‌های قبلی پاک شدند.")
        self._update_controls()
        self._render_soon()

    def _lamp(self, wavelength):
        self._optics(white=True) if wavelength is None else self._optics(wavelength_nm=wavelength)

    def _reset(self):
        self._optics(**{name: value for name, value in vars(Film(KIND)).items() if name != "kind"})

    def _update_controls(self):
        for button, selected in self._choice_buttons:
            active = selected()
            button.configure(fg_color=ACTION if active else SURFACE,
                             border_width=1, border_color=BLUE if active else LINE)
        for field, (slider, label, digits, unit) in self._sliders.items():
            val = getattr(self.film, field)
            slider.set(val)
            label.configure(text=f"{val:.{digits}f} {unit}")
        mode = self.t("Transmission", "عبور") if self.film.transmitted else self.t("Reflection", "بازتاب")
        source = self.t("White light · 550 nm reference", "نور سفید — طول موج مرجع ۵۵۰ نانومتر") if self.film.white else ""
        if self.rings:
            detail = f"R = {self.film.radius_m:.2f} m   ·   t₀ = {self.film.gap_nm:.0f} nm"
        else:
            detail = f"θ = {self.film.angle_rad * 1e3:.3f} mrad   ·   β = {self.film.spacing_mm:.3f} mm"
        self._summary.configure(text="\n".join(line for line in (mode, detail, source) if line))

    def _canvas(self, parent, name, height=180, expand=True):
        canvas = tk.Canvas(parent, background=BG, highlightthickness=0, height=height)
        canvas.pack(fill="both" if expand else "x", expand=expand, padx=5, pady=5)
        canvas.bind("<Configure>", lambda _: self._render_soon())
        self._canvases[name] = canvas
        return canvas

    def _build_tab(self, key, tab):
        if key == "scope":
            self._build_scope(tab, "scope")
        elif key == "setup":
            self._section(tab, self.t("Optical bench", "میز اپتیک"))
            self._label(tab, self.t("Drag a handle or select it and use the arrow keys.",
                                    "دستگیره را بکشید یا آن را انتخاب کنید و کلیدهای جهت‌دار را بزنید."),
                        color=MUTED).pack(fill="x", padx=10)
            canvas = self._canvas(tab, "setup")
            self._bench_handles = DragHandles(canvas, self._move_bench_handle, self._render_soon, self._start_bench_handle)
            canvas.bind("<Button-1>", self._bench_handles.press)
            canvas.bind("<B1-Motion>", self._bench_handles.drag)
            self._row(tab, "", [(self.t("Reset bench", "بازنشانی میز"), self._reset_bench)], columns=1)
        elif key == "waves":
            self._section(tab, self.t("Normalized intensity and interfering waves", "شدت نرمال‌شده و موج‌های تداخلی"))
            for name in ("profile", "waves"):
                canvas = self._canvas(tab, name)
                canvas.bind("<Button-1>", self._wave_pointer)
                canvas.bind("<B1-Motion>", self._wave_pointer)
            self.wave_label = self._label(tab, color=MUTED)
            self.wave_label.pack(fill="x", padx=10)
            slider = ctk.CTkSlider(tab, from_=-4, to=4, command=self._wave_position)
            slider.set(self.wave_x)
            slider.pack(fill="x", padx=12, pady=5)
            self.wave_slider = slider
            self._row(tab, "", [
                ("E₁", lambda: self._trace(0)), ("E₂", lambda: self._trace(1)),
                ("E₁ + E₂", lambda: self._trace(2)),
                (self.t("Play / Pause", "پخش / مکث"), self._pause),
            ], columns=4)
        elif key in ("data", "fit"):
            self._build_data(tab, key)
        else:
            self._build_lesson(tab)

    def _build_scope(self, parent, key):
        canvas = self._canvas(parent, key, 215)
        canvas.bind("<Button-1>", self._scope_pointer)
        canvas.bind("<B1-Motion>", self._scope_pointer)
        canvas.bind("<MouseWheel>", lambda event: self._nudge(.005 if event.delta > 0 else -.005))
        self._canvas(parent, key + "_scale", 88, False)
        slider = ctk.CTkSlider(parent, from_=-4, to=4, number_of_steps=8000, command=self._set_position)
        slider.set(self.position)
        slider.pack(fill="x", padx=14, pady=3)
        slider.bind("<Destroy>", lambda _, key=key: self._canvases.pop(key + "_slider", None))
        self._canvases[key + "_slider"] = slider
        self._row(parent, "", [
            ("−50 μm", lambda: self._nudge(-.05)), ("−5 μm", lambda: self._nudge(-.005)),
            (self.t("Origin", "مبدأ"), lambda: self._set_position(0)), ("+5 μm", lambda: self._nudge(.005)),
            ("+50 μm", lambda: self._nudge(.05)),
        ], columns=5, physical=True)
        self._row(parent, "", [(f"{zoom:g}×", lambda zoom=zoom: self._set_zoom(zoom)) for zoom in (1, 1.6, 2.5)] +
                  [(self.t("Fullscreen", "تمام‌صفحه"), self._open_full) if key == "scope"
                   else (self.t("Exit fullscreen", "خروج از تمام‌صفحه"), self._close_full)], columns=4)
        row = ctk.CTkFrame(parent, fg_color="transparent")
        row.pack(fill="x", padx=10, pady=(4, 8))
        select = ctk.CTkComboBox(row, width=72, values=[str(i) for i in range(101)],
                                 state="readonly", command=self._set_order)
        select.set(str(self.order))
        self._canvases[key + "_order"] = select
        side = self.t("left", "right")
        self._label(row, self.t("Dark order m", "مرتبهٔ تاریک m")).pack(side=side, padx=4)
        select.pack(side=side, padx=4)
        actions = [(self.t("Snap left", "پرش به چپ"), lambda: self._snap(-1)),
                   (self.t("Snap right", "پرش به راست"), lambda: self._snap(1)),
                   (self.t("Record left", "ثبت چپ"), lambda: self._record(-1)),
                   (self.t("Record right", "ثبت راست"), lambda: self._record(1))] if self.rings else [
                       (self.t("Snap to fringe", "پرش به نوار"), self._snap),
                       (self.t("Record reading", "ثبت خوانده"), self._record),
                   ]
        self._row(parent, "", actions, columns=len(actions), physical=self.rings)
        hud = self._label(parent, size=12, color=MUTED)
        hud.pack(fill="x", padx=12, pady=(0, 5))
        self._canvases[key + "_hud"] = hud

    def _open_full(self):
        if self.full:
            return
        self.full = ctk.CTkToplevel(self, fg_color=CARD)
        self.full.title(self.title_text)
        register_identity(self.full, "CFU.Optics.NewtonRings" if self.rings else "CFU.Optics.AirWedge")
        self.full.protocol("WM_DELETE_WINDOW", self._close_full)
        self.full.bind("<Escape>", lambda _: self._close_full())
        self.full.attributes("-fullscreen", True)
        self._build_scope(self.full, "full")
        self._canvases["full_notice"] = self._label(self.full, color=GOLD)
        self._canvases["full_notice"].pack(fill="x", padx=12, pady=4)
        if self._message:
            self._notify(*self._message)
        self._render_soon()

    def _close_full(self):
        if self.full:
            self.full.destroy()
            self.full = None
            for key in list(self._canvases):
                if key.startswith("full"):
                    self._canvases.pop(key)
            self._photos.pop("full", None)

    def _set_order(self, value):
        self.order = int(value)
        for key in ("scope_order", "full_order"):
            if key in self._canvases:
                self._canvases[key].set(value)

    def _set_position(self, value):
        self.position = round(max(-4, min(4, value)), 3)
        self.wave_x = self.position
        if hasattr(self, "wave_slider") and self.wave_slider.winfo_exists():
            self.wave_slider.set(self.wave_x)
        half = 4 / self.zoom
        if abs(self.position - self.pan) > half * .90:
            self.pan = max(-4 + half, min(4 - half, self.position))
        for key in ("scope_slider", "full_slider"):
            if key in self._canvases:
                self._canvases[key].set(self.position)
        self._render_soon()

    def _nudge(self, amount):
        self._set_position(self.position + amount)

    def _set_zoom(self, zoom):
        self.zoom = zoom
        half = 4 / zoom
        self.pan = max(-4 + half, min(4 - half, self.position))
        self._render_soon()

    def _scope_pointer(self, event):
        canvas = event.widget
        size = self._size(canvas)
        self._set_position(self.pan + (event.x - canvas.winfo_width() / 2) * 8 / (self.zoom * min(size, 520)))

    def _snap(self, side=1):
        pos = self.film.dark_position_mm(self.order, side)
        if pos is None or not -4 <= pos <= 4:
            self._notify("This order is absent or outside the ±4 mm travel.",
                         "این مرتبه وجود ندارد یا بیرون از بازهٔ حرکت ±۴ میلی‌متر است.")
            return
        self._set_position(pos)
        if self.film.white:
            self._notify("Snapped to the 550 nm reference.", "پرش بر پایهٔ طول موج مرجع ۵۵۰ نانومتر انجام شد.")

    def _record(self, side=1):
        if self.rings and side * self.position < 0:
            self._notify("Move the reticle to the selected side before recording.",
                         "پیش از ثبت، تار چلیپایی را به سمت انتخاب‌شده ببرید.")
            return
        if self.data_origin == "generated":
            self.readings.clear()
        self.data_origin = "manual"
        self.readings.setdefault(self.order, {})[side] = self.position
        self._notify(f"Recorded m = {self.order}, x = {self.position:+.3f} mm",
                     f"مرتبهٔ {self.order} با موقعیت {self.position:+.3f} میلی‌متر ثبت شد.")
        self._render_soon()
    def _build_data(self, parent, key):
        self._section(parent, self.t("Microscope readings", "خوانده‌های میکروسکوپ") if key == "data"
                      else self.t("Fit and finite differences", "برازش و تفاضل‌های زوجی"))
        if key == "data":
            self._row(parent, "", [
                (self.t("Generate practice data", "تولید دادهٔ تمرینی"), self._populate),
                (self.t("Clear", "پاک‌کردن"), self._clear),
                (self.t("Save CSV", "ذخیرهٔ CSV"), self._export),
                (self.t("Take readings", "برداشت خوانده"), lambda: self._go("scope")),
            ], columns=4)
        else:
            self._row(parent, self.t("Order step p for differences", "گام مرتبهٔ p برای تفاضل‌ها"),
                      [(str(i), lambda i=i: self._set_step(i)) for i in range(1, 7)], columns=6)
        self._canvas(parent, key)
        box = ctk.CTkTextbox(parent, height=185, font=("Consolas", 13), fg_color=BG, wrap="none")
        box.pack(fill="both", expand=True, padx=6, pady=6)
        box.configure(state="disabled")
        self._canvases[key + "_table"] = box
        self._canvases[key + "_summary"] = self._label(parent, color=BLUE, size=13, wrap=620)
        self._canvases[key + "_summary"].pack(fill="x", padx=10, pady=(0, 9))

    def _points(self):
        points = []
        for order, reading in sorted(self.readings.items()):
            if self.rings and -1 in reading and 1 in reading:
                diameter = reading[1] - reading[-1]
                points.append((order, diameter**2))
            elif not self.rings and 1 in reading:
                points.append((order, reading[1]))
        return points

    def _populate(self):
        readings = {}
        for order in range(1, 101):
            x = self.film.dark_position_mm(order)
            if x is not None and -4 <= x <= 4:
                readings[order] = {1: round(x, 3)}
                if self.rings:
                    readings[order][-1] = round(-x, 3)
            if len(readings) >= 20:
                break
        self.readings = readings
        self.data_origin = "generated"
        self._notify("Practice readings generated and quantized to 1 μm.",
                     "داده‌های تمرینی با تفکیک یک میکرومتر تولید شدند.")
        self._render_soon()

    def _clear(self):
        self.readings.clear()
        self.data_origin = ""
        self._render_soon()

    def _set_step(self, step):
        self.step = step
        self._render_soon()

    def _export(self):
        if not self.readings:
            self._notify("Record or generate readings first.", "ابتدا داده ثبت یا تولید کنید.")
            return
        path = filedialog.asksaveasfilename(
            title=self.t("Export readings", "صدور خوانده‌ها"), defaultextension=".csv",
            filetypes=[(self.t("CSV table", "جدول CSV"), "*.csv")],
        )
        if not path:
            return
        try:
            with open(path, "w", encoding="utf-8-sig", newline="") as fp:
                writer = csv.writer(fp)
                writer.writerow(["order", "left_mm", "right_mm", "diameter_squared_mm2"] if self.rings
                                else ["order", "x_mm"])
                points = dict(self._points())
                for order, row in sorted(self.readings.items()):
                    writer.writerow([order, row.get(-1), row.get(1), points.get(order)] if self.rings
                                    else [order, row.get(1)])
        except OSError as exc:
            self._notify(f"Could not save CSV. {exc}", f"ذخیرهٔ CSV انجام نشد. {exc}")
            return
        self._notify("CSV saved.", "فایل CSV ذخیره شد.")

    def _start_bench_handle(self, _key):
        self._bench_position = self.position
        self._bench_film = self.film

    def _move_bench_handle(self, key, dx, dy):
        film = self._bench_film
        width = max(1, self._canvases["setup"].winfo_width())
        if key == "scope":
            self._set_position(self._bench_position + 20 * dx / width)
        elif key == "lamp":
            self._lamp(round(float(np.clip(film.reference_nm + 2*dx, 380, 750)), 1))
        elif key == "gap":
            self._optics(gap_nm=round(float(np.clip(film.gap_nm - 7*dy, 0, 350))))
        elif key == "curvature":
            self._optics(radius_m=round(float(np.clip(film.radius_m + 2.5*dx/width, .4, 2.5)), 2))
        elif key == "spacer":
            self._optics(spacer_um=round(float(np.clip(film.spacer_um - dy, 10, 150)), 1))
        elif key == "length":
            self._optics(length_mm=round(float(np.clip(film.length_mm + 100*dx/width, 20, 100))))

    def _reset_bench(self):
        self._reset()
        self._set_position(0)
        self._set_zoom(1)

    def _wave_position(self, value):
        self.wave_x = float(value)
        self._render_soon()

    def _wave_pointer(self, event):
        x = (event.x - 54) / max(1, event.widget.winfo_width() - 76)
        self._wave_position(-4 + 8 * np.clip(x, 0, 1))
        self.wave_slider.set(self.wave_x)

    def _trace(self, index):
        self.traces[index] = not self.traces[index]
        self._render_soon()

    def _pause(self):
        self.running = not self.running

    def _build_lesson(self, parent):
        self._row(parent, "", [
            (self.t("Slides", "اسلایدها"), lambda: self._lesson_view(False)),
            (self.t("Article", "مقاله"), lambda: self._lesson_view(True)),
            (self.t("Previous", "قبلی"), lambda: self._select_slide(self.slide - 1)),
            (self.t("Next", "بعدی"), lambda: self._select_slide(self.slide + 1)),
        ], columns=4)
        self.lesson_body = ctk.CTkScrollableFrame(parent, fg_color=BG)
        self.lesson_body.pack(fill="both", expand=True, padx=5, pady=5)
        self.lesson_parent = parent
        self._lesson_content()

    def _lesson_view(self, article):
        self.article = article
        self._lesson_content()

    def _select_slide(self, index):
        self.slide = max(0, min(7, index))
        self.article = False
        self.lesson_mode = "physics"
        self._lesson_content()

    def _lesson_content(self):
        for child in self.lesson_body.winfo_children():
            child.destroy()
        self._canvases.pop("lesson_demo", None)
        lessons = RINGS if self.rings else WEDGE
        selected = enumerate(lessons) if self.article else [(self.slide, lessons[self.slide])]
        for index, (en_title, fa_title, en, fa) in selected:
            self._section(self.lesson_body, f"{index+1}/8   {self.t(en_title, fa_title)}")
            self._label(self.lesson_body, self.t(en, fa), wrap=570).pack(fill="x", padx=10, pady=(4, 12))
        if self.article:
            return
        self._row(self.lesson_body, "", [(str(i+1), lambda i=i: self._select_slide(i)) for i in range(8)], columns=8)
        if self.slide == 1:
            self._row(self.lesson_body, "", [
                (self.t("Constructive", "سازنده"), lambda: self._lesson_mode("bright")),
                (self.t("Destructive", "ویرانگر"), lambda: self._lesson_mode("dark")),
            ])
        elif self.slide == 3:
            self._row(self.lesson_body, "", [
                (self.t("Explore the apparatus", "بررسی دستگاه"), lambda: self._go("setup")),
                (self.t("Open eyepiece", "بازکردن چشمی"), lambda: self._go("scope")),
            ])
        elif self.slide == 4:
            self._row(self.lesson_body, "", [
                (str(i), lambda i=i: self._lesson_stage(i)) for i in range(1, 5)
            ], columns=4)
            stages = [
                ("Align the microscope with the film.", "میکروسکوپ را با فیلم هم‌تراز کنید."),
                ("Approach a minimum from one direction.", "از یک جهت به کمینه نزدیک شوید."),
                ("Record the chosen order without reversing the screw.", "مرتبه را بدون وارونه کردن جهت پیچ ثبت کنید."),
                ("Compare several orders and fit the slope.", "چند مرتبه را مقایسه و شیب را برازش کنید."),
            ]
            self._label(self.lesson_body, self.t(*stages[self.lesson_step - 1]), wrap=550).pack(fill="x", padx=10)
        elif self.slide == 5:
            self._row(self.lesson_body, "", [
                (self.t("Reverse screw", "معکوس کردن پیچ"), self._reverse_scan),
                (self.t("Toggle backlash", "تغییر لقی"), self._backlash),
                (self.t("Play / Pause", "پخش / مکث"), self._pause),
            ], columns=3)
        elif self.slide == 6:
            if not self.rings:
                self._row(self.lesson_body, "", [
                    (self.t("Flat", "تخت"), lambda: self._lesson_mode("flat")),
                    (self.t("Concave", "مقعر"), lambda: self._lesson_mode("concave")),
                    (self.t("Convex", "محدب"), lambda: self._lesson_mode("convex")),
                    (self.t("Press / Release", "فشار / رهاکردن"), self._pressure),
                ], columns=4)
            else:
                self._row(self.lesson_body, "", [
                    (self.t("Water", "آب"), lambda: self._optics(index=1.333)),
                    (self.t("White light", "نور سفید"), lambda: self._lamp(None)),
                    (self.t("Reflected", "بازتابی"), lambda: self._optics(transmitted=False)),
                    (self.t("Transmitted", "عبوری"), lambda: self._optics(transmitted=True)),
                ], columns=4)
        if self.slide in (1, 5, 6):
            self._canvas(self.lesson_body, "lesson_demo", 160, False)
        if self.slide == 7:
            self._viva()
        self._render_soon()

    def _viva(self):
        from ui.lessons import VIVA_COMMON, VIVA_RINGS, VIVA_WEDGE
        questions = VIVA_COMMON + (VIVA_RINGS if self.rings else VIVA_WEDGE)
        for en, fa, answer_en, answer_fa in questions:
            answer = self._label(self.lesson_body, self.t(answer_en, answer_fa), wrap=545, color=BLUE)
            button = self._button(self.lesson_body, self.t(en, fa),
                                  lambda answer=answer: self._reveal(answer))
            button.pack(fill="x", padx=12, pady=3)
            answer._question = button

    @staticmethod
    def _reveal(answer):
        if answer.winfo_manager():
            answer.pack_forget()
        else:
            answer.pack(after=answer._question, fill="x", padx=15, pady=3)

    def _lesson_stage(self, stage):
        self.lesson_step = stage
        self._lesson_content()

    def _lesson_mode(self, mode):
        self.lesson_mode = mode
        self._render_soon()

    def _pressure(self):
        self.press = not self.press
        self._render_soon()

    def _backlash(self):
        self.backlash = not self.backlash

    def _reverse_scan(self):
        self.scan_direction *= -1
        self.scan_applied = perf_counter()

    def _render_soon(self):
        if self._redraw_job is None:
            self._redraw_job = self.after(16, self._render)

    def _render(self):
        self._redraw_job = None
        if self.active == "scope":
            self._draw_scope("scope")
        if self.full:
            self._draw_scope("full")
        if self.active == "waves":
            self._draw_profile()
            self._draw_wave(self._canvases["waves"])
        if self.active == "setup":
            self._draw_setup()
        if self.active in ("data", "fit"):
            self._draw_data(self.active)
        if self.active == "lesson" and "lesson_demo" in self._canvases:
            self._draw_lesson_demo()

    @staticmethod
    def _size(canvas):
        return max(2, min(canvas.winfo_width(), canvas.winfo_height()) - 8)

    def _chart_text(self, canvas, x, y, en, fa=None, **kwargs):
        text = en if fa is None else self.t(en, fa)
        return canvas.create_text(x, y, text=shaped(text) if self.fa else text,
                                  fill=kwargs.pop("fill", MUTED), font=("Vazirmatn", 10), **kwargs)

    def _draw_scope(self, key):
        cv = self._canvases[key]
        size = self._size(cv)
        center_x, center_y = cv.winfo_width() / 2, cv.winfo_height() / 2
        half = 4 / self.zoom
        texture = pattern(self.film, min(size, 520), half, round(self.pan, 5))
        cached = self._photos.get(key)
        if cached is None or cached[0] is not texture:
            cached = texture, ImageTk.PhotoImage(texture)
            self._photos[key] = cached
        display_size = texture.width
        cv.delete("all")
        cv.create_image(center_x, center_y, image=cached[1])
        radius = display_size / 2
        cv.create_oval(center_x-radius, center_y-radius, center_x+radius, center_y+radius, outline=LINE, width=2)
        x = center_x + (self.position - self.pan) * radius / half
        cv.create_line(x, center_y-radius, x, center_y+radius, fill=BLUE)
        cv.create_line(center_x-radius, center_y, center_x+radius, center_y, fill=BLUE)
        self._draw_scale(self._canvases[key + "_scale"], self.position)
        t = float(self.film.thickness_nm(self.position))
        measurement = f"x = {self.position:+.3f} mm    t = {t:.1f} nm    I = {self.film.intensity(t):.3f}"
        self._canvases[key + "_hud"].configure(text=measurement)

    def _draw_scale(self, cv, position):
        cv.delete("all")
        width = cv.winfo_width()
        center = width / 2
        dx = min(30, width / 20)
        main, vernier = scales(position)
        cv.create_line(16, 41, width-16, 41, fill=LINE)
        for i in range(-3, 13):
            px = center + (i - 4.5 - vernier / 10) * dx
            height = 14 if i % 2 == 0 else 7
            cv.create_line(px, 40-height, px, 40, fill=MUTED)
            if i % 2 == 0:
                self._chart_text(cv, px, 17, f"{main + i/100:+.2f}")
        for i in range(10):
            px = center + (i * .9 - 4.5) * dx
            color = GOLD if i == vernier else MUTED
            cv.create_line(px, 44, px, 55, fill=color, width=2 if i == vernier else 1)
            self._chart_text(cv, px, 65, str(i), fill=color)
        self._chart_text(cv, center, 80, f"{main:+.2f} + {vernier} × 0.001 = {position:+.3f} mm", fill=BLUE)

    def _plot(self, cv, xs, ys, x_range, y_range, color=BLUE, points=False):
        width, height = cv.winfo_width(), cv.winfo_height()
        xp = 54 + (np.asarray(xs)-x_range[0]) * (width-76) / (x_range[1]-x_range[0])
        yp = height-32 - (np.asarray(ys)-y_range[0]) * (height-52) / (y_range[1]-y_range[0])
        if points:
            for x, y in zip(xp, yp):
                cv.create_oval(x-3, y-3, x+3, y+3, fill=color, outline="")
        elif len(xp) > 1:
            cv.create_line(*np.column_stack((xp, yp)).ravel(), fill=color, width=2)
        return xp, yp

    def _axes(self, cv, xr, yr, x_label, y_label):
        cv.delete("all")
        w, h = cv.winfo_width(), cv.winfo_height()
        for i in range(5):
            p = i/4
            x, y = 54 + p*(w-76), h-32-p*(h-52)
            cv.create_line(x, 19, x, h-32, fill=LINE)
            cv.create_line(54, y, w-22, y, fill=LINE)
            self._chart_text(cv, x, h-22, f"{xr[0] + p*(xr[1]-xr[0]):g}")
            self._chart_text(cv, 48, y, f"{yr[0] + p*(yr[1]-yr[0]):.2g}", anchor="e")
        self._chart_text(cv, w/2, h-7, x_label)
        self._chart_text(cv, 54, 9, y_label, anchor="w")

    def _draw_profile(self):
        cv = self._canvases["profile"]
        x = np.linspace(-4, 4, 960)
        thickness = self.film.thickness_nm(x)
        y = self.film.intensity(thickness)
        if self.film.white:
            y = np.mean([self.film.intensity(thickness, wl) for wl in np.linspace(400, 700, 21)], axis=0)
        self._axes(cv, (-4, 4), (0, 1), "x (mm)", self.t("Normalized intensity", "شدت نرمال‌شده"))
        self._plot(cv, x, y, (-4, 4), (0, 1))
        self._plot(cv, [self.wave_x, self.wave_x], [0, 1], (-4, 4), (0, 1), GOLD)
        t = float(self.film.thickness_nm(self.wave_x))
        self.wave_label.configure(text=f"x = {self.wave_x:+.3f} mm    t = {t:.1f} nm    2nt = {2*t*self.film.index:.1f} nm")

    def _draw_wave(self, cv, demo=False):
        w, h = cv.winfo_width(), cv.winfo_height()
        t = float(self.film.thickness_nm(self.wave_x))
        shift = 4*pi*self.film.index*t / self.film.reference_nm
        if not self.film.transmitted:
            shift += pi
        if demo:
            shift = 0 if self.lesson_mode == "bright" else pi
        cv.delete("wave")
        cv.create_line(0, h/2, w, h/2, fill=LINE, tags="wave")
        phase = perf_counter() * 7 if self.running else getattr(self, "_phase", 0)
        self._phase = phase
        angles = np.linspace(0, 6*pi, 150) - phase
        one, two = np.sin(angles), np.sin(angles + shift)
        x = np.linspace(16, max(17, w-16), len(angles))
        for index, (amp, color) in enumerate(zip((one, two, one + two), (BLUE, GOLD, "#74e2ab"))):
            if demo or self.traces[index]:
                cv.create_line(*np.column_stack((x, h/2 - amp*h*.20)).ravel(), fill=color, width=2, tags="wave")

    def _draw_setup(self):
        cv = self._canvases["setup"]
        cv.delete("all")
        w, h = cv.winfo_width(), cv.winfo_height()
        axis, plate, left = w*.51, h*.69, w*.21
        right = w*.81 if self.rings else w*(.58 + .28 * (self.film.length_mm-20)/80)
        for x in range(32, w, 28):
            for y in range(22, h, 28):
                cv.create_oval(x-1, y-1, x+1, y+1, fill="#203349", outline="")
        cv.create_rectangle(w*.10, plate+6, w*.90, plate+31, fill="#0e1e30", outline="")
        cv.create_line(w*.1, plate+29, w*.9, plate+29, fill=LINE, width=2)
        scope = axis + self.position*w*.05
        cv.create_line(w*.12, plate+24, w*.90, plate+24, fill=LINE, width=7)
        cv.create_rectangle(left, plate-1, right, plate+17, fill="#26475d", outline=BLUE)
        if self.rings:
            points = np.linspace(left, right, 81)
            sag = plate-5-self.film.gap_nm*.04-((points-axis)/w)**2*h*.55/self.film.radius_m
            cv.create_polygon([left, plate-h*.22, right, plate-h*.22] + list(
                np.column_stack((points[::-1], sag[::-1])).ravel()), fill="#234158", outline=BLUE)
            geometry = f"R = {self.film.radius_m:.2f} m    t₀ = {self.film.gap_nm:.0f} nm"
        else:
            top = plate - 10 - h*.22*(self.film.spacer_um/150)
            cv.create_polygon(left, plate, right, top, right, top-14, left, plate-14,
                              fill="#234158", outline=BLUE)
            cv.create_rectangle(right-10, top, right, plate-1, fill=GOLD, outline="")
            geometry = f"L = {self.film.length_mm:.0f} mm    d = {self.film.spacer_um:.1f} μm"
        cv.create_rectangle(scope-25, h*.15, scope+25, h*.37, fill="#24516b", outline=BLUE, width=2)
        cv.create_line(scope-18, h*.36, scope+18, h*.36, fill=BLUE, width=4)
        cv.create_rectangle(w*.10, h*.32, w*.20, h*.45, fill="#30485c", outline=GOLD)
        cv.create_line(w*.20, h*.39, scope, h*.39, scope, plate-2, fill=GOLD, arrow="last", width=2)
        cv.create_line(scope+9, plate-2, scope+9, h*.36 if not self.film.transmitted else plate+43,
                       fill=BLUE, arrow="last", width=2)
        cv.create_line(scope-22, h*.45, scope+22, h*.32, fill=MUTED, width=3)
        self._chart_text(cv, scope, h*.10, "Traveling microscope", "میکروسکوپ متحرک")
        self._chart_text(cv, w*.15, h*.27, "Lamp", "لامپ")
        self._chart_text(cv, axis, min(h-12, plate+48), geometry, fill=GOLD)
        self._chart_text(cv, axis, min(h-26, plate+35), "Exaggerated cross section", "برش مقطع با بزرگ‌نمایی ضخامت")
        positions = {"scope": (scope, h * .17), "lamp": (w*.15, h*.40)}
        if self.rings:
            positions.update(gap=(axis, plate-7-self.film.gap_nm*.04),
                             curvature=(right-18, plate-h*.22))
            self._chart_text(cv, axis-46, plate-10, "Gap", "شکاف")
            self._chart_text(cv, right-18, plate-h*.22-20, "Curvature", "انحنا")
        else:
            positions.update(spacer=(right-5, top+1), length=(right, plate+26))
            self._chart_text(cv, right-28, top-16, "Spacer", "فاصله‌گذار", anchor="e")
            self._chart_text(cv, right+13, plate+27, "Length", "طول", anchor="w")
        self._bench_handles.draw(positions)

    def _draw_data(self, key):
        cv = self._canvases[key]
        points = self._points()
        fit = linear_fit(points)
        box = self._canvases[key + "_table"]
        origin = self.t("Practice data", "دادهٔ تمرینی") if self.data_origin == "generated" else self.t("Readings", "خوانده‌ها")
        summary = self.t("Record at least two complete orders.", "دست‌کم دو مرتبهٔ کامل ثبت کنید.")
        xr, yr = (0, 10), (0, 1)
        if points:
            x, y = np.asarray(points).T
            xr = (float(x.min()) - .5, float(x.max()) + .5)
            margin = max(.01, float(np.ptp(y)) * .09)
            yr = float(y.min()) - margin, float(y.max()) + margin
        self._axes(cv, xr, yr, "m", "D² (mm²)" if self.rings else "x (mm)")
        if points:
            self._plot(cv, x, y, xr, yr, points=True)
        values = dict(points)
        lines = []
        geometry_symbol, unit = ("R", "m") if self.rings else ("d", "μm")
        if key == "data":
            lines.append("m        xL (mm)      xR (mm)        D² (mm²)" if self.rings else "m        x (mm)")
            for order, row in sorted(self.readings.items()):
                cells = (row.get(-1), row.get(1), values.get(order)) if self.rings else (row.get(1),)
                lines.append(f"{order:<4}" + "".join(f"{number:>14.5f}" if number is not None else "           —  " for number in cells))
        else:
            lines.append(f"p = {self.step}    ·    Δ = " + ("D²ₘ₊ₚ − D²ₘ" if self.rings else "xₘ₊ₚ − xₘ"))
            lines.append(f"m        m+p            Δ/p            {geometry_symbol} ({unit})")
            pair_values = []
            for order, value in points:
                if order + self.step in values:
                    slope = (values[order + self.step] - value) / self.step
                    geometry = self.film.estimate(slope)[0] if slope > 0 else None
                    if geometry is not None:
                        pair_values.append(geometry)
                    lines.append(f"{order:<9}{order+self.step:<12}{slope:<15.6f}" + (f"{geometry:.5f}" if geometry is not None else "—"))
            if pair_values:
                lines.append(f"⟨{geometry_symbol}⟩ = {np.mean(pair_values):.5f} {unit}")
        if fit:
            slope, offset, quality = fit
            self._plot(cv, [min(x), max(x)], [min(x)*slope+offset, max(x)*slope+offset], xr, yr, GOLD)
            summary = f"{origin}   ·   s = {slope:.6f}   ·   b = {offset:.6f}   ·   R² = {quality:.5f}"
            if slope > 0:
                geometry, wavelength = self.film.estimate(slope)
                nominal = self.film.radius_m if self.rings else self.film.spacer_um
                error = 100 * abs(geometry / nominal - 1)
                summary += f"\n{geometry_symbol} ≈ {geometry:.4f} {unit}    λ ≈ {wavelength:.3f} nm    Δ{geometry_symbol} = {error:.3f}%"
                if self.rings:
                    n_inferred = 4 * self.film.radius_m * self.film.reference_nm * .001 / slope
                    gap = (self.film.reference_nm / (4 * self.film.index) if self.film.transmitted else 0)
                    gap = -gap - 125 * offset / self.film.radius_m
                    summary += f"    n ≈ {n_inferred:.4f}    t₀ ≈ {gap:.1f} nm"
                if self.film.white or self.film.defect:
                    summary += "\n" + self.t("Ideal-fit estimate with white light or a surface defect.",
                                               "برآورد با مدل ایدئال در حضور نور سفید یا عیب سطح.")
        box.configure(state="normal")
        box.delete("1.0", "end")
        box.insert("end", "\n".join(lines))
        box.configure(state="disabled")
        self._canvases[key + "_summary"].configure(text=summary)

    def _draw_lesson_demo(self):
        cv = self._canvases["lesson_demo"]
        if self.slide == 1:
            self._draw_wave(cv, demo=True)
        elif self.slide == 5:
            elapsed = perf_counter() if self.running else getattr(self, "_scan_time", 0)
            self._scan_time = elapsed
            pos = 1.25 * np.sin(elapsed * self.scan_direction * 1.6)
            if self.backlash and perf_counter() - self.scan_applied < .45:
                pos = getattr(self, "_scan_pos", pos)
            self._scan_pos = pos
            self._draw_scale(cv, round(pos, 3))
        elif self.slide == 6:
            sign = {"flat": 0, "concave": 1, "convex": -1}.get(self.lesson_mode, 0)
            film = self.film if self.rings else replace(self.film, defect=sign + int(self.press))
            image = pattern(film, self._size(cv), 4, 0)
            cached = self._photos.get("lesson")
            if cached is None or cached[0] is not image:
                cached = image, ImageTk.PhotoImage(image)
                self._photos["lesson"] = cached
            cv.delete("all")
            cv.create_image(cv.winfo_width()/2, cv.winfo_height()/2, image=cached[1])

    def _animate(self):
        if self.running and self.active == "waves" and not self.full:
            self._draw_wave(self._canvases["waves"])
        elif self.running and self.active == "lesson" and self.slide in (1, 5) and "lesson_demo" in self._canvases:
            self._draw_lesson_demo()
        self._clock_job = self.after(15, self._animate)

    def _close(self):
        for job in (self._clock_job, self._redraw_job):
            if job:
                self.after_cancel(job)
        self._close_full()
        self.destroy()
