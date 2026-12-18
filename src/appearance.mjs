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
  const {setAppearanceMode} = ${useTheme}();
  const dark = document.documentElement.classList.contains("dark");
  const next = dark ? "light" : "dark";
  const path = dark
    ? "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.4 1.4 M17.6 17.6 19 19 M5 19l1.4-1.4 M17.6 6.4 19 5"
    : "M20.7 13.35A9 9 0 0 1 10.65 3.3a9 9 0 1 0 10.05 10.05Z";
  return ${runtime}.jsx(${control}, {
    label: "Switch to " + next + " mode",
    onClick: () => setAppearanceMode(next),
    icon: ${runtime}.jsx("svg", {
      "data-pearl-appearance":next, "aria-hidden":true, viewBox:"0 0 24 24",
      width:16, height:16, fill:"none", stroke:"currentColor",
      strokeWidth:1.75, strokeLinecap:"round", strokeLinejoin:"round",
      children: ${runtime}.jsx("path", {d:path})
    })
  });
}
`;
  return source.replace(anchor, () => anchor + ',(0,' + runtime + '.jsx)(PearlAppearanceButton,{})') + '\n' + render;
}
