#!/bin/bash
# 녹음 조각 만들기: scripts/sfx-manifest.json 의 조각마다 원본 미리듣기(mp3)를 잘라 public/sfx/<이름>.ogg 로 만든다.
# 사용: scripts/sfx-process.sh <원본 mp3 폴더> [출력 폴더]    (원본은 fs_<아이디>.mp3, 폴더는 인자로만 받는다)
# 처리: 자르기 → 모노 48 kHz → (음높이) → 9 kHz 위 −4 dB 고음 깎기 → 앞 5 ms·뒤 30 ms(기본) 페이드
#       → 정규화(1.5초 미만 짧은 소리는 최고점 −3 dBFS, 그 외 −16 LUFS) → Ogg Opus 96 kbps
# 필요한 것: ffmpeg(libopus), node(매니페스트 읽기용)
set -euo pipefail
SRC="${1:?원본 mp3 폴더를 인자로 주세요}"
HERE="$(cd "$(dirname "$0")" && pwd)"
OUT="${2:-$HERE/../public/sfx}"
MANIFEST="$HERE/sfx-manifest.json"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT"

# 매니페스트 → 탭으로 나눈 줄: 이름 원본 시작 길이 음높이 이득dB 페이드아웃ms 이어붙임초 반복 정규화
LINES="$(node -e '
const m=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"))
for(const s of m.slices)console.log([s.out,s.src,s.start,s.dur,s.pitchSemitones??0,s.gainDb??0,s.fadeOutMs??30,s.loopCrossfade??0,s.loop?1:0,s.norm??(s.dur<1.5?"peak":"lufs")].join("\t"))
' "$HERE/sfx-manifest.json")"

while IFS=$'\t' read -r name id start dur pitch gain fadems xf loop norm; do
  in="$SRC/fs_$id.mp3"
  [ -f "$in" ] || { echo "원본 없음: $in" >&2; exit 1; }
  # 1) 자르기 + 모노 + 음높이 + 고음 깎기 (이어붙임이 있으면 앞뒤를 겹쳐 반복해도 끊김이 없게)
  ratio="$(awk -v p="$pitch" 'BEGIN{printf "%.6f", 2^(p/12)}')"
  pre="aresample=48000,asetrate=$(awk -v r="$ratio" 'BEGIN{printf "%d", 48000*r}'),aresample=48000,highshelf=f=9000:g=-4,volume=${gain}dB"
  if [ "$xf" != "0" ]; then
    len="$(awk -v d="$dur" -v x="$xf" -v r="$ratio" 'BEGIN{printf "%.4f", (d+x)*r}')"
    ffmpeg -v error -y -ss "$start" -t "$len" -i "$in" -ac 1 -filter_complex \
      "[0:a]${pre},asplit[a][b];[a]atrim=start=${xf},asetpts=PTS-STARTPTS[x];[b]atrim=end=${xf},asetpts=PTS-STARTPTS[y];[x][y]acrossfade=d=${xf}:c1=tri:c2=tri" \
      "$TMP/s1.wav"
  else
    ffmpeg -v error -y -ss "$start" -t "$(awk -v d="$dur" -v r="$ratio" 'BEGIN{printf "%.4f", d*r}')" -i "$in" -ac 1 -af "$pre" "$TMP/s1.wav"
  fi
  # 2) 페이드(반복용은 생략)
  if [ "$loop" = "1" ] || [ "$xf" != "0" ]; then
    cp "$TMP/s1.wav" "$TMP/s2.wav"
  else
    real="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$TMP/s1.wav")"
    fo="$(awk -v ms="$fadems" -v r="$real" 'BEGIN{f=ms/1000; if(f>r/2)f=r/2; printf "%.4f", f}')"
    st="$(awk -v r="$real" -v f="$fo" 'BEGIN{printf "%.4f", r-f}')"
    ffmpeg -v error -y -i "$TMP/s1.wav" -af "afade=t=in:d=0.005,afade=t=out:st=$st:d=$fo" "$TMP/s2.wav"
  fi
  # 3) 정규화 + 인코딩
  if [ "$norm" = "peak" ]; then
    mx="$(ffmpeg -hide_banner -i "$TMP/s2.wav" -af volumedetect -f null - 2>&1 | sed -En 's/.*max_volume: (-?[0-9.]+) dB.*/\1/p')"
    adj="$(awk -v m="$mx" 'BEGIN{printf "%.2f", -3-m}')"
    ffmpeg -v error -y -i "$TMP/s2.wav" -af "volume=${adj}dB" -ar 48000 -ac 1 -c:a libopus -b:a 96k "$OUT/$name.ogg"
    echo "$name  peak 보정 ${adj} dB"
  else
    j="$(ffmpeg -hide_banner -i "$TMP/s2.wav" -af loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json -f null - 2>&1)"
    g(){ printf '%s' "$j" | sed -En "s/.*\"$1\" *: *\"(-?[0-9.a-z]+)\".*/\1/p"; }
    ffmpeg -v error -y -i "$TMP/s2.wav" -af "loudnorm=I=-16:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" -ar 48000 -ac 1 -c:a libopus -b:a 96k "$OUT/$name.ogg"
    echo "$name  -16 LUFS (측정 $(g input_i))"
  fi
done <<< "$LINES"
du -sh "$OUT"
