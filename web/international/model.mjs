import {change,fold,period,value} from '../uk/model.mjs';

export function caution(a,first,t){
  return a.caution.includes(period(first)) || a.caution.includes(period(t));
}

// Keep the first and last calendar months fixed when ranking or switching peers.
export function peers(areas,first,last,target,query,region,order){
  if(first===last||target==null)return [];
  const words=fold(query).split(/\s+/);
  const matches=[];
  for(const a of areas){
    if(!a.local||(region!=='local'&&a.id[0]!==region)||!words.every(w=>a.key.includes(w)))continue;
    const growth=change(value(a,last),value(a,first));
    if(growth==null)continue;
    const gap=growth-target;
    const score=order==='name'?0:order==='up'?-growth:order==='down'?growth:Math.abs(gap);
    matches.push({a,growth,gap,score});
  }
  return matches.sort((a,b)=>a.score-b.score||a.a.name.localeCompare(b.a.name,'en'));
}
