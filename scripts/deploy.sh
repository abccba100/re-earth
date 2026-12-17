#!/bin/zsh
# 확인을 마친 커밋(HEAD)만 깨끗하게 복사해서 Vercel 운영 환경에 배포한다.
# 작업 중인(커밋 안 된) 파일은 절대 올라가지 않는다.
set -e
cd "$(dirname "$0")/.."
D=$(mktemp -d)
git archive HEAD | tar -x -C "$D"
ln -s "$PWD/node_modules" "$D/node_modules"
# 작업 폴더가 아니라 배포할 커밋 자체로 테스트한다
(cd "$D" && npm test --silent >/dev/null) || { echo "테스트 실패: 배포 중단"; rm -rf "$D"; exit 1; }
rm "$D/node_modules"
git push -q
cp -r .vercel "$D/"
(cd "$D" && npx -y vercel@latest deploy --prod --yes >/dev/null)
rm -rf "$D"
code=$(curl -s -o /dev/null -w '%{http_code}' https://re-earth-one.vercel.app/)
echo "배포 완료: $(git log -1 --format='%h %s') → https://re-earth-one.vercel.app ($code)"
