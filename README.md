# Rozpęd

Aplikacja (PWA) do nauki fizyki do matury rozszerzonej w lekcjach po 5–10 minut. MVP obejmuje kinematykę: 3 tematy,
15 lekcji, 90 szablonów zadań z losowanymi liczbami. Pozostałe działy są widoczne jako zablokowane.

| Dokument | Zawartość |
|---|---|
| `WYMAGANIA.md` | 175 wymagań z podstawy programowej z przypisaniem do działów |

`node narzedzia/recenzja.mjs` tworzy `DO-RECENZJI.md`: teksty do sprawdzenia przez człowieka, **z odpowiedziami**. Pliku nie ma
w repozytorium.

## Aplikacja

**https://szacheusz.github.io/rozped/**

Na telefonie z Androidem otwórz adres w Chrome i wybierz z menu **Zainstaluj aplikację** albo **Dodaj do ekranu głównego**.
Po pierwszym uruchomieniu działa bez sieci. Postęp zostaje na urządzeniu, nic nie jest wysyłane.

Na telefonie wzory układa się na własnej klawiaturze aplikacji. Można w trakcie zadania przejść do kalkulatora: po powrocie
lekcja jest w tym samym miejscu, także gdy Android zamknie aplikację w tle.

## Uruchomienie na komputerze

```bash
./uruchom.sh          # http://127.0.0.1:8790, otwiera przeglądarkę
./uruchom.sh --siec   # podgląd na telefonie w tej samej sieci Wi-Fi
```

Postęp jest zapisany w przeglądarce (IndexedDB) i należy do adresu. Inny port albo inna przeglądarka to osobna, pusta
baza. Przeniesienie: **Postępy → Wyślij kopię** (na telefonie) albo **Zapisz kopię**, a na drugim urządzeniu **Wczytaj kopię**. Import dokłada brakujące wpisy
i niczego nie kasuje.

Podgląd przez Wi-Fi nie pozwala na instalację ani pracę bez sieci, bo Chrome wymaga do nich HTTPS. Do tego służy adres
powyżej. Strona i kopia lokalna mają osobne bazy postępu.

## Testy

Potrzebne są Node 22, Python 3 z `sympy` i Firefox. Nic nie trzeba instalować przez npm.

```bash
npm test               # testy rdzenia, kontrola zadań i sprawdzenie samej kontroli
npm run przegladarka   # cała aplikacja w Firefoksie: wszystkie lekcje, praca bez sieci, kopia, dotyk
npm run zadania -- --ile 1000   # sama kontrola zadań, więcej wersji na szablon
```

`ZRZUTY=katalog npm run przegladarka` zapisuje zrzuty ekranu.

## Po zmianie plików w `app/`

```bash
npm run zasoby
```

Polecenie odświeża listę plików do pracy offline i jej wersję. Bez tego zainstalowana aplikacja nie zauważy zmiany.
Zapomnienie wykryje `npm test`.

`node narzedzia/ikony.mjs` rysuje ikony, a `node narzedzia/ekrany.mjs` zrzuty do okna instalacji.

## Publikacja

```bash
narzedzia/publikuj.sh
```

Skrypt wymaga zatwierdzonych zmian, uruchamia testy i wysyła zawartość `app/` na gałąź `gh-pages`. Kod źródłowy jest na
gałęzi `zrodla`.

## Dodawanie i poprawianie zadań

Lekcja to plik `app/tresc/<dział>/<id>.json`. Zadanie jest szablonem: wspólne pola plus lista kroków.

| Pole | Znaczenie |
|---|---|
| `losuj` | wielkości losowane: lista `z` albo `od`, `do`, `krok`; `j` to jednostka |
| `oblicz` | wielkości liczone z innych, np. `{ "=": "v0^2/(2*a)", "j": "m" }` |
| `granice`, `warunki` | wersje spoza zakresu są losowane ponownie |
| `realizm` | zakres fizyczny sprawdzany przez Pythona, np. `auto.v` |
| `tresc`, `rozwiazanie` | tekst ze wzorami w `$…$` i wstawkami `{{…}}` |
| `rysunek` | `wykres`, `strobo`, `tor` albo `tabela` |
| `kroki` | kolejne odpowiedzi ucznia |
| `warianty` | różne wersje tego samego zadania; losowana jest jedna |

Wstawki: `{{s}}` liczba z jednostką, `{{s:n}}` sama liczba, `{{s:r}}` znak `=` lub `≈` z wynikiem. Pozostałe (`:m`, `:z`, `:rn`) opisuje
`app/js/rdzen/zapis.js`.

Rodzaje kroków: `dane`, `liczba`, `wyrazenie`, `wybor`, `linia`, `odcinek`, `wektory`, `rysuj`, `prosta`.

Pole `bledy` zawiera typowe pomyłki: wzór, który daje błędny wynik, rodzaj błędu i wskazówkę. Dzięki niemu aplikacja
rozpoznaje przyczynę, a nie tylko zły wynik.

Każde nowe zadanie potrzebuje niezależnego rozwiązania w `narzedzia/rozwiazania.py`, napisanego z definicji, a nie
przepisanego z klucza. Potem: `npm run zadania`, `node narzedzia/recenzja.mjs`, `npm run zasoby`.

## Biblioteki

math.js 15.3.0 (Apache 2.0), KaTeX 0.19.1 (MIT), czcionki Barlow (OFL). Leżą w `app/vendor/` razem z licencjami, więc
aplikacja nie łączy się z żadnym serwerem poza własnym.
