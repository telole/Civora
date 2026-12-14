#!/bin/sh
# Run from this release's checkout. Only the db service is used; it is identical
# in the local and TLS configurations. No custom command or DSN arguments.
set -eu
cd "$(dirname "$0")/.."
umask 077
mkdir -p ops/backups
stamp=$(date -u +%Y%m%dT%H%M%SZ)
dest="ops/backups/civora-$stamp.dump"
[ ! -e "$dest" ] || { echo "Backup $dest sudah ada." >&2; exit 1; }
tmp="$(mktemp ops/backups/.staging-XXXXXXXX)"
trap 'rm -f "$tmp"' EXIT
docker compose exec -T db pg_dump -U postgres -d civora --format=custom --no-owner --no-acl \
    --exclude-table-data=public.civora_sessions --exclude-table-data=public.civora_rate_limits > "$tmp"
docker compose exec -T db pg_restore --list <"$tmp" >/dev/null
mv "$tmp" "$dest"
sha256sum "$dest" > "$dest.sha256"
printf '%s\n' "$dest"
