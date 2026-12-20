<script setup lang="ts">
import {ref,computed,watch,reactive} from 'vue'
import {LayoutDashboard,ChartCandlestick,Wallet,ArrowLeftRight,Star,Settings,Layers,ChartNoAxesCombined,PanelLeft,Sun,Moon,RefreshCw,Plus,Trash2,ArrowUpRight} from 'lucide-vue-next'
import {formatEther,getAddress,formatUnits} from 'ethers'
import {ledger} from '../ledger.js'
import {quotes,pairs,bars,rates,fxDate,loading,stream,errors,init,poll,history,type Bar} from './feed'
import {importCsv} from './importer.js'
import {pattern} from './pattern.js'
import Plot from './Plot.vue'
type Entry={symbol:string,kind:string,time:number,price:number,qty:number,fee:number}
type Alert={symbol:string,side:string,price:number}
type Data={entries:Entry[],watch:string[],alerts:Alert[],wallets:string[],currency:string}
const empty=():Data=>({entries:[],watch:[],alerts:[],wallets:[],currency:'GBP'})
const store=localStorage,location=window.location
const pages={'Dashboard':LayoutDashboard,'Markets':ChartCandlestick,'Portfolio':Layers,'Transactions':ArrowLeftRight,'Analytics':ChartNoAxesCombined,'Watchlist':Star,'Wallets':Wallet,'Settings':Settings}
const page=ref('Dashboard'),mini=ref(false),light=ref(localStorage.theme==='light'),search=ref('')
const user=ref(''),data=ref<Data>(empty()),version=ref(0),error=ref(''),saving=ref(false)
const modal=ref<HTMLDialogElement>(),mode=ref(''),name=ref(''),password=ref('')
const symbol=ref('BTC'),range=ref(30),candles=ref(false),address=ref(''),target=ref<number>(),side=ref('Above')
const book=computed(()=>ledger(data.value.entries))
const rows=computed(()=>book.value.rows.map(p=>({...p,value:quotes[p.symbol]?p.qty*quotes[p.symbol].price:NaN})).sort((a,b)=>b.value-a.value))
const total=computed(()=>rows.value.reduce((n,p)=>n+p.value,0)),basis=computed(()=>rows.value.reduce((n,p)=>n+p.cost,0))
const currency=computed(()=>rates.value[data.value.currency]?data.value.currency:'GBP')
const fx=computed(()=>rates.value[currency.value])
function money(n:number,code=currency.value){
 if(!isFinite(n))return '—'
 const v=n*(rates.value[code]||1)
 return v.toLocaleString('en-GB',{style:'currency',currency:code,maximumFractionDigits:v&&Math.abs(v)<.01?10:2})
}
const pct=(n:number)=>Number.isFinite(n)?(n*100).toFixed(2)+'%':'—'
const date=(t:number)=>t?new Date(t).toLocaleString('en-GB',{dateStyle:'short',timeStyle:'medium'}):'Awaiting trade'
const nowLocal=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,16)
const entry=reactive({symbol:'BTC',kind:'Buy',when:nowLocal(),qty:0,price:0,fee:0})
const selected=computed(()=>[...new Set(['BTC','ETH','SOL',...data.value.watch,...rows.value.map(r=>r.symbol),...data.value.alerts.map(a=>a.symbol),symbol.value].filter(Boolean))])
const marketList=computed(()=>(page.value==='Watchlist'?data.value.watch:pairs.value).filter(s=>s.includes(search.value.toUpperCase())))
function refresh(force=false){
 poll(page.value==='Markets'?pairs.value:selected.value)
 for(const s of new Set([...selected.value,...data.value.entries.map(e=>e.symbol)]))history(s,force)
}
watch(symbol,s=>{if(s)history(s)})
watch(page,p=>{
 search.value=''
 if(p==='Markets')poll(pairs.value)
 if(p==='Portfolio'&&data.value.entries.length)symbol.value=''
 if(p==='Watchlist'&&!symbol.value)symbol.value='BTC'
})
function inspect(s:string){symbol.value=s;page.value='Dashboard';window.scrollTo(0,0)}
async function request(path:string,method='GET',body?:unknown){
 const res=await fetch('/api/'+path,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok)throw Error(await res.text())
 return res.json()
}
async function run(fn:()=>Promise<void>){
 if(saving.value)return
 saving.value=true;error.value=''
 try{await fn()}catch(e){error.value=(e as Error).message}finally{saving.value=false}
}
async function load(){
 const me=await request('me')
 if(me){user.value=me.name;version.value=me.version;data.value=me.data}
 refresh()
}
init().then(()=>{if(page.value==='Markets')poll(pairs.value)})
run(load)
setInterval(()=>{if(!document.hidden)refresh()},60000)
function open(m:string){
 error.value='';mode.value=m
 if(m==='Transaction')Object.assign(entry,{symbol:symbol.value||'BTC',kind:'Buy',qty:0,price:0,fee:0,when:nowLocal()})
 modal.value?.showModal()
}
function auth(){run(async()=>{
 await request('auth','POST',{name:name.value,password:password.value,register:mode.value==='Create account'})
 password.value='';await load();modal.value?.close()
})}
function save(changes:Partial<Data>,after?:()=>void){
 if(!user.value){open('Create account');return}
 run(async()=>{
 const next={...data.value,...changes}
 const result=await request('me','PUT',{name:user.value,version:version.value,data:next})
 version.value=result.version;data.value=next;modal.value?.close();after?.();refresh()
 })
}
function record(){
 const {when,...rest}=entry
 save({entries:[...data.value.entries,{...rest,time:new Date(when).getTime()}]},()=>{page.value='Transactions'})
}
function remove(i:number){if(confirm('Delete this record and recalculate balances?'))save({entries:data.value.entries.filter((_,j)=>j!==i)})}
function toggle(s:string){save({watch:data.value.watch.includes(s)?data.value.watch.filter(t=>t!==s):[...data.value.watch,s]})}
async function upload(event:Event){
 const input=event.target as HTMLInputElement
 const file=input.files?.[0]
 if(!file)return
 input.value=''
 try{
  if(file.size>1000000)throw Error('CSV exceeds 1 MB.')
  const entries=importCsv(await file.text())
  if(confirm('Append '+entries.length+' records? Older holdings exports use today as the deposit date. Check for duplicate records.'))save({entries:[...data.value.entries,...entries]})
 }catch(e){error.value=(e as Error).message}
}
function download(){
 const csv=['Date UTC,Action,Ticker,Quantity,Unit price GBP,Fee GBP',...data.value.entries.map(e=>[new Date(e.time).toISOString(),e.kind,e.symbol,e.qty,e.price,e.fee].join(','))]
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv.join('\r\n')],{type:'text/csv'}));a.download='coinfolio.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const today=()=>Math.floor(Date.now()/86400000)*86400
const points=computed(()=>{
 if(symbol.value)return (bars[symbol.value]||[]).slice(-range.value)
 const out:Bar[]=[]
 for(let t=today()-range.value*86400;t<today();t+=86400){
  const end=(t+86400)*1000-1
  if(!data.value.entries.some(e=>e.time<=end))continue
  const close=ledger(data.value.entries,end).rows.reduce((sum,p)=>sum+p.qty*(bars[p.symbol]?.find(b=>b.time===t)?.close??NaN),0)
  if(isFinite(close))out.push({time:t,close,open:close,high:close,low:close})
 }
 return out
})
const colours=['#dcbb7b','#75b6a6','#afa2ce','#e28d7a','#75aed6']
const ring=computed(()=>{
 if(!total.value)return 'var(--border)'
 let n=0
 return 'conic-gradient('+rows.value.map((p,i)=>colours[i%5]+' '+n+'% '+(n+=100*p.value/total.value)+'%').join(',')+')'
})
function stats(s:string){
 const prices=(bars[s]||[]).filter(b=>b.time<today()).slice(-32)
 const returns=prices.slice(1).map((b,i)=>b.close/prices[i].close-1)
 const last=returns.pop()??NaN
 const avg=returns.reduce((a,b)=>a+b,0)/returns.length
 const sd=returns.length===30?Math.sqrt(returns.reduce((a,b)=>a+(b-avg)**2,0)/29):NaN
 return {sd,last,z:(last-avg)/sd}
}
const patterns=computed(()=>selected.value.map(s=>({s,rank:pattern((bars[s]||[]).filter(b=>b.time<today()).slice(-91).map(b=>b.close))})))
function hit(a:Alert){const price=quotes[a.symbol]?.price;return a.side==='Above'?price>=a.price:price<=a.price}
const balances=reactive<Record<string,string>>({}),gas=ref('')
async function rpc(method:string,params:unknown[]){
 const r=await fetch('https://ethereum-rpc.publicnode.com',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method,params,id:1}),signal:AbortSignal.timeout(10000)})
 const d=await r.json();if(!d.result)throw Error('No response');return d.result
}
async function readWallet(w:string){
 balances[w]='Checking…'
 try{
 const eth=await rpc('eth_getBalance',[w,'latest'])
 balances[w]=formatEther(eth)+' ETH'
 const usdc=await rpc('eth_call',[{to:'0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',data:'0x70a08231'+w.slice(2).padStart(64,'0')},'latest'])
 balances[w]+=' · '+formatUnits(usdc,6)+' USDC'
 }catch{balances[w]=balances[w]==='Checking…'?'RPC unavailable':balances[w]+' · USDC unavailable'}
}
function addWallet(){
 try{const w=getAddress(address.value.trim());save({wallets:[...new Set([...data.value.wallets,w])]},()=>{address.value='';readWallet(w)})}
 catch{error.value='Enter a valid public Ethereum address.'}
}
async function connect(){
 try{const provider=(window as any).ethereum;if(!provider)throw Error()
 const accounts=await provider.request({method:'eth_requestAccounts'});address.value=accounts[0]
 }catch{error.value='Wallet connection unavailable or declined. Paste a public address instead.'}
}
watch(page,p=>{if(p==='Wallets'){
 data.value.wallets.forEach(readWallet)
 rpc('eth_gasPrice',[]).then(v=>gas.value=formatUnits(v,9)+' gwei').catch(()=>gas.value='Unavailable')
}})
</script>
<template>
<div class="shell" :class="{light,mini}">
<nav>
<div class="brand"><svg width="33" height="36" viewBox="0 0 36 40" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M32 10 18 2 2 11v18l16 9 14-8M28 14 18 8 7 14v12l11 6 10-6M23 17l-5-3-6 3v6l6 3 5-3M18 20h15m-4-4 4 4-4 4"/></svg><span>Coinfolio <small>PRO</small></span></div>
<button v-for="(icon,p) in pages" :key="p" :title="p" :class="{active:page===p}" @click="page=p;error=''"><component :is="icon"/><span>{{p}}</span></button>
<button class="fold" @click="mini=!mini" title="Toggle sidebar"><PanelLeft/><span>Collapse</span></button>
</nav>
<main>
<header><div><i :class="{green:stream}"></i> Coinbase · {{stream?'Streaming':'Minute updates'}}</div>
<div class="actions"><button @click="refresh(true)" :disabled="loading" title="Refresh"><RefreshCw/></button>
<button title="Theme" @click="light=!light; store.theme=light?'light':'dark'"><Sun v-if="!light"/><Moon v-else/></button>
<button v-if="!user" @click="open('Sign in')">Sign in</button><button v-else @click="page='Settings'">{{user}}</button></div></header>
<p role="alert" v-if="error&&!modal?.open">{{error}}</p>
<p v-if="errors">{{errors}}</p>
<p v-for="a in data.alerts.filter(hit)" class="gold">{{a.symbol}} reached your {{a.side.toLowerCase()}} alert at {{money(a.price,'GBP')}}.</p>
<div class="line intro"><div><small>{{user?'PERSONAL PORTFOLIO':'MARKET EXPLORER'}} · {{currency}}</small>
<h1>{{page==='Dashboard'?'Portfolio overview':page}}</h1></div>
<button class="primary" @click="open(user?'Transaction':'Create account')"><Plus/>{{user?'Record transaction':'Create account'}}</button></div>
<template v-if="page==='Dashboard'||page==='Portfolio'">
<div class="hero">
<svg class="etch" viewBox="0 0 800 210" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="ink"><stop stop-color="#dab36d" stop-opacity="0"/><stop offset=".7" stop-color="#efce85"/><stop offset="1" stop-color="#fff0c4"/></linearGradient></defs><path v-for="i in 60" :d="'M0 '+(130+i)+' C230 310 330 '+(-140+8*i)+' 530 '+(130+i/4)+' S760 '+(-48+i*5)+' 880 80'" stroke="url(#ink)" stroke-width=".8" opacity=".64" fill="none"/></svg>
<small>TOTAL PORTFOLIO VALUE</small><h2>{{money(total)}}</h2>
<div class="metrics"><div>Cost basis<b>{{money(basis)}}</b></div><div>Unrealised P/L<b :class="total>=basis?'up':'down'">{{money(total-basis)}}</b></div><div>Realised P/L<b>{{money(book.realised)}}</b></div></div>
</div>
<div v-if="page==='Dashboard'" class="cards"><button v-for="s in selected.slice(0,3)" @click="inspect(s)"><span>{{s}} / GBP <ArrowUpRight/></span><b>{{money(quotes[s]?.price)}}</b><em>{{date(quotes[s]?.time)}}</em></button></div>
<div class="split">
<article><div class="line"><h3>Performance</h3><div class="actions"><button v-for="r in [7,30,90]" :class="{active:r===range}" @click="range=r">{{r}}D</button></div></div>
<div class="line"><select v-model="symbol" aria-label="Chart series"><option value="">Portfolio</option><option v-for="s in [...new Set([...pairs,...selected])]">{{s}}</option></select>
<button v-if="symbol" @click="candles=!candles"><ChartCandlestick/>{{candles?'Line':'Candles'}}</button></div>
<Plot v-if="points.length" :points="points" :light="light" :candle="!!symbol&&candles" :fx="fx"/>
<p v-else>{{symbol?'Waiting for Coinbase daily candles.':'No completed days with priced holdings in this range.'}}</p>
<em>{{symbol?'Daily candles · today is provisional':'End-of-day holdings · UTC · days missing quotes omitted'}} · {{currency}}</em></article>
<article><h3>Allocation</h3><div class="ring" :style="{background:ring}"><div>{{rows.length}} {{rows.length===1?'asset':'assets'}}</div></div>
<p v-if="!rows.length">{{user?'Record a purchase or deposit to see your allocation.':'Create a local account to track your holdings.'}}</p>
<div class="line" v-for="(p,i) in rows"><span><i :style="{background:colours[i%5]}"></i>{{p.symbol}}</span>{{pct(p.value/total)}}</div></article></div>
<article v-if="rows.length"><h3>Holdings</h3>
<div class="row" v-for="p in rows"><button @click="inspect(p.symbol)">{{p.symbol}}</button><span>{{p.qty}} units</span><span>{{money(p.value)}}</span><span :class="p.value>=p.cost?'up':'down'">{{money(p.value-p.cost)}} P/L</span><em>{{date(quotes[p.symbol]?.time)}}</em></div></article>
</template>
<template v-if="page==='Markets'||page==='Watchlist'">
<article><div class="line"><h3>{{page==='Markets'?'GBP pairs':'Saved markets'}}</h3><input placeholder="Search ticker" v-model="search"></div>
<p v-if="!marketList.length">No matching assets. Use the stars in Markets to build a watchlist.</p>
<div class="row" v-for="s in marketList"><button @click="inspect(s)">{{s}} <ArrowUpRight/></button><span>{{money(quotes[s]?.price)}}</span><em>Last trade · {{date(quotes[s]?.time)}}</em><button :title="'Watch '+s" @click="toggle(s)" :class="{active:data.watch.includes(s)}"><Star/></button></div></article>
<article v-if="page==='Watchlist'"><h3>Price alerts</h3><p>Alerts appear in this window while the app is open. Thresholds use GBP.</p>
<form class="line" @submit.prevent="save({alerts:[...data.alerts,{symbol:symbol||'BTC',side,price:target!}]})"><select v-model="symbol" required><option v-for="s in pairs">{{s}}</option></select><select v-model="side"><option>Above</option><option>Below</option></select><input type="number" placeholder="Threshold £" required min="0.000000000001" step="any" v-model="target"><button>Add alert</button></form>
<div class="line" v-for="(a,i) in data.alerts">{{a.symbol}} {{a.side}} {{money(a.price,'GBP')}}<button @click="save({alerts:data.alerts.filter((_,j)=>j!==i)})"><Trash2/></button></div></article>
</template>
<article v-if="page==='Transactions'">
<div class="line"><h3>Transaction history</h3><button :disabled="!data.entries.length" @click="download">Export CSV</button></div>
<label v-if="user">Import a Coinfolio CSV<input type="file" accept=".csv" @change="upload"></label><p v-if="!data.entries.length">No transactions recorded. Add a dated purchase or deposit to begin.</p>
<div class="row" v-for="{e,i} in data.entries.map((e,i)=>({e,i})).sort((a,b)=>b.e.time-a.e.time)"><span>{{e.kind}} · {{e.symbol}}</span><em>{{date(e.time)}}</em><span>{{e.qty}} × {{money(e.price,'GBP')}}</span><em>Fee {{money(e.fee,'GBP')}}</em><button title="Delete transaction" @click="remove(i)"><Trash2/></button></div></article>
<article v-if="page==='Analytics'"><h3>Volatility & unusual moves</h3>
<p>Compare the latest completed daily return with the previous 30 daily returns. A move at least two standard deviations from the average is flagged.</p>
<div class="row" v-for="s in selected"><b>{{s}}</b><span>Daily {{pct(stats(s).last)}}</span><span>Volatility {{pct(stats(s).sd)}}</span><span class="gold">{{!Number.isFinite(stats(s).z)?'Insufficient history':Math.abs(stats(s).z)>=2?'Unusual move':'Within range'}}</span></div>
<h3 style="margin-top:24px">Three-day pattern analysis</h3><p>The model compares the last three completed returns with similar historical windows using five nearest neighbours. A higher percentile means the pattern was more unusual. This does not predict future prices.</p>
<div v-for="p in patterns" class="row"><b>{{p.s}}</b><span>{{p.rank===null?'Needs 65 daily closes':pct(p.rank)+' rarity percentile'}}</span></div>
<p>Fees paid {{money(book.fees)}} · Net contributions at cost {{money(book.net)}}</p></article>
<article v-if="page==='Wallets'"><h3>Ethereum mainnet</h3><p>Read-only ETH and USDC balances. Addresses are sent to PublicNode for lookup. Balances stay separate from your recorded holdings.</p>
<form class="line" @submit.prevent="addWallet"><input required placeholder="Public address · 0x…" v-model="address"><button>Add address</button><button type="button" @click="connect">Use browser wallet</button></form>
<p>Gas price · {{gas||'Checking…'}}</p>
<div v-for="w in data.wallets" class="line"><a :href="'https://etherscan.io/address/'+w" target="_blank" rel="noopener">{{w.slice(0,8)}}…{{w.slice(-6)}} ↗</a><span>{{balances[w]}}</span><button @click="readWallet(w)"><RefreshCw/></button><button @click="save({wallets:data.wallets.filter(v=>v!==w)})"><Trash2/></button></div></article>
<article v-if="page==='Settings'"><h3>Account preferences</h3><p>{{user||'Sign in to save preferences'}} · Local database</p>
<div class="line">Display currency<select :value="data.currency" @change="save({currency:($event.target as HTMLSelectElement).value})"><option v-for="c in ['GBP','EUR','USD','NPR']" :disabled="!rates[c]">{{c}}</option></select></div>
<p>Transactions stay in GBP. Charts and totals use today's available conversion rate for every date. {{fxDate||'Currency feed unavailable. Displaying GBP.'}}</p>
<button v-if="user" @click="run(async()=>{await request('logout','POST',{});location.reload()})">Sign out</button></article>
<footer>Coinbase Exchange · <a href="https://www.tradingview.com/">TradingView Lightweight Charts™ © 2026 TradingView, Inc.</a> · <a href="https://www.exchangerate-api.com">Rates by ExchangeRate-API</a></footer>
</main>
<dialog ref="modal"><div class="line"><h3>{{mode}}</h3><button @click="modal?.close()" aria-label="Close">×</button></div>
<form v-if="mode==='Transaction'" @submit.prevent="record">
<label>Action<select v-model="entry.kind"><option v-for="k in ['Buy','Sell','Deposit','Withdrawal']">{{k}}</option></select></label>
<label>Asset<select v-model="entry.symbol"><option v-for="s in pairs">{{s}}</option></select></label>
<label>Date and time<input type="datetime-local" required v-model="entry.when"></label>
<label>Quantity<input type="number" required step="any" min="0.000000000001" v-model="entry.qty"></label>
<label v-if="entry.kind!=='Withdrawal'">{{entry.kind==='Deposit'?'Original unit cost':'Price per coin'}} (£)<input type="number" required step="any" min="0.000000000001" v-model="entry.price"></label>
<label>Fee (£)<input type="number" required step="any" min="0" v-model="entry.fee"></label>
<button class="primary" :disabled="saving">Save record</button><p>Records only. No order is sent.</p></form>
<form v-else @submit.prevent="auth"><label>Local username<input v-model.trim="name" required minlength="3" autocomplete="username"></label>
<label>Password · 10 characters minimum<input v-model="password" type="password" minlength="10" required :autocomplete="mode==='Sign in'?'current-password':'new-password'"></label>
<button class="primary" :disabled="saving">{{mode}}</button><p>This account stays on this computer. Use a unique password.</p></form>
<p role="alert" v-if="error">{{error}}</p></dialog></div>
</template>
