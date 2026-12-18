function createComposerSwitcher({
  jsx,
  jsxs,
  Icon,
  selectable,
  resolveModel,
  resolveActive,
  resolveShortcut,
  jumpIndex,
  isEditing,
  useRef,
  useEffect,
  styles,
}) {
  const models = [
    ["codex", "gpt-6.3-astra", "GPT-6.3 Astra"],
    ["claudeAgent", "claude-opus-5-5", "Claude Opus 5.5"],
    ["antigravity", "gemini-4-neon", "Gemini 4 Neon"],
  ];
  // Use the same instance the button selects. An account can have a single
  // weekly window, and some providers report separate pools per model.
  function usageRings(snapshot, slug) {
    const remaining = new Map();
    const now = Date.now();
    const scope = slug.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    for (const window of snapshot?.usageLimits?.windows ?? []) {
      const { id, kind, usedPercent, windowDurationMins, resetsAt } = window;
      if (!Number.isFinite(usedPercent) || Date.parse(resetsAt) <= now) continue;
      if (window.modelIds && !window.modelIds.includes(slug)) continue;
      if (window.providerIds && !window.providerIds.includes(slug.split("/")[0])) continue;
      if (snapshot.driver === "antigravity" && id.startsWith("3p-")) continue;
      if (id.startsWith("seven_day_") && !scope.includes(id.slice(10))) continue;
      const minutes = windowDurationMins ?? (kind === "weekly" ? 10080 : kind === "session" ? 300 : null);
      if (minutes !== 10080 && minutes !== 300) continue;
      // Both an account-wide cap and a model cap can apply to one interval.
      const left = Math.max(0, 100 - usedPercent);
      remaining.set(minutes, Math.min(remaining.get(minutes) ?? 100, left));
    }
    return [10080, 300].filter((key) => remaining.has(key)).map((key) => ({
      label: key === 10080 ? "Weekly" : "5h",
      left: remaining.get(key),
    }));
  }
  function Rings({ rings }) {
    if (!rings.length) return null;
    return jsx("svg", {
      "data-trio-rings": "",
      "aria-hidden": true,
      viewBox: "0 0 30 30",
      children: rings.map(({ label, left }, index) => {
        const circle = { cx: 15, cy: 15, r: index ? 10 : 13.75, pathLength: 100 };
        return jsxs("g", {
          transform: "rotate(-90 15 15)",
          children: [
            jsx("circle", { ...circle, stroke: "var(--trio-track)" }),
            left > 0 && jsx("circle", {
              ...circle,
              stroke: "var(--trio-color)",
              strokeLinecap: "round",
              strokeDasharray: left + " 100",
            }),
          ],
        }, label);
      }),
    });
  }
  function choices(props) {
    return models.map(([driver, slug, label]) => {
      const instances = props.instanceEntries.filter(
        (item) => item.driverKind === driver,
      );
      const matches = instances.map((entry) => {
        const id = entry.instanceId;
        const options = props.modelOptionsByInstance.get(id) ?? [];
        const model = options.find((o) => o.slug === slug);
        const locked =
          props.lockedProvider != null &&
          (entry.driverKind !== props.lockedProvider ||
            (props.lockedContinuationGroupKey &&
              props.lockedContinuationGroupKey !== entry.continuationGroupKey));
        const reason = locked
          ? "This thread is locked to another provider"
          : !selectable(entry) || !model || model.isUnavailable
            ? "Unavailable in this environment"
            : props.getModelDisabledReason?.(id, slug) || null;
        const active =
          props.activeInstanceId === id &&
          (props.model === slug ||
            resolveActive({ driverKind: driver, model: props.model, options })
              ?.slug === slug);
        const selected =
          props.selectedModels?.some(
            (x) => x.instanceId === id && x.model === slug,
          ) ?? active;
        return { id, active, selected, reason, options, snapshot: entry.snapshot };
      });
      const match =
        matches.find((x) => x.active) ??
        matches.find((x) => !x.reason && x.id === props.activeInstanceId) ??
        matches.find((x) => !x.reason && x.id === driver) ??
        matches.find((x) => !x.reason) ??
        matches[0];
      const reason = props.disabled
        ? "Model picker is busy"
        : match
          ? match.reason
          : "Provider unavailable";
      const rings = usageRings(match?.snapshot, slug);
      const usage = rings.map(({ label, left }) =>
        label + " " + (left > 0 && left < 1 ? "<1" : Math.round(left)) + "% left"
      ).join(" · ");
      return {
        driver,
        slug,
        label,
        rings,
        usage,
        reason,
        selected: !!match?.selected,
        pick(event) {
          if (reason || !match) return;
          const model = resolveModel(driver, slug, match.options);
          if (model !== slug) return;
          if (event.shiftKey && props.onToggleModel)
            props.onToggleModel(match.id, model);
          else if (!match.active || props.selectedModels)
            props.onInstanceModelChange(match.id, model);
        },
      };
    });
  }
  function Gemini() {
    return jsx("svg", {
      viewBox: "0 0 24 24",
      "aria-hidden": true,
      children: jsx("path", {
        fill: "currentColor",
        d: "M12 0C13.15 7 17 10.85 24 12C17 13.15 13.15 17 12 24C10.85 17 7 13.15 0 12C7 10.85 10.85 7 12 0Z",
      }),
    });
  }
  function Toolbar({ props, trigger }) {
    const root = useRef(null);
    // Classic puts the effort menu next to the picker, in a portal. Match it
    // by its trigger so each composer owns only its own keyboard shortcuts.
    useEffect(() => {
      const element = root.current;
      const doc = element.ownerDocument;
      const onKey = (event) => {
        const menu = event.target.closest?.("[data-trio-panel]");
        if (!menu?.id) return;
        const button = doc.getElementById(menu.getAttribute("aria-labelledby"));
        if (
          button?.parentElement === element.parentElement &&
          button?.getAttribute("aria-controls") === menu.id
        )
          shortcut(props, event);
      };
      doc.addEventListener("keydown", onKey, true);
      return () => doc.removeEventListener("keydown", onKey, true);
    }, [props]);
    const buttons = choices(props);
    return jsxs("div", {
      ref: root,
      "data-trio": "",
      "data-chat-provider-model-picker": "true",
      children: [
        jsx("div", {
          role: "group",
          "aria-label": "Model",
          "data-trio-models": "",
          children: buttons.map((item) =>
            jsxs(
              "button",
              {
                type: "button",
                "aria-label": item.label,
                "aria-description": item.usage || undefined,
                "aria-pressed": item.selected,
                "data-lab": item.driver,
                disabled: !!item.reason,
                title: [item.label, item.usage, item.reason].filter(Boolean).join(" · "),
                onClick: item.pick,
                children: [
                  jsx(Rings, { rings: item.rings }),
                  item.driver === "antigravity"
                    ? jsx(Gemini, {})
                    : jsx(Icon, {
                        driverKind: item.driver,
                        displayName: item.label,
                        showBadge: false,
                        className: "size-3",
                        iconClassName: "size-3",
                      }),
                ],
              },
              item.slug,
            ),
          ),
        }),
        trigger,
        jsx("style", { children: styles }),
      ],
    });
  }
  function shortcut(props, event) {
    if (
      event.defaultPrevented ||
      event.isComposing ||
      event.repeat ||
      !props.keybindings ||
      isEditing(event.currentTarget.defaultView)
    )
      return;
    const command = resolveShortcut(event, props.keybindings, {
      platform: navigator.platform,
      context: {
        terminalFocus: false,
        terminalOpen: !!props.terminalOpen,
        modelPickerOpen: true,
      },
    });
    const index = jumpIndex(command ?? "");
    if (index == null || index < 0 || index >= models.length) return;
    event.preventDefault();
    event.stopPropagation();
    choices(props)[index].pick(event);
  }
  return Toolbar;
}
