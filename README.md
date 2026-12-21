# Pearl for T3 Code

<img src="docs/pearl-1024.png" width="80" alt="Pearl app icon">

Pearl is an unofficial theme for T3 Code. It pairs a silver light canvas with a blue-gray dark mode, a full-height sidebar and frosted menus. The theme respects increased contrast and reduced transparency.

## Install the theme

Download [pearl.json](pearl.json) for web and Nightly, or [pearl-classic.json](pearl-classic.json) for the two-row Classic composer. Run these commands in the download directory, using the filename you chose.

```sh
t3 theme show
t3 theme set "$PWD/pearl.json" --id pearl
```

Keep the previous theme ID so you can switch back with `t3 theme set <previous-id>`. Choose **Light**, **Dark** or **System** in **Settings → Appearance**. Set the theme on each machine that hosts a desktop client.

Classic hides the full-access indicator in the composer. Check the session permissions before running a task. The theme changes only how the controls look.

The [1024 × 1024 macOS icon](docs/pearl-1024.png) is an optional download.

## Optional client controls

<img src="docs/classic-light.png" width="230" alt="Light sidebar with a moon after Usage"> <img src="docs/classic-dark.png" width="230" alt="Dark sidebar with a sun after Usage">

- Click the sun or moon beside **Usage** to switch between light and dark. Right-click it or press **Shift+F10** while it has focus to follow the system appearance.
- Hover over the context ring or focus it with the keyboard to see the percentage and token count. It turns amber at 75% and coral at 90%. Press **Escape** to dismiss the details.
- In Classic, hover over a provider icon in the composer’s model picker to see the weekly and five-hour percentages left for that model. Each icon uses its own account’s reported limits.
- **Servers** starts collapsed and remembers your choice on this device.
- The composer and header change depth as you scroll. The editor uses a slim blue caret with a steady appearance when Reduce Motion is enabled.
- On web and Nightly, short replies fit on one line in wide windows. Click the four corners in the toolbar or press **⌘⇧.** on Mac (**Ctrl+Shift+.** elsewhere) for Focus mode. Press **Escape** to restore the layout.

### Compatibility

Build the optional controls with Node.js 24 or 26. They use the files in your own T3 installation. Back up the frontend and restore any existing patches before installing. Each adapter targets specific client builds.

| Client | Build | Entry point |
| --- | --- | --- |
| Classic | 20261218-26dbd89a00 | `theme.mjs` |
| Web | 0.1.16 | `build.mjs` and `web.mjs` |
| macOS Nightly | 0.1.17-nightly.20261218.6418 or 0.1.18-nightly.20261219.6465 | `nightly.mjs` |

### Classic

Run these commands from the repository with a Classic frontend that has a matching `.classic/current.json` manifest. Adjust the frontend path if necessary.

```sh
node theme.mjs
frontend="$HOME/.local/share/classic-frontend"
mkdir -p "$frontend/.classic/pearl"
cp dist/classic/apply.mjs "$frontend/.classic/pearl/"
node "$frontend/.classic/pearl/apply.mjs"
```

Reload the window. Keep the `.classic/pearl` directory for rollback. Before updating Classic, restore its original files with `node "$frontend/.classic/pearl/apply.mjs" --restore`.

### Web

These commands expect the macOS runtime directory under `~/.t3/runtime/versions/0.1.16/`. The install step changes the web client for everyone using this T3 service. It saves the original index and a manifest under `.backup/` in this checkout.

```sh
node build.mjs
node web.mjs install
```

Reload the client. Run `node web.mjs restore` from the same checkout to restore the original assets.

### Nightly

Run `node nightly.mjs` to verify the signed Nightly app and build a frontend in `~/.local/share/pearl-nightly`. Select that directory as the desktop client's custom frontend. The signed app stays intact.

## Development

Edit the palette in `src/pearl.json` and shared styles in `src/pearl.css`. Web and Nightly add `src/web-composer.css`. Classic adds `src/macbook-glass.css`. Rebuild both theme files and the Classic adapter, then run the tests.

```sh
node theme.mjs
node --test
```
