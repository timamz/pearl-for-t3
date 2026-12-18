# Pearl for T3 Code

Pearl is an unofficial macOS-inspired theme for T3 Code. It pairs a silver-gray light mode with a charcoal dark mode based on macOS Dark Aqua. The sidebar reaches the window edges, the toolbar shares the chat background, and the composer and menus use frosted glass. Reduced transparency and increased contrast are supported.

## Install the theme

Download [pearl.json](pearl.json) or clone this repository. With the T3 CLI on your path, run the following from the directory containing the file.

```sh
t3 theme show
t3 theme set "$PWD/pearl.json" --id pearl
```

Note the previous theme ID before switching. Run `t3 theme set <previous-id>` to switch back. Choose **Light**, **Dark** or **System** in **Settings → Appearance**. Run the installation on each machine that hosts a desktop client. For an existing Classic two-row composer, substitute [pearl-classic.json](pearl-classic.json).

## Optional client controls

<img src="docs/classic-light.png" width="230" alt="Light sidebar with a moon after Usage"> <img src="docs/classic-dark.png" width="230" alt="Dark sidebar with a sun after Usage">

The client adapters add controls beyond the JSON theme.

- Click the sun or moon beside **Usage** to switch between light and dark. Right-click it or press **Shift+F10** while it has focus to follow the system appearance. T3 saves the selection.
- Click the four corners in the toolbar or press **⌘⇧.** on Mac (**Ctrl+Shift+.** elsewhere) for Focus mode. Press **Escape** or repeat the shortcut to restore the previous layout. Available in windows at least 768 pixels wide.
- **Servers** starts collapsed. Open it to see the list. Pearl remembers the choice on this device.
- The composer and header change depth as you scroll. Secondary controls brighten on hover or keyboard focus. Turn on Reduce Motion to skip the animations.
- Trio puts three provider shortcuts beside the model picker. The outer arc shows weekly quota remaining and the inner arc shows the five-hour quota when available. Availability depends on the models and providers configured in T3.
- A small ring before Trio shows context usage. Hover to see the percentage and token count. The ring turns amber at 75% and coral at 90%.
- The web and Nightly adapters include compact thread rows and a single-line composer for short replies on wide layouts. The Classic adapter keeps the two-row layout.

### Compatibility

The adapters target specific client bundles and can break after a T3 update. Check the version before running them. Keep a backup of your client and any existing customizations. The repository contains theme files and patch code. Build against your own installation of T3.

| Client | Tested build | Entry point |
| --- | --- | --- |
| Web | 0.1.16 | `build.mjs` and `web.mjs` |
| macOS Nightly | 0.1.17-nightly.20261218.6418 | `nightly.mjs` |
| Classic | 20261218-26dbd89a00 | `dist/classic/` after building |

### Web client

These commands expect the standard macOS runtime directory under `~/.t3/runtime/versions/0.1.16/`. The install step changes the web client served to anyone using this T3 service. It saves the original index and a manifest under `.backup/` in this checkout. Keep that directory for rollback.

```sh
node build.mjs
node web.mjs install
```

Reload the client after installation. Run `node web.mjs restore` from the same checkout to restore the stock web assets.

### Nightly and Classic

`node nightly.mjs` verifies the pinned Nightly app and stages a custom frontend in `~/.local/share/pearl-nightly`. It leaves the signed app intact. This build step assumes your desktop is configured to use that custom frontend directory.

`node theme.mjs` generates both theme files and the Classic adapter. For a compatible Classic frontend with a matching `.classic/current.json` manifest, back up the frontend, then place the three generated files from `dist/classic/` in its `.classic/trio/` directory. From the frontend root, run `node .classic/trio/apply.mjs`. The adapter tracks original files for `node .classic/trio/apply.mjs --restore`. Reload the window after changing the frontend.

## Development

Use Node.js 24. There are no package dependencies. Edit the colors in `src/pearl.json` and the shared styles in `src/pearl.css`. Classic adds `src/macbook-glass.css`. Rebuild and test with the following commands.

```sh
node theme.mjs
node --test
```

The glass effect uses CSS inside T3. The design takes cues from [Apple’s material guidelines](https://developer.apple.com/design/human-interface-guidelines/materials) and [Raycast Agents](https://www.raycast.com/agents).
