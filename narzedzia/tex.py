"""Mały czytnik zapisu TeX i jednostek. Służy do sprawdzenia, czy równości
pokazane uczniowi naprawdę są równe."""

import math
import re

JEDNOSTKI = {  # mnożnik do SI, wymiar (m, s)
    "m": (1, (1, 0)), "km": (1000, (1, 0)), "cm": (0.01, (1, 0)), "mm": (0.001, (1, 0)),
    "s": (1, (0, 1)), "min": (60, (0, 1)), "h": (3600, (0, 1)),
}


def jednostka(j):
    """'m/s^2' → (1.0, (1, -2))"""
    if j in ("", None):
        return 1.0, (0, 0)
    if j == "%":
        return 0.01, (0, 0)
    mn, wym, znak = 1.0, [0, 0], 1
    for cz in re.findall(r"[A-Za-z]+(?:\^-?\d+)?|/|\*|\\cdot", j):
        if cz == "/":
            znak = -1
            continue
        if cz in ("*", "\\cdot"):
            continue
        n, _, p = cz.partition("^")
        p = znak * int(p or 1)
        m, w = JEDNOSTKI[n]
        mn *= m**p
        wym = [a + b * p for a, b in zip(wym, w)]
    return mn, tuple(wym)


class Nieczytelne(Exception):
    pass


TOKEN = re.compile(
    r"\s*(?:(?P<lic>(?:\d{1,3}(?:\\,\d{3})+(?!\d)|\d+)(?:\{,\}\d+)?)"
    r"|(?P<jedn>\\mathrm\{[^{}]*\})|(?P<proc>\\%)"
    r"|(?P<sym>(?:\\Delta\s*)?[A-Za-z](?:_(?:\d|\{\d+\}|\{\\text\{[^{}]*\}\}))?)"
    r"|(?P<kom>\\(?:frac|sqrt|cdot|left|right|,))|(?P<op>[-+*/^(){}]))"
)


def _tokeny(s):
    i, out = 0, []
    s = s.rstrip()
    while i < len(s):
        m = TOKEN.match(s, i)
        if not m:
            raise Nieczytelne(s[i:])
        i = m.end()
        rodz = m.lastgroup
        t = m.group(rodz)
        if t in ("\\,", "\\left", "\\right"):
            continue
        out.append((rodz, t))
    return out


def nazwa(t):
    t = t.replace("\\Delta", "d").replace(" ", "")
    t = re.sub(r"_\{\\text\{([^{}]*)\}\}", lambda m: {"śr": "sr"}.get(m.group(1), m.group(1)), t)
    return t.replace("_", "").replace("{", "").replace("}", "")


class _Czytnik:
    def __init__(self, s, srod, si):
        self.t, self.i, self.srod, self.si = _tokeny(s), 0, srod, si

    def nast(self):
        return self.t[self.i] if self.i < len(self.t) else (None, None)

    def bierz(self, t=None):
        x = self.nast()
        if x[1] is None or (t and x[1] != t):
            raise Nieczytelne(f"oczekiwano {t}, jest {x[1]}")
        self.i += 1
        return x

    def suma(self):
        znak = 1
        while self.nast()[1] in ("+", "-"):
            znak *= -1 if self.bierz()[1] == "-" else 1
        w = znak * self.iloczyn()
        while self.nast()[1] in ("+", "-"):
            z = -1 if self.bierz()[1] == "-" else 1
            w += z * self.iloczyn()
        return w

    def iloczyn(self):
        w = self.potega()
        while True:
            r, t = self.nast()
            if t in ("\\cdot", "*"):
                self.bierz()
                w *= self.potega()
            elif t == "/":
                self.bierz()
                w /= self.potega()
            elif r in ("lic", "sym", "jedn", "proc") or t in ("(", "{", "\\frac", "\\sqrt"):
                w *= self.potega()
            else:
                return w

    def potega(self):
        w = self.atom()
        if self.nast()[1] == "^":
            self.bierz()
            w = w ** self.atom()
        return w

    def grupa(self):
        self.bierz("{")
        w = self.suma()
        self.bierz("}")
        return w

    def atom(self):
        r, t = self.bierz()
        if r == "lic":
            return float(t.replace("\\,", "").replace("{,}", "."))
        if r == "jedn":
            try:
                return jednostka(t[8:-1])[0] if self.si else 1.0
            except KeyError as e:
                raise Nieczytelne(str(e)) from e
        if r == "proc":
            return 0.01
        if r == "sym":
            n = nazwa(t)
            if n not in self.srod:
                raise Nieczytelne(f"nieznany symbol {n}")
            return self.srod[n]
        if t == "\\frac":
            g = self.grupa()
            return g / self.grupa()
        if t == "\\sqrt":
            return math.sqrt(self.grupa())
        if t == "(":
            w = self.suma()
            self.bierz(")")
            return w
        if t == "{":
            self.i -= 1
            return self.grupa()
        raise Nieczytelne(t)


def oblicz(s, srod=None, si=True):
    c = _Czytnik(s, srod or {}, si)
    w = c.suma()
    if c.i != len(c.t):
        raise Nieczytelne(s)
    return w


def liczba(s):
    """'15 000', '2{,}40', '−3,5' → float"""
    s = s.replace("{,}", ".").replace(",", ".").replace("\\", "").replace("−", "-")
    return float(re.sub(r"[\s\u00a0]", "", s))


def rownosci(tekst):
    """Fragmenty $…$ podzielone na strony równości."""
    for cz in tekst.split("$")[1::2]:
        strony = re.split(r"=|\\approx", cz)
        if len(strony) > 1:
            yield cz, [x for x in strony if x.strip()]
