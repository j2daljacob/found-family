<script lang="ts">
	import { tick } from 'svelte';
	import { archiveStore } from '$lib/stores/archive.svelte';
	import { contributor, deliver, intakeIsLive } from '$lib/ui/intake.svelte';
	import { downloadKit } from '$lib/starter/kit';
	import ModalShell from './ModalShell.svelte';
	import Icon from '../Icon.svelte';

	const options = [
		{ id: 'copy', title: 'Ask for a copy', detail: 'Start with the relatives we share. Request a private GEDCOM copy for a genealogy app.' },
		{ id: 'help', title: 'Get help with my branch', detail: 'Ask us to research another side of your family or help host it here.' },
		{ id: 'site', title: 'Set up my own site', detail: 'Download a starter kit and follow the guide to create a separate family archive.' }
	] as const;
	type Step = (typeof options)[number]['id'] | 'menu' | 'sent';
	let step = $state<Step>('menu');
	let body: HTMLDivElement;
	let contact = $state('');
	let start = $state('');
	let scope = $state('Direct ancestors');
	let details = $state('');
	let busy = $state(false);
	let error = $state('');
	let reference = $state('');
	const status = $derived(archiveStore.intakeStatus);
	const online = $derived(archiveStore.sourceKind === 'family' && archiveStore.sourceLabel === '/family/published-bundle.json' &&
		archiveStore.bundle?.projectionMode === 'family-passcode' && !status.ownerMode &&
		status.authenticated && status.authRequired && intakeIsLive());
	const title = $derived(step === 'sent' ? 'Request received' :
		options.find(option => option.id === step)?.title ?? 'Start your own family tree');

	async function show(next: Step) {
		error = '';
		if (next === 'menu') details = '';
		step = next;
		await tick();
		body?.focus();
		body?.scrollIntoView({ block: 'start' });
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy || !online || (step !== 'copy' && step !== 'help')) return;
		if (!contributor.name.trim() || !contact.trim() || !start.trim()) {
			error = 'Please include your name, how to reach you and a starting relative.';
			return;
		}
		busy = true;
		error = '';
		try {
			const result = await deliver({
				kind: 'document',
				payload: {
					submitterName: contributor.name.trim(),
					title: step === 'copy' ? 'Family tree copy request' : 'Family branch help request',
					notes: [
						'Private request for follow-up only.',
						'Reply via ' + contact.trim(),
						'Starting relative or branch — ' + start.trim(),
						step === 'copy' ? 'Requested scope — ' + scope : '',
						details.trim()
					].filter(Boolean).join('\n'),
					associatedPersonIds: [],
					files: []
				}
			});
			if (result.ok && result.mode === 'sent') {
				reference = result.reference;
				await show('sent');
			} else {
				error = result.ok ? 'The request could not be sent.' : result.error;
			}
		} catch {
			error = 'We couldn’t confirm delivery. Check your connection and try again.';
		} finally {
			busy = false;
		}
	}
</script>

<ModalShell kicker="Family archive" {title} onclose={() => archiveStore.closeModal()}>
	<div class="content" bind:this={body} tabindex="-1">
		{#if !online && step === 'menu'}
			<p>Try the example tree, keep a research log and follow the guide to set up a family site of your own.</p>
			<button type="button" class="btn btn--primary" onclick={downloadKit}><Icon name="download" size={16} /> Download starter kit (.zip)</button>
			<p class="small">The kit includes fictional records only. Unzip it and open README.md to begin.</p>
			<a href="https://github.com/j2daljacob/found-family#readme" target="_blank" rel="noopener noreferrer">Found Family guide on GitHub ↗</a>
		{:else if step === 'menu'}
			<p>This tree follows the family we share. You can add the other side in your own tree, or explore it with us. You decide what to share.</p>
			<div class="choices">
				{#each options as option}
					<button type="button" onclick={() => show(option.id)}>
						<span><strong>{option.title}</strong>{option.detail}</span>
						<span class="arrow" aria-hidden="true">→</span>
					</button>
				{/each}
			</div>
		{:else if step === 'sent'}
			<p role="status">Thank you. We’ll get in touch to confirm the branch and who can see it. Nothing has been added to the tree.</p>
			<p class="small">Reference {reference}</p>
			<button type="button" class="btn btn--primary" onclick={() => archiveStore.closeModal()}>Done</button>
		{:else}
			<button type="button" class="back" disabled={busy} onclick={() => show('menu')}>← All options</button>
			{#if step === 'site'}
				<p>You can start with a genealogy app and keep both sides of your family on your own computer.</p>
				<p>Unzip the kit and open README.md. You’ll find a fictional practice tree, a research log and instructions for an AI research assistant.</p>
				<button type="button" class="btn btn--primary" onclick={downloadKit}><Icon name="download" size={16} /> Download starter kit (.zip)</button>
				<p class="small">The kit contains no family records. <button class="back" type="button" onclick={() => show('copy')}>Ask for a copy</button> to start with your branch.</p>
				<p>Ready for a website? Follow the <a href="https://github.com/j2daljacob/found-family#readme" target="_blank" rel="noopener noreferrer">Found Family guide on GitHub ↗</a>. Try the example first and keep family files out of public repositories.</p>
			{:else if !online}
				<p role="status">The private inbox is unavailable. Sign in again or contact the archive keeper directly.</p>
			{:else}
				<p>{step === 'copy'
					? 'We’ll confirm who you are and what we can share. Your copy includes a GEDCOM tree for genealogy apps and separate files with any approved stories and sources.'
					: 'Tell us which branch interests you. We can discuss research, a separate site or adding relatives here. We’ll agree on who can see it first.'}</p>
				<form onsubmit={submit}>
					<div class="field">
						<label for="branch-name">Your name</label>
						<input class="input" id="branch-name" autocomplete="name" required maxlength="120" bind:value={contributor.name} />
					</div>
					<div class="field">
						<label for="branch-contact">How can we reach you?</label>
						<input class="input" id="branch-contact" required maxlength="180" placeholder="Email, phone or a family contact" bind:value={contact} />
					</div>
					<div class="field">
						<label for="branch-start">Which relative or branch should we start with?</label>
						<input class="input" id="branch-start" required maxlength="180" bind:value={start} />
					</div>
					{#if step === 'copy'}
						<div class="field">
							<label for="branch-scope">Who would you like included?</label>
							<select class="input" id="branch-scope" bind:value={scope}>
								<option>Direct ancestors</option>
								<option>Ancestors, their siblings and families</option>
							</select>
						</div>
					{/if}
					<div class="field">
						<label for="branch-details">{step === 'copy' ? 'Anything else?' : 'What would you like help with?'} (optional)</label>
						<textarea class="textarea" id="branch-details" rows="2" maxlength="1500" bind:value={details}></textarea>
					</div>
					<p class="small">Only the archive keeper receives this request. Please leave out sensitive details about living relatives.</p>
					{#if error}<p role="alert">{error}</p>{/if}
					<button type="submit" class="btn btn--primary" disabled={busy}>{busy ? 'Sending…' : 'Send private request'}</button>
				</form>
			{/if}
		{/if}
	</div>
</ModalShell>

<style>
	.content, form { display: grid; gap: 16px; min-width: 0; }
	.content { outline: none; color: var(--ink-2); font-size: 15px; line-height: 1.5; overflow-wrap: anywhere; }
	.choices button {
		display: flex;
		align-items: center;
		gap: 16px;
		width: 100%;
		padding: 16px 4px;
		text-align: left;
		border-top: 1px solid var(--line);
		font-size: 14px;
	}
	.choices button:hover { background: var(--accent-soft); }
	strong { display: block; margin-bottom: 3px; color: var(--ink); font-size: 17px; }
	.arrow { margin-left: auto; color: var(--accent); font-size: 22px; }
	.back, a { color: var(--accent); font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }
	.btn, .back { justify-self: start; }
	.small { font-size: 13px; }
	textarea.textarea { min-height: 70px; }
	[role="alert"] { color: var(--ink); font-weight: 600; }
</style>
