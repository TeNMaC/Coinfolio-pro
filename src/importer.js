export function importCsv(text,now=Date.now()){
 const [header,...lines]=text.trim().split(/\r?\n/)
 const old=header==='Ticker,Units,Average GBP,Price GBP,Cost GBP,Value GBP,Gain GBP,Allocation percent'
 if(!lines.length||(!old&&header!=='Date UTC,Action,Ticker,Quantity,Unit price GBP,Fee GBP'))throw Error('Select an unmodified Coinfolio CSV export.')
 return lines.map(line=>{
  const a=line.split(',')
  if(a.length!==(old?8:6))throw Error('Unexpected CSV columns.')
  return old?{kind:'Deposit',time:now,symbol:a[0],qty:+a[1],price:+a[2],fee:0}:
   {kind:a[1],time:Date.parse(a[0]),symbol:a[2],qty:+a[3],price:+a[4],fee:+a[5]}
 })
}
