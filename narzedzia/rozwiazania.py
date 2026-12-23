"""Niezależne rozwiązania zadań.

Każda funkcja dostaje zadanie takie, jakie widzi uczeń: wylosowane dane z treści,
wykres (punkty załamania) i tabelę. Zwraca {nazwa: (wartość w SI, jednostka SI)}.
Nie wolno tu korzystać z pól „oblicz” ani z klucza.
"""

import re

from ruch import chwila, do_zatrzymania, symuluj
from tex import jednostka, liczba

ROZW = {}
G = 9.81


def zadanie(id_):
    def zapisz(f):
        ROZW[id_] = f
        return f
    return zapisz


class Dane:
    def __init__(self, z):
        self.z = z
        self.wariant = z["wariant"]
        self.tresc = z["tresc"]

    def __call__(self, n):
        """Wylosowana wartość w SI."""
        w = self.z["wartosci"][n]
        assert w.get("los"), f"{n} nie jest daną z losowania"
        return w["w"] * jednostka(w["j"])[0]

    def ma(self, n):
        return self.z["wartosci"].get(n, {}).get("los", False)

    def wykres(self, ktory=0):
        """Odcinki wykresu jako [(t0, y0, t1, y1)], czyli to, co da się odczytać."""
        r = self.z["rysunek"]
        os = r["os"]
        out = []
        for o in r["ruchy"][ktory]["odcinki"]:
            d = o["t1"] - o["t0"]
            if os == "x":
                p, k = o["x0"], o["x0"] + o["v0"] * d + o["a"] * d * d / 2
            elif os == "v":
                p, k = o["v0"], o["v0"] + o["a"] * d
            else:
                p = k = o["a"]
            out.append((o["t0"], p, o["t1"], k))
        return out

    def tabela(self):
        w = self.z["rysunek"]["wiersze"]
        return [[liczba(x) for x in r[1:]] for r in w]

    def pomiary(self):
        """Wszystkie zapisy (wartość ± niepewność) z treści."""
        return [(liczba(a), liczba(b)) for a, b in re.findall(r"\(([\d{},]+) \\pm ([\d{},]+)\)", self.tresc)]


def pole(odcinki, bezwzgledne=False):
    """Pole pod wykresem policzone metodą trapezów na gęstej siatce."""
    s = 0.0
    for t0, y0, t1, y1 in odcinki:
        n = 200
        h = (t1 - t0) / n
        for i in range(n):
            y = y0 + (y1 - y0) * (i + 0.5) / n
            s += (abs(y) if bezwzgledne else y) * h
    return s


def nachylenie(o):
    return (o[3] - o[1]) / (o[2] - o[0])


M, S, MS, MS2 = "m", "s", "m/s", "m/s^2"

# --- temat 1: ruch jednostajny ---


@zadanie("kin-1-1-g1")
def _(d):
    w = d.wykres()
    return {"dx": (w[-1][3] - w[0][1], M), "s": (sum(abs(o[3] - o[1]) for o in w), M)}


@zadanie("kin-1-1-o1")
def _(d):
    x = 0.0
    x += d("s1k")
    x -= d("s2")
    return {"s1": (d("s1k"), M), "dx": (x, M)}


@zadanie("kin-1-1-b1")
def _(d):
    h = [d("h1"), d("h2"), d("h3")]
    return {"s": (sum(abs(b - a) for a, b in zip(h, h[1:])), M)}


@zadanie("kin-1-2-o1")
def _(d):
    if d.ma("vk"):
        return {"v": (d.z["wartosci"]["vk"]["w"] * 1000 / 3600, MS)}
    return {"vk": (d("v") * 3600 / 1000 * jednostka("km/h")[0], MS)}


@zadanie("kin-1-2-o2")
def _(d):
    s, t = d("sk"), d("tm")
    return {"s": (s, M), "t": (t, S), "v": (chwila(lambda v: s - v * t), MS)}


@zadanie("kin-1-2-b1")
def _(d):
    return {"s": (symuluj(0, d("vk"), d("tm"))[1], M)}


@zadanie("kin-1-3-g1")
def _(d):
    w = d.wykres()
    return {"x0": (w[0][1], M), "v": (nachylenie(w[0]), MS)}


@zadanie("kin-1-3-o1")
def _(d):
    v = -d("vk")
    return {"v": (v, MS), "x": (symuluj(0, v, d("t"), d("x0"))[1], M)}


@zadanie("kin-1-3-b1")
def _(d):
    return {"t": (chwila(lambda t: d("x") - (d("x0") + d("v") * t)), S)}


@zadanie("kin-1-4-o1")
def _(d):
    s, t = d("s1k") + d("s2k"), d("t1m") + d("t2m")
    return {"s": (s, M), "t": (t, S), "v": (s / t, MS)}


@zadanie("kin-1-4-o2")
def _(d):
    s = 1234.0  # długość podjazdu jest dowolna
    t = chwila(lambda t: s - d("v1") * t) + chwila(lambda t: s - d("v2") * t)
    return {"v": (2 * s / t, MS)}


@zadanie("kin-1-4-b1")
def _(d):
    s = symuluj(0, d("v1"), d("t1"))[2] + symuluj(0, d("v2"), d("t2"))[2]
    return {"v": (s / (d("t1") + d("t2")), MS)}


@zadanie("kin-1-5-g1")
def _(d):
    (t0, a0, t1, a1), (_, b0, _, b1) = d.wykres(0)[0], d.wykres(1)[0]
    A = lambda t: a0 + (a1 - a0) * (t - t0) / (t1 - t0)
    B = lambda t: b0 + (b1 - b0) * (t - t0) / (t1 - t0)
    t = chwila(lambda t: B(t) - A(t), 0, t1)
    return {"t": (t, S), "x": (abs(A(t) - a0), M)}


@zadanie("kin-1-5-o1")
def _(d):
    t = chwila(lambda t: (d("dk") - d("v2k") * t) - d("v1k") * t)
    return {"d": (d("dk"), M), "v1": (d("v1k"), MS), "v2": (d("v2k"), MS), "t": (t, S)}


@zadanie("kin-1-5-n1")
def _(d):
    p = d.tabela()[1]
    return {"tsr": (sum(p) / len(p), S), "dt": ((max(p) - min(p)) / 2, S)}


@zadanie("kin-1-5-n2")
def _(d):
    (s, us), (t, ut) = d.pomiary()
    return {"pt": (ut / t, ""), "ps": (us / s, "")}


# --- temat 2: ruch jednostajnie zmienny ---


@zadanie("kin-2-1-o1")
def _(d):
    v0, v, t = d("v0k"), d("vk"), d("t")
    return {"v0": (v0, MS), "v": (v, MS), "a": (chwila(lambda a: v - symuluj(a, v0, t)[0]), MS2)}


@zadanie("kin-2-1-b1")
def _(d):
    v0, v, t = d("v0"), d("v"), d("t")
    return {"a": (-chwila(lambda b: symuluj(-b, v0, t)[0] - v), MS2)}


@zadanie("kin-2-2-g1")
def _(d):
    w = d.wykres()
    return {"v0": (w[0][1], MS), "a": (nachylenie(w[0]), MS2)}


@zadanie("kin-2-2-o1")
def _(d):
    return {"v0": (d("v0k"), MS), "v": (symuluj(d("a"), d("v0k"), d("t"))[0], MS)}


@zadanie("kin-2-2-b1")
def _(d):
    return {"t": (chwila(lambda t: symuluj(-d("b"), d("v0"), t)[0] - d("v")), S)}


@zadanie("kin-2-3-g1")
def _(d):
    w = d.wykres()
    return {"a": (nachylenie(w[0]), MS2), "s": (pole(w), M)}


@zadanie("kin-2-3-o1")
def _(d):
    return {"v0": (d("v0k"), MS), "s": (symuluj(d("a"), d("v0k"), d("t"))[2], M)}


@zadanie("kin-2-3-b1")
def _(d):
    return {"s": (symuluj(d("a"), 0, d("t"))[2], M)}


@zadanie("kin-2-4-o1")
def _(d):
    return {"v0": (d("vk"), MS), "s": (do_zatrzymania(d("vk"), d("a"))[1], M)}


@zadanie("kin-2-4-b1")
def _(d):
    reakcja = symuluj(0, d("vk"), d("tr"))[2]
    return {"s": (reakcja + do_zatrzymania(d("vk"), d("a"))[1], M)}


@zadanie("kin-2-5-o1")
def _(d):
    assert "9{,}81" in d.tresc
    return {"v0": (0.0, MS), "h": (symuluj(G, 0, d("t"))[2], M)}


@zadanie("kin-2-5-n1")
def _(d):
    p = d.tabela()[1]
    t = sum(p) / len(p)
    return {"tsr": (t, S), "g": (chwila(lambda g: d("h") - symuluj(g, 0, t)[2]), MS2)}


@zadanie("kin-2-5-n2")
def _(d):
    # Nachylenie h(t²) z dwóch punktów symulacji musi wyjść takie jak w treści.
    def k(g):
        h = [symuluj(g, 0, t)[2] for t in (0.5, 0.9)]
        return (h[1] - h[0]) / (0.9**2 - 0.5**2)
    return {"g": (chwila(lambda g: d("k") - k(g)), MS2)}


# --- temat 3: wykresy ruchu ---


@zadanie("kin-3-1-g2")
def _(d):
    w = d.wykres()
    return {"t1": (w[0][2] - w[0][0], S), "v": (nachylenie(w[1]), MS)}


@zadanie("kin-3-1-o1")
def _(d):
    t, x = d.tabela()
    v = (x[-1] - x[0]) / (t[-1] - t[0])
    cel = 8 * d("d")
    return {"v": (v, MS), "x": (symuluj(0, v, cel, x[0])[1], M)}


@zadanie("kin-3-1-b1")
def _(d):
    return {"v": (nachylenie(d.wykres()[1]), MS)}


@zadanie("kin-3-2-g1")
def _(d):
    return {"s": (pole(d.wykres()), M)}


@zadanie("kin-3-2-g2")
def _(d):
    return {"s": (pole(d.wykres()), M)}


@zadanie("kin-3-2-o1")
def _(d):
    return {"s": (pole(d.wykres(), True), M), "dx": (pole(d.wykres()), M)}


@zadanie("kin-3-2-b1")
def _(d):
    return {"s": (pole(d.wykres()), M)}


@zadanie("kin-3-3-g2")
def _(d):
    return {"a": (nachylenie(d.wykres()[-1]), MS2)}


@zadanie("kin-3-3-o1")
def _(d):
    t, v = d.tabela()
    a = (v[-1] - v[0]) / (t[-1] - t[0])
    return {"a": (a, MS2), "v": (symuluj(a, v[0], 10)[0], MS)}


@zadanie("kin-3-3-b1")
def _(d):
    return {"a": (nachylenie(d.wykres()[1]), MS2)}


@zadanie("kin-3-4-o1")
def _(d):
    w = d.wykres()
    v1 = d("v0") + pole(w[:1])
    return {"w": (v1, MS), "v": (v1 + pole(w[1:]), MS)}


@zadanie("kin-3-4-b1")
def _(d):
    return {"v3": (nachylenie(d.wykres()[2]), MS)}


@zadanie("kin-3-5-g2")
def _(d):
    return {"a": (nachylenie(d.wykres()[0]), MS2)}


@zadanie("kin-3-5-n1")
def _(d):
    # Metoda najmniejszych kwadratów na punktach z rysunku.
    p = next(k for k in d.z["kroki"] if k["rodzaj"] == "prosta")["punkty"]
    sx = sum(x for x, _ in p) / len(p)
    sy = sum(y for _, y in p) / len(p)
    return {"a": (sum((x - sx) * (y - sy) for x, y in p) / sum((x - sx) ** 2 for x, _ in p), MS2)}


@zadanie("kin-3-5-n3")
def _(d):
    ((T, U),) = d.pomiary()
    n = d("n")
    return {"t": (T / n, S), "u": (U / n, S)}


# --- „dobierz wzór”: wartości symboli z symulacji, do podstawienia w odpowiedziach ---


def _hamowanie():
    t, s = do_zatrzymania(14.0, 1.7)
    return {"v0": 14.0, "a": 1.7, "s": s, "v": 0.0, "t": t}


def _spadek():
    h = 7.3
    t = chwila(lambda t: h - symuluj(G, 0, t)[2])
    return {"h": h, "g": G, "t": t, "v": symuluj(G, 0, t)[0]}


def _przyspieszanie(v0, a, t):
    v, s, _ = symuluj(a, v0, t)
    return {"v0": v0, "a": a, "t": t, "v": v, "s": s}


WZORY = {  # id, wariant → (symbole, szukana, gdy odpowiedź jest samym wyrażeniem)
    ("kin-1-2-w1", 0): ({"s": 900.0, "v": 15.0, "t": 60.0}, None),
    ("kin-1-2-w1", 1): ({"s": 900.0, "v": 15.0, "t": 60.0}, None),
    ("kin-1-3-w1", 0): ({"x0": 300.0, "v": 9.0, "t": 40.0, "a": 0.0, "x": symuluj(0, 9.0, 40.0, 300.0)[1]}, None),
    ("kin-1-4-w1", 0): ({"s1": 900.0, "s2": 500.0, "v1": 5.0, "v2": 10.0}, 1400.0 / (180.0 + 50.0)),
    ("kin-1-5-w1", 0): ({"v1": 30.0, "v2": 21.0, "d": 450.0, "t": chwila(lambda t: 450.0 + 21.0 * t - 30.0 * t)}, None),
    ("kin-2-2-w1", 0): (_przyspieszanie(9.0, 2.3, 4.0), None),
    ("kin-2-2-w1", 1): (_przyspieszanie(25.0, -0.6, 15.0), None),
    ("kin-2-3-w1", 0): (_przyspieszanie(0.0, 2.3, 4.0), None),
    ("kin-2-3-w1", 1): (_przyspieszanie(9.0, 2.3, 4.0), None),
    ("kin-2-4-w1", 0): (_hamowanie(), None),
    ("kin-2-5-w1", 0): (_spadek(), None),
    ("kin-2-5-w1", 1): (_spadek(), None),
    ("kin-3-1-w1", 0): ({"x1": 20.0, "x2": 80.0, "t1": 2.0, "t2": 7.0, "x": 80.0, "t": 7.0}, 12.0),
    ("kin-3-2-w1", 0): ({"v": 12.0, "t1": 5.0, "t2": 9.0}, symuluj(12.0 / 5.0, 0, 5.0)[2] + 12.0 * 9.0),
}
# Tu błędna odpowiedź jest prawdziwym wzorem, tylko nieprzydatnym w zadaniu.
PRAWDZIWE_ALE_NIEPRZYDATNE = {("kin-2-4-w1", 0)}
