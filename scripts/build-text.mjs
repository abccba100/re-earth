// docs/story/s-demo-text.md → sim/text-data.js (글 id → 한글 문장, {자리} 그대로).
// 실행: npm run text. 테스트는 buildText()로 만든 결과와 커밋된 파일이 같은지 본다.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const MD_PATH = join(ROOT, 'docs/story/s-demo-text.md');
export const OUT_PATH = join(ROOT, 'sim/text-data.js');

// 글 id 모양: 점이 하나 이상 있는 소문자 시작 이름
const ID = /^[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)+$/;

// 글 끝의 설명 주석 *(...)*, 감싼 역따옴표, 앞머리 SYS를 걷어 낸다
function clean(raw) {
  let s = raw.trim();
  s = s.replace(/\s*\*\([^)]*\)\*\s*$/, '');
  s = s.replace(/^SYS\s+/, '');
  s = s.replace(/`/g, '');
  return s.trim();
}

// 표 한 줄을 칸으로 나눈다(앞뒤 | 제외)
function cells(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

export function buildText(md) {
  const out = {};
  const dup = [];
  const put = (id, text) => {
    if (!ID.test(id) || !text) return;
    if (Object.hasOwn(out, id)) {
      if (out[id] !== text) dup.push(id);
      return; // 먼저 나온 글이 이긴다
    }
    out[id] = text;
  };

  const lines = md.split('\n');
  let listPrefix = null; // `pick.col.1~5` 같은 번호 목록 머리
  let growPrefix = null; // `grow.tomato.*` 자람 단계 목록 머리
  let tapeIds = null; // `ev.c4.tape.1~3` 아래 줄
  let pendingRec = null; // 기록 원문을 기다리는 id
  let inCode = false;
  let code = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // 코드 블록: 기록 원문이 기다리고 있으면 통째로 담는다
    if (line.trim().startsWith('```')) {
      if (!inCode) { inCode = true; code = []; continue; }
      inCode = false;
      if (pendingRec) { put(pendingRec, code.join('\n').replace(/^REC\n/, '').trim()); pendingRec = null; }
      continue;
    }
    if (inCode) { code.push(line); continue; }
    if (/^#{1,3}\s/.test(line)) { listPrefix = null; growPrefix = null; tapeIds = null; }

    // 기록 머리: `rec.collapsed.1` — **J-05 · 제목**
    let m = line.match(/^`(rec\.[A-Za-z0-9.]+)`\s*—\s*\*\*(.+?)\*\*/);
    if (m) { pendingRec = m[1]; put(m[1] + '.title', m[2].trim()); continue; }

    // 기록 목록 표(11절): | `j01` | 제목 | 얻는 곳 |
    m = line.match(/^\|\s*`(j\d\d|caplog|order|airlock)`\s*\|\s*([^|]+)\|/);
    if (m) { put('rec.title.' + m[1], clean(m[2])); continue; }

    // 표 줄: 첫 칸의 첫 `id`, 글은 마지막 칸
    if (line.trim().startsWith('|')) {
      const c = cells(line);
      const idm = c[0].match(/`([^`]+)`/);
      if (idm && ID.test(idm[1]) && c.length >= 2) {
        const id = idm[1];
        put(id, clean(c[c.length - 1]));
        // 개조 표는 가운데 칸이 SYS 보상 문구
        if (/^up\./.test(id) && c.length === 3 && c[1] !== '—') put(id + '.sys', clean(c[1]));
      }
      continue;
    }

    // 번호 목록 머리: **부품 줍기** (`pick.col.1~5`, ...)
    m = line.match(/`([a-z][\w.]*)\.1~\d+`/);
    if (m && !/^\d+\./.test(line.trim())) { listPrefix = m[1]; continue; }
    m = line.match(/`(grow\.[a-z]+)\.\*`/);
    if (m) { growPrefix = m[1]; continue; }

    // C-4 녹음 줄: 4. `ev.c4.tape.1~3` 아래 - (녹음) "..."
    m = line.match(/^\d+\.\s*`(ev\.c4\.tape)\.1~(\d+)`/);
    if (m) { tapeIds = { prefix: m[1], n: 0 }; continue; }
    if (tapeIds && /^\s+-\s*\(녹음\)/.test(line)) {
      tapeIds.n += 1;
      put(`${tapeIds.prefix}.${tapeIds.n}`, line.replace(/^\s+-\s*\(녹음\)\s*/, '').replace(/^"|"$/g, '').trim());
      continue;
    }

    // 번호 목록 줄
    m = line.match(/^(\d+)\.\s+(.+)$/);
    if (m) {
      // 줄 안에 `id`: 글 이 있으면 그것을 쓴다(8.1 C-4 흐름)
      const inl = m[2].match(/`([a-z][\w.]*)`(?:\s*\([^)]*\))?:\s*(.+)$/);
      if (inl && ID.test(inl[1])) { put(inl[1], clean(inl[2])); continue; }
      if (listPrefix) put(`${listPrefix}.${m[1]}`, clean(m[2]));
      continue;
    }

    // 자람 단계: - `.35` 본잎: 글 / - `1` 익음: 글
    if (growPrefix) {
      m = line.match(/^-\s*`(\.?[\d.]+)`\s*[^:]*:\s*(.+)$/);
      if (m) {
        // .35 → grow.tomato.35, 1(다 자람) → grow.tomato.done
        const key = growPrefix + '.' + (m[1] === '1' ? 'done' : m[1].replace(/^\./, ''));
        let text = m[2];
        if (/^→/.test(text.trim())) continue; // 다른 사건으로 넘기는 줄
        // 첫 포기는 다른 id, "그 뒤로는 "…"" 부분만
        const later = text.match(/그 뒤로는\s*"([^"]+)"/);
        if (later) text = later[1];
        // [L2] / `.l1`: 대체 줄
        const l2 = text.match(/^(.+?)\s*`\[L2\]`\s*\/\s*`\.l1`:\s*(.+)$/);
        if (l2) { put(key, clean(l2[1])); put(key + '.l1', clean(l2[2])); continue; }
        put(key, clean(text));
        continue;
      }
    }

    // 줄 머리 정의: `id`: 글  /  `id` *(설명)*: 글  /  - `id`: `글`
    m = line.match(/^\s*(?:-\s*)?`([a-z][\w.]*)`(?:\s*\*\([^)]*\)\*)?:\s*(.+)$/);
    if (m && ID.test(m[1])) { put(m[1], clean(m[2])); continue; }
  }
  return { text: out, dup };
}

// 모듈 글자로 옮긴다(문서 순서 유지)
export function render(text) {
  const body = Object.entries(text)
    .map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`)
    .join('\n');
  return `// 자동 생성: scripts/build-text.mjs (npm run text). 직접 고치지 말고 docs/story/s-demo-text.md를 고친다.\nexport const TEXT = {\n${body}\n};\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { text, dup } = buildText(readFileSync(MD_PATH, 'utf8'));
  writeFileSync(OUT_PATH, render(text));
  console.log(`글 ${Object.keys(text).length}개 → ${OUT_PATH}`);
  if (dup.length) console.log('같은 id에 다른 글(먼저 것 사용):', dup.join(', '));
}
