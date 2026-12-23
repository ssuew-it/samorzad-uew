"""Małe pliki czcionek z samymi znakami polskiego i angielskiego.

Pełne zestawy z @fontsource zostają w globals.css jako zapas: przeglądarka
pobiera je tylko wtedy, gdy na stronie trafi się rzadszy znak (np. č w nazwisku).
Uruchom po aktualizacji paczek @fontsource-variable/*:

    pip install fonttools brotli
    python scripts/build-fonts.py
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

OUT = Path("src/app/fonts")
FONTS = {"archivo": "Archivo Variable", "jetbrains-mono": "JetBrains Mono Variable"}
LATIN = [*range(0x20, 0x7F), *map(ord, "\u00a0§©«°·»×Óó‐‑–—‘’‚“”„…\u202f€−↑↓")]
PL = [*map(ord, "ĄąĆćĘęŁłŃńŚśŹźŻż")]


def zakres(znaki):
    czesci = []
    for c in sorted(znaki):
        if czesci and c == czesci[-1][1] + 1:
            czesci[-1][1] = c
        else:
            czesci.append([c, c])
    return ",".join(f"U+{a:04X}" + (f"-{b:04X}" if b != a else "") for a, b in czesci)


css = ["/* Generuje scripts/build-fonts.py - nie edytuj ręcznie. */\n"]
for slug, family in FONTS.items():
    for zestaw, znaki in (("latin", LATIN), ("latin-ext", PL)):
        src = f"node_modules/@fontsource-variable/{slug}/files/{slug}-{zestaw}-wght-normal.woff2"
        font = TTFont(src)
        jest = [c for c in znaki if c in font.getBestCmap()]
        opts = subset.Options(layout_features=["*"], flavor="woff2", notdef_outline=True)
        s = subset.Subsetter(opts)
        s.populate(unicodes=jest)
        s.subset(font)
        nazwa = f"{slug}-{'pl' if zestaw == 'latin-ext' else 'podstawowe'}.woff2"
        font.flavor = "woff2"
        font.save(OUT / nazwa)
        wagi = next(a for a in font["fvar"].axes if a.axisTag == "wght")
        css.append(
            f"@font-face {{\n  font-family: \"{family}\";\n  font-style: normal;\n  font-display: swap;\n"
            f"  font-weight: {wagi.minValue:.0f} {wagi.maxValue:.0f};\n  src: url(./{nazwa}) format(\"woff2-variations\");\n"
            f"  unicode-range: {zakres(jest)};\n}}\n"
        )
        print(nazwa, Path(src).stat().st_size, "->", (OUT / nazwa).stat().st_size, "brak:", [hex(c) for c in znaki if c not in jest])
(OUT / "fonts.css").write_text("\n".join(css), encoding="utf-8", newline="\n")
