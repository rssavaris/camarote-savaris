#!/usr/bin/env bash
# Publica o site na VPS: manda o último commit, builda a imagem lá e troca o contêiner.
# Uso (Git Bash, na pasta do projeto):  bash deploy/deploy.sh
# O site antigo continua no ar durante o build; a troca leva poucos segundos.
set -euo pipefail

HOST="${HOST:-nucleo-vps}"
DIR=/opt/camarote-savaris

cd "$(git rev-parse --show-toplevel)"
if [ -n "$(git status --porcelain)" ]; then
  echo "Aviso: há mudanças sem commit. Só o último commit vai para o servidor." >&2
fi
echo "Publicando $(git log --oneline -1)"

git archive --format=tar HEAD | ssh "$HOST" "rm -rf $DIR/app.novo && mkdir -p $DIR/app.novo $DIR/storage $DIR/backups && tar -x -C $DIR/app.novo"
scp -q deploy/docker-compose.yml "$HOST:$DIR/docker-compose.yml"
scp -q deploy/backup.sh "$HOST:$DIR/backup.sh"

ssh "$HOST" bash -s <<EOF
set -euo pipefail
cd $DIR
test -f .env || { echo "Falta $DIR/.env no servidor"; exit 1; }
chown -R 1000:1000 storage
chmod +x backup.sh
echo "15 4 * * * root $DIR/backup.sh >> $DIR/backups/backup.log 2>&1" > /etc/cron.d/camarote-savaris
rm -rf app.velho
if [ -d app ]; then mv app app.velho; fi
mv app.novo app
docker compose build --pull
docker compose up -d
for i in \$(seq 1 45); do
  s=\$(docker inspect -f '{{.State.Health.Status}}' camarote-savaris 2>/dev/null || echo ?)
  if [ "\$s" = healthy ]; then echo "Site no ar (healthy)."; docker image prune -f >/dev/null; exit 0; fi
  sleep 2
done
echo "O contêiner não ficou saudável. Últimos logs:"; docker logs --tail 40 camarote-savaris; exit 1
EOF
