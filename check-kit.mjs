import {chromium} from 'playwright'
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
const p=await b.newPage({viewport:{width:1280,height:760}})
p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,160))})
await p.goto('http://localhost:5173')
p.setDefaultTimeout(6000)
async function snap(n){await p.waitForTimeout(550);await p.screenshot({path:'/tmp/ree'+n+'.jpg',quality:90})}
await snap(0);await p.click('#play');await p.click('#boot');await snap(1)
await p.click('#pin');await p.waitForSelector('#action');await snap(2)
await p.click('#action');await p.waitForTimeout(250);await p.keyboard.press('i');await snap(5);await b.close()
