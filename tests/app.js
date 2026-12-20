import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {importCsv} from '../src/importer.js'
import {pattern} from '../src/pattern.js'
test('Live CSV imports cost, ignoring saved market prices',()=>{
 const [row]=importCsv('Ticker,Units,Average GBP,Price GBP,Cost GBP,Value GBP,Gain GBP,Allocation percent\nBTC,0.2,50,80,10,16,6,100',100)
 assert.equal(row.price,50);assert.equal(row.kind,'Deposit')
})
test('reject incorrect headers',()=>assert.throws(()=>importCsv('test\n123')))
test('pattern score handles short histories and outliers',()=>{
 assert.equal(pattern([1,2]),null)
 assert.equal(pattern([...Array(80).fill(100),200]),1)
})
test('local API separates users, checks versions and enforces logout',async t=>{
 const port=19000+Math.floor(Math.random()*1000)
 const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:String(port),DB_PATH:':memory:',DATABASE_URL:''}})
 t.after(()=>server.kill())
 await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('exit',()=>reject(Error('server exited')))})
 const origin='http://127.0.0.1:'+port
 const call=(route,cookie='',body,method='POST')=>fetch(origin+'/api/'+route,{method:body?method:'GET',headers:{origin,cookie,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const register=async name=>(await call('auth','',{register:true,name,password:'testing only'})).headers.get('set-cookie').split(';')[0]
 const a=await register('test_a'),b=await register('test_b')
 const me=await (await call('me',a)).json()
 me.data.watch.push('BTC')
 assert.equal((await call('me',a,me,'PUT')).status,200)
 assert.equal((await call('me',a,me,'PUT')).status,409)
 assert.deepEqual((await (await call('me',b)).json()).data.watch,[])
 assert.equal((await call('me',b,me,'PUT')).status,409)
 await call('logout',a,{})
 assert.equal(await (await call('me',a)).json(),null)
})
