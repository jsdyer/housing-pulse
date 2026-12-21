import test from 'node:test';
import assert from 'node:assert/strict';
import {compareTax} from '../web/halifax-tax/model.mjs';

const urban={year:'2026/27', capped:300000, uncapped:450000, area:'Urban', charges:['transit','hydrants','row']};

test('2026/27 Halifax urban example uses the same eight components twice',()=>{
  const {lines,rate,before,after,difference,monthly}=compareTax(urban);
  assert.deepEqual(lines.map(row=>row[1]),[687,15,16,10,290,95,14,8]);
  assert.equal(rate,1135);
  assert.deepEqual([before,after,difference,monthly],[340500,510750,170250,14188]);
});
test('General and mapped rates can be isolated, and a zero gap remains zero',()=>{
  assert.equal(compareTax({...urban,charges:[]}).rate,1018);
  assert.equal(compareTax({...urban,charges:[],area:'Suburban'}).rate,985);
  const rural=compareTax({...urban,area:'Rural',charges:['rural'],uncapped:300000});
  assert.equal(rural.rate,1006);
  assert.equal(rural.difference,0);
  assert.equal(rural.monthly,0);
});
test('Round annual totals once, before the monthly difference',()=>{
  const pair=compareTax({...urban,capped:100005,uncapped:100006});
  assert.deepEqual([pair.before,pair.after],[113506,113507]);
});
test('Invalid assumptions cannot produce a bill estimate',()=>{
  for (const invalid of [{year:'2027/28'},{area:'Other'},{charges:['rural']},{charges:['row','row']},
      {charges:['typo']},{capped:0},{uncapped:299999},{capped:12.3},{uncapped:NaN},{capped:-1}]) {
    assert.throws(()=>compareTax({...urban,...invalid}));
  }
});
