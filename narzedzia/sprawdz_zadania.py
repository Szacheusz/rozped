#!/usr/bin/env python3
"""Niezależna kontrola wszystkich zadań.

Silnik aplikacji losuje warianty (eksport.mjs), a ten skrypt rozwiązuje każdy
z nich własnym modelem ruchu i porównuje wynik z kluczem. Sprawdza też
fizyczność, jednostki, wykresy, przekształcenia wzorów i zapis rozwiązań.

Użycie: python3 narzedzia/sprawdz_zadania.py [--ile 200] [--katalog app/tresc/kinematyka]
"""

import argparse
import json
import math
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import sympy

from rozwiazania import PRAWDZIWE_ALE_NIEPRZYDATNE, ROZW, WZORY, Dane
from tex import Nieczytelne, jednostka, oblicz, rownosci

TU = Path(__file__).resolve().parent

# Największe rozsądne wartości (SI): (min, max) z modułu.
REALIZM = {
    "auto.v": (0, 39), "auto.a": (0.2, 5), "auto.hamowanie": (0.3, 10),
    "rower.v": (0, 17), "rower.a": (0, 3), "pies.v": (0, 15), "tramwaj.v": (0, 21),
    "pociag.v": (0, 60), "pociag.a": (0.05, 1.5), "narciarz.v": (0, 35), "narciarz.a": (0.1, 5),
}
SMIECI = re.compile(r"\{\{|\}\}\}|undefined|NaN|Infinity|null|\[object")
problemy = defaultdict(Counter)
liczniki = Counter()


def zle(z, co):
    problemy[f"{z['id']} (wariant {z['wariant']})"][co] += 1


def blisko(a, b, wzgl=1e-6):
    return abs(a - b) <= wzgl * max(abs(a), abs(b), 1e-6)


def teksty(z):
    yield z["tresc"]
    yield from z["rozwiazanie"]
    r = z["rysunek"] or {}
    if r.get("podpis"):
        yield r["podpis"]
    for w in r.get("wiersze", []):
        yield from w
    for k in z["kroki"]:
        for t in [k.get("pytanie"), k.get("wsk") if isinstance(k.get("wsk"), str) else None]:
            if t:
                yield t
        yield from k.get("linie", [])
        for o in k.get("opcje", []):
            yield from (t for t in (o.get("t"), o.get("wsk")) if t)
        for p in k.get("pola", []):
            yield p["opis"]
        for b in k.get("bledy", []):
            if b.get("wsk"):
                yield b["wsk"]


def sprawdz_teksty(z):
    for t in teksty(z):
        if SMIECI.search(t):
            zle(z, f"śmieci w tekście: {t[:80]}")
        if t.count("$") % 2 or t.count("**") % 2 or t.count("{") != t.count("}"):
            zle(z, f"niezamknięty znacznik: {t[:80]}")


# --- klucze liczbowe ---


def sprawdz_liczby(z):
    potrzebne = {k["s"]: k for k in z["kroki"] if k["rodzaj"] == "liczba"}
    pola = {p["s"]: p for k in z["kroki"] if k["rodzaj"] == "dane" for p in k["pola"]}
    if not potrzebne and not pola and not z["wynik"]:
        return
    if z["id"] not in ROZW:
        zle(z, "brak niezależnego rozwiązania w rozwiazania.py")
        return
    d = Dane(z)
    moje = ROZW[z["id"]](d)
    for n in {*potrzebne, *pola, *([z["wynik"]] if z["wynik"] else [])}:
        w = z["wartosci"][n]
        mn, wym = jednostka(w["j"])
        if n in moje:
            wart, j = moje[n]
            if jednostka(j)[1] != wym:
                zle(z, f"{n}: jednostka {w['j']} ma zły wymiar, powinno być {j}")
            krok = potrzebne.get(n, {})
            prog = krok["tolAbs"] * mn if krok.get("tolAbs") else 1e-4 * max(abs(wart), 1e-9)
            if abs(w["w"] * mn - wart) > prog + 1e-12:
                zle(z, f"{n}: klucz {w['w']:g} {w['j']}, niezależnie {wart / mn:.6g}")
            liczniki["porównane wyniki"] += 1
        elif not w.get("los"):
            zle(z, f"{n}: niezależne rozwiązanie nie liczy tej wielkości")
    for n, p in pola.items():
        if n not in potrzebne and p["klucz"] != z["wartosci"][n]["w"]:
            zle(z, f"{n}: klucz pola różni się od wartości")
    for n, k in potrzebne.items():
        prog = k["tolAbs"] if k.get("tolAbs") else k["tol"] * abs(k["klucz"])
        if not k.get("tolAbs") and k["tol"] not in (0.02, 0.03):
            zle(z, f"{n}: nietypowa tolerancja {k['tol']}")
        for b in k["bledy"]:
            if abs(b["w"] - k["klucz"]) <= 3 * prog:
                zle(z, f"{n}: reguła błędu {b['w']:g} za blisko klucza {k['klucz']:g}")


def sprawdz_realizm(z):
    for n, nazwa in (z["realizm"] or {}).items():
        if nazwa not in REALIZM or n not in z["wartosci"]:
            zle(z, f"nieznany realizm {n}: {nazwa}")
            continue
        w = z["wartosci"][n]
        x = abs(w["w"] * jednostka(w["j"])[0])
        lo, hi = REALIZM[nazwa]
        if not lo - 1e-9 <= x <= hi + 1e-9:
            zle(z, f"niefizyczne: {n} = {w['w']:g} {w['j']} ({nazwa})")
        liczniki["sprawdzone zakresy"] += 1
    for n, w in z["wartosci"].items():
        if w["j"] in ("s", "min", "h") and w["w"] <= 0 and n != "tz":
            zle(z, f"czas {n} = {w['w']}")
        if isinstance(w["w"], (int, float)) and not math.isfinite(w["w"]):
            zle(z, f"{n} nie jest liczbą")


# --- rysunki ---


def wartosc(o, os, t):
    d = t - o["t0"]
    return {"x": o["x0"] + o["v0"] * d + o["a"] * d * d / 2, "v": o["v0"] + o["a"] * d, "a": o["a"]}[os]


def probki(ruch, os, n=24):
    return [(t, wartosc(o, os, t)) for o in ruch["odcinki"] for t in (o["t0"] + (o["t1"] - o["t0"]) * (i + 0.5) / n for i in range(n))]


def na_siatce(w, krok):
    q = w / krok
    return abs(q - round(q)) < 1e-6


def sprawdz_wykres(z):
    r = z["rysunek"]
    if not r or r["typ"] != "wykres":
        return
    for ruch in r["ruchy"]:
        for a, b in zip(ruch["odcinki"], ruch["odcinki"][1:]):
            if abs(wartosc(a, "x", a["t1"]) - b["x0"]) > 1e-6:
                zle(z, "przeskok położenia na wykresie")
        if r["bezLiczb"]:
            continue
        for o in ruch["odcinki"]:
            for t in (o["t0"], o["t1"]):
                y = wartosc(o, r["os"], t)
                if not na_siatce(t, r["osT"]["maly"]) or not na_siatce(y, r["osY"]["maly"]):
                    zle(z, f"punkt ({t:g}; {y:g}) nie leży na siatce wykresu")
                if not r["osY"]["min"] - 1e-6 <= y <= r["osY"]["max"] + 1e-6:
                    zle(z, "wykres wychodzi poza oś")
                liczniki["punkty na siatce"] += 1


# --- kroki bez liczb ---


def sprawdz_wybor(z, k):
    dobre = [o for o in k["opcje"] if o["ok"]]
    if len(dobre) != 1:
        zle(z, f"poprawnych odpowiedzi: {len(dobre)}")
        return
    tresci = [o.get("t") or json.dumps(o.get("wykres"), sort_keys=True) for o in k["opcje"]]
    if len(set(tresci)) != len(tresci):
        zle(z, "powtórzona odpowiedź")
    if any(not o["ok"] and not o.get("wsk") for o in k["opcje"]):
        zle(z, "błędna odpowiedź bez wskazówki")
    kr = k.get("kryterium")
    for o in k["opcje"]:
        if not o.get("wykres"):
            continue
        ruch = o["wykres"]["ruchy"][0]
        p = probki(ruch, "x")
        if kr == "ten_sam_ruch":
            # Cały przedział czasu, bo odcinki obu wykresów mogą być podzielone inaczej.
            dt = 1e-4
            wzor = z["rysunek"]["ruchy"][0]
            koniec = wzor["odcinki"][-1]["t1"]
            zgodny = abs(ruch["odcinki"][-1]["t1"] - koniec) < 1e-9 and ruch["odcinki"][0]["x0"] == wzor["odcinki"][0]["x0"]
            for t in (koniec * (i + 0.37) / 40 for i in range(40)):
                a = next(o_ for o_ in wzor["odcinki"] if t <= o_["t1"])
                b = next((o_ for o_ in ruch["odcinki"] if t <= o_["t1"]), None)
                if b is None or abs((wartosc(b, "x", t + dt) - wartosc(b, "x", t - dt)) / (2 * dt) - wartosc(a, "v", t)) > 1e-3:
                    zgodny = False
        elif kr in ("proporcjonalnosc", "liniowa"):
            t0, x0 = p[0]
            nach = (p[-1][1] - x0) / (p[-1][0] - t0)
            prosta = all(abs(x0 + nach * (t - t0) - x) < 1e-6 for t, x in p)
            przez_zero = abs(x0 - nach * t0) < 1e-6
            zgodny = prosta and przez_zero == (kr == "proporcjonalnosc")
        else:
            zle(z, "wykresy w odpowiedziach bez kryterium")
            return
        if zgodny != o["ok"]:
            zle(z, f"odpowiedź z wykresem oznaczona jako {'dobra' if o['ok'] else 'zła'}, a jest odwrotnie")
        liczniki["wykresy w odpowiedziach"] += 1


def zachodzi(tekst, srod, szukana):
    """Czy wzór w odpowiedzi zgadza się z wartościami z symulacji."""
    m = re.match(r"^\$([^$]+)\$", tekst)
    if not m:
        return None
    try:
        strony = [oblicz(s, srod) for s in m.group(1).split("=")]
    except (Nieczytelne, ZeroDivisionError, TypeError):
        return None
    if len(strony) == 1:
        strony.append(szukana)
    return None if strony[1] is None else abs(strony[0] - strony[1]) < 2e-3 * max(1, abs(strony[1]))


def sprawdz_wzory(z):
    """Odpowiedzi będące wzorami: poprawna ma zachodzić, błędne nie."""
    klucz = (z["id"], z["wariant"])
    if z["typ"] == "wzor":
        if klucz not in WZORY:
            zle(z, "brak wartości do sprawdzenia wzorów w rozwiazania.py")
            return
        srod, szukana = WZORY[klucz]
        kroki = z["kroki"][:1]
    elif z["typ"] == "obliczenia":
        srod = {n: w["w"] * jednostka(w["j"])[0] for n, w in z["wartosci"].items() if isinstance(w["w"], (int, float))}
        szukana = None
        kroki = [k for k in z["kroki"] if k["rodzaj"] == "wybor"]
    else:
        return
    for k in kroki:
        for o in k["opcje"]:
            r = zachodzi(o.get("t") or "", srod, szukana)
            if r is None:
                liczniki["wzory nieczytelne dla skryptu"] += 1
                if o["ok"] and z["typ"] == "wzor":
                    zle(z, f"nie umiem sprawdzić poprawnego wzoru {o['t']}")
            elif o["ok"] != r and not (r and klucz in PRAWDZIWE_ALE_NIEPRZYDATNE):
                zle(z, f"wzór {o['t']} oznaczony jako {'dobry' if o['ok'] else 'zły'}, a dla danych jest odwrotnie")
            else:
                liczniki["wzory w odpowiedziach"] += 1


def znak(x):
    return (x > 1e-9) - (x < -1e-9)


STRONY = {"lewo": -1, "prawo": 1, "gora": 1, "dol": -1, "zero": 0}


def oczekiwane_wektory(z, k):
    r, t = z["rysunek"], z["tresc"]
    if r and r["typ"] == "strobo":
        x = r["x"]
        v = [b - a for a, b in zip(x, x[1:])]
        a = [q - p for p, q in zip(v, v[1:])]
        if len({znak(q) for q in v}) != 1 or len({znak(q) for q in a}) != 1:
            zle(z, "zdjęcie stroboskopowe nie jest jednoznaczne")
        return {"v": znak(v[0]), "a": znak(a[0])}
    if r and r["typ"] == "wykres":
        c = r["chwila"]
        o = next(o for o in r["ruchy"][0]["odcinki"] if o["t0"] < c < o["t1"])
        return {"v": znak(wartosc(o, "v", c)), "a": znak(wartosc(o, "v", c + 0.01) - wartosc(o, "v", c))}
    if r and r["typ"] == "tor":  # piłka: A → B (ściana) → C
        p = {q["n"]: q["x"] for q in r["punkty"]}
        return {"dx": znak(p["C"] - p["A"]), "v": znak(p["C"] - p["B"])}
    if k["cialo"] == "pilka":  # po rzucie działa tylko ciężar
        v = 1 if "wznosi" in t else 0 if "najwyższym" in t else -1 if "spada" in t else None
        return {"v": v, "a": -1}
    v = next((s for w, s in (("w prawo", 1), ("w lewo", -1), ("w górę", 1), ("w dół", -1)) if w in t), None)
    a = 0 if "stałą prędkością" in t else -v if re.search("hamuje|zwalnia", t) else v if re.search("przyspiesza|rozpędza", t) else None
    return {"v": v, "a": a}


def sprawdz_krok(z, k):
    r = k["rodzaj"]
    if r == "wybor":
        sprawdz_wybor(z, k)
    elif r == "wektory":
        ocz = oczekiwane_wektory(z, k)
        for w in k["wektory"]:
            if ocz.get(w["s"]) is None:
                zle(z, f"nie umiem ustalić kierunku {w['s']} z treści")
            elif STRONY[w["dobry"]] != ocz[w["s"]]:
                zle(z, f"kierunek {w['s']}: klucz {w['dobry']}")
            if w["dobry"] not in k["kierunki"]:
                zle(z, f"kierunek {w['dobry']} nie jest do wyboru")
            liczniki["wektory"] += 1
    elif r == "odcinek":
        o = z["rysunek"]["ruchy"][0]["odcinki"]
        v, a = [x["v0"] for x in o], [x["a"] for x in o]
        pasuje = {
            "najszybciej": lambda i: abs(v[i]) == max(map(abs, v)), "wstecz": lambda i: v[i] < 0, "stoi": lambda i: v[i] == 0 and a[i] == 0,
            "a_wartosc": lambda i: abs(a[i]) == max(map(abs, a)), "a_zero": lambda i: a[i] == 0, "a_ujemne": lambda i: a[i] < 0,
        }[k["kryterium"]]
        dobre = [i for i in range(len(o)) if pasuje(i)]
        if dobre != [k["dobry"]]:
            zle(z, f"odcinek: klucz {k['dobry']}, z wykresu {dobre}")
        if {int(i) for i in k["wsk"]} != set(range(len(o))) - {k["dobry"]}:
            zle(z, "odcinek: brakuje wskazówki")
        liczniki["odcinki"] += 1
    elif r == "rysuj":
        dt = 1e-4
        nizej = {"v": "x", "a": "v"}[k["os"]]
        if z["rysunek"]["os"] != nizej:
            zle(z, "rysuj: wykres wyjściowy ma złą oś")
        for i, o in enumerate(z["rysunek"]["ruchy"][0]["odcinki"]):
            s = (o["t0"] + o["t1"]) / 2
            poch = (wartosc(o, nizej, s + dt) - wartosc(o, nizej, s - dt)) / (2 * dt)
            if abs(poch - k["klucz"][i]) > 1e-3:
                zle(z, f"rysuj: odcinek {i}, klucz {k['klucz'][i]}, z nachylenia {poch:.3f}")
            if not k["min"] <= k["klucz"][i] <= k["max"] or not na_siatce(k["klucz"][i], k["krok"]):
                zle(z, "rysuj: klucza nie da się ustawić")
            liczniki["narysowane odcinki"] += 1
    elif r == "prosta":
        p, u = k["punkty"], k["du"] * 1.02
        pary = [(p[i], p[j]) for i in range(len(p)) for j in range(i + 1, len(p))]
        gora = min((b[1] + u - a[1] + u) / (b[0] - a[0]) for a, b in pary)
        dol = max((b[1] - u - a[1] - u) / (b[0] - a[0]) for a, b in pary)
        nast = next(q for q in z["kroki"] if q["rodzaj"] == "liczba")
        if dol > gora:
            zle(z, "nie ma prostej przez wszystkie odcinki niepewności")
        if max(gora - nast["klucz"], nast["klucz"] - dol) > nast["tolAbs"]:
            zle(z, f"poprawna prosta może dać nachylenie od {dol:.2f} do {gora:.2f} przy kluczu {nast['klucz']}")
        liczniki["proste dopasowania"] += 1
    elif r == "linia":
        if not 0 <= k["bledna"] < len(k["linie"]):
            zle(z, "zły numer błędnej linii")
    elif r not in ("dane", "liczba", "wyrazenie"):
        zle(z, f"nieznany rodzaj kroku {r}")


# --- przekształcenia wzorów ---

_wzory = {}


def sprawdz_wyrazenie(z, k):
    klucz = (z["id"], z["wariant"], k["szukana"])
    if klucz not in _wzory:
        _wzory[klucz] = list(_bledy_wyrazenia(k))
        liczniki["przekształcenia"] += 1
    for b in _wzory[klucz]:
        zle(z, b)


def _bledy_wyrazenia(k):
    s = {n: sympy.Symbol(n, positive=True) for n in [*k["symbole"], k["szukana"]]}
    cz = lambda t: sympy.sympify(t.replace("^", "**"), locals=s)
    lewa, prawa = k["z"].split("=")
    rozw = sympy.solve(sympy.Eq(cz(lewa), cz(prawa)), s[k["szukana"]])
    wzor = cz(k["wzor"])
    if not any(sympy.simplify(r - wzor) == 0 for r in rozw):
        yield f"przekształcenie: klucz {k['wzor']}, sympy {rozw}"
    if wzor.free_symbols - {s[n] for n in k["symbole"]}:
        yield "przekształcenie: klucz używa symbolu spoza listy"
    for b in k["bledy"]:
        if sympy.simplify(cz(b["w"]) - wzor) == 0:
            yield f"reguła błędu {b['w']} jest równoważna kluczowi"


# --- równości pokazane uczniowi ---


def sprawdz_rownosci(z):
    srod = {n: w["w"] * jednostka(w["j"])[0] for n, w in z["wartosci"].items() if isinstance(w["w"], (int, float))}
    teksty_ = [(t, srod) for t in z["rozwiazanie"]]
    for k in z["kroki"]:
        if k["rodzaj"] == "linia":
            # Linia z błędem jest pominięta, a następne mają być rachunkowo spójne.
            teksty_ += [(t, {}) for i, t in enumerate(k["linie"]) if i != k["bledna"]]
    for t, sr in teksty_:
        for cz, strony in rownosci(t):
            si, gole = [], []
            for s in strony:
                try:
                    si.append(oblicz(s, sr))
                    gole.append(oblicz(s, sr, si=False))
                except (Nieczytelne, ZeroDivisionError):
                    si.append(None)
                    gole.append(None)
            for a, b, c, d in zip(si, si[1:], gole, gole[1:]):
                if a is None or b is None:
                    continue
                if not blisko(a, b, 0.012) and not blisko(c, d, 0.012):
                    zle(z, f"równość się nie zgadza: {cz}")
                liczniki["równości w rozwiązaniach"] += 1


def kontrola(linie):
    """Sprawdza jedną lekcję. Działa w osobnym procesie."""
    problemy.clear()
    liczniki.clear()
    szablony, warianty, odrzucone = Counter(), defaultdict(set), 0
    for linia in linie:
        z = json.loads(linia)
        if "blad" in z:
            problemy[z["id"]][z["blad"]] += 1
            continue
        szablony[z["id"]] += 1
        warianty[z["id"]].add(json.dumps([z["tresc"], z["rysunek"], [[k.get("pytanie"), k.get("linie")] for k in z["kroki"]]]))
        odrzucone += z["losowania"] - 1
        for f in (sprawdz_teksty, sprawdz_liczby, sprawdz_realizm, sprawdz_wykres, sprawdz_wzory, sprawdz_rownosci):
            try:
                f(z)
            except Exception as e:  # noqa: BLE001 - każdy wyjątek to problem zadania
                zle(z, f"{f.__name__}: {type(e).__name__}: {e}")
        for k in z["kroki"]:
            sprawdz_krok(z, k)
            if k["rodzaj"] == "wyrazenie":
                sprawdz_wyrazenie(z, k)
    return dict(problemy), Counter(liczniki), szablony, {i: len(w) for i, w in warianty.items()}, odrzucone


def sprawdz_katalog(katalog, ile):
    """Zwraca (problemy, liczniki, szablony, liczba różnych wersji, odrzucone losowania)."""
    wyj = subprocess.run(["node", str(TU / "eksport.mjs"), str(ile), str(katalog)], capture_output=True, text=True)
    if wyj.returncode:
        raise RuntimeError(wyj.stderr)
    lekcje = defaultdict(list)
    for linia in wyj.stdout.splitlines():
        lekcje[linia.split('"', 4)[3]].append(linia)  # {"lekcja":"kin-1-1",…
    P, L, S, W, O = {}, Counter(), Counter(), {}, 0
    if len(lekcje) == 1:
        wyniki = [kontrola(next(iter(lekcje.values())))]
    else:
        with ProcessPoolExecutor(max(1, (os.cpu_count() or 2) // 2)) as pula:
            wyniki = list(pula.map(kontrola, lekcje.values()))
    for p, l, s, w, o in wyniki:
        P.update(p)
        L += l
        S += s
        W.update(w)
        O += o
    return P, L, S, W, O


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--ile", type=int, default=200, help="ile wariantów każdego szablonu")
    ap.add_argument("--katalog", default=str(TU.parent / "app/tresc/kinematyka"))
    arg = ap.parse_args()
    P, L, S, W, O = sprawdz_katalog(arg.katalog, arg.ile)
    print(f"Szablony: {len(S)}, sprawdzone warianty: {sum(S.values())}, odrzucone losowania: {O}")
    for n, ile in sorted(L.items()):
        print(f"  {n}: {ile}")
    male = {i: n for i, n in W.items() if n < 6 and re.search("-[ogb][0-9]$", i)}
    if male:
        print("Mało różnych wersji:", ", ".join(f"{i} ({n})" for i, n in sorted(male.items())))
    if P:
        print(f"\nPROBLEMY: {len(P)}")
        for gdzie, co in sorted(P.items()):
            for opis, ile in co.most_common(6):
                print(f"  {gdzie}: {opis}  [{ile}×]")
        sys.exit(1)
    print("Wszystko się zgadza.")


if __name__ == "__main__":
    main()
