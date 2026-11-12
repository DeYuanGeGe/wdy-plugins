# KBox

KBox is a Vue 3 split-panel workspace built on a nested split tree, in the spirit of VS Code. Drag a panel title bar onto another panel's edge to split that side — left/right produce columns, top/bottom produce rows — or drop on the center to swap the two panels. Drag the divider between panels to resize them proportionally, and maximize a panel to fill the whole workspace.

## Install

```sh
pnpm add @wdy90/kbox
```

Import the stylesheet once in your application entry:

```js
import '@wdy90/kbox/style.css'
```

## Usage

```vue
<script setup>
import { KBox, KBoxItem } from '@wdy90/kbox'
</script>

<template>
	<div class="workspace">
		<KBox>
			<KBoxItem
				title="Project"
			>
				<template #icon>
					<MyIcon />
				</template>
				<p>Panel content</p>
			</KBoxItem>
		</KBox>
	</div>
</template>

<style>
.workspace {
	width: 100%;
	height: 600px;
}
</style>
```

`KBox` can also be installed globally with `app.use(KBoxPlugin)` using the default export. `KBoxItem` must be a descendant of `KBox`. The toolbar is built into `KBox`; minimized panels appear there and can be restored with a click. Hover or keyboard-focus a toolbar icon to show its themed tooltip. Provide an `icon` prop for text icons or an `#icon` slot for an icon component; the slot content is reused in both the panel header and toolbar. Panels are positioned by a recursive split tree, so any row can become a column (and vice versa) by docking, dividers resize the two neighbours proportionally, and a minimized panel hands its space back to its siblings. Use `minIs` or `v-model:min-is` to control a panel's minimized state; panels that cannot reach the minimum size are automatically minimized into the toolbar. `size` is kept for API compatibility but no longer drives geometry — panel rectangles come from the split tree, so adjust them with dividers or docking instead.

## Styling

KBox is a layout component, so it deliberately owns as little visual styling as possible: `KBox` and `KBoxItem` intentionally paint **no background**, letting the surface of your host container show through. Only the panel header, the panel text and its minimize/maximize buttons, and the toolbar icons carry color, and all of them are driven by CSS custom properties.

Override the variables on a `KBox` instance or any ancestor to theme one workspace without affecting others:

```css
.theme-dark {
	--kbox-text-color: #edf4ef;
	--kbox-header-bg: #303e37;
	--kbox-button-color: #b4c3ba;
	--kbox-button-hover-color: #ffffff;
	--kbox-toolbar-bg: rgb(33 46 39 / 94%);
	--kbox-toolbar-icon-color: #9ed5b5;
	--kbox-toolbar-icon-hover-bg: #405a49;
	--kbox-toolbar-icon-active-bg: #9ed5b5;
	--kbox-toolbar-icon-active-color: #202b27;
}
```

Available variables:

| Variable | Description | Default |
| --- | --- | --- |
| `--kbox-text-color` | Panel text color. Also the base color from which panel borders, dividers, header borders and the drag-drop highlight are derived with `color-mix()`. | `#1d302b` |
| `--kbox-header-bg` | Panel header background. | `#eef3ef` |
| `--kbox-button-color` | Minimize / maximize button icon color. | `#52635c` |
| `--kbox-button-hover-color` | Minimize / maximize button icon color on hover. | `#1d302b` |
| `--kbox-toolbar-bg` | Toolbar background (also used by its tooltip and active-icon ring). | `rgb(255 255 255 / 94%)` |
| `--kbox-toolbar-icon-color` | Toolbar icon color in its idle and minimized state. | `#286347` |
| `--kbox-toolbar-icon-hover-bg` | Toolbar icon background on hover. | `#d9e9df` |
| `--kbox-toolbar-icon-active-bg` | Toolbar icon background when active. | `#286347` |
| `--kbox-toolbar-icon-active-color` | Toolbar icon color when active. | `#fff` |

Because borders, dividers and the drop highlight are mixed from `--kbox-text-color`, changing that single variable retints the whole component. If you need finer control, set `color` on a `.kbox` or `.kbox-item` scope — all derived lines follow `currentColor`.

## Development

```sh
pnpm install
pnpm dev
pnpm build
```
