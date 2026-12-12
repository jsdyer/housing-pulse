import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {orderedAreas,comparison,period,index} from '../web/uk/model.mjs';
import {peers,caution} from '../web/international/model.mjs';

const canada=orderedAreas(JSON.parse(readFileSync('web/data/new-homes.json')));
const uk=orderedAreas(JSON.parse(gunzipSync(readFileSync('web/data/uk/NewPrice.json.gz'))));
test('Vancouver and Glasgow have overlapping prices, both start at zero',()=>{
  const a=canada.find(x=>x.id==='v111955556'),b=uk.find(x=>x.id==='S12000049');
  assert.match(a.name,/^Vancouver/);
  assert.match(b.name,/^Glasgow/);
  assert.equal(b.sourceName,'City of Glasgow');
  const result=comparison(a,b,'60',index('2026-07'),true);
  assert.deepEqual(result.series[0].plot,[0,0]);
  assert.equal(period(result.first),'2021-07');
  assert.equal(result.series.length,61);
  const target=result.series.at(-1).plot[0];
  const list=peers(uk,result.first,result.last,target,'Scotland','S','near');
  assert.equal(list.length,32);
  assert.ok(list.every((row,i)=>!i||Math.abs(row.gap)>=Math.abs(list[i-1].gap)));
  assert.equal(peers(uk,result.first,result.last,target,'Edinburg','S','near')[0].a.id,'S12000036');
});
test('similarity uses both dates and signed UK minus Canada differences',()=>{
  const first=index('2020-01');
  const areas=orderedAreas({areas:{
    E06000001:{name:'First',start:'2020-01',values:[100,120,150],caution:['2020-01']},
    E06000002:{name:'Other',start:'2020-02',values:[200,245]}
  }});
  const list=peers(areas,first,first+2,55,'','local','near');
  assert.deepEqual(list.map(x=>x.gap),[-5]);
  assert.equal(caution(areas[0],first,first+2),true);
  assert.equal(caution(areas[0],first+1,first+2),false);
  assert.deepEqual(peers(areas,first,first,0,'','local','near'),[]);
});
