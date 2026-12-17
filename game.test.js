import {test} from 'node:test'
import assert from 'node:assert/strict'
import {start,act,goal,growth,restore} from './game.js'
test('no shortcuts, growth, save, harvest, unlocking',()=>{
 let s=start()
 act(s,'door',1)
 assert.deepEqual(s,start())
 for(const key of ['pod','pot','pot','tap','pot','desk','panel']){
 assert.equal(goal(s,0)[0],key)
 act(s,key,10)
 }
 assert.equal(growth(s,10),0)
 assert.equal(growth(s,310),1)
 s.elapsed=10
 s=restore(JSON.stringify(s))
 assert.equal(s.power,true)
 act(s,'pot',12)
 assert.ok(!s.harvest)
 for(let k of ['pot','left','right','door']){assert.equal(goal(s,320)[0],k);act(s,k,320)}
 assert.equal(s.done,true)
})
test('bad save',()=>assert.deepEqual(restore('???'),start()))
test('partial or impossible save resets',()=>{
 for(const step of [7,11])assert.deepEqual(restore(JSON.stringify({step,elapsed:3,version:1})),start())
})
