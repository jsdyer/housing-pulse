import {fields,index,period,value,annual,orderedAreas,comparison,ranking,catalogSummary} from './model.mjs';
import {chart} from './chart.mjs';

const $=id=>document.getElementById(id), val=id=>$(id).value;
function node(tag,text,cls){
  const e=document.createElement(tag);
  if(text!=null)e.textContent=text;
  if(cls)e.className=cls;
  return e;
}
const integer=n=>n.toLocaleString('en-GB');
const percent=n=>n==null?'No comparison':(n>0?'+':'')+n.toFixed(1)+'%';
const title=t=>new Date(Date.UTC(Math.floor(t/12),t%12,1)).toLocaleDateString('en-GB',{timeZone:'UTC',month:'short',year:'numeric'});
const quantity=(n,count)=>n==null?'Unavailable':(count?'':'£')+integer(n);
const option=(name,key)=>new Option(name,key);
const params=new URLSearchParams(location.search);
const cache=new Map();
async function get(path){
  if(!cache.has(path))cache.set(path,fetch('../data/'+path+'.json').then(r=>{
    if(!r.ok)throw Error('File unavailable');
    return r.json();
  }).catch(e=>{cache.delete(path);throw e;}));
  return cache.get(path);
}
function card(name,main,note){
  const e=node('article');
  e.append(node('strong',name),node('span',main),node('small',note));
  return e;
}
function setOptions(id,options,current){
  $(id).replaceChildren(...options);
  if(options.some(x=>x.value===current))$(id).value=current;
}
const example={
  homes:['AveragePrice','E12000007','E08000003','60','level'],
  flats:['FlatPrice','S12000036','S12000049','120','growth'],
  nations:['AveragePrice','N09000003','W06000015','all','level'],
  long:['AveragePrice','K02000001','E12000007','all','growth']
};
let data,areas,state,request=0,companiesLoaded=false;
let cursor=()=>{};
const isCompany=()=>location.hash==='#company-files';
function syncLink(){
  if(!state)return;
  const {a,b,t,view,field}=state;
  const p=new URLSearchParams({metric:field,a:a.id,b:b.id,span:val('window'),
    mode:val('mode'),end:period(view.last),month:period(t)});
  $('share').href='?'+p;
  history.replaceState(null,'','?'+p+location.hash);
}
function drawChart(){
  if(!state||isCompany())return;
  const {view,growth,count,field,a,b,t}=state;
  const short=new Intl.NumberFormat('en-GB',{notation:'compact',maximumSignificantDigits:4});
  cursor=chart($('plot'),view.series,
    fields[field]+' · '+a.name+' and '+b.name+' · '+(growth?'Percentage change':'Published figures')+
    ' · '+title(view.first)+' to '+title(view.last)+'. Use the slider to read each month.',
    v=>growth?v.toFixed(1)+'%':(count?'':'£')+short.format(v),move);
  cursor(t-view.first);
}
function move(n){
  const {view,a,b,count,growth}=state;
  const row=view.series[n];if(!row)return;
  const {t,raw,plot}=row;
  state.t=t;
  $('month').value=n;
  $('month').setAttribute('aria-valuetext',title(t));
  $('back').disabled=!n;$('next').disabled=n===view.series.length-1;
  $('numbers').replaceChildren(...[a,b].map((area,i)=>{
    const delta=annual(area,t);
    return card(area.name,growth?percent(plot[i]):quantity(raw[i],count),
      title(t)+' · '+(growth?quantity(raw[i],count):delta==null?'No annual comparison':percent(delta)+' year on year'));
  }));
  let gap='No comparison for this month. Missing figures stay blank.';
  if(raw.every(v=>v!=null)){
    const diff=raw[0]-raw[1];
    const larger=diff>0?a:b,smaller=diff>0?b:a;
    gap=diff===0?'Both areas reported the same figure.':
      count?larger.name+' recorded '+integer(Math.abs(diff))+' more sales than '+smaller.name+'.':
      'The average in '+larger.name+' was £'+integer(Math.abs(diff))+' higher than in '+smaller.name+'.';
    if(growth&&plot.every(v=>v!=null))gap+=' Change is measured from '+title(view.first)+'.';
  }
  $('gap').textContent=gap;
  cursor(n);syncLink();
  clearTimeout(move.timer);move.timer=setTimeout(find,130);
}
function table(){
  const {view,a,b,count,field}=state;
  const tbl=$('values');
  const head=tbl.createTHead().insertRow();
  for(const label of ['Month',a.name,b.name])head.append(node('th',label));
  const body=tbl.createTBody();
  for(const r of [...view.series].reverse()){
    const tr=body.insertRow();
    tr.append(node('th',period(r.t)),...r.raw.map(v=>node('td',quantity(v,count))));
  }
  $('keys').textContent='UK HPI full file · '+field+' · AreaCode '+a.id+' and '+b.id+
    ' · '+(count?'Number of sales':'Pounds')+'. Rows retain published values in both display modes.';
}
function render(end,t){
  const a=areas.find(item=>item.id===val('a')),b=areas.find(item=>item.id===val('b'));
  const growth=val('mode')==='growth',field=data.field,count=field.endsWith('Volume');
  const view=comparison(a,b,val('window'),end,growth);
  if(!view){$('progress').textContent='No common observation. Choose another pair.';return;}
  state={view,a,b,growth,field,count,t:t!=null&&t>=view.first&&t<=view.last?t:view.last};
  setOptions('end',[...view.dates].reverse().map(d=>option(title(d),period(d))),period(view.last));
  $('progress').textContent='';
  $('guide').textContent=(count?'Compare the number of recorded sales. Areas have different populations.':
    'Compare estimated sale prices in pounds. Switch to percentage change to compare growth.');
  $('scope').textContent=integer(areas.length)+' areas available. Latest shared month is '+title(view.dates.at(-1))+'. Recent figures may change.'+
    ([a,b].some(area=>area.id[0]==='N')&&!count?' Northern Ireland prices update quarterly.':'')+
    (view.first<index('1995-01')?' Earlier years include reconstructed estimates.':'');
  $('window').disabled=false;
  $('mode').options[0].textContent=count?'Sales count':'Price (£)';
  $('month').min=0;$('month').max=view.last-view.first;$('month').disabled=view.first===view.last;
  $('dates').textContent=title(view.first)+' to '+title(view.last)+' · Click the chart or move the slider to inspect a month. A break means no published figure.';
  $('values').replaceChildren();table();
  $('controls').hidden=false;$('find').hidden=false;
  $('units').textContent=count?'Target sales count':'Target (£)';
  drawChart();move(state.t-view.first);find();
}
async function load(field,first,second,span,mode,end,t){
  const token=++request;
  $('progress').textContent='Loading '+fields[field].toLowerCase()+'…';
  try{
    const next=await get('uk/'+field);
    if(token!==request)return;
    if(next.field!==field)throw Error('Mismatched field');
    const old=state;
    data=next;areas=orderedAreas(data);
    const valid=id=>areas.some(a=>a.id===id);
    const left=valid(first)?first:'E12000007';
    const right=valid(second)?second:(left==='E08000003'?'E12000007':'E08000003');
    for(const id of ['a','b'])setOptions(id,areas.map(a=>option(a.name,a.id)),id==='a'?left:right);
    if(['12','60','120','240','all'].includes(span))$('window').value=span;
    $('mode').value=mode==='growth'?'growth':'level';$('metric').value=field;
    if((old?.count??false)!==field.endsWith('Volume'))$('target').value=field.endsWith('Volume')?200:250000;
    render(end,t);
    if((first&&!valid(first))||(second&&!valid(second))){
      $('progress').textContent='This measure does not cover one of the chosen areas. The selectors show the available comparison now in use.';
    }
  }catch(e){
    if(token!==request)return;
    $('progress').textContent='Could not open that series. Retry the measure or reload the page.';
    if(data)$('metric').value=data.field;
  }
}
function find(){
  if(!state)return;
  const {t,count,field}=state;
  $('target-label').hidden=val('order')!=='near';
  $('prompt').textContent=fields[field]+' · '+title(t)+' · Put any match in the first or second chart position. Annual changes compare the same month a year earlier.';
  const list=ranking(areas,t,val('q'),val('region'),val('order'),Number(val('target')));
  $('matches').textContent=list.length?integer(list.length)+' matching '+(list.length===1?'area':'areas'):
    'No matches. Try all places and regions, a different month, or another measure.';
  const results=$('results');results.scrollTop=0;
  results.replaceChildren(...list.map(({a,v,delta})=>{
    const item=node('div',null,'match'),name=node('strong',a.name),actions=node('div');
    name.append(node('small',a.id));item.append(name,node('span',quantity(v,count)),
      node('span',delta==null?'—':percent(delta),delta>0?'gain':'loss'));
    for(const side of ['a','b']){
      const label=side==='a'?'First':'Second';
      const button=node('button',label);
      button.setAttribute('aria-label',label+' area, '+a.name);
      button.onclick=()=>{
        $(side).value=a.id;
        render(state.view.last,state.t);
        $(side).focus({preventScroll:true});$('chart-panel').scrollIntoView();
      };
      actions.append(button);
    }
    item.append(actions);return item;
  }));
}
function download(){
  const {a,b,field,view}=state;
  const rows=[['Month',a.sourceName+' ('+a.id+')',b.sourceName+' ('+b.id+')'],
    ...view.series.map(r=>[period(r.t),...r.raw]),['UK HPI',field,data.edition],['Source',data.source,''],[data.credit,'','']];
  const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const aTag=node('a');aTag.href=url;aTag.download='uk-hpi-'+a.id+'-'+b.id+'-'+field+'.csv';aTag.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}
async function companies(){
  if(companiesLoaded)return;
  const catalog=await get('uk-catalogue').catch(()=>null);
  if(!catalog)return;
  const editions=catalogSummary(catalog);
  if(!editions.length)return;
  companiesLoaded=true;
  const select=$('company-month');
  select.replaceChildren(...editions.map(r=>option(title(index(r.month)),r.month)));
  function show(){
    const r=editions[select.selectedIndex],prev=editions[select.selectedIndex+1];
    const note=k=>prev?percent((r[k]/prev[k]-1)*100)+' vs '+title(index(prev.month)):'Rows in the complete file';
    $('company-numbers').replaceChildren(card('UK companies',integer(r.uk),note('uk')),
      card('Overseas companies',integer(r.overseas),note('overseas')));
    $('history-change').textContent='For every row in the overseas file, the UK file contained about '+
      (r.uk/r.overseas).toFixed(1)+' rows. '+(editions.length===1?'The first release is saved. Changes appear as more editions arrive.':'');
  }
  select.onchange=show;select.disabled=editions.length===1;show();$('edition-control').hidden=false;
}
function switchPanel(){
  const file=isCompany();
  $('companies').classList.toggle('open',file);
  $('market').hidden=file;
  document.querySelector('h1').textContent = file ? 'Company ownership' : 'UK house prices';
  document.querySelector('h1 + p').textContent = file ?
    'Compare the size of the UK and overseas company registers for properties in England and Wales.' :
    'Compare two places over time or find local areas near a price you choose.';
  $(file?'prices-link':'company-link').removeAttribute('aria-current');
  $(file?'company-link':'prices-link').setAttribute('aria-current','page');
  if(file)companies();
  else if(!state){
    const metric=params.get('metric');
    load(Object.hasOwn(fields,metric)?metric:'AveragePrice',params.get('a'),params.get('b'),
      params.get('span'),params.get('mode'),index(params.get('end')),index(params.get('month')));
  }else drawChart();
}
$('metric').replaceChildren(...Object.entries(fields).map(([key,label])=>option(label+(key.endsWith('Volume')?' (count)':' (£)'),key)));
$('metric').onchange=()=>load(val('metric'),val('a'),val('b'),val('window'),val('mode'));
for(const id of ['a','b'])$(id).onchange=()=>render();
$('mode').onchange=()=>render(state.view.last,state.t);
$('window').onchange=()=>render(state.view.last,state.t);
$('end').onchange=()=>render(index(val('end')));
$('month').oninput=()=>move(Number(val('month')));
$('next').onclick=()=>move(Number(val('month'))+1);
$('back').onclick=()=>move(Number(val('month'))-1);
$('download').onclick=download;
for(const id of ['q','target','region','order'])$(id).oninput=find;
for(const b of document.querySelectorAll('[data-example]'))b.onclick=()=>load(...example[b.dataset.example]);
$('random').onclick=()=>{
  if(!areas)return;
  const choices=areas.filter(a=>a.local&&value(a,state.view.last)!=null);
  if(choices.length<2)return;
  const one=choices.splice(Math.floor(Math.random()*choices.length),1)[0];
  const two=choices[Math.floor(Math.random()*choices.length)];
  load(data.field,one.id,two.id,val('window'),val('mode'),state.view.last,state.t);
};
window.addEventListener('hashchange',e=>{if(['#company-files','#prices'].includes(location.hash)||new URL(e.oldURL).hash==='#company-files')switchPanel();});
new ResizeObserver(drawChart).observe($('plot'));
switchPanel();
