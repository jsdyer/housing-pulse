import {el,node,edition,choices,table,chart,amount,mark,cash,exportCsv,fail} from './ui.mjs';
import {allMetros,shortMarket,yearChange,rentMatches,comparisonDates,rentPair,unpack,period} from './model.mjs';

const asking = 'Average asking rent', paid = 'Average paid rent', rentUnit = 'CAD/month';
const selected = id => el(id).value;
const isRent = metric => [asking,paid].includes(metric);
const marketName = name => name === allMetros ? 'All metro areas' : shortMarket(name);
const metrics = [asking, paid, 'Rental vacancy rate', 'Starts by intended market'];
let data, status, shareTimer;
const currentSeries = () => data.series[selected('metric')][selected('kind')];
const read = (name,key) => unpack(currentSeries()[name]?.[key]);

function keepMarket(places, old, fallback, avoid) {
  const city = (old || fallback).split(',')[0];
  return places.find(p => p.split(',')[0] === city) ||
    places.find(p => p.startsWith(fallback)) || places.find(p => p !== avoid) || places[0];
}
function setKinds(request) {
  const kinds = Object.keys(data.series[selected('metric')]).sort();
  const preferred = [request?.unit, selected('kind'), 'Apartment - 2 bedrooms', 'Rental · Total units', 'Total units'];
  const unitLabel = k => k.replace('Apartment - No bedroom','Studio apartment')
    .replace(/^(Apartment|House) - (\d)( or more)? bedrooms?$/, (_, type, n, more) =>
      n + (more ? '+' : '') + '-bed ' + type.toLowerCase());
  choices('kind', kinds.map(k => [k,unitLabel(k)]), preferred.find(k => kinds.includes(k)));
  setPlaces(request);
}
function setPlaces(request) {
  const places = Object.keys(currentSeries()).sort((a,b) => a.localeCompare(b,'en-CA'));
  const options = places.map(p => [p, marketName(p)]);
  const left = places.includes(request?.market) ? request.market : keepMarket(places,selected('left'),'Halifax');
  const other = request?.market && left !== allMetros && places.includes(allMetros) ? allMetros :
    keepMarket(places, selected('right'), 'Vancouver', left);
  choices('left',options,left);
  choices('right',options,places.includes(request?.against) ? request.against : other);
  if (!request?.against && selected('left') === selected('right') && places.length > 1) {
    el('right').value = places.find(p => p !== left);
  }
  setPeriods(request?.quarter, Boolean(request?.quarter));
}
function setPeriods(requested = selected('period'), exact = false) {
  const series = currentSeries(), info = data.metrics[selected('metric')];
  const {dates,selected:pick} = comparisonDates(series[selected('left')],series[selected('right')],info.frequency,requested,exact);
  choices('period',dates.map(d => [d,period(d,info.frequency)]),pick);
  for (const option of el('window').options) {
    if (option.value !== 'all') option.textContent = 'Last ' + option.value + ' ' +
      ({Quarterly:'quarters', Monthly:'months', Annual:'years'})[info.frequency];
  }
  render();
}
function choose(request = {}) {
  for (const id of ['left','right','kind','period']) el(id).replaceChildren();
  el('metric').value = Object.hasOwn(data.series,request.measure) ? request.measure : asking;
  el('window').value = ['12','all'].includes(request.window) ? request.window : '24';
  el('budget').value = '';
  setKinds(request);
}
function card(id, when, unit) {
  const geo = selected(id), [value,flag] = read(geo,when);
  el(id).title = geo;
  const box = el(id).closest('article').querySelector('div');
  const change = yearChange(currentSeries()[geo],when,unit === '%');
  const figure = node('p',amount(value,unit),'big');
  if (!Number.isFinite(value)) figure.classList.add('missing');
  if (flag) figure.append(node('sup', mark(flag)));
  const caption = unit === rentUnit ? 'CAD / month' : unit === '%' ? 'vacancy rate' : unit;
  if (Number.isFinite(value)) figure.append(node('small',caption));
  const annual = node('p','No year-over-year comparison','annual-change');
  if (change) {
    const rate = Intl.NumberFormat('en-CA',{maximumFractionDigits:1,signDisplay:'exceptZero'}).format(change.change);
    const text = rate + (unit === '%' ? ' pp' : '%') + mark(change.flag);
    annual.replaceChildren(node('b',text), ' year over year');
  }
  box.replaceChildren(figure,annual);
}
function summary(a,b,when,unit) {
  const [av] = read(a,when), [bv] = read(b,when), target = el('summary');
  target.replaceChildren(node('p', unit === rentUnit ? 'Monthly difference' : 'Difference','over'));
  if (av == null || bv == null) {
    target.append(node('p','One or both values are unavailable for this period.'));
    return;
  }
  const higher = marketName(av > bv ? a : b);
  const gap = node('p',amount(Math.abs(bv-av),unit === '%' ? '' : unit),'big');
  const label = unit === '%' ? 'percentage points' : unit === rentUnit ? 'CAD' : 'units';
  gap.append(node('small',label));
  target.append(gap,node('p',a === b ? 'Same market selected twice' : av === bv ? 'Both markets are equal' : higher + ' is higher'));
}
function rentGaps(kind,places,view) {
  const rows = [...view].reverse().flatMap(t => [...new Set(places)].map(geo => ({
    geo,t,...rentPair(data.series[asking][kind]?.[geo]?.[t],data.series[paid][kind]?.[geo]?.[t])
  })));
  const max = Math.max(1,...rows.flatMap(r => [r.a,r.p]).filter(Number.isFinite));
  const label = (v,flag) => amount(v,rentUnit) + mark(flag);
  const items = rows.map(({geo,t,a,af,p,pf,gap}) => {
    const row = node('article'), track = node('div',undefined,'pair-track');
    const pick = node('button',period(t,'Quarterly') + ' · ' + marketName(geo));
    pick.type = 'button';
    pick.title = 'Set the comparison to this quarter';
    pick.onclick = () => {el('period').value = t; render(); el('period').focus();};
    for (const [name,v] of [['paid',p],['asking',a]]) if (Number.isFinite(v)) {
      const dot = node('i',undefined,name);
      dot.style.left = 100*v/max + '%';
      track.append(dot);
    }
    row.append(pick,track,node('span','Paid ' + label(p,pf) + ' · Asking ' + label(a,af)),
      node('strong',gap === null ? 'No comparable pair' : cash(gap) + ' monthly gap · ' + cash(gap*12) + ' over 12 months'));
    return row;
  });
  el('pairs').replaceChildren(...items);
  el('pairs').scrollTop = 0;
}
function findRents() {
  const first = selected('left'), when = selected('period'), field = el('budget');
  const [reference] = read(first,when);
  const target = field.value === '' ? reference : field.valueAsNumber;
  const box = el('matches');
  el('use-first').disabled = reference == null;
  field.placeholder = reference != null ? cash(reference) : 'Enter amount';
  el('find-label').textContent = [selected('metric'),selected('kind'),period(when,'Quarterly')].join(' · ');
  box.replaceChildren();
  if (!Number.isFinite(target) || !field.validity.valid) {
    el('found').textContent = 'Enter a non-negative monthly amount with up to two decimal places.';
    return;
  }
  const matches = rentMatches(currentSeries(),when,target,first);
  el('found').textContent = matches.length ?
    'Closest to ' + cash(target) + (field.value ? '' : ' in ' + marketName(first)) +
      ' · Select one of ' + matches.length + ' markets to compare with ' + marketName(first) + '.' :
    'No other markets have a value for this selection.';
  for (const {name,rent,difference,flag} of matches) {
    const row = node('button');
    const diff = difference === 0 ? 'Exact match' : cash(Math.abs(difference)) + (difference < 0 ? ' below' : ' above');
    row.append(node('strong',marketName(name)),node('span',cash(rent)+mark(flag)),node('small',diff));
    row.setAttribute('aria-label','Compare with ' + name + ', ' + cash(rent) + mark(flag) + ', ' + diff);
    row.onclick = () => {
      el('right').value = name;
      setPeriods(when,true);
      el('right').focus({preventScroll:true});
      el('comparison').scrollIntoView();
    };
    box.append(row);
  }
  box.scrollTop = 0;
}
function render() {
  const metric = selected('metric'), kind = selected('kind'), info = data.metrics[metric];
  const a = selected('left'), b = selected('right'), when = selected('period'), unit = info.unit;
  const fmt = (geo,t) => {
    const [value,flag] = read(geo,t);
    return amount(value,unit) + mark(flag);
  };
  el('copy-link').hidden = true;
  el('share').querySelector('span').textContent = 'Copy link';
  card('left',when,unit);
  card('right',when,unit);
  summary(a,b,when,unit);
  const months = [...el('period').options].map(o => o.value).reverse().filter(t => t <= when);
  const view = selected('window') === 'all' ? months : months.slice(-Number(selected('window')));
  const label = t => period(t,info.frequency);
  const names = [a,b];
  el('history-title').textContent = metric + ' over time';
  chart(view.map(label),names.map(geo => view.map(t => read(geo,t)[0])),names.map(marketName),
    (k,i) => fmt(names[k],view[i]),unit);
  table('table',['Period',a,b],[...view].reverse().map(t => [label(t),fmt(a,t),fmt(b,t)]));
  el('rents').hidden = el('find-link').hidden = !isRent(metric);
  el('flags').hidden = !isRent(metric) || !names.some(geo => read(geo,when)[1] || yearChange(currentSeries()[geo],when,false)?.flag);
  el('quality').textContent = isRent(metric) ? el('flags').textContent + ' Unavailable cells are left blank in the CSV.' :
    'Brackets show source flags. Unavailable cells are left blank in the CSV.';
  if (isRent(metric)) {
    rentGaps(kind,names,view);
    findRents();
  }
  el('method').textContent = info.frequency + ' observations. ' + info.note +
    (unit === '%' ? ' Changes are in percentage points (pp).' : '');
  const source = 'https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=' + info.table + '01';
  el('tablelink').href = source;
  el('credit').textContent = info.table === '46100092' ?
    'Source: Statistics Canada, Quarterly rent statistics, table 46-10-0092-01. E indicates a value to use with caution; F indicates a value too unreliable to publish.' :
    'Adapted from Canada Mortgage and Housing Corporation, ' + info.note.split('.')[0] + ', ' + label(when) + '. This does not constitute an endorsement by Canada Mortgage and Housing Corporation of this product.';
  el('csv').onclick = () => {
    const columns = ['Period','Measure','Type','Market','Value','Unit','Flag','Source','Credit','Retrieved'];
    // Export source cells without converting withheld values to zero.
    const rows = view.flatMap(t => names.map(geo => {
      const [value,flag] = read(geo,t);
      return [label(t),metric,kind,geo,value,unit,flag,source,el('credit').textContent,status.retrieved];
    }));
    exportCsv(columns,rows,'housing-pulse-' + when);
  };
}
async function share() {
  const url = new URL(location.href);
  url.search = new URLSearchParams({measure:selected('metric'),unit:selected('kind'),
    market:selected('left'),against:selected('right'),quarter:selected('period'),window:selected('window')});
  url.hash = 'content';
  try {
    await navigator.clipboard.writeText(url.href);
    const label = el('share').querySelector('span');
    label.textContent = 'Copied!';
    clearTimeout(shareTimer);
    shareTimer = setTimeout(() => label.textContent = 'Copy link',2200);
  } catch {
    el('link').value = url.href;
    el('copy-link').hidden = false;
    el('link').select();
  }
}
async function start() {
  [data,status] = await edition();
  el('retrieval').textContent = status.count.toLocaleString('en-CA') + ' published observations · Construction history ' +
    status.start + ' to ' + status.end + ' · Retrieved ' + status.retrieved;
  choices('metric',[...new Set([...metrics,...Object.keys(data.metrics)])].filter(key => Object.hasOwn(data.metrics,key)),asking);
  el('metric').onchange = () => setKinds();
  el('kind').onchange = () => setPlaces();
  el('left').onchange = el('right').onchange = () => setPeriods();
  el('period').onchange = el('window').onchange = render;
  el('swap').onclick = () => {
    const first = selected('left');
    el('left').value = selected('right');
    el('right').value = first;
    render();
  };
  el('share').onclick = share;
  el('reset').onclick = () => choose();
  el('budget').oninput = findRents;
  el('use-first').onclick = () => { el('budget').value = ''; findRents(); };
  el('content').hidden = false;
  choose(Object.fromEntries(new URLSearchParams(location.search)));
  el('status').hidden = true;
  if (['#content','#annual','#finder'].includes(location.hash)) el(location.hash.slice(1)).scrollIntoView();
}
start().catch(fail);
