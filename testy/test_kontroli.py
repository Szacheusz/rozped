"""Czy kontrola zadań naprawdę wykrywa zepsute zadania?

Każdy test psuje jedną rzecz w kopii lekcji i oczekuje, że skrypt to zgłosi.
"""

import json
import sys
import tempfile
import unittest
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "narzedzia"))
from sprawdz_zadania import sprawdz_katalog  # noqa: E402

TRESC = ROOT / "app/tresc/kinematyka"

# (co psujemy, lekcja, tekst przed, tekst po, fragment oczekiwanego zgłoszenia)
USTERKI = [
    ("zły wzór w kluczu", "kin-2-3", '"s": { "=": "v0*t+a*t^2/2"', '"s": { "=": "v0*t+a*t^2/3"', "niezależnie"),
    ("zły przelicznik", "kin-2-3", '"v0": { "=": "v0k/3.6"', '"v0": { "=": "v0k/3.5"', "v0: klucz"),
    ("zła jednostka klucza", "kin-2-2", '"v": { "=": "v0+a*t", "j": "m/s" }', '"v": { "=": "v0+a*t", "j": "m" }', "zły wymiar"),
    ("zła odpowiedź oznaczona jako dobra", "kin-1-2", '"t": "$s = v\\\\cdot t$", "ok": true', '"t": "$s = \\\\frac{v}{t}\\\\cdot 1$", "ok": true', "dla danych jest odwrotnie"),
    ("zły kierunek wektora", "kin-2-5", '"opis": "prędkość", "dobry": "zero"', '"opis": "prędkość", "dobry": "gora"', "kierunek v"),
    ("złe przekształcenie", "kin-2-3", '"wzor": "sqrt(2*s/a)"', '"wzor": "sqrt(s/(2*a))"', "sympy"),
    ("zły odcinek wykresu", "kin-3-3", '"dobry": 3, "kryterium": "a_ujemne"', '"dobry": 1, "kryterium": "a_ujemne"', "z wykresu"),
    ("niefizyczne dane", "kin-2-3", '"a": { "z": [1.5, 2, 3], "j": "m/s^2" }', '"a": { "z": [15, 20, 30], "j": "m/s^2" }', "niefizyczne"),
    ("zły wykres do narysowania", "kin-3-4", '"min": -20, "max": 20, "krok": 5, "ruch": { "odcinki": [{ "t": 2, "v": "v1" }', '"min": -20, "max": 20, "krok": 5, "ruch": { "odcinki": [{ "t": 2, "v": "v3" }', "z nachylenia"),
    ("fałszywa równość w rozwiązaniu", "kin-3-2", "{{v1:n}}\\\\cdot {{t1:n}} + {{v2:n}}\\\\cdot {{t2:n}} = {{s}}$\"] },\n    { \"id\": \"kin-3-2-g2\"", "{{v1:n}}\\\\cdot {{t1:n}} - {{v2:n}}\\\\cdot {{t2:n}} = {{s}}$\"] },\n    { \"id\": \"kin-3-2-g2\"", "równość się nie zgadza"),
    ("zły wykres x(t) w odpowiedzi", "kin-3-4", '{ "wykres": { "os": "x", "ruch": { "v0": 0, "odcinki": [{ "t": 3, "a": 2 }, { "t": 3, "a": 0 }] } }, "ok": true }', '{ "wykres": { "os": "x", "ruch": { "v0": 0, "odcinki": [{ "t": 3, "a": 1 }, { "t": 3, "a": 0 }] } }, "ok": true }', "odwrotnie"),
    ("wykres zgodny tylko na początku", "kin-3-4", '{ "wykres": { "os": "x", "ruch": { "v0": 6, "odcinki": [{ "t": 6, "a": -2 }] } }, "ok": true }', '{ "wykres": { "os": "x", "ruch": { "v0": 6, "odcinki": [{ "t": 3, "a": -2 }, { "t": 3, "v": 0, "a": 1 }] } }, "ok": true }', "odwrotnie"),
]


def zepsuj(usterka):
    """Zwraca listę zgłoszeń dla kopii lekcji z podmienionym fragmentem."""
    _, lekcja, przed, po, _ = usterka
    tekst = (TRESC / f"{lekcja}.json").read_text()
    if tekst.count(przed) != 1:
        return ["TEST: tekst do zepsucia nie występuje dokładnie raz"]
    with tempfile.TemporaryDirectory() as kat:
        nowy = tekst.replace(przed, po)
        json.loads(nowy)
        (Path(kat) / f"{lekcja}.json").write_text(nowy)
        return [o for c in sprawdz_katalog(kat, 40)[0].values() for o in c]


class Kontrola(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        bez_zmian = ("", "kin-2-4", '"nr": "2.4"', '"nr": "2.40"', "")
        with ProcessPoolExecutor(6) as pula:
            *cls.wyniki, cls.dobra = pula.map(zepsuj, [*USTERKI, bez_zmian])

    def test_wykrywa_usterki(self):
        for (co, *_, oczekiwane), opisy in zip(USTERKI, self.wyniki):
            with self.subTest(co):
                self.assertTrue(any(oczekiwane in o for o in opisy), f"nie wykryto; zgłoszenia: {opisy[:3]}")

    def test_dobra_lekcja_przechodzi(self):
        self.assertEqual(self.dobra, [])


if __name__ == "__main__":
    unittest.main()
