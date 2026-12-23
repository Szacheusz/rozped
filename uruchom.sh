#!/usr/bin/env bash
# Uruchamia Rozpęd na tym komputerze: serwer HTTP na 127.0.0.1 i przeglądarka.
# Postęp jest w przeglądarce (IndexedDB), nie w tym katalogu. Inny port to dla
# przeglądarki inny adres, czyli osobna, pusta baza. Dlatego port jest stały.
#
# Użycie: ./uruchom.sh            port 8790, otwiera przeglądarkę
#         ./uruchom.sh 9000       inny port
#         ./uruchom.sh --siec     podgląd na telefonie w tej samej sieci Wi-Fi (bez instalacji i offline)
set -euo pipefail
cd "$(dirname "$0")/app"

PORT=8790
BIND=127.0.0.1
for arg in "$@"; do
  case "$arg" in
    --siec) BIND=0.0.0.0 ;;
    [0-9]*) PORT="$arg" ;;
    *) echo "Nieznana opcja: $arg" >&2; exit 2 ;;
  esac
done

URL="http://127.0.0.1:${PORT}/"
echo "Rozpęd: ${URL}   (zatrzymanie: Ctrl+C)"
if [ "$BIND" = "0.0.0.0" ]; then
  echo "Na telefonie: http://$(hostname -I | awk '{print $1}'):${PORT}/"
fi
( sleep 1; xdg-open "$URL" >/dev/null 2>&1 || true ) &
exec python3 -m http.server "$PORT" --bind "$BIND"
