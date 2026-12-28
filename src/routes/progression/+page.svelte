<script lang="ts">
	import { Check, ListChecks, Route, Sparkles, Sprout, Users } from '@lucide/svelte';
	import { useMutation, useQuery } from 'convex-svelte';
	import { api } from '../../convex/_generated/api.js';
	import type { Id } from '../../convex/_generated/dataModel.js';
	import { authState } from '$lib/auth-state.svelte';
	import Avatar from '$lib/components/Avatar.svelte';
	import ProgressionTree from '$lib/components/ProgressionTree.svelte';
	import TrameBadge from '$lib/components/TrameBadge.svelte';
	import { TREES, type TreeKey } from '$lib/data/progression';
	import { iconForEmoji } from '$lib/ui-icons';

	const profile = useQuery(api.users.getProfile, () => (authState.isAuthenticated ? {} : 'skip'));
	// Les managers (administrateur, directeur de zone, directeur d'agence)
	// voient tous les arbres et peuvent valider les étapes.
	const isManager = $derived(
		!!profile.data &&
			['administrateur', 'directeur de zone', "directeur d'agence"].includes(
				profile.data.role ?? ''
			)
	);
	const canEdit = $derived(isManager);

	const people = useQuery(api.access.listPeople, () => (authState.isAuthenticated ? {} : 'skip'));

	// Pour un manager : on sélectionne le premier employé par défaut.
	// Pour un commercial : undefined = son propre arbre.
	let selectedId = $state<Id<'users'> | undefined>(undefined);
	$effect(() => {
		if (isManager && people.data?.length && selectedId === undefined) {
			selectedId = people.data[0]._id;
		}
	});

	// Arbre affiché : parcours d'intégration (4 étapes) ou tram de prospection (7 étapes).
	let treeKey = $state<TreeKey>('integration');
	const currentTree = $derived(TREES.find((t) => t.key === treeKey) ?? TREES[0]);
	// Les formations (technique / commercial) listent les 14 familles du catalogue :
	// rendues en grille avec un rond par élément (un arbre horizontal de 14 nœuds
	// serait illisible).
	const isGridTree = $derived(
		treeKey === 'formation_technique' || treeKey === 'formation_theorique'
	);

	// Tous les arbres sont chargés en une requête pour afficher l'avancement
	// (et la validation) de chaque catégorie dans les onglets.
	const progression = useQuery(api.progression.getAll, () =>
		authState.isAuthenticated ? { userId: selectedId } : 'skip'
	);
	const qgProfil = useQuery(api.qg.monProfil, () => (authState.isAuthenticated ? {} : 'skip'));
	const validatedByTree = $derived<Record<TreeKey, string[]>>(
		Object.fromEntries((progression.data ?? []).map((p) => [p.tree, p.validated])) as Record<
			TreeKey,
			string[]
		>
	);
	const completeTree = $derived(
		(validatedByTree[treeKey]?.length ?? 0) >= currentTree.steps.length &&
			currentTree.steps.length > 0
	);
	const isLoading = $derived(progression.isLoading);
	const toggle = useMutation(api.progression.toggle);

	// Nombre de parcours terminés, affiché à côté du titre.
	const treesDone = $derived(
		TREES.filter((t) => (validatedByTree[t.key]?.length ?? 0) >= t.steps.length).length
	);
	const totalValidated = $derived(
		TREES.reduce((sum, t) => sum + (validatedByTree[t.key]?.length ?? 0), 0)
	);
	const totalSteps = TREES.reduce((sum, t) => sum + t.steps.length, 0);
	const heroTitle = $derived(isManager ? 'Progression de l’équipe' : 'Ma progression');
	const heroSub = $derived(
		isManager
			? 'Suis les parcours de chaque membre et valide leurs étapes.'
			: 'Valide tes étapes et fais grimper ton QG du chasseur.'
	);

	let toggleError = $state('');
	async function handleToggle(step: string) {
		if (!canEdit || !selectedId) return;
		toggleError = '';
		try {
			await toggle({ userId: selectedId, tree: treeKey, step });
		} catch (e) {
			toggleError = e instanceof Error ? e.message : "Erreur lors de la validation de l'étape.";
		}
	}
</script>

<div class="trame-page w-full rounded-[22px] p-3 sm:p-4">
	<header class="flex items-center gap-2.5 px-0.5 pt-1 pb-2.5">
		<div
			class="grid size-9 shrink-0 place-items-center rounded-[11px] border border-[var(--tr-border)] bg-[var(--tr-soft)] text-[var(--tr-text)]"
		>
			<Sprout size={20} strokeWidth={1.9} />
		</div>
		<div class="min-w-0 flex-1">
			<h1 class="text-[19px] leading-tight font-extrabold tracking-[-0.3px] text-[var(--tr-text)]">
				{isManager ? 'Parcours de progression' : 'Mon parcours de progression'}
			</h1>
			<p class="text-[11.5px] leading-[15px] text-[var(--tr-muted)]">
				Compétences validées par ton manager · chaque étape rapporte 30 XP au QG
			</p>
		</div>
		<div
			class="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--tr-border)] bg-[var(--tr-soft)] px-[9px] py-[5px]"
		>
			<Sparkles size={12} strokeWidth={1.9} class="text-[var(--tr-brand)]" />
			<span class="text-[10px] leading-[12px] font-extrabold text-[var(--tr-muted)] tabular-nums">
				{treesDone}/{TREES.length} terminés
			</span>
		</div>
	</header>

	<section class="trame-hero relative overflow-hidden rounded-[22px] p-3.5">
		<div
			class="pointer-events-none absolute top-1 right-2 opacity-15"
			style="color: var(--tr-accent);"
		>
			<Sparkles size={36} strokeWidth={1.8} />
		</div>
		<div class="relative flex items-center gap-2.5">
			<TrameBadge size={64} color="#2563EB" icon={Sprout} />
			<div class="min-w-0 flex-1">
				<div class="flex justify-start">
					<span
						class="inline-flex rounded-full border px-2 py-[3px] text-[9px] leading-[11px] font-black tracking-[0.9px] uppercase"
						style="background: color-mix(in srgb, var(--tr-accent) 13%, transparent); border-color: color-mix(in srgb, var(--tr-accent) 35%, transparent); color: var(--tr-accent-ink);"
					>
						PARCOURS · HUNTER
					</span>
				</div>
				<h2
					class="mt-[5px] text-[18px] leading-tight font-black tracking-[-0.25px] text-[var(--tr-text)]"
				>
					{heroTitle}
				</h2>
				<p class="mt-[3px] text-[11.5px] leading-[14.5px] font-medium text-[var(--tr-muted)]">
					{heroSub}
				</p>
				<div class="mt-[7px] flex flex-wrap gap-1.5">
					<span
						class="trame-stat trame-stat-active inline-flex items-center gap-1 rounded-[10px] border px-[7px] py-1 text-[10px] leading-[12px] font-extrabold tabular-nums"
					>
						<Route size={12} strokeWidth={1.9} />
						{treesDone}/{TREES.length} parcours
					</span>
					<span
						class="trame-stat trame-stat-active inline-flex items-center gap-1 rounded-[10px] border px-[7px] py-1 text-[10px] leading-[12px] font-extrabold tabular-nums"
					>
						<ListChecks size={12} strokeWidth={1.9} />
						{totalValidated}/{totalSteps} étapes
					</span>
					{#if qgProfil.data}
						<a
							href="/qg"
							title="Voir mon QG du chasseur"
							class="trame-stat trame-stat-active inline-flex items-center gap-1 rounded-[10px] border px-[7px] py-1 text-[10px] leading-[12px] font-extrabold tabular-nums no-underline"
						>
							<Sparkles size={12} strokeWidth={1.9} /> Niveau {qgProfil.data.level} · {qgProfil.data
								.xpTotal} XP
						</a>
					{/if}
				</div>
			</div>
		</div>
	</section>

	{#if isManager && (people.data?.length ?? 0) > 1}
		<section class="trame-card mt-2.5 flex flex-col rounded-[18px] border p-3">
			<div class="flex items-center gap-[9px]">
				<span
					class="grid size-[30px] shrink-0 place-items-center rounded-[10px]"
					style="background: color-mix(in srgb, var(--tr-brand) 12%, transparent); color: var(--tr-brand);"
				>
					<Users size={16} strokeWidth={1.9} />
				</span>
				<div class="min-w-0 flex-1">
					<p class="text-[12.5px] leading-[15px] font-extrabold text-[var(--tr-text)]">
						Membre de l’équipe
					</p>
					<p class="mt-px text-[11px] leading-[13px] font-medium text-[var(--tr-muted)]">
						Sélectionne la personne dont tu veux voir le parcours.
					</p>
				</div>
			</div>
			<div
				class="mt-2.5 flex gap-1 overflow-x-auto rounded-[14px] border border-[var(--tr-border)] bg-[var(--tr-soft)] p-1"
			>
				{#each people.data ?? [] as p (p._id)}
					<button
						type="button"
						onclick={() => (selectedId = p._id)}
						class={[
							'flex shrink-0 items-center justify-center gap-1.5 rounded-[10px] border px-2.5 py-[7px] text-[11.5px] leading-[14px] font-extrabold whitespace-nowrap transition-colors',
							selectedId === p._id
								? 'trame-seg-active'
								: 'border-transparent text-[var(--tr-muted)] hover:text-[var(--tr-text)]'
						].join(' ')}
					>
						<Avatar
							photo={p.photo}
							label={p.name
								.trim()
								.split(/\s+/)
								.map((w) => w[0] ?? '')
								.slice(0, 2)
								.join('')
								.toUpperCase()}
							class="size-5 rounded-full bg-[var(--tr-soft)] text-[8px] font-bold text-[var(--tr-muted)]"
						/>
						{p.name}
					</button>
				{/each}
			</div>
		</section>
	{/if}

	<div class="mt-2.5 grid gap-3.5 lg:grid-cols-[300px_minmax(0,1fr)]">
		<aside class="flex min-w-0 flex-col gap-2.5">
			<div class="flex items-center justify-between px-1">
				<p
					class="text-[10.5px] leading-[13px] font-extrabold tracking-[0.6px] text-[var(--tr-muted)] uppercase"
				>
					Les parcours
				</p>
				<span class="text-[10.5px] leading-[13px] font-medium text-[var(--tr-muted)] tabular-nums">
					{treesDone}/{TREES.length} complets
				</span>
			</div>
			<div class="flex flex-col gap-2">
				{#each TREES as t (t.key)}
					{@const done = validatedByTree[t.key]?.length ?? 0}
					{@const complete = done >= t.steps.length}
					{@const active = treeKey === t.key}
					<button
						type="button"
						onclick={() => (treeKey = t.key)}
						class={[
							'trame-card group flex w-full items-center gap-2.5 rounded-[18px] border px-3 py-2.5 text-left transition-colors',
							active ? 'trame-tree-active' : ''
						].join(' ')}
					>
						<TrameBadge
							size={38}
							color={complete ? '#15803D' : '#2563EB'}
							icon={iconForEmoji(t.emoji)}
							muted={!active && !complete}
						/>
						<span class="min-w-0 flex-1">
							<span class="flex items-center justify-between gap-2">
								<span
									class={[
										'truncate text-[12.5px] leading-[15px] font-extrabold',
										active
											? 'text-[var(--tr-text)]'
											: 'text-[var(--tr-muted)] group-hover:text-[var(--tr-text)]'
									].join(' ')}
								>
									{t.label}
								</span>
								{#if complete}
									<Check
										class="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
										strokeWidth={3}
									/>
								{/if}
							</span>
							<span class="mt-1.5 flex items-center gap-2">
								<span
									class="h-1.5 flex-1 overflow-hidden rounded-full"
									style="background: var(--tr-soft);"
								>
									<span
										class={[
											'block h-full rounded-full transition-all duration-500',
											complete ? 'bg-emerald-500' : 'bg-[var(--tr-brand)]'
										].join(' ')}
										style={`width:${Math.round((done / t.steps.length) * 100)}%`}
									></span>
								</span>
								<span
									class="shrink-0 text-[10px] leading-none font-bold text-[var(--tr-muted)] tabular-nums"
								>
									{done}/{t.steps.length}
								</span>
							</span>
						</span>
					</button>
				{/each}
			</div>
			<div class="trame-intro flex items-start gap-2.5 rounded-[16px] border px-3 py-[11px]">
				<span
					class="grid size-7 shrink-0 place-items-center rounded-[10px]"
					style="background: color-mix(in srgb, var(--tr-brand) 12%, transparent); color: var(--tr-brand);"
				>
					<Sparkles size={15} strokeWidth={1.9} />
				</span>
				<p class="flex-1 text-[12px] leading-[17px] font-medium text-[var(--tr-muted)]">
					Les étapes sont validées par ton manager. Une étape validée ajoute <strong
						class="font-bold text-[var(--tr-text)]">30 XP</strong
					> à ton QG du chasseur ; la retirer annule cette XP.
				</p>
			</div>
		</aside>

		<section class="trame-card flex min-w-0 flex-col gap-3.5 rounded-[22px] border p-3.5 sm:p-4">
			<div class="flex items-start gap-3">
				<TrameBadge
					size={46}
					color={completeTree ? '#15803D' : '#2563EB'}
					icon={iconForEmoji(currentTree.emoji)}
				/>
				<div class="min-w-0 flex-1">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="inline-flex rounded-full border px-2 py-[3px] text-[9px] leading-[11px] font-black tracking-[0.9px] uppercase"
							style="background: color-mix(in srgb, var(--tr-accent) 13%, transparent); border-color: color-mix(in srgb, var(--tr-accent) 35%, transparent); color: var(--tr-accent-ink);"
						>
							Parcours sélectionné
						</span>
						{#if completeTree}
							<span
								class="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-[3px] text-[9px] leading-[11px] font-black tracking-[0.5px] text-emerald-700 uppercase dark:text-emerald-300"
							>
								<Check size={11} strokeWidth={3} /> Terminé
							</span>
						{/if}
					</div>
					<h2
						class="mt-[5px] text-[18px] leading-tight font-black tracking-[-0.25px] text-[var(--tr-text)]"
					>
						{currentTree.label}
					</h2>
					<p class="mt-[3px] text-[11.5px] leading-[14.5px] font-medium text-[var(--tr-muted)]">
						{validatedByTree[treeKey]?.length ?? 0} / {currentTree.steps.length} étape{currentTree
							.steps.length > 1
							? 's'
							: ''} validée{(validatedByTree[treeKey]?.length ?? 0) > 1 ? 's' : ''} · {(validatedByTree[
							treeKey
						]?.length ?? 0) * 30} XP gagnée{(validatedByTree[treeKey]?.length ?? 0) > 1 ? 's' : ''}
					</p>
				</div>
			</div>

			{#if isLoading}
				<div class="trame-soft-box flex flex-col gap-3 rounded-[16px] border p-4">
					<div class="skeleton h-3 w-56 rounded-full"></div>
					<div class="skeleton h-40 w-full rounded-[16px]"></div>
				</div>
			{:else}
				{#if toggleError}
					<p
						class="rounded-[16px] border border-destructive/25 bg-destructive/10 px-3.5 py-2.5 text-[12px] leading-[17px] font-medium text-destructive"
					>
						{toggleError}
					</p>
				{/if}

				{#if completeTree}
					<div
						class="flex items-center gap-3 rounded-[18px] border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-3"
					>
						<span
							class="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"
						>
							<Check size={18} strokeWidth={3} />
						</span>
						<div class="min-w-0 leading-tight">
							<p class="text-[13px] font-extrabold text-emerald-700 dark:text-emerald-300">
								Parcours validé
							</p>
							<p
								class="mt-0.5 text-[11.5px] font-medium text-emerald-700/80 dark:text-emerald-300/80"
							>
								Toutes les étapes de « {currentTree.label} » sont complètes.
							</p>
						</div>
					</div>
				{/if}

				{#if isGridTree}
					{@const done = validatedByTree[treeKey]?.length ?? 0}
					{@const nextStep = currentTree.steps.find(
						(s) => !(validatedByTree[treeKey] ?? []).includes(s.key)
					)}
					<div class="trame-soft-box flex flex-col rounded-[16px] border p-3">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="min-w-0">
								<p
									class="text-[10.5px] leading-[13px] font-extrabold tracking-[0.6px] text-[var(--tr-muted)] uppercase"
								>
									Avancement du parcours
								</p>
								<p class="mt-1 text-[13px] leading-[16px] font-extrabold text-[var(--tr-text)]">
									{done} / {currentTree.steps.length} élément{done > 1 ? 's' : ''} validé{done > 1
										? 's'
										: ''}
									<span class="ml-1.5 font-medium text-[var(--tr-muted)]"
										>· {done * 30} XP gagnée{done > 1 ? 's' : ''}</span
									>
								</p>
							</div>
							<span
								class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] leading-[12px] font-bold"
								style="background: var(--tr-brand-soft); border-color: color-mix(in srgb, var(--tr-brand) 22%, transparent); color: var(--tr-brand);"
							>
								<Sparkles size={12} strokeWidth={1.9} /> +30 XP par élément
							</span>
						</div>
						<div class="mt-3 h-2 overflow-hidden rounded-full" style="background: var(--tr-panel);">
							<div
								class="h-full rounded-full transition-all duration-500"
								style={`width:${(done / currentTree.steps.length) * 100}%; background: var(--tr-brand);`}
							></div>
						</div>
						<p class="mt-2 text-[11px] leading-[15px] font-medium text-[var(--tr-muted)]">
							{#if canEdit}
								Clique sur un élément pour le valider — reclique pour le retirer.
							{:else}
								Chaque élément validé par ton manager ajoute 30 XP à ton QG du chasseur.
							{/if}
						</p>
					</div>

					<div class="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
						{#each currentTree.steps as step (step.key)}
							{@const active = (validatedByTree[treeKey] ?? []).includes(step.key)}
							{@const next = step.key === nextStep?.key}
							<button
								type="button"
								disabled={!canEdit}
								onclick={() => handleToggle(step.key)}
								title={canEdit
									? active
										? `Retirer « ${step.label} »`
										: `Valider « ${step.label} »`
									: step.label}
								class={[
									'trame-card flex items-center gap-2.5 rounded-[18px] border px-3 py-2.5 text-left transition-colors',
									active ? 'trame-step-active' : next ? 'trame-step-next' : '',
									canEdit ? 'trame-step-editable' : 'cursor-default'
								].join(' ')}
							>
								<TrameBadge
									size={38}
									color="#2563EB"
									icon={iconForEmoji(step.emoji)}
									muted={!active && !next}
								/>
								<span class="min-w-0 flex-1">
									<span
										class={[
											'block text-[12.5px] leading-snug font-extrabold',
											active || next ? 'text-[var(--tr-text)]' : 'text-[var(--tr-muted)]'
										].join(' ')}
									>
										{step.label}
									</span>
									{#if active}
										<span
											class="mt-0.5 block text-[10.5px] leading-[13px] font-semibold text-emerald-700 dark:text-emerald-300"
										>
											Validé · +30 XP
										</span>
									{:else if next}
										<span
											class="mt-0.5 block text-[10.5px] leading-[13px] font-bold text-[var(--tr-brand)]"
										>
											Prochaine étape
										</span>
									{:else}
										<span
											class="mt-0.5 block text-[10.5px] leading-[13px] font-medium text-[var(--tr-muted)]"
										>
											À venir
										</span>
									{/if}
								</span>
								{#if active}
									<span
										class="grid size-6 shrink-0 place-items-center rounded-full bg-emerald-600 text-white"
									>
										<Check size={13} strokeWidth={3} />
									</span>
								{/if}
							</button>
						{/each}
					</div>
				{:else}
					<ProgressionTree
						steps={currentTree.steps}
						validated={validatedByTree[treeKey] ?? []}
						{canEdit}
						onToggle={handleToggle}
					/>
				{/if}
			{/if}
		</section>
	</div>
</div>

<style>
	.trame-page {
		--tr-page: #f6f6f7;
		--tr-panel: #ffffff;
		--tr-soft: #f4f4f5;
		--tr-border: #eeeef1;
		--tr-text: #0b0b0c;
		--tr-muted: #5f5f66;
		--tr-brand: #2563eb;
		--tr-brand-soft: #eff6ff;
		--tr-ink: #0b0b0c;
		--tr-on-ink: #ffffff;
		--tr-hero-base: #ffffff;
		--tr-shadow: 0 3px 8px rgba(0, 0, 0, 0.045);
		--tr-accent: #2563eb;
		--tr-accent-ink: #1b489f;
		--tr-accent-text: #2563eb;
		background: var(--tr-page);
	}

	:global(.dark) .trame-page {
		--tr-page: transparent;
		--tr-panel: #1b1b20;
		--tr-soft: #25252c;
		--tr-border: #2a2a33;
		--tr-text: #f5f5f7;
		--tr-muted: #a6a6b2;
		--tr-brand: #8ab4f8;
		--tr-brand-soft: color-mix(in srgb, #3b82f6 16%, #1b1b20);
		--tr-ink: #f5f5f7;
		--tr-on-ink: #101218;
		--tr-hero-base: #1b1b20;
		--tr-shadow: 0 3px 8px rgba(0, 0, 0, 0.28);
		--tr-accent: #3b82f6;
		--tr-accent-ink: #bfdbfe;
		--tr-accent-text: #93c5fd;
	}

	.trame-card {
		background: var(--tr-panel);
		border-color: var(--tr-border);
		box-shadow: var(--tr-shadow);
	}

	.trame-soft-box {
		background: var(--tr-soft);
		border-color: var(--tr-border);
	}

	.trame-hero {
		background: linear-gradient(
			135deg,
			color-mix(in srgb, var(--tr-accent) 14%, var(--tr-hero-base)),
			var(--tr-hero-base)
		);
		border: 1.2px solid color-mix(in srgb, var(--tr-accent) 42%, transparent);
		box-shadow: 0 3px 8px rgba(0, 0, 0, 0.045);
	}

	:global(.dark) .trame-hero {
		box-shadow: 0 3px 8px rgba(0, 0, 0, 0.3);
	}

	.trame-intro {
		background: color-mix(in srgb, var(--tr-brand) 8%, var(--tr-panel));
		border-color: color-mix(in srgb, var(--tr-brand) 20%, transparent);
	}

	.trame-seg-active {
		border-color: #111216;
		background: linear-gradient(180deg, #383941 0%, #17181c 100%);
		color: #ffffff;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.13),
			0 1px 2px rgba(0, 0, 0, 0.16);
	}

	:global(.dark) .trame-seg-active {
		border-color: #ffffff;
		background: linear-gradient(180deg, #f6f6f8 0%, #d2d2d9 100%);
		color: #111216;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.7),
			0 1px 2px rgba(0, 0, 0, 0.28);
	}

	.trame-stat {
		border-color: var(--tr-border);
		background: color-mix(in srgb, var(--tr-panel) 62%, transparent);
		color: var(--tr-muted);
	}

	.trame-stat-active,
	.trame-stat-active:hover {
		border-color: color-mix(in srgb, var(--tr-accent) 38%, transparent);
		background: color-mix(in srgb, var(--tr-panel) 90%, transparent);
		color: var(--tr-accent-text);
	}

	:global(.dark) .trame-stat-active,
	:global(.dark) .trame-stat-active:hover {
		background: color-mix(in srgb, var(--tr-accent) 16%, var(--tr-panel));
	}

	.trame-tree-active {
		border-color: color-mix(in srgb, var(--tr-brand) 38%, transparent);
		background: color-mix(in srgb, var(--tr-brand) 8%, var(--tr-panel));
	}

	:global(.dark) .trame-tree-active {
		background: color-mix(in srgb, var(--tr-brand) 14%, var(--tr-panel));
	}

	.trame-step-active {
		border-color: color-mix(in srgb, var(--tr-brand) 38%, transparent);
		background: color-mix(in srgb, var(--tr-brand) 8%, var(--tr-panel));
	}

	:global(.dark) .trame-step-active {
		background: color-mix(in srgb, var(--tr-brand) 14%, var(--tr-panel));
	}

	.trame-step-next {
		border-color: color-mix(in srgb, var(--tr-brand) 28%, transparent);
	}

	.trame-step-editable:hover {
		border-color: color-mix(in srgb, var(--tr-brand) 42%, transparent);
	}
</style>
