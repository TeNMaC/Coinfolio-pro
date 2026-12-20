<script setup lang="ts">
import {ref,watchEffect,onBeforeUnmount} from 'vue'
import {createChart,AreaSeries,CandlestickSeries,type UTCTimestamp} from 'lightweight-charts'
import type {Bar} from './feed'
const props=defineProps<{points:Bar[],candle:boolean,light:boolean,fx:number}>()
const host=ref<HTMLDivElement>()
let chart:ReturnType<typeof createChart>|undefined
watchEffect(()=>{
 const data=props.points,fx=props.fx
 if(!host.value)return
 chart?.remove()
 const grid={color:props.light?'#191e2312':'#ffffff0e'}
 chart=createChart(host.value,{autoSize:true,layout:{background:{color:'transparent'},textColor:props.light?'#526762':'#a2b6b3'},grid:{vertLines:grid,horzLines:grid},timeScale:{borderVisible:false},rightPriceScale:{borderVisible:false}})
 const precision=(data.at(-1)?.close||10)*fx<0.01?9:2
 const priceFormat={type:'price' as const,precision,minMove:10**-precision}
 if(props.candle)chart.addSeries(CandlestickSeries,{priceFormat,upColor:'#53b799',downColor:'#e87e71',borderVisible:false}).setData(data.map(p=>({time:p.time as UTCTimestamp,open:p.open*fx,high:p.high*fx,low:p.low*fx,close:p.close*fx})))
 else chart.addSeries(AreaSeries,{priceFormat,lineColor:props.light?'#996821':'#e5c588',topColor:'#d6b06f60',bottomColor:'#d6b06f00'}).setData(data.map(p=>({time:p.time as UTCTimestamp,value:p.close*fx})))
 chart.timeScale().fitContent()
})
onBeforeUnmount(()=>chart?.remove())
</script>
<template><div ref="host" style="height:245px;min-width:0"></div></template>
