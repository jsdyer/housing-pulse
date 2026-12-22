import test from 'node:test';
import assert from 'node:assert/strict';
import {unpack,datesFor,period} from '../web/model.mjs';
test('preserve survey frequency and gaps',()=>{assert.deepEqual(datesFor('2025-10','2026-04','Quarterly'),['2025-10','2026-01','2026-04']);assert.deepEqual(datesFor('2024','2026','Annual'),['2024','2025','2026']);assert.equal(period('2026-04','Quarterly'),'2026 Q2');});
test('quality and missing observations',()=>{assert.deepEqual(unpack([null,'F']),[null,'F']);assert.deepEqual(unpack(0),[0,'']);});

import {rentPair} from '../web/model.mjs';
test('rent gaps retain suppression and can be negative',()=>{
 assert.equal(rentPair([null,'F'],1200).gap,null);
 assert.equal(rentPair([null,'F'],1200).af,'F');
 assert.equal(rentPair(1100,1200).gap,-100);
});

import {allMetros, shortMarket, comparisonDates, yearChange, rentMatches} from '../web/model.mjs';
test('rent finder excludes the aggregate, first market and withheld figures, retaining caution flags', () => {
  const markets = {A:{Q:1200}, B:{Q:1150}, C:{Q:[1100,'E']}, D:{Q:[null,'F']}, [allMetros]:{Q:1125}};
  assert.deepEqual(rentMatches(markets,'Q',1125,'A'), [
    {name:'C',rent:1100,flag:'E',difference:-25},
    {name:'B',rent:1150,flag:'',difference:25}
  ]);
  assert.deepEqual(rentMatches(markets,'absent',1000,'A'),[]);
  assert.equal(shortMarket('Ottawa - Gatineau (Quebec part), Census metropolitan area (CMA)'), 'Ottawa - Gatineau (Quebec part)');
});
test('annual changes require a like period and use percentage points for vacancy', () => {
  const s = {'2023-04':[1000,'E'],'2024-04':1120,'2024-07':1200};
  assert.equal(yearChange(s,'2024-04',false).flag, 'E');
  assert.equal(Math.round(yearChange(s,'2024-04',false).change),12);
  assert.equal(yearChange(s,'2024-07',false),null);
  assert.equal(yearChange({2023:[null,'F'],2024:5},'2024',false),null);
  assert.equal(yearChange({2023:0,2024:5},'2024',false),null);
  assert.equal(yearChange({2023:0,2024:5},'2024',true).change,5);
});
test('fresh comparisons use a common numeric period and links can recall a missing one', () => {
  const a = {2024:10, 2025:11, 2026:12}, b = {2024:0,2026:[null,'F']};
  assert.equal(comparisonDates(a,b,'Annual').selected,'2024');
  assert.equal(comparisonDates(a,b,'Annual','2025',true).selected,'2025');
  assert.equal(comparisonDates(a,b,'Annual','1900',true).selected,'2024');
});
