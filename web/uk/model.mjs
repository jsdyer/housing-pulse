export const fields={
  AveragePrice:'All homes', DetachedPrice:'Detached', SemiDetachedPrice:'Semi-detached',
  TerracedPrice:'Terraced', FlatPrice:'Flats and maisonettes',
  FTBPrice:'First-time buyers', FOOPrice:'Former owner-occupiers',
  CashPrice:'Cash purchases', MortgagePrice:'Mortgage purchases',
  NewPrice:'New builds', OldPrice:'Existing homes',
  SalesVolume:'All sales', CashSalesVolume:'Cash sales', MortgageSalesVolume:'Mortgage sales',
  NewSalesVolume:'New build sales', OldSalesVolume:'Existing home sales'
};
export const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const period=i=>Math.floor(i/12)+'-'+String(i%12+1).padStart(2,'0');
export function index(s){
  if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s))return null;
  return Number(s.slice(0,4))*12+Number(s.slice(5))-1;
}
export function describe(data){
  return Object.entries(data.areas).map(([id,a])=>{
    const start=index(a.start);
    const scottish=id.startsWith('S12');
    const name=scottish ? a.name.replace(/^City of /,'')+' · Scotland' : a.name;
    return {id,name,sourceName:a.name,caution:a.caution??[],values:a.values,start,last:start+a.values.length-1,
      local:/^(E0[6-9]|N09|W06|S12)/.test(id),key:fold(name+' '+a.name+' '+id+(id==='S12000036'?' edinbrough edinborough':''))};
  });
}
export const orderedAreas=data=>describe(data).sort((a,b)=>a.name.localeCompare(b.name,'en'));
export const value=(a,t)=>a.values[t-a.start]??null;
export const change=(v,base)=>v==null||base==null||!base?null:100*(v/base-1);
export const annual=(a,t)=>change(value(a,t),value(a,t-12));
export function comparison(a,b,span,end,growth){
  const dates=[];
  for(let t=Math.max(a.start,b.start);t<=Math.min(a.last,b.last);t++){
    if(value(a,t)!=null&&value(b,t)!=null)dates.push(t);
  }
  if(!dates.length)return null;
  const last=dates.includes(end)?end:dates.at(-1);
  const min=span==='all'?dates[0]:Math.max(dates[0],last-Number(span));
  const first=dates.find(x=>x>=min);
  const series=Array.from({length:last-first+1},(_,n)=>{
    const t=first+n;
    const raw=[value(a,t),value(b,t)];
    return {t,raw,plot:growth?raw.map((v,i)=>change(v,value(i?b:a,first))):raw};
  });
  return {first,last,dates,series};
}
export function ranking(areas,t,query,region,sort,target){
  const words=fold(query).split(/\s+/);
  const sign=sort==='big'||sort==='up'?-1:1;
  const list=[];
  for(const a of areas){
    if(region!=='all'&&(!a.local||(region!=='local'&&a.id[0]!==region)))continue;
    if(!words.every(word=>a.key.includes(word)))continue;
    const v=value(a,t), delta=annual(a,t);
    if(v==null||((sort==='up'||sort==='down')&&delta==null))continue;
    const score=sort==='name'?0:sort==='near'?Math.abs(v-target):['up','down'].includes(sort)?delta:v;
    list.push({a,v,delta,score});
  }
  return list.sort((x,y)=>sign*(x.score-y.score)||x.a.name.localeCompare(y.a.name));
}
export function catalogSummary(catalogue){
  return Object.keys(catalogue.ccod).filter(month=>catalogue.ocod[month]!=null).sort().reverse()
    .map(month=>({month,uk:catalogue.ccod[month],overseas:catalogue.ocod[month]}));
}
