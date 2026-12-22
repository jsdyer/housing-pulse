export function unpack(v) {return Array.isArray(v)?v:[v??null,''];}
export function period(key,frequency) {
  if(frequency!=='Quarterly')return key;
  return key.slice(0,4)+' Q'+(Math.floor((Number(key.slice(5))-1)/3)+1);
}
export function datesFor(from,to,frequency){
  const dates=[];let year=Number(from.slice(0,4)),month=frequency==='Annual'?1:Number(from.slice(5));
  while(year<=Number(to.slice(0,4))){
    const key=frequency==='Annual'?String(year):year+'-'+String(month).padStart(2,'0');
    if(key>to)break;dates.push(key);
    month+=frequency==='Annual'?12:frequency==='Monthly'?1:3;
    if(month>12){month-=12;year++;}
  }
  return dates;
}

export function rentPair(asking,paid) {
  const [a,af]=unpack(asking),[p,pf]=unpack(paid);
  return {a,af,p,pf,gap:Number.isFinite(a)&&Number.isFinite(p)?a-p:null};
}

export const allMetros = 'All census metropolitan areas';
export const shortMarket = name => name.replace(/, Census metropolitan area \(CMA\)$/, '');
export const previousYear = key => String(Number(key.slice(0,4)) - 1) + key.slice(4);

export function yearChange(series, key, isRate) {
  const [value] = unpack(series[key]);
  const [past, flag] = unpack(series[previousYear(key)]);
  if (!Number.isFinite(value) || !Number.isFinite(past) || (!isRate && past === 0)) return null;
  return {change: isRate ? value - past : 100 * (value / past - 1), flag};
}

export function rentMatches(markets, key, target, first) {
  const rows = [];
  for (const [name, series] of Object.entries(markets)) {
    const [rent, flag] = unpack(series[key]);
    if (name === first || name === allMetros || !Number.isFinite(rent)) continue;
    rows.push({name, rent, flag, difference: rent - target});
  }
  return rows.sort((a,b) => Math.abs(a.difference) - Math.abs(b.difference) ||
    a.rent - b.rent || a.name.localeCompare(b.name, 'en-CA'));
}

export function comparisonDates(a, b, frequency, requested, exact = false) {
  const keys = [...Object.keys(a), ...Object.keys(b)].sort();
  const dates = datesFor(keys[0], keys.at(-1), frequency).reverse();
  const valid = cell => Number.isFinite(unpack(cell)[0]);
  const both = t => valid(a[t]) && valid(b[t]);
  const latest = dates.find(both) || dates.find(t => valid(a[t]) || valid(b[t])) || dates[0];
  return {dates, selected: dates.includes(requested) && (exact || both(requested)) ? requested : latest};
}
