import {reactive,ref} from 'vue'
export type Bar={time:number,open:number,high:number,low:number,close:number}
export const pairs=ref(['BTC','ETH','SOL']), quotes=reactive<Record<string,{price:number,time:number}>>({})
export const bars=reactive<Record<string,Bar[]>>({}),rates=ref<Record<string,number>>({GBP:1})
export const stream=ref(false),fxDate=ref(''),loading=ref(false),errors=ref('')
async function get(url:string){
 const r=await fetch(url,{signal:AbortSignal.timeout(12000),cache:'no-store'})
 if(!r.ok)throw Error('Request failed')
 return r.json()
}
const api='https://api.exchange.coinbase.com/products'
export function accept(s:string,data:any){
 const price=Number(data.price),time=Date.parse(data.time)
 if(price>0&&isFinite(price)&&time>=(quotes[s]?.time||1))quotes[s]={price,time}
}
export const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms))
let pending:string[]|null=null
export async function poll(symbols:string[]){
 if(loading.value){pending=symbols;return}
 loading.value=true
 const failed:string[]=[]
 for(const s of new Set(symbols)){
  try{accept(s,await get(api+'/'+s+'-GBP/ticker'))}catch{failed.push(s)}
  await delay(170)
 }
 errors.value=failed.length?'Quote request failed for '+failed.join(', ')+'. Check last trade times.':''
 loading.value=false
 if(pending){const next=pending;pending=null;void poll(next)}
}
let queue=Promise.resolve()
export function history(s:string,force=false){
 queue=queue.then(async()=>{
  if(!force&&bars[s]?.at(-1)?.time===Math.floor(Date.now()/86400000)*86400)return
  try{
   const raw=await get(api+'/'+s+'-GBP/candles?granularity=86400')
   bars[s]=raw.map(([time,low,high,open,close]:number[])=>({time,open,high,low,close})).reverse()
  }catch{if(!bars[s])bars[s]=[]}
  await delay(200)
 })
 return queue
}
function connect(){
 const ws=new WebSocket('wss://ws-feed.exchange.coinbase.com')
 let timeout=window.setTimeout(()=>ws.close(),20000)
 ws.onopen=()=>ws.send(JSON.stringify({type:'subscribe',product_ids:pairs.value.map(s=>s+'-GBP'),channels:['ticker','heartbeat']}))
 ws.onmessage=e=>{
  const msg=JSON.parse(e.data)
  if(msg.type==='ticker'||msg.type==='heartbeat'){
   stream.value=true
   clearTimeout(timeout)
   timeout=window.setTimeout(()=>ws.close(),20000)
   if(msg.type==='ticker')accept(msg.product_id.split('-')[0],msg)
  }
 }
 ws.onclose=()=>{clearTimeout(timeout);stream.value=false;setTimeout(connect,30000)}
}
export async function init(){
 get('https://open.er-api.com/v6/latest/GBP').then(d=>{if(d.rates){rates.value=d.rates;fxDate.value=d.time_last_update_utc}}).catch(()=>{})
 try{
 const list=await get(api)
 pairs.value=[...new Set<string>([...pairs.value,...list.filter((p:any)=>p.quote_currency==='GBP'&&p.status==='online'&&!p.trading_disabled).map((p:any)=>p.base_currency).sort()])]
 }catch{errors.value='Market directory unavailable.'}
 connect()
}
