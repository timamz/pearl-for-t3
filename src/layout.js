// Attach to the existing sidebar. Navigation, shortcuts, project selection and model
// selection continue to run through T3's own controls.
const root = document.documentElement;
const key = 'pearl.sidebar.compact';
let compact = true;
try { compact = localStorage.getItem(key) !== 'false'; } catch {}
let active;
function button(label, path) {
  const el = document.createElement('button');
  el.type = 'button';
  el.title = label;
  el.setAttribute('aria-label', label);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  const line = document.createElementNS(svg.namespaceURI,'path');
  line.setAttribute('d', path);
  svg.append(line);
  el.append(svg);
  return el;
}
function mount(input) {
  const group = input.closest('[data-slot="sidebar-group"]');
  const bar = group?.firstElementChild;
  const actions = bar?.lastElementChild;
  const field = bar?.firstElementChild;
  if (!field?.contains(input) || !actions?.querySelector('[data-slot="sidebar-menu-button"]')) return;
  const find = button('Search threads', 'M17 10.5a6.75 6.75 0 1 1-13.5 0 6.75 6.75 0 1 1 13.5 0 M15.3 15.4 21 21');
  find.dataset.pearlFind = '';
  const toggle = button('Compact thread list', 'M4 6h16 M4 12h16 M4 18h16');
  toggle.dataset.pearlDensity = '';
  toggle.prepend(document.createTextNode('Threads'));
  const apply = () => {
    group.closest('[data-slot="sidebar-inner"]').dataset.pearlCompact = String(compact);
    toggle.setAttribute('aria-pressed',String(compact));
    toggle.title = compact ? 'Show thread details' : 'Use compact threads';
    toggle.querySelector('path').setAttribute('d',compact?'M4 5h16 M4 9h10 M4 15h16 M4 19h10':'M4 6h16 M4 12h16 M4 18h16');
  };
  toggle.addEventListener('click',()=>{
    const list = group.closest('[data-slot="sidebar-inner"]');
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rows = reduce ? [] : [...list.querySelectorAll('[data-thread-item]')].filter(el=>el.checkVisibility({contentVisibilityAuto:true}));
    const tops = rows.map(el=>el.getBoundingClientRect().top);
    compact = !compact;
    apply();
    const deltas = rows.map((el,i)=>tops[i]-el.getBoundingClientRect().top);
    rows.forEach((el,i)=>{
      if (deltas[i] && Math.abs(deltas[i]) < innerHeight)
        el.animate([{translate:'0 '+deltas[i]+'px'}, {translate:'0 0'}],{duration:240,easing:'cubic-bezier(.2,.8,.25,1)'});
    });
    try { localStorage.setItem(key,String(compact)); } catch {}
  });
  find.addEventListener('click',()=>{input.focus({preventScroll:true});input.select()});
  group.dataset.pearlGroup = '';
  bar.dataset.pearlBar = '';
  field.dataset.pearlField = '';
  actions.dataset.pearlActions = '';
  actions.prepend(find);
  group.append(toggle);
  apply();
  const observer = new ResizeObserver(([entry]) => {
    group.toggleAttribute('data-pearl-wide',entry.contentRect.width >= 212);
  });
  observer.observe(group);
  active = {input, find, toggle, observer, group};
}
function sync() {
  if (active?.input.isConnected && active.find.isConnected && active.toggle.isConnected) return;
  if (active) {
    active.observer.disconnect();
    active.find.remove();
    active.toggle.remove();
    active = null;
  }
  const input = document.querySelector('[data-slot="sidebar-inner"] [data-slot="sidebar-group"] input[role="combobox"]');
  if (input) mount(input);
}
// Only remount when React replaces the sidebar, never on streamed text changes.
const observer = new MutationObserver(() => {
  if (active?.input.isConnected && active.find.isConnected && active.toggle.isConnected) return;
  sync();
});
observer.observe(document.getElementById('root'), {subtree:true,childList:true});
sync();

// Give long prompts the full width. Use hysteresis so a width change cannot
// cause a two-line draft to keep switching between the two layouts.
function sizeDraft(editor) {
  const surface = editor.closest('[data-chat-composer-surface]');
  if (!surface || surface.closest('[data-chat-composer-stack]')?.querySelector('h1')) return;
  const lineHeight = parseFloat(getComputedStyle(editor).lineHeight);
  if (!lineHeight) return;
  const lines = (editor.scrollHeight - 8) / lineHeight;
  if (lines > 2.45) surface.toggleAttribute('data-pearl-expanded',true);
  if (lines < 1.4 && editor.textContent.length < 52) surface.removeAttribute('data-pearl-expanded');
}
const drafts = new ResizeObserver(entries=>entries.forEach(({target})=>sizeDraft(target)));
const observed = new WeakSet();
function followEditor(event) {
  const editor = event.target.closest?.('.composer-tiptap');
  if (!editor) return;
  if (!observed.has(editor)) {
    observed.add(editor);
    drafts.observe(editor);
  }
  if (event.type === 'input' || event.type === 'focusin') requestAnimationFrame(()=>{if(editor.isConnected)sizeDraft(editor)});
}
document.addEventListener('focusin',followEditor);
document.addEventListener('input',followEditor);

// Chromium has no caret-width property. Paint next to the editable DOM so the
// editor retains ownership of text, selections, undo and IME composition.
function followCaret(editor) {
  const host = editor.parentElement;
  const events = new AbortController();
  const options = {signal:events.signal};
  let composing = false, frame, blink;
  function clear() {
    clearTimeout(blink);
    host.removeAttribute('data-pearl-caret');
  }
  function paint() {
    frame = 0;
    if (!editor.isConnected) return stop();
    const selection = document.getSelection();
    if (composing || !document.hasFocus() || document.activeElement !== editor ||
        !selection?.isCollapsed || !selection.rangeCount || !editor.contains(selection.focusNode)) return clear();
    const range = selection.getRangeAt(0);
    let rect = range.getBoundingClientRect();
    // ProseMirror represents an empty paragraph with a trailing line break.
    if (!rect.height) {
      const br = range.startContainer.childNodes[range.startOffset];
      if (br?.nodeName !== 'BR') return clear();
      rect = br.getBoundingClientRect();
    }
    const view = editor.getBoundingClientRect();
    if (!rect.height || rect.top < view.top || rect.bottom > view.bottom ||
        rect.left < view.left || rect.left > view.right) return clear();
    const origin = host.getBoundingClientRect();
    host.style.setProperty('--caret-x', (Math.round(rect.left - origin.left) - 1) + 'px');
    host.style.setProperty('--caret-y', Math.round(rect.top - origin.top) + 'px');
    host.style.setProperty('--caret-height', rect.height + 'px');
    clearTimeout(blink);
    host.dataset.pearlCaret = 'steady';
    blink = setTimeout(()=>{host.dataset.pearlCaret='blink'},530);
  }
  function queue() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  const size = new ResizeObserver(queue);
  size.observe(editor);
  document.addEventListener('selectionchange',queue,options);
  window.addEventListener('blur',clear,options);
  window.addEventListener('focus',queue,options);
  editor.addEventListener('scroll',queue,options);
  editor.addEventListener('input',queue,options);
  editor.addEventListener('compositionstart',()=>{composing=true;clear()},options);
  editor.addEventListener('compositionend',()=>{composing=false;queue()},options);
  function stop() {
    events.abort();
    size.disconnect();
    cancelAnimationFrame(frame);
    clear();
    for (const prop of ['--caret-x','--caret-y','--caret-height']) host.style.removeProperty(prop);
  }
  editor.addEventListener('blur',stop,options);
  queue();
}
document.addEventListener('focusin',event=>{
  if (event.target.matches?.('.composer-tiptap[contenteditable=true]')) followCaret(event.target);
});

// Keep panel state in T3. Focus mode temporarily removes the surrounding panes
// from layout without closing a terminal, a preview, or the user's sidebar.
const desktop = matchMedia('(min-width:768px)');
const reduceMotion = matchMedia('(prefers-reduced-motion:reduce)');
const focusPath = 'M9 4H6a2 2 0 0 0-2 2v3 M15 4h3a2 2 0 0 1 2 2v3 M4 15v3a2 2 0 0 0 2 2h3 M20 15v3a2 2 0 0 1-2 2h-3';
const restorePath = 'M4 9h3a2 2 0 0 0 2-2V4 M15 4v3a2 2 0 0 0 2 2h3 M4 15h3a2 2 0 0 1 2 2v3 M15 20v-3a2 2 0 0 1 2-2h3';
const focusButton = button('Focus mode', focusPath);
focusButton.dataset.pearlFocusButton = '';
const mac = navigator.platform.startsWith('Mac');
focusButton.setAttribute('aria-keyshortcuts', (mac?'Meta':'Control')+'+Shift+.');
const focused = () => root.hasAttribute('data-pearl-focus');
function setFocusMode(on) {
  if (on && (!desktop.matches || !focusButton.isConnected ||
      focusButton.closest('[data-chat-column-maximized-away=true]'))) return;
  root.toggleAttribute('data-pearl-focus',on);
  const label = on ? 'Exit Focus mode' : 'Focus mode';
  focusButton.setAttribute('aria-label',label);
  focusButton.setAttribute('aria-pressed',String(on));
  focusButton.title = label + (mac ? ' (⌘⇧.)' : ' (Ctrl+Shift+.)');
  focusButton.querySelector('path').setAttribute('d',on?restorePath:focusPath);
}
focusButton.addEventListener('click',()=>setFocusMode(!focused()));
setFocusMode(false);
desktop.addEventListener('change',()=>{if (!desktop.matches) setFocusMode(false)});
document.addEventListener('keydown',event=>{
  if (event.defaultPrevented || event.isComposing || event.repeat || !desktop.matches ||
      !focusButton.isConnected || document.querySelector('[role=dialog],[role=menu],[role=listbox]')) return;
  if (event.code==='Period' && event.shiftKey && !event.altKey && (mac?event.metaKey:event.ctrlKey)) {
    event.preventDefault();
    event.stopPropagation();
    setFocusMode(!focused());
  } else if (event.key==='Escape' && focused() && !event.target.closest('.xterm,[aria-expanded=true]')) {
    event.preventDefault();
    event.stopPropagation();
    setFocusMode(false);
  }
},true);

let serversOpen = false;
try { serversOpen = localStorage.getItem('pearl.servers.open') === 'true' } catch {}
function serverDisclosure(section) {
  const heading = section.querySelector('h3');
  if (!heading || heading.querySelector('[data-pearl-servers]')) return;
  const disclosure = button('Servers','M9 6l6 6-6 6');
  disclosure.dataset.pearlServers = '';
  const label = heading.textContent.trim();
  disclosure.append(document.createTextNode(label));
  function update() {
    section.toggleAttribute('data-pearl-folded', !serversOpen);
    disclosure.setAttribute('aria-expanded',String(serversOpen));
    disclosure.setAttribute('aria-label',label);
    disclosure.title = (serversOpen?'Collapse ':'Expand ') + label;
  }
  disclosure.addEventListener('click',()=>{
    serversOpen = !serversOpen;
    try {localStorage.setItem('pearl.servers.open',String(serversOpen))} catch {}
    update();
  });
  heading.replaceChildren(disclosure);
  update();
}

// Update the shadow only at the scroll edges, never once per streamed token.
const serverSelector='[data-thread-details-block-id=servers] section[aria-labelledby=thread-details-servers-heading]';
const scrollSelector='[data-workspace-area=conversation] [data-workspace-focus-default]';
const trackedScroll = new WeakMap();
function watchScroll(view) {
  if (trackedScroll.has(view)) return;
  const column=view.closest('[data-chat-column]');
  if (!column) return;
  const update=()=>{
    if (!view.isConnected) {
      resize.disconnect();
      view.removeEventListener('scroll',update);
      trackedScroll.delete(view);
      return;
    }
    column.toggleAttribute('data-pearl-scrolled',view.scrollTop>5);
    column.toggleAttribute('data-pearl-above-end',view.scrollHeight-view.clientHeight-view.scrollTop>6);
  };
  view.addEventListener('scroll',update,{passive:true});
  const resize=new ResizeObserver(update);
  trackedScroll.set(view,resize);
  resize.observe(view);
  if(view.firstElementChild)resize.observe(view.firstElementChild);
  update();
}
const shellSizes = new WeakMap();
const spring = 'cubic-bezier(.2,.85,.25,1.09)';
function arrive(el,offset=4) {
  if (!el || reduceMotion.matches || root.dataset.themeId!=='pearl') return;
  el.animate([{translate:'0 '+offset+'px',opacity:.8},{translate:'0 0',opacity:1}],
    {duration:230,easing:spring});
}
const shells=new ResizeObserver(entries=>{
  for (const entry of entries) {
    const el=entry.target, height=entry.contentRect.height;
    const before=shellSizes.get(el);
    shellSizes.set(el,height);
    if(before>0 && height>0 && Math.abs(height-before)>5 && el.matches(':focus-within'))
      arrive(el,Math.max(-10,Math.min(height-before,10)));
  }
});
const watchSelector='[data-chat-header] [data-workspace-titlebar-controls],'+serverSelector+','+scrollSelector+',[data-slot=composer-shell],[data-thread-details-panel],[data-workspace-area=panel]';
function enhance(el) {
  if(el.hasAttribute('data-workspace-titlebar-controls')) {
    if(!document.getElementById('pearl-controls') && el.closest('[data-chat-header]') && !el.contains(focusButton)) el.prepend(focusButton);
  } else if(el.matches(serverSelector)) serverDisclosure(el);
  else if(el.matches(scrollSelector)) watchScroll(el);
  else if(el.matches('[data-slot=composer-shell]')) shells.observe(el);
  else arrive(el);
}
function discover(el) {
  if (el.nodeType!==1) return;
  if(el.matches(watchSelector)) enhance(el);
  el.querySelectorAll(watchSelector).forEach(enhance);
}
const app = document.getElementById('root');
let route=location.pathname;
const workspaceObserver=new MutationObserver(records=>{
  for(const record of records) for(const node of record.addedNodes) discover(node);
  if(focused() && !focusButton.isConnected) setFocusMode(false);
  if(route!==location.pathname) {
    route=location.pathname;
    arrive(document.querySelector('[data-workspace-area=conversation]'),6);
  }
});
workspaceObserver.observe(app,{childList:true,subtree:true});
discover(app);
