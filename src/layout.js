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
