# KBox

KBox is a Vue 3 floating-window layout component. Arrange child panels by dragging their title bars, minimize them into a toolbar, and restore or maximize them as needed.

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

`KBox` can also be installed globally with `app.use(KBoxPlugin)` using the default export. `KBoxItem` must be a descendant of `KBox`. The toolbar is built into `KBox`; minimized panels appear there and can be restored with a click. Hover or keyboard-focus a toolbar icon to show its themed tooltip. Provide an `icon` prop for text icons or an `#icon` slot for an icon component; the slot content is reused in both the panel header and toolbar. By default, panel size is calculated from the workspace dimensions and panels are arranged in insertion order. `position` and `size` are optional overrides when a specific layout is needed. Numeric size values are pixels; string values accept CSS sizes such as `"100%"`, `"40rem"`, or `"calc(100% - 32px)"`. Use `minIs` or `v-model:min-is` to control a panel's minimized state; panels that exceed the available layout area are automatically minimized into the toolbar.

## Theming

KBox colors are CSS custom properties. Override them on a `KBox` instance or any ancestor to theme one workspace without affecting others:

```css
.theme-dark {
	--kbox-workspace-bg: #202b27;
	--kbox-grid-color: #304039;
	--kbox-surface-bg: #293631;
	--kbox-border-color: #45584e;
	--kbox-text-color: #edf4ef;
	--kbox-header-bg: #303e37;
	--kbox-divider-color: #45554d;
	--kbox-accent-bg: #344e40;
	--kbox-accent-color: #9ed5b5;
	--kbox-muted-color: #b4c3ba;
	--kbox-hover-bg: #405248;
	--kbox-window-shadow: 0 12px 32px rgb(0 0 0 / 28%);
	--kbox-resize-color: #789483;
	--kbox-toolbar-bg: rgb(33 46 39 / 94%);
	--kbox-toolbar-shadow: 0 8px 24px rgb(0 0 0 / 28%);
	--kbox-toolbar-item-bg: #344e40;
	--kbox-toolbar-item-hover-bg: #405a49;
	--kbox-tooltip-bg: #edf4ef;
	--kbox-tooltip-color: #202b27;
	--kbox-tooltip-border: #789483;
	--kbox-tooltip-shadow: 0 4px 12px rgb(0 0 0 / 28%);
}
```

Available variables: `--kbox-workspace-bg`, `--kbox-grid-color`, `--kbox-surface-bg`, `--kbox-border-color`, `--kbox-text-color`, `--kbox-header-bg`, `--kbox-divider-color`, `--kbox-accent-bg`, `--kbox-accent-color`, `--kbox-muted-color`, `--kbox-hover-bg`, `--kbox-window-shadow`, `--kbox-resize-color`, `--kbox-toolbar-bg`, `--kbox-toolbar-shadow`, `--kbox-toolbar-item-bg`, `--kbox-toolbar-item-hover-bg`, `--kbox-tooltip-bg`, `--kbox-tooltip-color`, `--kbox-tooltip-border`, and `--kbox-tooltip-shadow`.

## Development

```sh
pnpm install
pnpm dev
pnpm build
```
