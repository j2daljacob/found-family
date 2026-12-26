<script lang="ts">
	import type { PublicPerson } from '@found/core/schema';
	import { archiveStore } from '$lib/stores/archive.svelte';
	import { personDisplayName } from '$lib/ui/format';

	let { person }: { person: Pick<PublicPerson, 'id' | 'displayName' | 'isRedactedPlaceholder'> } = $props();
	const label = $derived(personDisplayName(person));
	const nickname = $derived(!person.isRedactedPlaceholder && archiveStore.nicknameById.get(person.id));
	const index = $derived(nickname ? label.indexOf(nickname) : -1);
</script>

{#if nickname && index >= 0}{label.slice(0, index)}<i class="nickname">{nickname}</i>{label.slice(index + nickname.length)}{:else}{label}{/if}

<style>
	.nickname { font-style: italic; }
</style>
