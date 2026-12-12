import {period} from './model.mjs';
const colours=['#12628a','#b04e20'];
function tag(name,attrs,text){
  const n=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
  if(text!=null)n.textContent=text;
  return n;
}
export function chart(box,series,label,fmt,select){
  const w=Math.max(220,box.clientWidth),h=w<500?224:272;
  const l=w<400?60:72,r=w-10,top=14,bottom=h-30;
  const points=series.flatMap(s=>s.plot).filter(v=>v!=null);
  if(!points.length){box.textContent='No comparable data.';return ()=>{};}
  const low=Math.min(...points),high=Math.max(...points);
  const pad=(high-low)*.09||Math.max(1,Math.abs(high)*.04);
  const floor=low>=0?Math.max(0,low-pad):low-pad,ceil=high+pad;
  const x=i=>series.length===1?(l+r)/2:l+i*(r-l)/(series.length-1);
  const y=v=>bottom-(v-floor)/(ceil-floor)*(bottom-top);
  const svg=tag('svg',{viewBox:'0 0 '+w+' '+h,role:'img','aria-label':label});
  for(let i=0;i<5;i++){
    const v=floor+(ceil-floor)*i/4;
    svg.append(tag('line',{x1:l,x2:r,y1:y(v),y2:y(v),stroke:'#cfdee4'}),
      tag('text',{x:l-5,y:y(v)+4,'text-anchor':'end','font-size':11,fill:'#355565'},fmt(v)));
  }
  if(low<0&&high>0)svg.append(tag('line',{x1:l,x2:r,y1:y(0),y2:y(0),stroke:'#7f9199'}));
  const ticks=Math.min(series.length,Math.max(2,Math.floor((r-l)/96)));
  for(let i=0;i<ticks;i++){
    const idx=Math.round((series.length-1)*i/Math.max(ticks-1,1));
    svg.append(tag('text',{x:x(idx),y:h-7,'font-size':11,fill:'#355565',
      'text-anchor':ticks===1?'middle':!i?'start':i===ticks-1?'end':'middle'},period(series[idx].t)));
  }
  for(const [k,c] of colours.entries()){
    let path='',connected=false;
    series.forEach((s,i)=>{
      const v=s.plot[k];
      if(v==null){connected=false;return;}
      if(!connected&&series[i+1]?.plot[k]==null)
        svg.append(tag('circle',{cx:x(i),cy:y(v),r:3,fill:c}));
      path+=(connected?'L':'M')+x(i).toFixed(2)+' '+y(v).toFixed(2)+' ';
      connected=true;
    });
    svg.append(tag('path',{d:path,fill:'none',stroke:c,'stroke-width':2.6,'stroke-linejoin':'round',
      'stroke-dasharray':k?'7 4':'none'}));
  }
  const cursor=tag('line',{y1:top,y2:bottom,stroke:'#173548','stroke-dasharray':'2 3'});
  const dots=colours.map(c=>tag('circle',{r:5,fill:c,stroke:'white','stroke-width':1.8}));
  svg.append(cursor,...dots);
  const choose=e=>{
    const rect=svg.getBoundingClientRect();
    const i=Math.round(((e.clientX-rect.left)*w/rect.width-l)/(r-l)*(series.length-1));
    select(Math.max(0,Math.min(i,series.length-1)));
  };
  svg.onpointerdown=choose;
  svg.onpointermove=e=>{if(e.buttons===1||e.pointerType==='touch')choose(e);};
  box.replaceChildren(svg);
  return i=>{
    cursor.setAttribute('x1',x(i));cursor.setAttribute('x2',x(i));
    dots.forEach((dot,k)=>{
      const v=series[i].plot[k];
      dot.setAttribute('display',v==null?'none':'inline');
      if(v!=null){dot.setAttribute('cx',x(i));dot.setAttribute('cy',y(v));}
    });
  };
}
