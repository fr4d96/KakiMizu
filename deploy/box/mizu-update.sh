#!/bin/bash
# Install the KakiMizu build staged by deploy/deploy.sh on the Mac (KakiHub panel → Install).
# Installed on KakiHub-Server as /usr/local/sbin/mizu-update.sh, run by mizu-update.service.
# Nothing is downloaded or compiled: the image kakimizu:<tag> is already on the box.
# Output lines the panel reads: "published <short> <subject>" or "failed: <reason>".
set -uo pipefail
M=/opt/mizu
[ -f /etc/kakihub/hold/mizu ] && { echo "failed: on hold: $(head -c 200 /etc/kakihub/hold/mizu)"; exit 1; }
IFS=$'\t' read -r NEW SHORT SUBJ _ < $M/staged 2>/dev/null || { echo "failed: nothing staged"; exit 1; }
[[ $NEW =~ ^[0-9]{8}-[0-9]{6}$ ]] || { echo "failed: bad staged tag"; exit 1; }
PREV=$(sed -n 's/^MIZU_TAG=//p' $M/.env 2>/dev/null)
[ "$NEW" = "$PREV" ] && exit 0   # already live: no output = "Already up to date."
docker image inspect "kakimizu:$NEW" >/dev/null 2>&1 || { echo "failed: image kakimizu:$NEW is missing, run deploy.sh again"; exit 1; }

cd $M
echo "MIZU_TAG=$NEW" > .env
docker compose --ansi never up -d >/dev/null 2>&1
for _ in $(seq 1 20); do
  if curl -fs -o /dev/null --max-time 2 http://127.0.0.1:3300/api/health; then
    # keep the 3 newest images for rollback
    docker images kakimizu --format '{{.Tag}}' | sort -r | tail -n +4 | xargs -r -I{} docker rmi -f "kakimizu:{}" >/dev/null 2>&1
    echo "published $SHORT $SUBJ"; exit 0
  fi
  sleep 1
done
echo "MIZU_TAG=$PREV" > .env
[ -n "$PREV" ] && docker compose --ansi never up -d >/dev/null 2>&1
echo "failed: $SHORT didn't answer, back on the previous version"
exit 1
