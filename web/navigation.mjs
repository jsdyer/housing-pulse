// Keep the active destination in view when the navigation needs horizontal scrolling.
const strip = document.querySelector('.market-tabs');
function showCurrent() {
  const link = strip.querySelector('[aria-current=page]');
  if (!link) return;
  const edge = link.getBoundingClientRect();
  if (edge.left < 0 || edge.right > strip.clientWidth) {
    strip.scrollLeft += edge.left + edge.width/2 - strip.clientWidth/2;
  }
}
if (strip) {
  document.fonts.ready.then(showCurrent);
  new MutationObserver(showCurrent).observe(strip,{subtree:true,attributeFilter:['aria-current']});
}
