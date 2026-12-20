import Decimal from 'decimal.js'
const D=Decimal.clone({precision:40})
export function ledger(entries,until=Infinity){
 const positions=new Map()
 let realised=new D(0),fees=new D(0),net=new D(0)
 for(const e of [...entries].sort((a,b)=>a.time-b.time)){
  if(e.time>until)continue
  if(!['Buy','Sell','Deposit','Withdrawal'].includes(e.kind)||!/^[A-Z0-9]{1,12}$/.test(e.symbol)||
    ![e.qty,e.price,e.fee,e.time].every(x=>Number.isFinite(x)&&x>=0&&x<1e15)||!e.qty||e.time>Date.now()+60000||!e.time||
    (!e.price&&e.kind!=='Withdrawal'))throw Error('Check the transaction date, quantity and price.')
  const p=positions.get(e.symbol)||{qty:new D(0),cost:new D(0)}
  const gross=new D(e.qty).times(e.price)
  if(['Buy','Deposit'].includes(e.kind)){
   p.qty=p.qty.plus(e.qty)
   p.cost=p.cost.plus(gross).plus(e.fee)
   net=net.plus(gross).plus(e.fee)
  }else{
   if(p.qty.lt(e.qty))throw Error('Insufficient '+e.symbol+' on the selected date.')
   const basis=p.cost.times(e.qty).div(p.qty)
   p.qty=p.qty.minus(e.qty)
   p.cost=p.cost.minus(basis)
   const proceeds=e.kind==='Sell'?gross:basis
   realised=realised.plus(proceeds).minus(basis).minus(e.fee)
   net=net.minus(proceeds).plus(e.fee)
  }
  fees=fees.plus(e.fee)
  positions.set(e.symbol,p)
 }
 const rows=Array.from(positions,([symbol,p])=>({symbol,qty:+p.qty,cost:+p.cost})).filter(p=>p.qty>0)
 return {rows,realised:+realised,fees:+fees,net:+net}
}
export function validate(d){
 if(!Array.isArray(d.entries)||d.entries.length>5000||!Array.isArray(d.watch)||d.watch.length>40||
 !d.watch.every(s=>typeof s==='string'&&/^[A-Z0-9]{1,12}$/.test(s))||
 !Array.isArray(d.alerts)||!d.alerts.every(a=>/^[A-Z0-9]{1,12}$/.test(a.symbol)&&['Above','Below'].includes(a.side)&&Number.isFinite(a.price)&&a.price>0)||
 !Array.isArray(d.wallets)||!d.wallets.every(w=>/^0x[a-fA-F0-9]{40}$/.test(w))||
 !['GBP','USD','EUR','NPR'].includes(d.currency))throw Error('Invalid portfolio settings.')
 if(d.entries.some(e=>typeof e.symbol!=='string'||!Number.isSafeInteger(e.time)))throw Error('Invalid transaction.')
 ledger(d.entries)
}
