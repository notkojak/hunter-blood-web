<script lang="ts">
	import { iconForEmoji } from '$lib/ui-icons';

	let {
		emoji,
		size = 16,
		class: className = '',
		strokeWidth = 1.9
	}: { emoji: string; size?: number; class?: string; strokeWidth?: number } = $props();

	const Icone = $derived(iconForEmoji(emoji));
</script>

<Icone class={className} {size} {strokeWidth} aria-hidden="true" />
