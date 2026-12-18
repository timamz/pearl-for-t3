import {
  readFileSync as read,
  writeFileSync,
  renameSync,
  existsSync,
  mkdirSync,
  utimesSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = fileURLToPath(new URL(".", import.meta.url));
const root = resolve(here, "../.."),
  state = join(root, ".classic");
const sha = (s) => createHash("sha256").update(s).digest("hex");
const load = (p) => read(p, "utf8");
const json = (p) => JSON.parse(load(p));
const local = (name) => join(here, name);
const original = (hash) => local("originals/" + hash);
const manifest = json(join(state, "current.json"));
function put(path, data) {
  const tmp = path + ".trio-" + process.pid;
  writeFileSync(tmp, data, { flag: "wx" });
  renameSync(tmp, path);
}
function unique(source, re, label) {
  const hits = [...source.matchAll(re)];
  if (hits.length !== 1)
    throw Error("Expected one " + label + ", found " + hits.length);
  return hits[0];
}
function patchPicker(src) {
  // Resolve the same helpers Classic uses for its own list, including on linked hosts.
  const match = (re, key) => unique(src, re, key)[1];
  const react = match(
    /([\w$]+)\.createContext\)\(\{modelLabel:/g,
    "React context",
  );
  const jsx = match(
    /([\w$]+)\.jsx\)\(`span`,\{"data-chat-provider-model-picker-icon"/g,
    "JSX runtime",
  );
  const icon = match(
    /\.jsx\)\(([\w$]+),\{driverKind:\w+\.driverKind,displayName:\w+\.displayName,accentColor:\w+\.accentColor,acpRegistryAgentId:[^}]{1,140},showBadge:/g,
    "provider icon",
  );
  const selectable = match(
    /\.option\.slug===`antigravity-default`\?!1:([\w$]+)\(\w+\.entry\)\?!0:/g,
    "availability",
  );
  const resolveModel = match(
    /if\(!\w+\)return null;let \w+=([\w$]+)\(\w+\.driverKind,\w+,\w+\);return \w+\?/g,
    "model resolution",
  );
  const active = match(
    /function ([\w$]+)\(\w+\)\{if\(\w+\.driverKind===`antigravity`&&\w+\.model===`antigravity-default`\)/g,
    "active model",
  );
  const keys = unique(
    src,
    /\.keyCode===229\|\|([\w$]+)\(\w+\)\)return;let \w+=([\w$]+)\(\w+,\w+,\{platform:navigator.platform,context:\w+\}\);if\(\w+===`modelPicker.previousProvider`/g,
    "keybindings",
  );
  const jump = match(
    /let \w+=([\w$]+)\(\w+\?\?``\);if\(\w+===null\)return;\w+\.preventDefault/g,
    "model jump",
  );
  const native = match(
    /createContext\)\(\{modelLabel:``\}\),([\w$]+)=\(0,\w+\.memo\)\(function\(\w+\)\{/g,
    "picker",
  );
  const exp = unique(src, /export\{[^}]+\};/g, "module exports")[0];
  if (
    !exp.includes(native + " as ") ||
    !src.includes("instanceEntries:") ||
    !src.includes("onInstanceModelChange:")
  )
    throw Error("Unknown picker API");
  const adapter = load(local("switcher.js"));
  const css = JSON.stringify(load(local("switcher.css")));
  const code = `
/* Classic Trio */
${adapter}
const TrioToolbar=createComposerSwitcher({
  jsx:${jsx}.jsx,jsxs:${jsx}.jsxs,Icon:${icon},selectable:${selectable},
  resolveModel:${resolveModel},resolveActive:${active},resolveShortcut:${keys[2]},
  jumpIndex:${jump},isEditing:${keys[1]},
  useRef:${react}.useRef,useEffect:${react}.useEffect,styles:${css}
});
const TrioPicker=${react}.memo(function TrioPicker(props){
  const trigger=${jsx}.jsx(${native},props);
  return props.isComposerOwned ? ${jsx}.jsx(TrioToolbar,{props,trigger}) : trigger;
});
`;
  return src.replace(
    exp,
    () => code + exp.replace(native + " as ", "TrioPicker as "),
  );
}
function trioContextMeter(runtime, usage, hasContextRow) {
  if (!Number.isFinite(usage?.usedTokens)) return null;
  const used = Math.max(0, usage.usedTokens);
  const max = usage.maxTokens;
  const pct = Number.isFinite(max) && max > 0 ? Math.min(100, used / max * 100) : null;
  const count = (n) => n.toLocaleString("en-US");
  const compact = (n) => Intl.NumberFormat("en-US", {notation:"compact", maximumFractionDigits:1}).format(n);
  const summary = pct === null ? compact(used) : pct > 0 && pct < 1 ? "<1%" : Math.round(pct) + "%";
  const detail = "Context · " + count(used) + (pct === null ? "" : " / " + count(max)) + " tokens used";
  return runtime.jsxs("span", {
    "data-trio-context": hasContextRow ? "below" : "inline",
    "aria-label": detail, title: detail, role: "img",
    children: [
      runtime.jsx("span", {children: "Context"}),
      pct !== null && runtime.jsx("span", {
        "data-trio-track": "",
        children: runtime.jsx("span", { style: {
          width: pct + "%",
          backgroundColor: pct >= 90 ? "#ff987c" : pct >= 75 ? "#f4c48f" : "currentColor",
        } }),
      }),
      summary,
    ],
  });
}
function patchChat(src) {
  // Keep keyboard dictation and its stop control available while recording.
  const mic = unique(src, /(\w+)\.available\|\|(\w+)\|\|\1\.busyElsewhere/g, "composer microphone");
  src = src.replace(mic[0], () => mic[1] + '.state.phase!=="idle"||' + mic[2]);

  // Use the same machine metadata and icon as the composer's host chooser.
  const env = unique(src, /availableEnvironments:(\w+),noProject:\w+,trailing:/g, "environment list")[1];
  const head = unique(src, /activeThreadEnvironmentId:(\w+)\.environmentId,activeThreadId:\1\.id,/g, "thread header");
  const icon = unique(src, /"data-composer-context-control":!0,children:\[\(0,(\w+|\$)\.jsx\)\((\w+),\{kind:\w+\?\.machine/g, "machine icon");
  const title = unique(src, /(\w+)=(\w+)&&\(!\2\.isScratch\|\|(\w+)\)\?(\(0,[\w$]+\.jsx\)\(\w+,\{children:\(0,[\w$]+\.jsx\)\(\w+,\{render:[^;]{1,920}?),label:(.{1,165}?),children:\(0,[\w$]+\.jsx\)\(\w+,\{project:\2,className:`size-4`\}\)\}\)\}\):null/g, "title project badge");
  const headerProps = unique(src, /function\((\w+)\)\{let \w+=\(0,\w+\.c\)\(\d+\),\{activeThreadEnvironmentId:\w+,activeThreadId:\w+,activeThreadTitle:/g, "title props")[1];
  const machine = headerProps + ".trioMachine";
  src = src.replace(head[0], () => head[0] + "trioMachine:" + env + ".find(item=>item.environmentId===" + head[1] + ".environmentId),");
  src = src.replace(title[0], () => title[1] + "=" + title[4] +
    ",label:[" + machine + "?.label," + title[5] + '].filter(Boolean).join(" · "),children:(0,' +
    icon[1] + ".jsx)(" + icon[2] + ",{kind:" + machine + '?.machine??"server",className:"size-4","aria-hidden":true})})})');

  // Render the meter beside the shell, outside the cached composer subtree.
  const usage = unique(src, /usage:\{providerInstanceId:\w+,model:[\w$]+,providers:\w+,sources:\w+\?\.usageLimitSources\?\?\w+,contextWindow:(\w+)\}/g, "thread context")[1];
  const shell = unique(src, /let (\w+);[^;]{1,145}\?\(\1=\(0,([\w$]+)\.jsx\)\(`div`,\{className:`relative`,children:(\(0,\2\.jsxs\)\(\w+\.Shell,\{contextRow:(\w+),children:\[\w+,\w+\]\}\))\}\),[^;]{1,140}\):\1=\w+\[\d+\];/g, "composer shell");
  src = src.replace(shell[0], () => "let " + shell[1] + "=(0," + shell[2] +
    '.jsxs)("div",{className:"relative","data-trio-shell":"",children:[' + shell[3] +
    ",trioContextMeter(" + shell[2] + "," + usage + "," + shell[4] + ")]});");
  src += "\n" + trioContextMeter.toString() + "\n";
  // Scope the level indicators and jump shortcuts to the composer's effort popup.
  const m = unique(
    src,
    /"data-composer-shortcut":`composer.effort`\}\)[\s\S]{1,990}?composer:!0\}\)[\s\S]{1,210}?side:`top`,align:`end`,className:`w-60`,/g,
    "effort popup",
  );
  const focus = unique(
    src,
    /if\((\w+)&&\w+===`effort`\)\{let \w+=\w+\.current\?\.getAttribute\(`aria-controls`\)/g,
    "effort focus",
  );
  src = src.replace(focus[0], () => focus[0].replace(/&&\w+===`effort`/, ""));
  return src.replace(m[0], () => m[0] + '"data-trio-panel":"",');
}
function patchIndex(src) {
  const imports={};
  for(const f of manifest.files) {
    if(/^assets\/(?:ProviderModelPicker|ChatView)-[A-Za-z0-9_-]+\.js$/.test(f.path))
      imports["/"+f.path]="/"+f.path+"?trio="+sha(load(local("switcher.js"))+load(local("switcher.css"))+load(local("apply.mjs"))).slice(0,12);
  }
  const script=unique(src,/<script type="module" crossorigin src=/g,"entry script");
  return src.replace(script[0],()=>'<script type="importmap">'+JSON.stringify({imports})+'</script>\n    '+script[0]);
}
const changes = [
  ["ProviderModelPicker", patchPicker],
  ["ChatView", patchChat],
  ["index.html", patchIndex],
];
const tracking = local("installed.json");
const tracked = existsSync(tracking) ? json(tracking) : [];
mkdirSync(local("originals"), { recursive: true });
// Keep the prior build available for rollback, including files whose names changed.
// Only restore bytes that belong to this installation of the switcher.
if (process.argv.includes("--prepare")) {
  for (const item of tracked) {
    if (
      !manifest.files.some(
        (f) => f.path === item.path && f.sha256 === item.sha256,
      )
    )
      continue;
    const file = join(root, item.path);
    if (existsSync(file) && sha(read(file)) === item.patched) {
      const clean = read(original(item.sha256));
      if (sha(clean) !== item.sha256) throw Error("Invalid original");
      put(file, clean);
    }
  }
  process.exit(0);
}
const prepared = changes.map(([prefix, patch]) => {
  const matches = prefix==="index.html" ? manifest.files.filter(f=>f.path===prefix) : manifest.files.filter((f) =>
    new RegExp("^assets/" + prefix + "-[A-Za-z0-9_-]+\\.js$").test(f.path),
  );
  if (matches.length !== 1) throw Error("Unknown module layout for " + prefix);
  const { path, sha256 } = matches[0],
    file = join(root, path);
  const current = load(file),
    hash = sha(current);
  if (
    hash !== sha256 &&
    !tracked.some(
      (t) => t.path === path && t.patched === hash && t.sha256 === sha256,
    )
  )
    throw Error("Unrecognized local edits to " + path);
  const clean = hash === sha256 ? current : load(original(sha256));
  if (sha(clean) !== sha256) throw Error("Invalid backup of " + path);
  const output = process.argv.includes("--restore") ? clean : patch(clean);
  if (path!=="index.html" && output !== current)
    execFileSync(process.execPath, ["--input-type=module", "--check"], {
      input: output,
      stdio: ["pipe", "ignore", "pipe"],
    });
  return { file, path, sha256, clean, current, output, patched: sha(output) };
});
let changed = false;
for (const { file, sha256, clean, current, output } of prepared) {
  if (current === output) continue;
  put(original(sha256), clean);
  put(file, output);
  changed = true;
}
if (
  changed ||
  JSON.stringify(tracked.map((t) => t.path)) !==
    JSON.stringify(prepared.map((t) => t.path))
) {
  put(
    tracking,
    JSON.stringify(
      prepared.map(({ path, sha256, patched }) => ({ path, sha256, patched })),
      null,
      2,
    ),
  );
  const now = new Date();
  utimesSync(join(root, "index.html"), now, now);
  console.log(
    "Trio " +
      (process.argv.includes("--restore")
        ? "restored default picker"
        : "applied") +
      " for " +
      manifest.version,
  );
}
