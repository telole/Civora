#!/bin/sh
# Self-contained integration runner. Never point it at a shared or public DB.
set -eu
cd "$(dirname "$0")/.."
: "${TEST_DATABASE_URL:?Set TEST_DATABASE_URL to a fresh, disposable local database named civora_qa}"
[ "${CIVORA_QA_DISPOSABLE:-}" = 1 ] || { echo 'Only run against a fresh disposable database (CIVORA_QA_DISPOSABLE=1).' >&2; exit 2; }
export CIVORA_QA_DIR="${CIVORA_QA_DIR:-$PWD/../civora-fullstack-evidence}"
mkdir -p "$CIVORA_QA_DIR"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/bin"
export CIVORA_QA_BIN="$work/bin"
( cd backend && CGO_ENABLED=0 go build -trimpath -buildvcs=false -o "$CIVORA_QA_BIN/civora" ./cmd/civora && \
   CGO_ENABLED=0 go build -trimpath -buildvcs=false -o "$CIVORA_QA_BIN/civoractl" ./cmd/civoractl )
CGO_ENABLED=0 go build -trimpath -buildvcs=false -o "$CIVORA_QA_BIN/healthcheck" ops/probe.go
cd frontend
VITE_CIVORA_MODE=live npm run build:live -- --outDir "$work/public"
export CIVORA_QA_WEB="$work/public"
node tests/live.cjs
