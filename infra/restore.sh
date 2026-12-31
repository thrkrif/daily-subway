#!/bin/sh
# 백업에서 DB 를 되살린다. 지금 DB 의 내용은 사라진다. 쓰는 법은 docs/guides/deploy.md
#   infra/restore.sh <백업 파일>
set -eu

[ -f "${1:-}" ] || { echo "사용법: infra/restore.sh <백업 파일>" >&2; exit 2; }
file=$(cd "$(dirname "$1")" && pwd)/$(basename "$1")
cd "$(dirname "$0")/.."

docker compose stop api
# 중간에 실패하면 아무것도 바꾸지 않는다
docker compose exec -T db pg_restore -U subway -d subway --clean --if-exists --single-transaction < "$file" || failed=1
docker compose up -d --wait api
[ -z "${failed:-}" ] || { echo "되살리지 못함. DB 는 그대로다" >&2; exit 1; }
