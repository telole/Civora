#!/bin/sh
# A rehearsal only: never drop, replace, or write to the running application DB.
# A failed restore leaves its new, isolated DB in place for inspection.
set -eu
cd "$(dirname "$0")/.."
[ "$#" -eq 1 ] && [ -f "$1" ] && [ -f "$1.sha256" ] || { echo 'Gunakan: sh ops/restore-check.sh ops/backups/civora-UTC.dump' >&2; exit 2; }
case "$1" in ops/backups/civora-*.dump) ;; *) echo 'Gunakan path relatif dari ops/backups/' >&2; exit 2;; esac
actual=$(sha256sum "$1" | cut -d ' ' -f 1)
expected=$(head -n1 "$1.sha256" | cut -d ' ' -f 1)
[ "$actual" = "$expected" ] || { echo 'Checksum cadangan berbeda.' >&2; exit 1; }
target="civora_restore_$(date -u +%Y%m%d_%H%M%S)"
printf 'Basis data verifikasi: %s\n' "$target"
docker compose exec -T db createdb -U postgres -O civora_app -T template0 "$target"
docker compose exec -T db pg_restore --exit-on-error --single-transaction --no-owner --no-acl \
  -U postgres --role=civora_app -d "$target" < "$1"
docker compose exec -T db psql -X -U postgres -d "$target" -v ON_ERROR_STOP=1 -c \
  'SELECT (SELECT count(*) FROM civora_users) AS akun,
          (SELECT count(*) FROM civora_records) AS records,
          (SELECT count(*) FROM civora_notifications) AS notifikasi,
          (SELECT count(*) FROM civora_sessions) AS sesi_harus_nol;'
echo 'Selesai. Basis data aktif tidak diubah. Lihat docs/deployment.md untuk cutover.'
