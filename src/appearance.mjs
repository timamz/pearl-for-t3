// Reuse T3's footer control, tooltip and appearance store. The theme itself stays selected.
export function addAppearanceSwitch(source) {
  const usage = [...source.matchAll(/\.includes\(`usage`\)\?null:\(0,([\w$]+)\.jsx\)\(([\w$]+),\{icon:\(0,\1\.jsx\)\([\w$]+,\{\}\),label:[\w$]+\(\{\$_hash:`[^\x60]+`,\$_tree:`Usage`\}\),onClick:[\w$]+\}\)(?=\])/g)];
  const theme = [...source.matchAll(/setAppearanceMode:[\w$]+,setTheme:[\w$]+,setThemeHalf:[\w$]+\}=([\w$]+)\(\)/g)];
  if (usage.length !== 1 || theme.length !== 1 || source.includes('PearlAppearanceButton')) {
    throw Error('Unknown T3 sidebar or theme API');
  }
  const [anchor, runtime, control] = usage[0];
  const useTheme = theme[0][1];
  const render = `
function PearlAppearanceButton() {
  const {appearanceMode,setAppearanceMode} = ${useTheme}();
  const dark = document.documentElement.classList.contains("dark");
  const next = dark ? "light" : "dark";
  const path = dark
    ? "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.4 1.4 M17.6 17.6 19 19 M5 19l1.4-1.4 M17.6 6.4 19 5"
    : "M20.7 13.35A9 9 0 0 1 10.65 3.3a9 9 0 1 0 10.05 10.05Z";
  function change(mode) {
    const root = document.documentElement;
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion:reduce)").matches)
      return setAppearanceMode(mode);
    if (root.hasAttribute("data-pearl-switching")) return;
    root.setAttribute("data-pearl-switching","");
    const transition = document.startViewTransition(() => { setAppearanceMode(mode) });
    transition.finished.finally(() => root.removeAttribute("data-pearl-switching"));
  }
  function followSystem(event) {
    event.preventDefault();
    event.stopPropagation();
    change("system");
  }
  let detach;
  function attach(svg) {
    detach?.();
    const button = svg?.closest("button");
    if (!button) return;
    const onKey = e => {
      if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) followSystem(e);
    };
    button.addEventListener("contextmenu",followSystem);
    button.addEventListener("keydown",onKey);
    detach = () => {
      button.removeEventListener("contextmenu",followSystem);
      button.removeEventListener("keydown",onKey);
    };
    if (button.dataset.pearlLastMode && button.dataset.pearlLastMode !== next &&
        !matchMedia("(prefers-reduced-motion:reduce)").matches) {
      svg.animate([{transform:"rotate(-65deg) scale(.62)",opacity:.45},{transform:"rotate(6deg) scale(1.06)",offset:.78},{transform:"none",opacity:1}],{duration:350,easing:"ease-out"});
    }
    button.dataset.pearlLastMode = next;
  }
  return ${runtime}.jsx(${control}, {
    label: "Switch to " + next + " mode" + (appearanceMode === "system" ? " · Following system" : ""),
    onClick: () => change(next),
    icon: ${runtime}.jsx("svg", {
      ref:attach, "data-pearl-appearance":next, "aria-hidden":true, viewBox:"0 0 24 24",
      width:16, height:16, fill:"none", stroke:"currentColor",
      strokeWidth:1.75, strokeLinecap:"round", strokeLinejoin:"round",
      children: ${runtime}.jsx("path", {d:path})
    })
  });
}
`;
  return source.replace(anchor, () => anchor + ',(0,' + runtime + '.jsx)(PearlAppearanceButton,{})') + '\n' + render;
}
