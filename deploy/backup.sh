#!/usr/bin/env bash
# Backup diário das inscrições (cron em /etc/cron.d/camarote-savaris, 04:15).
# Guarda 14 dias em /opt/camarote-savaris/backups.
set -euo pipefail
DIR=/opt/camarote-savaris
cd "$DIR"
tar -czf "backups/storage-$(date +%Y%m%d-%H%M).tar.gz" storage
find backups -name 'storage-*.tar.gz' -mtime +14 -delete
echo "$(date -Is) ok"
