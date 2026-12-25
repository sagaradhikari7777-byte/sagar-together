// View history is local to the current signed-in household and never includes
// credentials or form contents. Refreshing data does not create a back step.
export function createNavigationTrail(limit = 40) {
  let current = null, previous = [];
  const key = v => JSON.stringify([v.tab, v.activeSheet]);
  return {
    visit(view) {
      const next = structuredClone(view);
      if (current && key(current) !== key(next)) {
        previous.push(current);
        if (previous.length > limit) previous.shift();
      }
      current = next;
    },
    back() {
      if (!previous.length) return null;
      current = previous.pop();
      return structuredClone(current);
    },
    reset() { current = null; previous = []; },
    get length() { return previous.length; },
  };
}

export function isBackSwipe(start, end) {
  const dx = end.x - start.x, dy = end.y - start.y;
  return start.x >= 0 && start.x <= 24 && dx >= 72 && dx > Math.abs(dy) * 1.7;
}

// onDrag and onDrop are optional: they let the page follow the finger, then finish or return.
export function installEdgeBack({canGoBack, goBack, onDrag, onDrop}) {
  let start = null, end = null, horizontal = false, suppressClickUntil = 0, last = null, speed = 0;
  const abandon = () => { if (start && horizontal) onDrop?.(false); start = null; horizontal = false; };
  document.addEventListener('touchstart', event => {
    abandon(); last = null; speed = 0;
    if (event.touches.length !== 1 || !canGoBack()) return;
    const t = event.touches[0];
    if (t.clientX > 24 || event.target.closest('input,select,textarea,[contenteditable=true]')) return;
    start = {x:t.clientX, y:t.clientY}; end = start;
  }, {passive:true, capture:true});
  document.addEventListener('touchmove', event => {
    if (!start) return;
    if (event.touches.length !== 1) { abandon(); return; }
    const t = event.touches[0]; end = {x:t.clientX, y:t.clientY};
    const dx=end.x-start.x, dy=end.y-start.y;
    if (!horizontal) {
      if (Math.abs(dy)>12 && Math.abs(dy)>Math.abs(dx)) { start=null; return; }
      if (dx>12 && dx>Math.abs(dy)*1.7) horizontal=true;
      else if (dx < -12) { start=null; return; }
    }
    if (horizontal) {
      if (event.cancelable) event.preventDefault();
      if (last && event.timeStamp > last.at) speed = (t.clientX - last.x) / (event.timeStamp - last.at);
      last = {x: t.clientX, at: event.timeStamp};
      onDrag?.(Math.max(0, dx));
    }
  }, {passive:false, capture:true});
  document.addEventListener('touchend', event => {
    if (!start) return;
    const t=event.changedTouches[0];
    if(t) end={x:t.clientX,y:t.clientY};
    // Heading back to the edge when letting go means the person changed their mind.
    const accepted=horizontal && isBackSwipe(start,end) && !(onDrag && speed < -.2) && canGoBack();
    if (horizontal) onDrop?.(accepted);
    start=null; horizontal=false;
    if (accepted) {
      if(event.cancelable) event.preventDefault();
      goBack();
      suppressClickUntil=Date.now()+450;
    }
  }, {passive:false,capture:true});
  document.addEventListener('touchcancel',abandon,{passive:true});
  document.addEventListener('click',event=>{
    if(Date.now()<suppressClickUntil){event.preventDefault();event.stopImmediatePropagation();}
  },true);
}
