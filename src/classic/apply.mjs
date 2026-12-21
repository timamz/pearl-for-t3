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
  const tmp = path + ".pearl-" + process.pid;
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
  // Keep Classic's own icons, badges, and trigger. In multi-select each icon
  // has its own entry, which may belong to a different provider instance.
  const single = unique(src, /("data-chat-provider-model-picker-icon":!0,className:`contents`,children:)(\(0,([\w$]+)\.jsx\)\(\w+,\{driverKind:(\w+)\.driverKind,[^{}]+?iconClassName:\w+\(\w+,(\w+)\.activeProviderIconClassName\),[^{}]+?\}\))/g, "active provider icon");
  const multi = unique(src, /(\.slice\(0,3\)\.map\((\w+)=>\2\.entry\?)(\(0,[\w$]+\.jsx\)\(\w+,\{driverKind:\2\.entry\.driverKind,[^{}]+?\},`[^\x60]+`\))/g, "selected provider icons");
  const [, prefix, icon, jsx, entry, props] = single;
  const item = multi[2];
  src = src.replace(single[0], () => prefix +
    `pearlProviderIcon(${jsx},${icon},${entry},${props}.model,${entry}.displayName)`);
  src = src.replace(multi[0], () => multi[1] +
    `pearlProviderIcon(${jsx},${multi[3]},${item}.entry,${item}.model,${item}.label)`);
  return [src, pearlTooltip, pearlUsage, pearlProviderIcon, ''].join('\n');
}
function pearlProviderIcon(runtime, icon, entry, model, label) {
  const detail = label + ' · ' + pearlUsage(entry.snapshot, model);
  return pearlTooltip(runtime, {'data-pearl-provider':'', 'aria-label':detail}, icon, detail);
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
  const machine = headerProps + ".pearlMachine";
  src = src.replace(head[0], () => head[0] + "pearlMachine:" + env + ".find(item=>item.environmentId===" + head[1] + ".environmentId),");
  src = src.replace(title[0], () => title[1] + "=" + title[4] +
    ",label:[" + machine + "?.label," + title[5] + '].filter(Boolean).join(" · "),children:(0,' +
    icon[1] + ".jsx)(" + icon[2] + ",{kind:" + machine + '?.machine??"server",className:"size-4","aria-hidden":true})})})');

  // Find the current thread’s context usage and composer.
  const usage = unique(src, /usage:\{providerInstanceId:\w+,model:[\w$]+,providers:\w+,sources:\w+\?\.usageLimitSources\?\?\w+,contextWindow:(\w+)\}/g, "thread context")[1];
  const shell = unique(src, /let (\w+);[^;]{1,145}\?\(\1=\(0,([\w$]+)\.jsx\)\(`div`,\{className:`relative`,children:(\(0,\2\.jsxs\)\(\w+\.Shell,\{contextRow:(\w+),children:\[\w+,\w+\]\}\))\}\),[^;]{1,140}\):\1=\w+\[\d+\];/g, "composer shell");
  return placeMeter(src, unique, shell, usage, pearlContextMeter, pearlTooltip);
}
function patchIndex(src) {
  const imports={};
  for(const f of manifest.files) {
    if(/^assets\/(?:ProviderModelPicker|ChatView|main)-[A-Za-z0-9_-]+\.js$/.test(f.path))
      imports["/"+f.path]="/"+f.path+"?pearl="+sha(load(local("apply.mjs"))).slice(0,12);
  }
  const script=unique(src,/<script type="module" crossorigin src=/g,"entry script");
  return src.replace(script[0],()=>extras+'<script type="importmap">'+JSON.stringify({imports})+'</script>\n    '+script[0]);
}
const changes = [
  ["ProviderModelPicker", patchPicker],
  ["ChatView", patchChat],
  ["main", src => addAppearanceSwitch(patchInbox(src))],
  ["index.html", patchIndex],
];
const tracking = local("installed.json");
const tracked = existsSync(tracking) ? json(tracking) : [];
mkdirSync(local("originals"), { recursive: true });
// Keep the prior build available for rollback, including files whose names changed.
// Only restore bytes that belong to this installation of Pearl.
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
    "Pearl " +
      (process.argv.includes("--restore")
        ? "restored original files"
        : "applied") +
      " for " +
      manifest.version,
  );
}
