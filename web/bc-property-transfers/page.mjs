const left = document.querySelector('#left');
const right = document.querySelector('#right');
const month = document.querySelector('#month');
const metric = document.querySelector('#metric');
const table = document.querySelector('#history');
const selected = document.querySelector('#selected');
const query = new URLSearchParams(location.search);
const currency = new Intl.NumberFormat('en-CA', {style:'currency',currency:'CAD'});
const display = value => value == null ? 'Unavailable' : value.toLocaleString('en-CA');

try {
  const response = await fetch('../data/transfers.json');
  if (!response.ok) throw new Error('Unavailable');
  const places = await response.json();
  const sorted = Object.entries(places).sort((a,b) => a[1].name.localeCompare(b[1].name) || a[1].district.localeCompare(b[1].district));
  for (const [key, place] of sorted) {
    for (const select of [left, right]) select.add(new Option(`${place.name} · ${place.district} (${place.code})`, key));
  }
  const months = [...new Set(sorted.flatMap(([,p]) => Object.keys(p.months)))].sort();
  for (const m of [...months].reverse()) month.add(new Option(m, m));
  left.value = Object.hasOwn(places,query.get('left')) ? query.get('left') : '15-216';
  right.value = Object.hasOwn(places,query.get('right')) ? query.get('right') : '15-311';
  if (months.includes(query.get('month'))) month.value = query.get('month');
  if (query.get('metric') === 'residential') metric.value = 'residential';
  function render(sync) {
    const pair = [places[left.value],places[right.value]];
    const index = metric.value === 'market' ? 0 : 1;
    const label = metric.selectedOptions[0].textContent;
    selected.className = 'kpis';
    selected.replaceChildren(...pair.map(p => {
      const [all,residential,median] = p.months[month.value] ?? [];
      const card = document.createElement('article');
      card.className = 'kpi';
      const amount = document.createElement('strong');
      amount.className = 'big';
      amount.textContent = display(index ? residential : all);
      const detail = document.createElement('p');
      detail.textContent = p.name + ': ' + display(all) + ' market transfers, ' + display(residential) + ' residential. Median FMV (all market transfers): ' +
        (median == null ? 'unavailable' : currency.format(median)) + '.';
      const caption = document.createElement('h3');
      caption.textContent = p.name + ' · ' + month.value;
      card.append(caption,amount,' ' + label.toLowerCase(),detail);
      return card;
    }));
    table.replaceChildren();
    const cap = table.createCaption(); cap.textContent = label + ' by month';
    const row = table.createTHead().insertRow();
    for (const heading of ['Month', ...pair.map(p => p.name+' · '+p.district)]) {
      const cell = document.createElement('th'); cell.scope='col'; cell.textContent=heading; row.append(cell);
    }
    const start = new Date(month.value + '-01T00:00:00Z'); start.setUTCMonth(start.getUTCMonth()-11);
    const periods = months.filter(m => m >= start.toISOString().slice(0,7) && m <= month.value).reverse();
    const max = Math.max(1,...periods.flatMap(m=>pair.map(p=>p.months[m]?.[index] ?? 0)));
    const body = table.createTBody();
    for (const m of periods) {
      const tr = body.insertRow(); tr.insertCell().textContent=m;
      for (const p of pair) {
        const value = p.months[m]?.[index]; const td = tr.insertCell(); td.textContent=display(value);
        if (value != null) {
          const bar = document.createElement('span'); bar.className='bar'; bar.style.width=(100*value/max)+'%'; td.append(bar);
        }
      }
    }
    if (sync) history.replaceState(null,'','?'+new URLSearchParams({left:left.value,right:right.value,month:month.value,metric:metric.value}));
  }
  for (const select of [left,right,month,metric]) select.addEventListener('change',()=>render(true));
  render(false);
} catch {
  selected.textContent='The comparison controls could not load. The published Langley counts and provincial downloads remain available.';
}
