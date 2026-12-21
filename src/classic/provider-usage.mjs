// Multiple caps can apply to the same model. Show the tightest one per window.
export function pearlUsage(snapshot, model, now = Date.now()) {
  if (!model) return 'Usage unavailable';
  const remaining = new Map();
  const scope = model.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  for (const limit of snapshot?.usageLimits?.windows ?? []) {
    const {id = '', kind, usedPercent, windowDurationMins, resetsAt} = limit;
    if (!Number.isFinite(usedPercent) || Date.parse(resetsAt) <= now) continue;
    if (limit.modelIds && !limit.modelIds.includes(model)) continue;
    if (limit.providerIds && !limit.providerIds.includes(model.split('/')[0])) continue;
    if (snapshot.driver === 'antigravity' && id.startsWith('3p-') && !limit.modelIds) continue;
    if (!limit.modelIds && id.startsWith('seven_day_') && !scope.includes(id.slice(10))) continue;
    const minutes = windowDurationMins ?? (kind === 'weekly' ? 10080 : kind === 'session' ? 300 : null);
    if (minutes !== 10080 && minutes !== 300) continue;
    remaining.set(minutes, Math.min(remaining.get(minutes) ?? 100, Math.max(0, 100 - usedPercent)));
  }
  return [10080, 300].filter(minutes => remaining.has(minutes)).map(minutes => {
    const left = remaining.get(minutes);
    const percent = left > 0 && left < 1 ? '<1' : Math.round(left);
    return (minutes === 10080 ? 'Weekly ' : '5h ') + percent + '% left';
  }).join(' · ') || 'Usage unavailable';
}
