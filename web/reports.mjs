const field = document.getElementById('report-search');
const groups = Array.from(document.querySelectorAll('.place-list')).map(list => ({
  list, title:list.previousElementSibling, items:Array.from(list.children)
}));
const normalize = str => str.normalize('NFD').replace(/\p{Mark}/gu,'').toLowerCase().trim();

function search() {
  const term = normalize(field.value);
  let total = 0;
  for (const {list,title,items} of groups) {
    const region = title.tagName === 'H3' ? title.textContent : '';
    for (const li of items) {
      const found = normalize(li.textContent + ' ' + region).includes(term);
      li.hidden = !found;
      if (found) total++;
    }
    list.hidden = items.every(li => li.hidden);
    if (region) title.hidden = list.hidden;
    else list.closest('section').hidden = list.hidden;
  }
  document.getElementById('result-count').textContent = total === 0 ?
    'No matching reports. Try another place or clear your search.' : total + (total === 1 ? ' report' : ' reports');
}
field.parentElement.hidden = false;
field.addEventListener('input',search);
search();
