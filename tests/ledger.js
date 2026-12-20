import test from 'node:test'
import assert from 'node:assert/strict'
import {ledger,validate} from '../ledger.js'
const buy={symbol:'ETH',kind:'Buy',qty:2,price:100,fee:2,time:100}
const sell={...buy,kind:'Sell',qty:1,price:120,time:200}
test('fees and partial sale',()=>assert.deepEqual(ledger([sell,buy]),{rows:[{symbol:'ETH',qty:1,cost:101}],realised:17,fees:4,net:84}))
test('historical quantity',()=>assert.equal(ledger([sell,buy],150).rows[0].qty,2))
test('chronological oversell',()=>assert.throws(()=>ledger([sell,{...buy,time:300}])))
test('withdrawal at basis',()=>assert.equal(ledger([buy,{...sell,kind:'Withdrawal',fee:0}]).realised,0))
test('fractional close',()=>assert.equal(ledger([{...buy,qty:0.1},{...buy,qty:0.2},{...sell,qty:0.3}]).rows.length,0))
test('invalid prices and times',()=>{for(const change of [{price:-1},{time:NaN},{qty:0},{price:Infinity},{symbol:'=X'}])assert.throws(()=>ledger([{...buy,...change}]))})
test('reject invalid addresses',()=>assert.throws(()=>validate({entries:[],watch:[],currency:'GBP',wallets:['bad'],alerts:[]})))
