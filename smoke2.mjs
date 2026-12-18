// 2장 「작은 온실」 스모크: 1장 완료 저장을 넣고 [다음 장] → 물길 핵심 단계 → 폭풍(새로고침 뒤 남은 시간 유지) → 끝 장면.
// 실행: GAME_URL=http://127.0.0.1:5173 node smoke2.mjs
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const URL=process.env.GAME_URL||'http://localhost:5173'
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:1280,height:780}})
const errors=[]
await page.route('**/@vite/client',r=>r.fulfill({contentType:'application/javascript',body:`const m=new Map(),noop=()=>{}
export const createHotContext=()=>new Proxy({data:{}},{get:(t,k)=>k in t?t[k]:noop})
export function updateStyle(id,css){let s=m.get(id);if(!s){s=document.createElement('style');document.head.append(s);m.set(id,s)}s.textContent=css}
export function removeStyle(id){m.get(id)?.remove();m.delete(id)}
export const injectQuery=u=>u`}))
page.on('pageerror',err=>{errors.push(err);console.error(err)})
page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text())}})
page.setDefaultTimeout(20000)
const action=page.locator('#action'),pin=page.locator('#pin')
const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('re-earth.01')))
const DONE1={version:1,step:11,elapsed:420,seeds:true,soil:true,seed:true,can:true,water:true,fuse:true,power:true,planted:10,harvest:true,left:true,right:true,done:true}
async function inject(s){await page.goto(URL);await page.evaluate(s=>localStorage.setItem('re-earth.01',JSON.stringify(s)),s);await page.goto(URL);await page.locator('#play:not([disabled])').click();await page.waitForTimeout(800)}
async function reach(){
 for(let i=0;i<8&&!await action.isVisible();i++){if(await pin.isVisible())await pin.click({force:true});await page.waitForTimeout(1200)}
 await action.waitFor()
}
async function act(){
 await page.waitForTimeout(300) // 행동 뒤 다음 목표로 버튼이 바뀌는 프레임을 기다린다
 await reach()
 const hold=Number(await action.getAttribute('data-hold'))||0
 await page.keyboard.down('KeyE');await page.waitForTimeout(hold?hold+300:60);await page.keyboard.up('KeyE');await page.waitForTimeout(350)
 // 정비 일지·냉동고 메모 문서 창이 뜨면 닫는다
 await page.waitForTimeout(700)
 if(await page.locator('#box[open]').isVisible()&&/J-0/.test(await page.locator('#tag').textContent()))await page.locator('#buttons button').first().click()
}
const step=async()=>(await save()).c2.step
async function expectStep(n,label){assert.equal(await step(),n,label);console.log('c2 step',n,label)}
try{
 // 1장 완료 → [다음 장]
 await inject(DONE1)
 await act()
 await page.locator('#box[open]').waitFor()
 await page.getByRole('button',{name:/다음 장/}).click()
 await page.locator('#task').filter({hasText:'정비 일지'}).waitFor()
 assert.equal((await save()).chapter,2)
 await act();await expectStep(1,'log')
 await act();await expectStep(2,'tank')
 // 밸브: D로 천천히 약 3.7바퀴 → 압력 안정
 await reach();await page.keyboard.press('KeyE');await page.waitForTimeout(800)
 await page.keyboard.down('KeyD');await page.waitForTimeout(4600);await page.keyboard.up('KeyD')
 await page.locator('.vg.ok').waitFor({timeout:15000});await page.waitForTimeout(2200)
 await expectStep(3,'valve')
 // 양액: A 하나는 미달(완료 잠김) → A,B,B,산×3로 맞춤
 await act();await page.locator('#box[open] .nb').waitFor()
 await page.locator('.nb-btl[data-k=a]').click()
 assert.equal(await page.locator('#buttons button').first().isDisabled(),true)
 for(const k of ['a','b','b','acid','acid','acid'])await page.locator(`.nb-btl[data-k=${k}]`).click()
 await page.locator('#buttons button').first().click()
 await expectStep(4,'nutrient')
 for(let n=5;n<=8;n++){await act();await expectStep(n,'step')}
 // 관찰 → 폭풍 경보
 await act();await page.locator('#tl.on').waitFor({timeout:5000})
 await page.locator('.st.on').waitFor({timeout:60000})
 const left=(await save()).c2.stormLeft
 await page.reload();await page.locator('#play:not([disabled])').click();await page.waitForTimeout(800)
 const left2=(await save()).c2.stormLeft
 assert.ok(left2<=left&&left-left2<5,'폭풍 남은 시간 유지 '+left+' → '+left2)
 await page.locator('.st.on').waitFor()
 for(let n=9;n<=11;n++){await act();await expectStep(n,'vent')}
 assert.equal((await save()).c2.storm,'over')
 // 끝 장면: C-4까지 연 저장을 넣고 통신 콘솔 → 완료
 const s=await save(),E=s.elapsed+400
 await inject({...s,elapsed:E,c2:{...s.c2,step:13,pods:true,zelkova:true,waterAt:Math.min(s.c2.waterAt,E)}})
 assert.equal((await save()).c2.step,13,'2장 저장 복원')
 await act();await page.locator('#box[open]').waitFor()
 await page.locator('#buttons button').first().click()
 await page.locator('#box[open]').waitFor({timeout:8000})
 assert.match(await page.locator('#heading').textContent(),/작은 온실/)
 // 데모 끝 화면: 감사 문구·플레이 시간·의견 버튼
 await page.getByRole('button',{name:'데모 마치기'}).click()
 await page.locator('#demoEnd:not([hidden])').waitFor()
 assert.match(await page.locator('#demoEnd h2').textContent(),/감사합니다/)
 assert.match(await page.locator('#deTime').textContent(),/초/)
 // 실제 GitHub에 접속하지 않게 가로채고 연 주소만 확인
 let opened=''
 await page.context().route('https://github.com/**',r=>{opened=r.request().url();r.fulfill({contentType:'text/plain',body:'ok'})})
 const [tab]=await Promise.all([page.context().waitForEvent('page'),page.locator('#deFeedback').click()])
 await tab.waitForLoadState().catch(()=>{})
 assert.match(opened,/github\.com\/abccba100\/re-earth\/issues\/new\?title=%5B/)
 assert.match(decodeURIComponent(opened),/플레이 시간: .*초[\s\S]*도달한 장: 2장/)
 await tab.close()
 await page.locator('#deTitle').click()
 await page.locator('#title:not([hidden])').waitFor()
 await page.reload();await page.locator('#play:not([disabled])').waitFor()
 const fin=await save()
 assert.equal(fin.chapter,2);assert.equal(fin.c2.done,true);assert.equal(fin.c2.step,14)
 assert.equal(errors.length,0)
 console.log('PASS')
}catch(e){console.error('save',JSON.stringify(await save()),'\nUI',await page.locator('#hud').innerText());throw e}
finally{await browser.close()}
