import {compareTax, mapped} from './model.mjs';

const get=id=>document.getElementById(id);
const money=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD'});
const amount=cents=>money.format(cents/100);
const rate=value=>'$'+(value/1000).toFixed(3);
const choices=get('choices');
const area=get('area');
const edition=choices.dataset.edition;
const dollars=new Intl.NumberFormat('en-CA',{style:'currency',currency:'CAD',maximumFractionDigits:0});
if(matchMedia('(max-width:800px)').matches) document.querySelector('.estimate details').open=false;

function setCharges(example){
  const items=[];
  for(const [key,[name,value]] of Object.entries(mapped)){
    if(key==='rural' && area.value!=='Rural') continue;
    const check=document.createElement('input');
    check.type='checkbox';
    check.value=key;
    check.checked=example;
    const label=document.createElement('label');
    const cost=document.createElement('span');
    cost.textContent=rate(value);
    label.append(check,name,cost);
    items.push(label);
  }
  get('charges').replaceChildren(...items);
}

function render(example=false){
  const capped=get('capped').valueAsNumber;
  const uncapped=get('uncapped').valueAsNumber;
  const charges=Array.from(get('charges').querySelectorAll('input:checked'),item=>item.value);
  get('kind').textContent=area.value+(example?' example':' comparison')+' · '+edition;
  try{
    const result=compareTax({capped,uncapped,area:area.value,charges,year:edition});
    get('change').textContent=result.difference?amount(result.monthly)+' more per month':'No monthly difference';
    get('annual').textContent=amount(result.difference)+' difference per year across the selected charges.';
    get('low').textContent='on '+dollars.format(capped);
    get('high').textContent='on '+dollars.format(uncapped);
    get('before').textContent=amount(result.before);
    get('after').textContent=amount(result.after);
    get('bar').style.width=(100*capped/uncapped)+'%';
    get('formula').textContent='For each estimate, divide the assessment by 100 and multiply by '+rate(result.rate)+'. The monthly difference is the annual change divided by 12.';
    const lines=[];
    for(const [label,value] of result.lines){
      const term=document.createElement('dt'), cost=document.createElement('dd');
      term.textContent=label;
      cost.textContent=rate(value);
      lines.push(term,cost);
    }
    get('lines').replaceChildren(...lines);
    get('total').textContent=rate(result.rate);
    get('answer').hidden=false;
    get('alert').hidden=true;
  }catch(error){
    get('alert').textContent=error.message;
    get('alert').hidden=false;
    get('answer').hidden=true;
  }
}

choices.addEventListener('submit',event=>event.preventDefault());
choices.addEventListener('input',event=>{
  if(event.target===area) setCharges(false);
  render();
});
choices.addEventListener('reset',event=>{
  event.preventDefault();
  area.selectedIndex=0;
  for(const key of ['capped','uncapped']) get(key).value=get(key).defaultValue;
  setCharges(true);
  render(true);
});
get('clear').onclick=()=>{
  get('capped').value=get('uncapped').value='';
  get('capped').focus();
  render();
};
choices.reset();
