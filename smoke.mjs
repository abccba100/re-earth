import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {goal} from './game.js'

const browser = await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const page = await browser.newPage({viewport:{width:1280,height:780}})
const errors = []
// 개발 서버에서 파일이 바뀌어도 HMR 새로고침으로 검사가 끊기지 않게 vite 클라이언트를 최소 대체 (CSS 주입만 유지)
await page.route('**/@vite/client',r=>r.fulfill({contentType:'application/javascript',body:`const m=new Map(),noop=()=>{}
export const createHotContext=()=>new Proxy({data:{}},{get:(t,k)=>k in t?t[k]:noop})
export function updateStyle(id,css){let s=m.get(id);if(!s){s=document.createElement('style');document.head.append(s);m.set(id,s)}s.textContent=css}
export function removeStyle(id){m.get(id)?.remove();m.delete(id)}
export const injectQuery=u=>u`}))
page.on('pageerror',err=>{errors.push(err);console.error(err)})
page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text())})
page.setDefaultTimeout(15000)
const play = page.locator('#play'), pin=page.locator('#pin'), action=page.locator('#action')
const save = () => page.evaluate(() => {
  for(const raw of Object.values(localStorage)) {
    try {
      const s=JSON.parse(raw)
      if(s?.version===1 && Number.isInteger(s.step))return s
    } catch {}
  }
})
async function checkTask(step, growth=false) {
  const label=growth?"%":goal({step,done:step===11,power:!growth,planted:0},301)[1]
  await page.locator('#task').filter({hasText:label}).waitFor({timeout: growth?15000:30000})
  console.log('step',step,label)
}
async function holdMs() {
  const hold=Number(await action.getAttribute('data-hold'))
  return Number.isFinite(hold)&&hold>0?hold:0
}
async function pressAction(ms) {
  const box=await action.boundingBox()
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2)
  await page.mouse.down()
  await page.waitForTimeout(ms)
  await page.mouse.up()
}
async function activate() {
  const hold=await holdMs()
  if(hold)await pressAction(hold+350)
  else await action.click()
}
async function ensureAction() {
  if(await action.isVisible())return
  await pin.waitFor()
  await pin.click({force:true})
  await action.waitFor()
  console.log('action',await action.textContent())
}
async function interact() {
  await ensureAction()
  await activate()
}
try {
  await page.goto(process.env.GAME_URL || 'http://localhost:5173')
  await play.click()
  if(await page.locator('#boot').isVisible())await page.click('#boot')
  for(let step=0;step<7;step++){
    await checkTask(step)
    if(step===1){
      await ensureAction()
      const hold=await holdMs()
      if(hold){
        await pressAction(Math.floor(hold/3))
        await page.waitForTimeout(hold)
        await checkTask(1)
        assert.equal(await action.isVisible(),true)
        assert.equal((await save())?.step??1,1)
        console.log('early release cancelled')
      }
      // 회귀: 화분 앞에서 위의 재배등·아래 종자 은행을 봐도 화분 행동 버튼이 사라지지 않아야 한다
      const look=async(y0,y1)=>{await page.mouse.move(640,y0);await page.mouse.down();await page.mouse.move(640,y1,{steps:6});await page.mouse.up();await page.waitForTimeout(300)}
      await look(400,205);assert.equal(await action.isVisible(),true)
      await look(205,400);await look(220,350);assert.equal(await action.isVisible(),true)
      await look(350,220)
      console.log('aim on lamp/bench keeps action')
    }
    await interact()
    if(step===0){
      await page.keyboard.press('KeyI')
      await page.locator('#box').waitFor({state:'visible'})
      await page.locator('#box #slots').waitFor({state:'visible'})
      await page.keyboard.press('Escape')
      await page.locator('#box').waitFor({state:'hidden'})
      console.log('inventory ok')
    }
    if(step===6){
      await page.locator('#board button').nth(3).click()
      assert.equal(await page.locator('#buttons button').first().isDisabled(),true)
      await page.locator('#board button').nth(2).click()
      await page.locator('#buttons button').first().click()
    }
  }
  await checkTask(7,true)
  await page.reload()
  console.log('restored',await save())
  assert.equal((await save())?.step,7)
  await play.click()
  if(await page.locator('#boot').isVisible())await page.click('#boot')
  await checkTask(7,true)
  // 곁에서 기다리기(타임랩스): 길게 눌러 앉으면 화면 위 기록이 뜨고, 익으면 스스로 일어난다
  await interact()
  await page.locator('#tl.on').waitFor({timeout:5000})
  console.log('timelapse on')
  await page.locator('#task').filter({hasText:'수확'}).waitFor({timeout:60000})
  await page.locator('#tl:not(.on)').waitFor({state:'attached',timeout:15000})
  await page.waitForFunction(()=>!document.body.classList.contains('tl-on'))
  await page.waitForTimeout(2600) // 일어나는 카메라 연출이 끝날 때까지
  console.log('timelapse off')
  for(let step=7;step<11;step++){
    await checkTask(step)
    await interact()
    if(step===7){
      // 첫 수확 뒤 한이솔의 기록이 문서로 펼쳐진다
      await page.locator('#box[open]').waitFor()
      assert.match(await page.locator('#heading').textContent(),/마지막 근무일/)
      await page.locator('#buttons button').first().click()
      await page.locator('#box').waitFor({state:'hidden'})
    }
  }
  await page.locator('#box[open]').waitFor()
  console.log('end', await page.locator('#heading').textContent())
  await page.reload()
  await play.waitFor()
  const final=await save()
  console.log('final save',final)
  assert.equal(final?.step,11)
  assert.equal(final?.done,true)
  assert.equal(errors.length,0)
  console.log('PASS')
} catch(e) {
  console.error('save',await save(),'UI',await page.locator('body').innerText())
  throw e
} finally {
  await browser.close()
}
