// 소리 모듈은 아직 아무도 불러오지 않는 것도 있어서 빌드로는 문법 오류가 안 잡힌다.
// node --check로 각 파일을 읽기만 해서(실행 없이) 문법 오류를 잡는다.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {dirname,join} from 'node:path'

const root=join(dirname(fileURLToPath(import.meta.url)),'..')
const FILES=['audio.js','lampaudio.js','c2audio.js','c3audio.js','timelapse.js','sound/engine.js','sound-lab.js']

for(const f of FILES)test('문법 확인: '+f,()=>{
 assert.doesNotThrow(()=>execFileSync(process.execPath,['--check',join(root,f)],{stdio:'pipe'}),f+' 문법 오류')
})
