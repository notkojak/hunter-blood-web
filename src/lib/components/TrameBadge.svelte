<script lang="ts">
	import type { Component } from 'svelte';

	// Écusson hexagonal bombé identique aux badges de la trame Blood :
	// corps coloré, reflet haut, ombre basse, médaillon blanc et libellé/icône.
	let {
		size = 42,
		color = '#2563EB',
		label = '',
		icon,
		emoji = '',
		muted = false
	}: {
		size?: number;
		color?: string;
		label?: string;
		icon?: Component;
		emoji?: string;
		muted?: boolean;
	} = $props();

	const HEX_PATH =
		'M39.89 9.88 Q50.00 4.41 60.11 9.88 L79.84 20.56 Q89.95 26.03 89.95 37.53 L89.95 53.07 Q89.95 64.57 80.87 71.62 L59.08 88.54 Q50.00 95.59 40.92 88.54 L19.13 71.62 Q10.05 64.57 10.05 53.07 L10.05 37.53 Q10.05 26.03 20.16 20.56 Z';

	function mixHex(a: string, b: string, t: number): string {
		const parse = (hex: string) => {
			const h = hex.replace('#', '').trim();
			const full =
				h.length === 3
					? h
							.split('')
							.map((c) => c + c)
							.join('')
					: h;
			const n = Number.parseInt(full, 16);
			return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
		};
		const [ar, ag, ab] = parse(a);
		const [br, bg, bb] = parse(b);
		const c = (v: number) =>
			Math.max(0, Math.min(255, Math.round(v)))
				.toString(16)
				.padStart(2, '0');
		return `#${c(ar + (br - ar) * t)}${c(ag + (bg - ag) * t)}${c(ab + (bb - ab) * t)}`;
	}

	const base = $derived(muted ? '#A7AEB8' : color);
	const ink = $derived(muted ? '#6B7280' : mixHex(base, '#000000', 0.55));
	const edge = $derived(mixHex(base, '#000000', 0.35));
	const shade = $derived(mixHex(base, '#000000', 0.5));
	const Icone = $derived(icon);
</script>

<div class="relative shrink-0" style={`width:${size}px;height:${size}px;`} aria-hidden="true">
	<svg viewBox="0 0 100 100" class="absolute inset-0 h-full w-full overflow-visible">
		<path d={HEX_PATH} fill={base} stroke={edge} stroke-width="3.4" stroke-linejoin="round" />
		<path
			d="M16 26 Q22 15 50 12 Q78 15 84 26 L84 36 Q50 22 16 36 Z"
			fill="#FFFFFF"
			fill-opacity={muted ? 0.18 : 0.32}
		/>
		<path
			d="M16 64 Q50 78 84 64 L84 70 Q78 84 50 90 Q22 84 16 70 Z"
			fill={shade}
			fill-opacity={muted ? 0.12 : 0.22}
		/>
		<circle cx="50" cy="50.6" r="21.8" fill="#111A2C" fill-opacity="0.35" />
		<circle
			cx="50"
			cy="49"
			r="20.5"
			fill={muted ? '#F1F3F6' : '#FFFFFF'}
			stroke="#9AA8BC"
			stroke-opacity="0.85"
			stroke-width="1.1"
		/>
	</svg>

	{#if label}
		<span
			class="absolute inset-0 grid place-items-center leading-none font-black"
			style={`color:${ink};font-size:${size * 0.23}px;`}
		>
			{label}
		</span>
	{:else if emoji}
		<span
			class="absolute inset-0 grid place-items-center leading-none"
			style={`font-size:${size * 0.3}px;`}
		>
			{emoji}
		</span>
	{:else if Icone}
		<span class="absolute inset-0 grid place-items-center" style={`color:${ink};`}>
			<Icone size={size * 0.29} strokeWidth={2.6} />
		</span>
	{/if}
</div>
