import {comparison,index,orderedAreas,period} from '../uk/model.mjs';
import {chart} from '../uk/chart.mjs';
import {caution,peers} from './model.mjs';

const $=id=>document.getElementById(id);
const selected=id=>$(id).value;
const title=t=>new Date(Date.UTC(Math.floor(t/12),t%12,1)).toLocaleDateString('en-GB',
  {timeZone:'UTC',month:'short',year:'numeric'});
const signed=n=>(n>=.05?'+':'')+(Math.abs(n)<.05?0:n).toFixed(1);
const percent=n=>n==null?'Unavailable':signed(n)+'%';
const pick=items=>items[Math.floor(Math.random()*items.length)];
function node(tag,text){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  return el;
}
function options(id,choices,key){
  $(id).replaceChildren(...choices.map(([label,value])=>new Option(label,value)));
  $(id).value=key;
}
function download(){
  const {a,b,view}=state;
  const rows=[
    ['Month',a.sourceName+' NHPI, Dec 2016 = 100',b.sourceName+' NewPrice GBP',
      'Canadian change (%)','UK change (%)','Canadian change caution'],
    ...view.series.map(r=>[period(r.t),...r.raw,...r.plot.map(v=>v?.toFixed(4)),
      r.raw[0]!=null&&caution(a,view.first,r.t)?'E':'']),
    ['Statistics Canada',a.id,canada.table],['UK HPI',b.id,uk.source],[uk.credit]
  ];
  const csv=rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
  const link=node('a');
  link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  link.download='new-homes-'+a.id+'-'+b.id+'-'+period(view.first)+'-'+period(view.last)+'.csv';
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1500);
}
function table(){
  const {a,b,view}=state;
  $('keys').textContent=a.name+' · '+a.id+' (Dec 2016 = 100) and '+b.sourceName+' · '+b.id+' (NewPrice in pounds). * Use with caution.';
  const tbl=$('values');
  tbl.replaceChildren();
  const head=tbl.createTHead().insertRow();
  for(const heading of ['Month','Canada change','UK change','Canadian index','UK estimate'])head.append(node('th',heading));
  const body=tbl.createTBody();
  for(const {t,raw,plot} of [...view.series].reverse()){
    const row=body.insertRow();
    row.append(node('th',period(t)),node('td',percent(plot[0])+(caution(a,view.first,t)?'*':'')),
      node('td',percent(plot[1])),node('td',raw[0]?.toFixed(1)??'—'),
      node('td',raw[1]==null?'—':'£'+raw[1].toLocaleString('en-GB')));
  }
}
let canada,uk,markets,areas,state,cursor=()=>{};
function draw(){
  if(!state)return;
  const {a,b,view,t}=state;
  cursor=chart($('plot'),view.series,'New home price changes for '+a.name+' and '+b.name+
    ', in percent from '+title(view.first)+' to '+title(view.last)+'. Use the month slider to explore.',
    n=>n.toFixed(1)+'%',move);
  cursor(t-view.first);
}
function move(i){
  const {a,b,view}=state;
  const row=view.series[i];
  if(!row)return;
  const {t,plot}=row;
  state.t=t;
  $('month').value=i;$('month').setAttribute('aria-valuetext',title(t));
  $('back').disabled=i===0;$('next').disabled=t===view.last;
  const star=caution(a,view.first,t);
  $('numbers').replaceChildren(...[a,b].map((area,k)=>{
    const card=node('article');
    card.append(node('strong',area.name),node('span',percent(plot[k])+(k===0&&star?'*':'')),
      node('small',title(view.first)+' – '+title(t)));
    return card;
  }));
  const gap=plot[0]-plot[1];
  $('gap').textContent=plot.includes(null)?'One market has no observation for this month.':
    i===0?'Both lines start here. Move the slider to compare later months.':
    Math.abs(gap)<.05?'Both changes are within 0.05 percentage points of each other.':
    'The change in '+(gap>0?a:b).sourceName+' was '+Math.abs(gap).toFixed(1)+' percentage points higher.';
  if(star)$('gap').textContent+=' * Use the Canadian estimate with caution.';
  const query=new URLSearchParams({ca:a.id,uk:b.id,span:selected('span'),
    first:period(view.first),end:period(view.last),month:period(t)});
  $('share').href='?'+query;
  if(location.search!=='?'+query)history.replaceState(null,'','?'+query+location.hash);
  cursor(i);
}
function find(){
  const {a,view}=state;
  const growth=view.series.at(-1).plot[0];
  const matches=peers(areas,view.first,view.last,growth,selected('q'),selected('region'),selected('order'));
  $('prompt').textContent=a.name+' · '+percent(growth)+(caution(a,view.first,view.last)?'*':'')+
    ' over the full chart window, '+title(view.first)+' to '+title(view.last)+
    '. The gap is the UK change minus the Canadian change in percentage points.';
  $('matches').textContent=view.last===view.first?'Choose two different dates to compare changes.':
    matches.length?matches.length+' matching local areas':'No matches. Try another area or window.';
  $('results').scrollTop=0;
  $('results').replaceChildren(...matches.map(({a:area,gap,growth:delta})=>{
    const row=node('div');row.className='match';
    const btn=node('button','Compare');
    btn.setAttribute('aria-label','Compare with '+area.name);
    btn.onclick=()=>{
      $('uk').value=area.id;
      // A peer can have an earlier history. Preserve the comparison dates.
      render(view.last,view.first,view.last);
      $('uk').focus({preventScroll:true});$('chart-panel').scrollIntoView();
    };
    row.append(node('strong',area.name),node('span',percent(delta)),node('span',signed(gap)+' pp'),btn);
    return row;
  }));
}
function render(end,first,t){
  const a=markets.find(m=>m.id===selected('ca')),b=areas.find(m=>m.id===selected('uk'));
  const span=selected('span');
  let view=comparison(a,b,span==='custom'?'all':span,end,true);
  if(!view){
    state=null;
    $('progress').textContent='No overlapping months. Choose a different market.';
    $('find').hidden=true;
    for(const child of $('controls').children)child.hidden=!child.classList.contains('selectors');
    return;
  }
  if(first!=null&&first<=view.last&&view.dates.includes(first)&&first!==view.first){
    $('span').value='custom';
    view=comparison(a,b,view.last-first,view.last,true);
  }
  if(end!=null&&end!==view.last)$('progress').textContent='The requested end month is unavailable. Showing the latest shared month.';
  else $('progress').textContent='';
  state={a,b,view,t:t!=null&&t>=view.first&&t<=view.last?t:view.last};
  const choices=view.dates.map(d=>[title(d),period(d)]);
  options('first',choices.filter((_,i)=>view.dates[i]<=view.last),period(view.first));
  options('end',choices.reverse(),period(view.last));
  $('scope').textContent='Shared coverage from '+title(view.dates[0])+' to '+title(view.dates.at(-1))+'.'+
    (b.id.startsWith('N')?' Northern Ireland figures repeat between quarterly releases.':'');
  $('dates').textContent='Click the chart or drag the slider to inspect a month. A break means a missing figure.';
  $('month').max=view.last-view.first;$('month').disabled=view.first===view.last;
  $('domestic').href='../uk/?metric=NewPrice&a='+b.id+'&b='+(b.id==='E12000007'?'S12000049':'E12000007')+'&end='+period(view.last);
  for(const child of $('controls').children)child.hidden=false;
  $('find').hidden=false;
  draw();move(state.t-view.first);table();find();
}
function choose(caId,ukId){
  $('ca').value=caId;$('uk').value=ukId;
  if(selected('span')==='custom')$('span').value='60';
  render();
}
async function get(path){
  const res=await fetch('../data/'+path+'.json');
  if(!res.ok)throw Error('Snapshot unavailable');
  return res.json();
}
async function start(){
  [canada,uk]=await Promise.all([get('new-homes'),get('uk/NewPrice')]);
  markets=orderedAreas(canada);areas=orderedAreas(uk);
  const params=new URLSearchParams(location.search);
  const caId=markets.find(m=>m.id===params.get('ca'))?.id??'v111955556';
  const ukId=areas.find(m=>m.id===params.get('uk'))?.id??'S12000049';
  options('ca',markets.map(m=>[m.name,m.id]),caId);
  options('uk',areas.map(m=>[m.name,m.id]),ukId);
  if([...$('span').options].some(o=>o.value===params.get('span')))$('span').value=params.get('span');
  $('edition').textContent=markets.length+' Canadian markets through '+title(index(canada.edition))+
    ' · '+areas.length+' UK areas through '+title(Math.max(...areas.map(a=>a.last)))+
    ' ('+title(index(uk.edition))+' HPI edition)';
  for(const id of ['ca','uk'])$(id).onchange=()=>choose(selected('ca'),selected('uk'));
  $('span').onchange=()=>render(state.view.last,selected('span')==='custom'?state.view.first:null);
  $('end').onchange=()=>render(index(selected('end')),selected('span')==='custom'?index(selected('first')):null);
  $('first').onchange=()=>{$('span').value='custom';render(state.view.last,index(selected('first')));};
  $('month').oninput=()=>move(Number(selected('month')));
  $('back').onclick=()=>move(Number(selected('month'))-1);
  $('next').onclick=()=>move(Number(selected('month'))+1);
  for(const id of ['q','region','order'])$(id).oninput=find;
  for(const btn of document.querySelectorAll('[data-place]'))btn.onclick=()=>choose(...btn.dataset.place.split(','));
  $('random').onclick=()=>choose(pick(markets.filter(a=>a.name.includes(','))).id,pick(areas.filter(a=>a.local)).id);
  $('download').onclick=download;
  $('examples').hidden=false;$('controls').hidden=false;
  render(index(params.get('end')),index(params.get('first')),index(params.get('month')));
  if((params.has('ca')&&params.get('ca')!==caId)||(params.has('uk')&&params.get('uk')!==ukId))
    $('progress').textContent='An unknown market code was replaced with the default shown below.';
  new ResizeObserver(draw).observe($('plot'));
}
start().catch(()=>{$('progress').textContent='Unable to load both releases. Please reload the page.';});
