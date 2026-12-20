// Unsupervised nearest-neighbour distance on three-day return windows.
export function pattern(prices){
 if(prices.length<65)return null
 const r=prices.slice(1).map((v,i)=>Math.log(v/prices[i]))
 const windows=r.slice(2).map((_,i)=>r.slice(i,i+3))
 const current=windows.pop()
 const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]))
 const score=(a)=>windows.filter(b=>a!==b).map(b=>distance(a,b)).sort((x,y)=>x-y)[4]
 const value=score(current)
 return windows.filter(w=>score(w)<value).length/windows.length
}
