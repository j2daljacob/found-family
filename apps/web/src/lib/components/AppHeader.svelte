<script lang="ts" module>
	import type { ActiveView } from '$lib/stores/archive.svelte';
	import type { IconName } from './Icon.svelte';

	export const VIEWS: Array<{ id: ActiveView; label: string; icon: IconName }> = [
		{ id: 'overview', label: 'Index', icon: 'index' },
		{ id: 'tree', label: 'Tree', icon: 'tree' },
		{ id: 'map', label: 'Atlas', icon: 'globe' },
		{ id: 'timeline', label: 'Timeline', icon: 'clock' },
		{ id: 'stories', label: 'Stories', icon: 'book' },
		{ id: 'mysteries', label: 'Mysteries', icon: 'help' },
		{ id: 'evidence', label: 'Evidence', icon: 'image' },
		{ id: 'ledger', label: 'Ledger', icon: 'table' }
	];
</script>

<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import Icon from './Icon.svelte';
	import GlobalSearch from './GlobalSearch.svelte';
	import { archiveStore } from '$lib/stores/archive.svelte';
	import { ui } from '$lib/ui/ui.svelte';

	const name = $derived(!archiveStore.bundle ? 'Family Archive' : archiveStore.sourceKind === 'family'
		? archiveStore.bundle?.title || 'Family Archive' : 'Found');
	const staging = $derived(archiveStore.intakeStatus.ownerMode === 'staging');

	async function signOut() {
		const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
		if (response.ok) {
			archiveStore.clearViewer();
			location.replace('/');
		}
		else window.alert('Sign out failed. Please try again.');
	}
	let navEl: HTMLElement | null = $state(null);
	let indicator = $state({ x: 0, w: 0 });
	let indicatorReady = $state(false);

	function measure() {
		const active = navEl?.querySelector<HTMLElement>('[aria-current="page"]');
		if (!active) return;
		const x = active.offsetLeft;
		const w = active.offsetWidth;
		untrack(() => {
			if (x !== indicator.x || w !== indicator.w) indicator = { x, w };
			// First paint lands without a slide; later moves travel between tabs.
			if (!indicatorReady && w > 0) requestAnimationFrame(() => (indicatorReady = true));
		});
	}

	$effect(() => {
		void archiveStore.activeView;
		measure();
	});

	onMount(() => {
		const observer = new ResizeObserver(measure);
		if (navEl) observer.observe(navEl);
		void document.fonts?.ready.then(measure);
		return () => observer.disconnect();
	});
</script>

<svelte:head>
	<title>{staging ? 'Staging · ' : ''}{name}</title>
</svelte:head>

<header class={["header", archiveStore.intakeStatus.ownerMode && "owner"]}>
	<button type="button" class="brand" onclick={() => ui.go('overview')} aria-label="{name} research index" title={name}>
		<svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
			<path d="M6 0.6 11.4 6 6 11.4 0.6 6Z" fill="currentColor" />
		</svg>
		<span class="wordmark serif">{staging ? 'Staging' : name}</span>
	</button>
	{#if archiveStore.sourceKind === 'local-file'}
		<!-- The one state worth a mark: this tree is the reader's own file, not the family's. -->
		<span class="local" title="{archiveStore.sourceLabel}. Open on this device only; nothing is uploaded.">
			<Icon name="lock" size={12} />
			<span class="sr-only">Local file, open on this device only</span>
		</span>
	{/if}

	<nav class="nav" aria-label="Archive views" bind:this={navEl}>
		{#each VIEWS as view (view.id)}
			<button
				type="button"
				class="nav-item"
				aria-current={archiveStore.activeView === view.id ? 'page' : undefined}
				onclick={() => ui.go(view.id)}
			>
				{view.label}
			</button>
		{/each}
		<span
			class={['nav-indicator', indicatorReady && 'ready']}
			style:translate="{indicator.x}px 0"
			style:width="{indicator.w}px"
			aria-hidden="true"
		></span>
	</nav>

	<div class="tools">
		<div class="desktop-only">
			<GlobalSearch mode="inline" />
		</div>
		<button
			type="button"
			class="icon-btn mobile-only"
			aria-label="Search the archive"
			onclick={() => (ui.searchOpen = true)}
		>
			<Icon name="search" size={18} />
		</button>
		{#if archiveStore.intakeStatus.authRequired}
			<button type="button" class="btn" onclick={signOut}>Sign out</button>
		{:else}
		<button
			type="button"
			class="btn desktop-only-flex"
			onclick={() => archiveStore.openModal('drop-file')}
		>
			<Icon name="folder" size={15} />
			Open local tree
		</button>
		{/if}
		<button
			type="button"
			class="icon-btn theme-toggle"
			aria-label={archiveStore.theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
			aria-pressed={archiveStore.theme === 'dark'}
			onclick={() => archiveStore.toggleTheme()}
		>
			<span class={['swap', archiveStore.theme === 'light' && 'show']}><Icon name="moon" size={17} /></span>
			<span class={['swap', archiveStore.theme === 'dark' && 'show']}><Icon name="sun" size={17} /></span>
		</button>
	</div>
</header>

<style>
	.header {
		position: relative;
		z-index: 40;
		display: flex;
		align-items: center;
		gap: 14px;
		height: var(--header-h);
		padding: 0 20px;
		border-bottom: 1px solid var(--line);
		background: var(--paper);
	}

	.brand {
		display: inline-flex;
		align-items: center;
		gap: 9px;
		height: 44px;
		color: var(--accent);
		flex: none;
	}
	.wordmark {
		max-width: min(38vw, 260px);
		text-align: left;
		text-wrap: balance;
		font-size: 22px;
		font-weight: 500;
		letter-spacing: -0.02em;
		line-height: 1;
		color: var(--ink);
		padding-top: 2px;
	}
	.local {
		display: inline-grid;
		place-items: center;
		width: 20px;
		height: 20px;
		margin-left: -6px;
		color: var(--ink-3);
		flex: none;
	}

	.nav {
		position: relative;
		display: flex;
		align-items: stretch;
		align-self: stretch;
		gap: 2px;
		margin-left: 18px;
		min-width: 0;
	}
	.nav-item {
		position: relative;
		padding: 0 11px;
		font-size: 13.5px;
		font-weight: 450;
		color: var(--ink-3);
		white-space: nowrap;
		transition: color 150ms ease-out;
	}
	.nav-item[aria-current='page'] {
		color: var(--ink);
		font-weight: 500;
	}
	.nav-indicator {
		position: absolute;
		left: 0;
		bottom: -1px;
		height: 2px;
		background: var(--ink);
		pointer-events: none;
	}
	.nav-indicator.ready {
		transition:
			translate 400ms var(--ease),
			width 400ms var(--ease);
	}

	.tools {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-left: auto;
		flex: none;
	}

	.theme-toggle {
		position: relative;
	}
	/* Both glyphs stay mounted and cross-fade: scale 0.25→1, blur 4px→0. */
	.swap {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		opacity: 0;
		scale: 0.25;
		filter: blur(4px);
		transition:
			opacity 300ms var(--ease),
			scale 300ms var(--ease),
			filter 300ms var(--ease);
	}
	.swap.show {
		opacity: 1;
		scale: 1;
		filter: blur(0);
	}

	.mobile-only {
		display: none;
	}
	.desktop-only-flex {
		display: inline-flex;
	}

	@media (hover: hover) and (pointer: fine) {
		.nav-item:hover {
			color: var(--ink);
		}
	}

	@media (max-width: 1180px) {
		.nav {
			margin-left: 8px;
		}
	}

	@media (min-width: 900px) and (max-width: 1280px) {
		.desktop-only { display: none; }
		.mobile-only { display: inline-grid; }
	}
	@media (min-width: 900px) and (max-width: 1060px) {
		.header { padding-inline: 10px; gap: 8px; }
		.nav { margin-left: 0; }
		.nav-item { padding-inline: 6px; font-size: 12.5px; }
		.wordmark { font-size: 18px; }
	}
	@media (max-width: 899px) {
		.wordmark {
			font-size: clamp(13px, 4.35vw, 20px);
		}
		.header {
			padding: 0 6px 0 16px;
			gap: 4px;
		}
		.nav,
		.desktop-only,
		.desktop-only-flex {
			display: none;
		}
		.mobile-only {
			display: inline-grid;
		}
	}

	@media (max-width: 420px) {
		.header { padding-left: 8px; }
		.brand { gap: 4px; }
		.header.owner .wordmark { max-width: min(38vw, calc(100vw - 236px)); }
	}
	@media (prefers-reduced-motion: reduce) {
		.swap {
			scale: 1;
			filter: none;
		}
	}
</style>
