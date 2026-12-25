/* All calculations use existing monthly records. No synthetic targets or spending. */
(function(G){
'use strict';
const categories=['Food','Transport','Bills','Debt','Personal','Other'];
const good=n=>Number.isSafeInteger(n)&&n>=0;
const monthPattern=/^\d{4}-(0[1-9]|1[0-2])$/;
function compare(data,selected,category='all'){
 if(!monthPattern.test(selected))return [];
 const months=data?.months??{};
 return Array.from({length:6},(_,i)=>{
  const d=new Date(selected+'-01T00:00:00Z');d.setUTCMonth(d.getUTCMonth()-(5-i));const key=d.toISOString().slice(0,7),budget=months[key],limits=budget?.limits??{};
  const included=categories.filter(c=>(category==='all'||c===category)&&Object.hasOwn(limits,c)&&good(limits[c]));
  if(!included.length)return {month:key,actual:null,target:null,count:0};
  const target=included.reduce((n,c)=>n+limits[c],0);
  const actual=(Array.isArray(budget?.expenses)?budget.expenses:[]).reduce((n,e)=>n+(included.includes(e?.category)&&good(e?.cents)?e.cents:0),0);
  if(!good(actual)||!good(target))return {month:key,actual:null,target:null,count:0};
  return {month:key,actual,target,count:included.length};
 });
}
if(typeof module!=='undefined')module.exports={compare};
if(typeof document==='undefined')return;
const id=s=>document.getElementById(s), month=id('budget-month'), select=id('target-trend-category'), plot=id('target-trend-plot'), canvas=id('target-trend-chart');
if(!month||!canvas)return;
const fx=G.chartCurrency, motion=G.matchMedia('(prefers-reduced-motion: reduce)');
const monthFormat=new Intl.DateTimeFormat('en-JM',{month:'short',year:'numeric',timeZone:'UTC'});
const shortMonth=new Intl.DateTimeFormat('en-JM',{month:'short',timeZone:'UTC'});
const key='jmd-spending-dashboard:v2';
let chart=null, rows=[], visible=!('IntersectionObserver' in G), signature='';
function label(s){return monthFormat.format(new Date(s+'-01T00:00:00Z'))}
function colours(){const root=document.documentElement,style=getComputedStyle(root),dark=root.dataset.theme==='dark';return {actual:dark?'#c5a5ff':'#7446c2',target:dark?'#8facf0':'#3969a7',area:dark?'#c5a5ff13':'#7446c212',muted:style.getPropertyValue('--muted').trim(),line:style.getPropertyValue('--line').trim(),font:getComputedStyle(document.body).fontFamily}}
function draw(animate){
 if(!visible||plot.hidden||typeof G.Chart!=='function')return;
 const c=colours(),labels=rows.map(r=>[shortMonth.format(new Date(r.month+'-01T00:00:00Z')),r.month.slice(2,4)]);
 const values=field=>rows.map(r=>r[field]===null?null:fx.value(r[field]));
 const actual=values('actual'),target=values('target'),max=Math.max(1,...actual.filter(x=>x!==null),...target.filter(x=>x!==null));
 const animation=motion.matches?false:{duration:560,easing:'easeOutQuart'};
 if(!chart){
  G.Chart.defaults.font.family=c.font;
  chart=new G.Chart(canvas,{type:'line',data:{labels,datasets:[
   {label:'Logged spending',data:actual,borderColor:c.actual,backgroundColor:c.area,pointBackgroundColor:c.actual,borderWidth:2.5,pointRadius:3,pointHoverRadius:5,tension:.24,cubicInterpolationMode:'monotone',fill:'origin',spanGaps:false},
   {label:'Budget target',data:target,borderColor:c.target,pointBackgroundColor:c.target,borderWidth:2,pointRadius:3,pointHoverRadius:5,borderDash:[6,4],tension:0,fill:false,spanGaps:false}
  ]},options:{responsive:true,maintainAspectRatio:false,animation,interaction:{mode:'index',intersect:false,axis:'x'},font:{family:c.font},scales:{
   x:{grid:{display:false},border:{color:c.line},ticks:{color:c.muted,autoSkip:false,maxRotation:0,minRotation:0,font:{size:10,family:c.font}}},
   y:{beginAtZero:true,suggestedMax:max,grid:{color:c.line},border:{display:false},ticks:{color:c.muted,maxTicksLimit:5,font:{size:10,family:c.font},callback:value=>fx.compactValue(value)}}
  },plugins:{legend:{display:false},tooltip:{callbacks:{title:items=>items.length?label(rows[items[0].dataIndex].month):'',label:item=>item.dataset.label+': '+fx.formatValue(item.raw)}}}}});
 }else{
  chart.data.labels=labels;
  chart.data.datasets[0].data=actual;chart.data.datasets[0].borderColor=c.actual;chart.data.datasets[0].backgroundColor=c.area;chart.data.datasets[0].pointBackgroundColor=c.actual;
  chart.data.datasets[1].data=target;chart.data.datasets[1].borderColor=c.target;chart.data.datasets[1].pointBackgroundColor=c.target;
  chart.options.scales.x.ticks.color=c.muted;chart.options.scales.x.border.color=c.line;
  chart.options.scales.y.ticks.color=c.muted;chart.options.scales.y.grid.color=c.line;chart.options.scales.y.suggestedMax=max;chart.options.animation=animation;
  chart.update(animate&&!motion.matches?undefined:'none');
 }
}
function safeDraw(animate){try{draw(animate)}catch{if(chart){chart.destroy();chart=null}plot.hidden=true;id('target-trend-status').textContent+=' Chart unavailable; exact values are below.'}}
function cell(tag,value){const e=document.createElement(tag);e.textContent=value;return e}
function render(){
 try{
  const data=JSON.parse(localStorage.getItem(key)??'{}');const next=compare(data,month.value,select.value);
  const sig=JSON.stringify([select.value,fx.code,next,next.map(r=>[r.actual===null?null:fx.value(r.actual),r.target===null?null:fx.value(r.target)])]);
  if(sig===signature)return;
  signature=sig;rows=next;
  const paired=rows.filter(r=>r.target!==null);
  const has=paired.length>0;
  id('target-trend-legend').hidden=!has;id('target-trend-details').hidden=!has;id('target-trend-empty').hidden=has;
  plot.hidden=!has||typeof G.Chart!=='function';
  id('target-trend-currency').textContent=fx.code;
  id('target-trend-caption').textContent='Comparison in '+fx.code+' · missing target = no comparison';
  id('target-trend-note').textContent=select.value==='all'?'Logged spending and targets include only categories with a limit set in each month. Other spending is excluded.':'Logged spending and targets for '+select.value+'. Months without a target are left blank.';
  const last=rows.at(-1);
  const status=has?(paired.length+' of 6 months have targets. '+(last?.target!==null&&last?.target!==undefined?(label(last.month)+': '+fx.format(last.actual)+' logged against '+fx.format(last.target)+' target.'):('No target set for the selected month.'))):'';
  id('target-trend-status').textContent=status+(has&&typeof G.Chart!=='function'?' Chart unavailable; view exact values below.':'');
  const tbody=id('target-trend-rows');tbody.replaceChildren();
  for(const r of rows){const tr=document.createElement('tr'),th=cell('th',label(r.month));th.scope='row';tr.append(th,cell('td',r.actual===null?'—':fx.format(r.actual)),cell('td',r.target===null?'Not set':fx.format(r.target)));tbody.append(tr)}
  canvas.setAttribute('aria-label','Six-month logged spending versus budget targets in '+fx.code+'. '+paired.length+' months have configured targets.');
  if(!has){if(chart){chart.destroy();chart=null}return}
  safeDraw(true);
 }catch{plot.hidden=true;if(chart){chart.destroy();chart=null}id('target-trend-empty').hidden=false;id('target-trend-status').textContent='Saved target data could not be read.'}
}
if('IntersectionObserver' in G){const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){visible=true;safeDraw(true);observer.disconnect()}},{threshold:.1});observer.observe(plot)}
select.addEventListener('change',render);month.addEventListener('change',render);
G.addEventListener('budget:updated',render);G.addEventListener('chart-currency:change',render);G.addEventListener('pageshow',render);
G.addEventListener('storage',e=>{if(e.key===key||e.key===null)render()});
new MutationObserver(()=>safeDraw(false)).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
motion.addEventListener('change',()=>{chart?.stop();safeDraw(false)});
render();
})(typeof window==='undefined'?globalThis:window);
