<script lang="ts">
	import { ArrowRight, Check, Sparkles } from '@lucide/svelte';
	import type { ProgressionStep } from '$lib/data/progression';
	import TrameBadge from './TrameBadge.svelte';
	import { iconForEmoji } from '$lib/ui-icons';

	type Props = {
		steps: readonly ProgressionStep[];
		validated: string[];
		canEdit?: boolean;
		xpParEtape?: number;
		onToggle?: (key: string) => void;
	};
	let { steps, validated, canEdit = false, xpParEtape = 30, onToggle }: Props = $props();

	const validatedSet = $derived(new Set(validated));
	const done = $derived(steps.filter((s) => validatedSet.has(s.key)).length);
	const complete = $derived(steps.length > 0 && done === steps.length);
	const percent = $derived(steps.length ? Math.round((done / steps.length) * 100) : 0);
	const nextKey = $derived(steps.find((s) => !validatedSet.has(s.key))?.key ?? null);
</script>

<div class="w-full">
	<!-- Résumé : un seul coup d'œil sur l'avancement et l'XP en jeu. -->
	<div class="pt-soft flex flex-col rounded-[16px] border p-3">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div class="min-w-0">
				<p
					class="text-[10.5px] leading-[13px] font-extrabold tracking-[0.6px] text-[var(--tr-muted)] uppercase"
				>
					Avancement du parcours
				</p>
				<p class="mt-1 text-[13px] leading-[16px] font-extrabold text-[var(--tr-text)]">
					{done} / {steps.length} étape{steps.length > 1 ? 's' : ''} validée{done > 1 ? 's' : ''}
					<span class="ml-1.5 font-medium text-[var(--tr-muted)]"
						>· {done * xpParEtape} XP gagnée{done > 1 ? 's' : ''}</span
					>
				</p>
			</div>
			{#if complete}
				<span
					class="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[10.5px] leading-[12px] font-bold text-emerald-700 dark:text-emerald-300"
				>
					<Check size={12} strokeWidth={3} /> Parcours complet
				</span>
			{:else}
				<span
					class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] leading-[12px] font-bold"
					style="background: var(--tr-brand-soft); border-color: color-mix(in srgb, var(--tr-brand) 22%, transparent); color: var(--tr-brand);"
				>
					<Sparkles size={12} strokeWidth={1.9} /> +{xpParEtape} XP par étape
				</span>
			{/if}
		</div>
		<div class="mt-3 h-2 overflow-hidden rounded-full" style="background: var(--tr-panel);">
			<div
				class="h-full rounded-full transition-all duration-500"
				style={`width:${percent}%; background:${complete ? '#059669' : 'var(--tr-brand)'};`}
			></div>
		</div>
		<p class="mt-2 text-[11px] leading-[15px] font-medium text-[var(--tr-muted)]">
			{#if canEdit}
				Clique sur une étape pour la valider — reclique pour la retirer.
			{:else}
				Chaque étape validée par ton manager ajoute {xpParEtape} XP à ton QG du chasseur.
			{/if}
		</p>
	</div>

	<!-- Parcours vertical : les étapes validées forment un chemin continu, la
	     prochaine est mise en avant, les suivantes restent discrètes. -->
	<ol class="mt-3.5 space-y-0">
		{#each steps as step, i (step.key)}
			{@const active = validatedSet.has(step.key)}
			{@const next = step.key === nextKey}
			<li class="relative flex gap-3 pb-3 last:pb-0">
				{#if i < steps.length - 1}
					<span
						class={[
							'absolute top-[44px] left-[20px] h-[calc(100%-1.75rem)] w-0.5 rounded-full transition-colors',
							active ? 'bg-[var(--tr-brand)]' : 'bg-[var(--tr-border)]'
						].join(' ')}
					></span>
				{/if}
				<button
					type="button"
					disabled={!canEdit}
					onclick={() => onToggle?.(step.key)}
					title={canEdit
						? active
							? `Retirer « ${step.label} »`
							: `Valider « ${step.label} »`
						: step.label}
					class={[
						'relative z-10 shrink-0 rounded-full transition-transform duration-200',
						canEdit ? 'cursor-pointer hover:scale-105' : 'cursor-default'
					].join(' ')}
				>
					<TrameBadge
						size={42}
						color="#2563EB"
						icon={iconForEmoji(step.emoji)}
						muted={!active && !next}
					/>
				</button>
				<button
					type="button"
					disabled={!canEdit}
					onclick={() => onToggle?.(step.key)}
					title={canEdit
						? active
							? `Retirer « ${step.label} »`
							: `Valider « ${step.label} »`
						: step.label}
					class={[
						'pt-card flex min-w-0 flex-1 items-start justify-between gap-3 rounded-[18px] border px-3.5 py-2.5 text-left transition-colors',
						active ? 'pt-step-active' : next ? 'pt-step-next' : '',
						canEdit ? 'pt-step-editable' : 'cursor-default'
					].join(' ')}
				>
					<span class="min-w-0">
						<span class="flex flex-wrap items-center gap-2">
							<span
								class={[
									'text-[13px] leading-snug font-extrabold',
									active || next ? 'text-[var(--tr-text)]' : 'text-[var(--tr-muted)]'
								].join(' ')}
							>
								{step.label}
							</span>
							{#if next}
								<span
									class="rounded-full border px-2 py-0.5 text-[9.5px] leading-[12px] font-black tracking-[0.5px] uppercase"
									style="background: var(--tr-brand-soft); border-color: color-mix(in srgb, var(--tr-brand) 22%, transparent); color: var(--tr-brand);"
								>
									Prochaine étape
								</span>
							{/if}
						</span>
						<span class="mt-1 block text-[11px] leading-[14px] font-medium text-[var(--tr-muted)]">
							{#if active}
								Étape validée · +{xpParEtape} XP
							{:else if next}
								À valider avec ton manager
							{:else}
								À venir
							{/if}
						</span>
					</span>
					{#if active}
						<span
							class="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"
						>
							<Check size={13} strokeWidth={3} />
						</span>
					{:else if next}
						<span
							class="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full"
							style="background: var(--tr-brand-soft); color: var(--tr-brand);"
						>
							<ArrowRight size={13} strokeWidth={2} />
						</span>
					{/if}
				</button>
			</li>
		{/each}
	</ol>
</div>

<style>
	.pt-card {
		background: var(--tr-panel);
		border-color: var(--tr-border);
		box-shadow: var(--tr-shadow);
	}

	.pt-soft {
		background: var(--tr-soft);
		border-color: var(--tr-border);
	}

	.pt-step-active {
		border-color: color-mix(in srgb, var(--tr-brand) 38%, transparent);
		background: color-mix(in srgb, var(--tr-brand) 8%, var(--tr-panel));
	}

	:global(.dark) .pt-step-active {
		background: color-mix(in srgb, var(--tr-brand) 14%, var(--tr-panel));
	}

	.pt-step-next {
		border-color: color-mix(in srgb, var(--tr-brand) 28%, transparent);
	}

	.pt-step-editable:hover {
		border-color: color-mix(in srgb, var(--tr-brand) 42%, transparent);
	}
</style>
