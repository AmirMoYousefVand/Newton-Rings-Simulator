import ctypes
import sys
from pathlib import Path

import customtkinter as ctk
from ui.main_window import Lab


if __name__ == "__main__":
    if sys.platform == "win32":
        for font in (Path(__file__).resolve().parent / "assets" / "fonts").glob("*.ttf"):
            ctypes.windll.gdi32.AddFontResourceExW(str(font), 0x10, 0)
    ctk.set_appearance_mode("dark")
    Lab().mainloop()
