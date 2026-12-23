"""Niezależny model ruchu na prostej.

Nie używa wzorów z lekcji. Prędkość i położenie powstają przez sumowanie
małych kroków, a chwile zdarzeń są szukane przez połowienie przedziału.
"""

KROKI = 200  # punkt środkowy jest dokładny dla stałego przyspieszenia


def symuluj(a, v0, T, x0=0.0):
    """Ruch z przyspieszeniem a(t) albo stałym. Zwraca (v, x, droga) po czasie T."""
    f = a if callable(a) else (lambda _t: a)
    dt = T / KROKI
    v, x, droga = v0, x0, 0.0
    for i in range(KROKI):
        dv = f((i + 0.5) * dt) * dt
        sr = v + dv / 2
        x += sr * dt
        droga += abs(sr) * dt
        v += dv
    return v, x, droga


def chwila(f, lewy=0.0, prawy=1.0):
    """Najmniejsze t > 0, w którym f zmienia znak."""
    znak = f(lewy) > 0
    while (f(prawy) > 0) == znak:
        prawy *= 2
        if prawy > 1e9:
            raise ValueError("zdarzenie nie zachodzi")
    for _ in range(60):
        s = (lewy + prawy) / 2
        if (f(s) > 0) == znak:
            lewy = s
        else:
            prawy = s
    return (lewy + prawy) / 2


def do_zatrzymania(v0, b):
    """Czas i droga hamowania z opóźnieniem b, policzone krokami."""
    T = chwila(lambda t: v0 - b * t)
    return T, symuluj(-b, v0, T)[1]
