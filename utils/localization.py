"""Local text for native widgets and for graphics without complex text layout."""
from functools import lru_cache
from arabic_reshaper import reshape
from bidi.algorithm import get_display


@lru_cache(maxsize=512)
def shaped(text):
    return "\n".join(
        get_display(reshape(line), base_dir="R") if any("\u0600" <= ch <= "\u06ff" for ch in line) else line
        for line in text.split("\n")
    )
