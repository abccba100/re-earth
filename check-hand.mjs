import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1280,height:760}})
p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))})
await p.goto('http://localhost:5173')
p.setDefaultTimeout(14000)
async function snap(n){await p.waitForTimeout(550);await p.screenshot({path:'/tmp/ree'+n+'.jpg',quality:90})}
await p.click('#play');await p.click('#boot');
await p.click('#pin');await p.waitForSelector('#action');
await p.keyboard.press('e')
await p.waitForSelector('#pin')
await p.click('#pin')
await p.waitForSelector('#action')
await p.keyboard.down('e');await p.waitForTimeout(1000);await p.keyboard.up('e')
await p.waitForFunction(()=>document.querySelector('#task').textContent.includes('씨앗 심기'))
await p.mouse.click(640,380)
await p.waitForSelector('#action')
await p.keyboard.down('e');await p.waitForTimeout(330)
await p.screenshot({path:'/tmp/ree6.jpg'})
await p.waitForTimeout(500);await p.keyboard.up('e')
console.log(await p.locator('#task').textContent());await b.close()
