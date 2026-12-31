#!/bin/sh
# DB 를 파일 하나로 내보낸다. 쓰는 법은 docs/guides/deploy.md
#   infra/backup.sh <폴더>
set -eu
umask 077

[ -n "${1:-}" ] || { echo "사용법: infra/backup.sh <폴더>" >&2; exit 2; }
mkdir -p "$1"
file=$(cd "$1" && pwd)/subway-$(date +%Y%m%d-%H%M%S).dump
cd "$(dirname "$0")/.."

# 채팅은 하루만 두기로 했고 로그인은 다시 하면 되므로 내용은 빼고 테이블만 담는다
if ! docker compose exec -T db pg_dump -U subway -Fc \
  --exclude-table-data=chat_message --exclude-table-data='spring_session*' subway > "$file.part"; then
  rm -f "$file.part"
  echo "백업하지 못함" >&2
  exit 1
fi
mv "$file.part" "$file"
echo "$file"
