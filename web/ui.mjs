
export const el = id => document.getElementById(id);
export function node(tag,text,css){
  const obj=document.createElement(tag);
  if(text!==undefined)obj.textContent=text;
  if(css)obj.className=css;
  return obj;
}
export async function edition(){
  const files=await Promise.all(['edition','status'].map(async name=>{
    const response=await fetch('./data/'+name+'.json');
    if(!response.ok)throw new Error('Missing source snapshot');
    return response.json();
  }));
  return files;
}
export function choices(id,items,preferred){
  const input=el(id);
  input.replaceChildren(...items.map(item=>Array.isArray(item)?new Option(item[1],item[0]):new Option(item,item)));
  if([...input.options].some(o=>o.value===preferred))input.value=preferred;
}
export function table(id,head,rows){
  const grid=el(id),thead=node('thead'),tr=node('tr'),tb=node('tbody');
  for(const col of head)tr.append(node('th',col));
  thead.append(tr);
  for(const data of rows){
    const line=node('tr');
    data.forEach((entry,i)=>line.append(node(i?'td':'th',entry)));
    tb.append(line);
  }
  grid.replaceChildren(thead,tb);
}
export function exportCsv(headers,rows,name){
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  const data=[headers,...rows].map(row=>row.map(quote).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));
  const a=node('a');a.href=url;a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
function svg(tag,attrs,text){
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
  Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));
  if(text!==undefined)e.textContent=text;return e;
}
export function fail(){el('status').textContent='The published snapshot could not be read. Reload or open the source linked below.';el('content').hidden=true;}

const decimal = new Intl.NumberFormat('en-CA', {maximumFractionDigits: 2});
export const cash = value => value.toLocaleString('en-CA', {style:'currency', currency:'CAD', minimumFractionDigits:0, maximumFractionDigits:2});
export const mark = flag => flag ? ' [' + flag + ']' : '';
export function amount(value, unit) {
  if (!Number.isFinite(value)) return 'Unavailable';
  if (unit === 'CAD/month') return cash(value);
  return decimal.format(value) + (unit === '%' ? '%' : '');
}

// Keep the chart window fixed while reading earlier points. The slider is the keyboard equivalent.
let redraw;
const plotWidth = new ResizeObserver(entries => {
  if (entries[0].contentRect.width) redraw?.();
});
export function chart(dates, series, labels, format, unit) {
  const host = el('chart'), slider = el('inspect'), legend = el('legend');
  const values = series.flat().filter(Number.isFinite);
  plotWidth.disconnect();
  slider.hidden = !values.length;
  legend.replaceChildren();
  if (!values.length) {
    host.replaceChildren(node('p', 'No comparable values in this window.'));
    return;
  }
  const low = Math.min(...values), high = Math.max(...values);
  const step = 10 ** Math.floor(Math.log10(Math.max(high - low, .1)));
  const tick = [0.2,0.25,0.5,1,2,2.5,5].map(n => n * step).find(n => (high - low) / n <= 4);
  const min = Math.floor(low / tick) * tick, max = Math.max(min + tick, Math.ceil(high / tick) * tick);
  const end = dates.length - 1;
  slider.max = end;
  slider.value = end;
  slider.disabled = !end;
  redraw = () => {
    const width = Math.max(160, host.clientWidth), height = width > 540 ? 242 : 186;
    const axis = 18 + Math.max(amount(min,unit).length, amount(max,unit).length) * 7;
    const last = width - 14;
    const x = i => axis + (last - axis) * i / Math.max(1,end);
    const y = value => height - 31 - (height - 47) * (value - min) / (max - min);
    const plot = svg('svg', {viewBox:'0 0 ' + width + ' ' + height, role:'img',
      'aria-label':labels.join(' and ') + ' from ' + dates[0] + ' to ' + dates.at(-1) + '. Exact values follow in the table.'});
    const line = (x1,y1,x2,y2,stroke) => svg('line',{x1,y1,x2,y2,stroke});
    const text = (x,y,align,value) => svg('text',{x,y,'text-anchor':align,fill:'var(--muted)','font-size':12},value);
    for (let i=0; i<=Math.round((max-min)/tick); i++) {
      const n = min + tick*i;
      plot.append(line(axis,y(n),last,y(n),'var(--rule)'), text(axis-10,y(n)+4,'end',amount(n,unit)));
    }
    const stops = Math.min(end, Math.max(1, Math.floor((last-axis)/106)));
    for (let step=0; step<=stops; step++) {
      const index = stops ? Math.round(end * step/stops) : 0;
      plot.append(text(x(index),height-7,step===0?'start':step===stops?'end':'middle',dates[index]));
    }
    const cursor = line(0,10,0,height-31,'#657787');
    cursor.setAttribute('stroke-dasharray','3 4');
    plot.append(cursor);
    const markers = series.map((points,k) => {
      const stroke = k ? 'var(--second)' : 'var(--accent)';
      let path = '';
      points.forEach((v,i) => {
        if (!Number.isFinite(v)) return;
        const continuous = Number.isFinite(points[i-1]);
        path += (continuous ? 'L' : 'M') + x(i) + ' ' + y(v) + ' ';
        if (end < 48 || (!continuous && !Number.isFinite(points[i+1]))) {
          plot.append(svg('circle', {cx:x(i),cy:y(v),r:3,fill:stroke}));
        }
      });
      const marker = svg('circle',{r:5,stroke:'white','stroke-width':2,fill:stroke});
      plot.append(svg('path',{d:path,fill:'none',stroke,'stroke-width':2.75,'stroke-linejoin':'round','stroke-dasharray':k?'7 4':'none'}),marker);
      return marker;
    });
    function inspect(i) {
      slider.value = i;
      cursor.setAttribute('x1',x(i));
      cursor.setAttribute('x2',x(i));
      markers.forEach((m,k) => {
        const v = series[k][i];
        m.setAttribute('visibility', Number.isFinite(v) ? 'visible' : 'hidden');
        if (Number.isFinite(v)) {
          m.setAttribute('cx',x(i));
          m.setAttribute('cy',y(v));
        }
      });
      const rows = labels.map((name,k) => name + ' ' + format(k,i));
      slider.setAttribute('aria-valuetext', [dates[i], ...rows].join(', '));
      legend.replaceChildren(node('strong',dates[i]), ...rows.map(row => node('span',row)));
    }
    slider.oninput = () => inspect(Number(slider.value));
    plot.onpointermove = plot.onpointerdown = event => {
      const ratio = (event.clientX - plot.getBoundingClientRect().left - axis)/(last-axis);
      inspect(Math.min(end,Math.max(0,Math.round(ratio * end))));
    };
    host.replaceChildren(plot);
    inspect(Number(slider.value));
  };
  redraw();
  plotWidth.observe(host);
}
