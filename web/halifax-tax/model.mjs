// Halifax Regional Municipality, Municipal Tax Rates 2026/27.
// https://www.halifax.ca/home-property/property-taxes/tax-rates
// Integer thousandths of a dollar per $100 of residential assessment.
export const edition = '2026/27';
const general = {Urban:687, Suburban:654, Rural:654};
const common = [
  ['Supplementary education',15],
  ['Climate action',16],
  ['Property valuation',10],
  ['Mandatory education',290]
];
export const mapped = {
  transit:['Local transit',95],
  hydrants:['Fire hydrants',14],
  row:['Right of way',8],
  rural:['Rural active transportation',21]
};

export function compareTax({capped, uncapped, area, charges, year}) {
  if (year !== edition || !Object.hasOwn(general, area)) {
    throw new Error('Choose a Halifax residential tax area for '+edition+'.');
  }
  for (const value of [capped, uncapped]) {
    if (!Number.isSafeInteger(value) || value <= 0 || value > 999999999) {
      throw new Error('Enter both assessments in whole dollars from $1 to $999,999,999.');
    }
  }
  if (capped > uncapped) {
    throw new Error('Check which figure is capped. It cannot exceed the same year’s uncapped assessment.');
  }
  if (!Array.isArray(charges) || new Set(charges).size !== charges.length ||
      charges.some(key => !Object.hasOwn(mapped,key) || (key==='rural' && area!=='Rural'))) {
    throw new Error('Check the service charges for this tax area.');
  }
  const lines = [[area+' general',general[area]], ...common, ...charges.map(k=>mapped[k])];
  const rate = lines.reduce((sum,[,value]) => sum+value,0);
  // Round once per scenario to CAD cents, then compare the two estimates.
  const before = Math.round(capped*rate/1000);
  const after = Math.round(uncapped*rate/1000);
  const difference = after-before;
  return {lines, rate, before, after, difference, monthly:Math.round(difference/12)};
}
