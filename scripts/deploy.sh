#!/bin/zsh
# 확인을 마친 커밋(HEAD)을 테스트한 뒤 GitHub에 올린다.
# Vercel이 GitHub과 연결돼 있어서, 올리면 자동으로 운영 배포된다.
# 작업 중인(커밋 안 된) 파일은 올라가지 않는다.
set -e
cd "$(dirname "$0")/.."
D=$(mktemp -d)
git archive HEAD | tar -x -C "$D"
ln -s "$PWD/node_modules" "$D/node_modules"
# 작업 폴더가 아니라 올릴 커밋 자체로 테스트한다
(cd "$D" && npm test --silent >/dev/null) || { echo "테스트 실패: 올리지 않음"; rm -rf "$D"; exit 1; }
rm -rf "$D"
git push -q
echo "올림: $(git log -1 --format='%h %s') → Vercel 자동 배포 시작 (https://re-earth-one.vercel.app)"
