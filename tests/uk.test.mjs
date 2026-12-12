import test from 'node:test';
import assert from 'node:assert/strict';
import {period,index,describe,comparison,ranking,catalogSummary,change,value} from '../web/uk/model.mjs';
const a={id:'E09000001',name:'London',start:'2020-12',values:[100,null,110,...Array(9).fill(105),150]};
const b={id:'W06000015',name:'Cardiff',start:'2021-01',values:[201,202,...Array(9).fill(201),200]};
const c={id:'K02000001',name:'UK',start:'2020-12',values:Array(13).fill(124)};
const areas=describe({areas:{[a.id]:a,[b.id]:b,[c.id]:c}});
test('calendar positions and gaps survive December and missing values',()=>{
  assert.equal(period(index('2020-12')+1),'2021-01');
  assert.equal(index('2020-13'),null);
  assert.equal(value(areas[0],index('2021-01')),null);
  assert.equal(change(12,0),null);
  assert.equal(change(null,100),null);
});
test('common baseline uses observations in both places without filling gaps',()=>{
  const [x,y,z]=areas;
  const result=comparison(x,y,'all',null,true);
  assert.equal(period(result.first),'2021-02');
  assert.deepEqual(result.series[0].plot,[0,0]);
  assert.equal(comparison(x,z,12,null,true).series[1].plot[0],null);
  assert.equal(comparison(x,z,12,null,true).series.at(-1).plot[0],50);
  assert.equal(comparison(x,z,12,null,true).series.length,13);
  assert.equal(comparison(x,z,'all',index('2021-02'),false).series.length,3);
  assert.equal(comparison(x,{...z,start:1,last:2},'all',null,false),null);
});
test('local search excludes national totals and keeps observed changes only',()=>{
  const t=index('2021-12');
  assert.deepEqual(ranking(areas,t,'','local','near',200).map(r=>r.a.name),['Cardiff','London']);
  assert.deepEqual(ranking(areas,t,'','local','up',0).map(r=>r.delta),[50]);
  assert.equal(ranking(areas,t,'w06','W','name',0)[0].a.name,'Cardiff');
  assert.equal(ranking(areas,t,'','all','near',124)[0].a.name,'UK');
});
test('complete company file totals stay separate at shared months',()=>{
  assert.deepEqual(catalogSummary({ccod:{'2026-11':134,'2026-12':145},ocod:{'2026-11':19}}),
     [{month:'2026-11',uk:134,overseas:19}]);
});
