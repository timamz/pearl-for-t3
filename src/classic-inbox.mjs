// Only change Classic's generated fallback labels. Keep real project names,
// approvals, activity, previews and links, even if a user named a project Idle.
export function patchInbox(src) {
  const fallback = 'Te?.label??n({$_hash:`6a77d9517e0a9989`,$_tree:`Idle`,context:`thread status`})';
  const section = 'i({$_hash:`4f26000ee62837ed`,$_tree:`Idle`,context:`sidebar section`})';
  const detail = 'let H=_?(0,Z.jsxs)(`div`,{className:`relative flex h-4 min-w-0 items-center gap-1.5 text-inbox-detail';
  if (src.split(fallback).length !== 2 || src.split(section).length !== 3 || src.split(detail).length !== 2)
    throw Error('Unexpected Classic inbox layout');
  return src.replace(fallback, 'Te?.label??null')
    .replaceAll(section, '"Threads"')
    .replace(detail, detail.replace('H=_?', 'H=_||cn||un?'));
}
