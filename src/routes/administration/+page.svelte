<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		Building2,
		Check,
		ClipboardCheck,
		Gift,
		GitMerge,
		KeyRound,
		LoaderCircle,
		MapPin,
		Pencil,
		Plus,
		RotateCcw,
		ShieldOff,
		Store,
		Trash2,
		Trophy,
		Users,
		Wrench,
		X,
		Zap
	} from '@lucide/svelte';
	import { useAction, useMutation, useQuery } from 'convex-svelte';
	import { api } from '../../convex/_generated/api.js';
	import type { Id } from '../../convex/_generated/dataModel.js';
	import { authState } from '$lib/auth-state.svelte';
	import PageGlyph from '$lib/components/brand/PageGlyph.svelte';
	import { canAccessAdministration, capitalizeRole, roles } from '$lib/data/roles';
	import Avatar from '$lib/components/Avatar.svelte';
	import GmsEnCours from '$lib/components/dashboard/gms-en-cours.svelte';
	import QgRankBadge from '$lib/components/qg/QgRankBadge.svelte';
	import { qgRankColor, qgRankLabel } from '$lib/qg-style';
	import { Badge } from '$lib/components/ui/badge/index.js';
	import { Button } from '$lib/components/ui/button/index.js';
	import { Card, CardContent, CardHeader, CardTitle } from '$lib/components/ui/card/index.js';
	import {
		Dialog,
		DialogContent,
		DialogFooter,
		DialogHeader,
		DialogTitle
	} from '$lib/components/ui/dialog/index.js';
	import { Input } from '$lib/components/ui/input/index.js';
	import { Label } from '$lib/components/ui/label/index.js';
	import {
		Select,
		SelectContent,
		SelectItem,
		SelectTrigger
	} from '$lib/components/ui/select/index.js';
	import {
		Table,
		TableBody,
		TableCell,
		TableHead,
		TableHeader,
		TableRow
	} from '$lib/components/ui/table/index.js';
	import { Tabs, TabsList, TabsTrigger } from '$lib/components/ui/tabs/index.js';

	type EmployeRow = {
		_id: string;
		firstName: string | null;
		lastName: string | null;
		email: string | null;
		role: string | null;
		agencyId: string | null;
		agencyName: string | null;
		dateEntree: number | null;
		birthDate: string | null;
		photo: string | null;
		statut: string;
		firedAt: number | null;
		roleHistory: { role: string; at: number }[];
	};

	const profile = useQuery(api.users.getProfile, () => (authState.isAuthenticated ? {} : 'skip'));

	const isAuthorized = $derived(canAccessAdministration(profile.data?.role));

	$effect(() => {
		if (profile.data && !isAuthorized) {
			goto('/');
		}
	});

	const agences = useQuery(api.agences.list, () => (isAuthorized ? {} : 'skip'));
	const employes = useQuery(api.employes.list, () => (isAuthorized ? {} : 'skip'));

	const createAgency = useMutation(api.agences.create);
	const createEmploye = useAction(api.employes.create);
	const updateEmploye = useMutation(api.employes.update);
	const fireEmploye = useAction(api.employes.fire);
	const resetEmployePassword = useAction(api.employes.resetPassword);
	const generateUploadUrl = useMutation(api.users.generatePhotoUploadUrl);
	const setPhoto = useMutation(api.users.setPhoto);
	const removePhoto = useMutation(api.users.removePhoto);

	// --- Onglets de l'administration ---
	type AdminTab = 'utilisateurs' | 'classement' | 'agences' | 'gms' | 'validations' | 'maintenance';
	const tabsAdmin: { key: AdminTab; label: string }[] = [
		{ key: 'utilisateurs', label: 'Utilisateurs' },
		{ key: 'classement', label: 'Classement' },
		{ key: 'agences', label: 'Agences' },
		{ key: 'gms', label: 'GMS' },
		{ key: 'validations', label: 'QG & validations' },
		{ key: 'maintenance', label: 'Maintenance' }
	];
	const tabInitial = page.url.searchParams.get('tab');
	let onglet = $state<AdminTab>(
		tabsAdmin.some((t) => t.key === tabInitial) ? (tabInitial as AdminTab) : 'utilisateurs'
	);

	// --- GMS (points + planning) ---
	const gmsQuery = useQuery(api.gms.list, () => (isAuthorized ? {} : 'skip'));
	const upsertGms = useMutation(api.gms.upsert);
	const removeGms = useMutation(api.gms.remove);
	const gmsList = $derived(gmsQuery.data ?? []);
	const agenceNom = (id: string | null | undefined) =>
		agences.data?.find((a) => a._id === id)?.name ?? '—';
	let gmsFormOpen = $state(false);
	let gmsEditingId = $state<string | null>(null);
	let gmsLabel = $state('');
	let gmsLat = $state('');
	let gmsLng = $state('');
	let gmsAgencyId = $state('');
	let gmsBusy = $state(false);
	let gmsError = $state('');
	let gmsMessage = $state('');

	function openGmsForm(g?: {
		externalId: string;
		label: string;
		latitude: number;
		longitude: number;
		agencyId?: string | null;
	}) {
		gmsError = '';
		gmsMessage = '';
		gmsFormOpen = true;
		if (g) {
			gmsEditingId = g.externalId;
			gmsLabel = g.label;
			gmsLat = String(g.latitude);
			gmsLng = String(g.longitude);
			gmsAgencyId = g.agencyId ?? '';
		} else {
			gmsEditingId = null;
			gmsLabel = '';
			gmsLat = '';
			gmsLng = '';
			gmsAgencyId = agences.data?.[0]?._id ?? '';
		}
	}

	function closeGmsForm() {
		gmsFormOpen = false;
		gmsEditingId = null;
		gmsError = '';
	}

	async function saveGms() {
		gmsError = '';
		gmsMessage = '';
		const latitude = Number(gmsLat.replace(',', '.'));
		const longitude = Number(gmsLng.replace(',', '.'));
		if (!gmsLabel.trim()) {
			gmsError = "L'intitulé est obligatoire.";
			return;
		}
		if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
			gmsError = 'Coordonnées invalides.';
			return;
		}
		if (!gmsAgencyId) {
			gmsError = 'Choisis une agence.';
			return;
		}
		gmsBusy = true;
		try {
			await upsertGms({
				id: gmsEditingId ?? crypto.randomUUID(),
				label: gmsLabel.trim(),
				latitude,
				longitude,
				createdAt: Date.now(),
				agencyId: gmsAgencyId as Id<'agences'>
			});
			gmsMessage = gmsEditingId ? 'GMS mise à jour.' : 'GMS ajoutée.';
			closeGmsForm();
		} catch (e) {
			gmsError = errorMessage(e, 'Enregistrement impossible.');
		} finally {
			gmsBusy = false;
		}
	}

	async function handleDeleteGms(g: { externalId: string; label: string }) {
		if (!confirm(`Supprimer « ${g.label} » ?`)) return;
		gmsError = '';
		gmsMessage = '';
		gmsBusy = true;
		try {
			await removeGms({ id: g.externalId });
			gmsMessage = 'GMS supprimée.';
		} catch (e) {
			gmsError = errorMessage(e, 'Suppression impossible.');
		} finally {
			gmsBusy = false;
		}
	}

	// --- Classement des niveaux (Gestion) ---
	const classementAdmin = useQuery(api.qg.classementNiveauxAdmin, () =>
		isAuthorized ? {} : 'skip'
	);
	const classementLignes = $derived((classementAdmin.data?.classement ?? []) as any[]);
	const classementTotalXp = $derived(Number(classementAdmin.data?.totalXp ?? 0));
	function initialesNom(nom: string): string {
		return (
			nom
				.trim()
				.split(/\s+/)
				.map((w) => w[0] ?? '')
				.slice(0, 2)
				.join('')
				.toUpperCase() || '·'
		);
	}

	// --- Validations QG (boutique, collectif, promotions) ---
	const validations = useQuery(api.qg.validationsAdmin, () => (isAuthorized ? {} : 'skip'));
	const validerNiveau = useMutation(api.qg.validerNiveau);
	const deciderDemande = useMutation(api.qg.decider);
	const deciderCollectif = useMutation(api.qg.deciderCollectif);
	const etatDoubleXp = useQuery(api.qg.etatDoubleXp, () => (isAuthorized ? {} : 'skip'));
	const basculerDoubleXp = useMutation(api.qg.basculerDoubleXp);
	const resetCreditsMensuels = useMutation(api.qg.reinitialiserCreditsMensuels);
	const promotionsListe = $derived(validations.data?.promotions ?? []);
	const demandesIndividuelles = $derived(validations.data?.individuelles ?? []);
	const demandesCollectives = $derived(validations.data?.collectives ?? []);
	const validationsEnAttente = $derived(
		promotionsListe.length + demandesIndividuelles.length + demandesCollectives.length
	);
	const doubleXpActif = $derived(etatDoubleXp.data?.actif === true);
	const estAdminGlobal = $derived(profile.data?.role === 'administrateur');
	let validationsBusy = $state('');
	let validationsMessage = $state('');
	let validationsError = $state('');
	let resetConfirmOpen = $state(false);

	function dateCourte(ms: number): string {
		return new Date(ms).toLocaleDateString('fr-FR', {
			day: '2-digit',
			month: 'short',
			hour: '2-digit',
			minute: '2-digit'
		});
	}

	async function validerPromotion(promo: any) {
		validationsBusy = `promo-${promo.userId}-${promo.niveauSuivant}`;
		validationsMessage = '';
		validationsError = '';
		try {
			await validerNiveau({ userId: promo.userId, niveau: promo.niveauSuivant });
			validationsMessage = `Palier ${promo.niveauSuivant} · ${promo.niveauSuivantTitre} validé pour ${promo.name}.`;
		} catch (e) {
			validationsError = errorMessage(e, 'Validation impossible.');
		} finally {
			validationsBusy = '';
		}
	}

	async function traiterDemande(d: any, accepter: boolean) {
		validationsBusy = d.id;
		validationsMessage = '';
		validationsError = '';
		try {
			await deciderDemande({ demandeId: d.id, accepter });
			validationsMessage = accepter
				? `Demande de ${d.userName} validée : ${d.rewardTitle}.`
				: `Demande de ${d.userName} refusée : crédits restitués.`;
		} catch (e) {
			validationsError = errorMessage(e, 'Traitement impossible.');
		} finally {
			validationsBusy = '';
		}
	}

	async function traiterCollectif(d: any, accepter: boolean) {
		validationsBusy = `co-${d.id}`;
		validationsMessage = '';
		validationsError = '';
		try {
			await deciderCollectif({ demandeId: d.id, accepter });
			validationsMessage = accepter
				? `Sortie collective validée : ${d.rewardTitle}.`
				: `Proposition collective refusée : crédits collectifs restitués.`;
		} catch (e) {
			validationsError = errorMessage(e, 'Traitement impossible.');
		} finally {
			validationsBusy = '';
		}
	}

	async function basculerDoubleXpDuJour() {
		validationsBusy = 'double-xp';
		validationsMessage = '';
		validationsError = '';
		try {
			const actif = !doubleXpActif;
			await basculerDoubleXp({ actif });
			validationsMessage = actif
				? 'Double XP activé pour aujourd’hui (heure de Paris).'
				: 'Double XP désactivé pour aujourd’hui.';
		} catch (e) {
			validationsError = errorMessage(e, 'Modification impossible.');
		} finally {
			validationsBusy = '';
		}
	}

	async function reinitialiserCreditsDuMois() {
		validationsBusy = 'reset-credits';
		validationsMessage = '';
		validationsError = '';
		try {
			const res: any = await resetCreditsMensuels({});
			validationsMessage = `Crédits réinitialisés : ${res.creditsPersonnels ?? 0} crédits personnels et ${res.creditsCollectifs ?? 0} crédits collectifs remis à zéro${res.demandesAnnulees ? ` · ${res.demandesAnnulees} demande(s) en attente annulée(s)` : ''}.`;
			resetConfirmOpen = false;
		} catch (e) {
			validationsError = errorMessage(e, 'Réinitialisation impossible.');
		} finally {
			validationsBusy = '';
		}
	}

	function errorMessage(e: unknown, fallback: string): string {
		return e instanceof Error && e.message ? e.message : fallback;
	}

	function formatDate(value: number | null | undefined): string {
		if (!value) return '—';
		return new Date(value).toLocaleDateString('fr-FR');
	}

	// --- Création d'agence (admin uniquement) ---
	let agencyName = $state('');
	let agencyZone = $state('');
	let agencyBusy = $state(false);
	let agencyError = $state('');

	async function handleCreateAgency() {
		agencyBusy = true;
		agencyError = '';
		try {
			await createAgency({
				name: agencyName.trim(),
				zone: agencyZone.trim() || undefined
			});
			agencyName = '';
			agencyZone = '';
		} catch (e) {
			agencyError = errorMessage(e, 'Création impossible.');
		} finally {
			agencyBusy = false;
		}
	}

	// --- Création d'un employé ---
	let empFirstName = $state('');
	let empLastName = $state('');
	let empEmail = $state('');
	let empBirthDate = $state('');
	let empDateEntree = $state('');
	let empRole = $state('');
	let empAgencyId = $state('');
	let empPassword = $state('');
	let empBusy = $state(false);
	let empError = $state('');

	async function handleCreateEmploye() {
		if (!empAgencyId) {
			empError = 'Choisis une agence.';
			return;
		}
		if (!empRole) {
			empError = 'Choisis un rôle.';
			return;
		}
		if (!empDateEntree) {
			empError = "Renseigne la date d'entrée.";
			return;
		}
		if (empPassword.length < 8) {
			empError = 'Le mot de passe doit contenir au moins 8 caractères.';
			return;
		}

		empBusy = true;
		empError = '';
		try {
			await createEmploye({
				firstName: empFirstName.trim(),
				lastName: empLastName.trim(),
				email: empEmail.trim(),
				birthDate: empBirthDate || undefined,
				dateEntree: new Date(`${empDateEntree}T00:00:00`).getTime(),
				role: empRole,
				agencyId: empAgencyId as Id<'agences'>,
				password: empPassword
			});
			empFirstName = '';
			empLastName = '';
			empEmail = '';
			empBirthDate = '';
			empDateEntree = '';
			empRole = '';
			empAgencyId = '';
			empPassword = '';
		} catch (e) {
			empError = errorMessage(e, 'Création impossible.');
		} finally {
			empBusy = false;
		}
	}

	// --- Onglets actifs / virés ---
	let employesTab = $state<'actifs' | 'vires'>('actifs');
	const actifs = $derived((employes.data ?? []).filter((e) => e.statut !== 'viré'));
	const vires = $derived((employes.data ?? []).filter((e) => e.statut === 'viré'));
	const rows = $derived(employesTab === 'actifs' ? actifs : vires);

	// --- Modification d'un employé ---
	let editing = $state<EmployeRow | null>(null);
	let editFirstName = $state('');
	let editLastName = $state('');
	let editBirthDate = $state('');
	let editDateEntree = $state('');
	let editRole = $state('');
	let editAgencyId = $state('');
	let editPhoto = $state('');
	let photoUploading = $state(false);
	let photoError = $state('');
	let editBusy = $state(false);
	let editError = $state('');

	// --- Réinitialisation d'un mot de passe (administrateur) ---
	let newPassword = $state('');
	let passwordBusy = $state(false);
	let passwordError = $state('');
	let passwordDone = $state('');

	function openEdit(employe: EmployeRow) {
		editing = employe;
		editFirstName = employe.firstName ?? '';
		editLastName = employe.lastName ?? '';
		editBirthDate = employe.birthDate ?? '';
		editDateEntree = employe.dateEntree
			? new Date(employe.dateEntree).toISOString().slice(0, 10)
			: '';
		editRole = employe.role ?? '';
		editAgencyId = employe.agencyId ?? '';
		editPhoto = employe.photo ?? '';
		photoError = '';
		editError = '';
		newPassword = '';
		passwordError = '';
		passwordDone = '';
	}

	// Change le mot de passe de l'employé ouvert et ferme ses sessions.
	async function handleResetPassword() {
		if (!editing) return;
		passwordError = '';
		passwordDone = '';
		if (newPassword.trim().length < 6) {
			passwordError = 'Le mot de passe doit contenir au moins 6 caractères.';
			return;
		}
		passwordBusy = true;
		try {
			await resetEmployePassword({
				employeId: editing._id as Id<'users'>,
				password: newPassword
			});
			newPassword = '';
			passwordDone = 'Mot de passe changé. Les sessions ouvertes de cet employé sont fermées.';
		} catch (e) {
			passwordError = errorMessage(e, 'Changement impossible.');
		} finally {
			passwordBusy = false;
		}
	}

	let photoInput = $state<HTMLInputElement | null>(null);

	async function handlePhotoUpload(event: Event) {
		if (!editing) return;
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		if (!file.type.startsWith('image/')) {
			photoError = 'Veuillez choisir une image.';
			return;
		}
		if (file.size > 5 * 1024 * 1024) {
			photoError = 'Image trop lourde (max 5 Mo).';
			return;
		}
		photoUploading = true;
		photoError = '';
		try {
			const uploadUrl = await generateUploadUrl({});
			const res = await fetch(uploadUrl, {
				method: 'POST',
				headers: { 'Content-Type': file.type },
				body: file
			});
			if (!res.ok) throw new Error('Upload échoué.');
			const { storageId } = (await res.json()) as { storageId: string };
			const url = await setPhoto({ userId: editing._id as Id<'users'>, storageId });
			editPhoto = url;
			editing = { ...editing, photo: url };
		} catch (e) {
			photoError = errorMessage(e, 'Impossible de mettre à jour la photo.');
		} finally {
			photoUploading = false;
			if (input) input.value = '';
		}
	}

	async function handleRemovePhoto() {
		if (!editing) return;
		photoUploading = true;
		photoError = '';
		try {
			await removePhoto({ userId: editing._id as Id<'users'> });
			editPhoto = '';
			editing = { ...editing, photo: null };
		} catch (e) {
			photoError = errorMessage(e, 'Impossible de retirer la photo.');
		} finally {
			photoUploading = false;
		}
	}

	async function handleSaveEdit() {
		if (!editing) return;
		editBusy = true;
		editError = '';
		try {
			await updateEmploye({
				employeId: editing._id as Id<'users'>,
				firstName: editFirstName.trim(),
				lastName: editLastName.trim(),
				birthDate: editBirthDate || undefined,
				dateEntree: editDateEntree ? new Date(`${editDateEntree}T00:00:00`).getTime() : undefined,
				agencyId: editAgencyId ? (editAgencyId as Id<'agences'>) : undefined,
				role: editRole || undefined
			});
			editing = null;
		} catch (e) {
			editError = errorMessage(e, 'Enregistrement impossible.');
		} finally {
			editBusy = false;
		}
	}

	// --- Actions sur un employé ---
	let busyRow = $state('');
	let rowError = $state('');

	async function handleFire(employeId: string, name: string) {
		if (busyRow) return;
		if (!confirm(`Virer ${name} ? Son accès sera immédiatement bloqué.`)) return;
		busyRow = employeId;
		rowError = '';
		try {
			await fireEmploye({ employeId: employeId as Id<'users'> });
		} catch (e) {
			rowError = errorMessage(e, 'Licenciement impossible.');
		} finally {
			busyRow = '';
		}
	}

	// --- Maintenance des données : doublons, agences, confirmations ---
	const doublons = useQuery(api.contacts.doublonsGroupes, () => (isAuthorized ? {} : 'skip'));
	const fusionner = useMutation(api.contacts.fusionner);
	const backfillAgency = useMutation(api.contacts.backfillAgency);
	const backfillConfirmations = useMutation(api.ventes.backfillConfirmations);

	let maintenanceBusy = $state('');
	let maintenanceMessage = $state('');
	let maintenanceError = $state('');

	async function handleFusion(principalId: string, principalName: string, doublonIds: string[]) {
		if (maintenanceBusy || doublonIds.length === 0) return;
		if (
			!confirm(
				`Fusionner ${doublonIds.length} doublon(s) dans « ${principalName} » ? Les fiches absorbées seront archivées, leurs ventes et devis conservés.`
			)
		)
			return;
		maintenanceBusy = `fusion:${principalId}`;
		maintenanceError = '';
		maintenanceMessage = '';
		try {
			let ventes = 0;
			let devis = 0;
			let documents = 0;
			for (const doublonId of doublonIds) {
				const res = await fusionner({
					principalId: principalId as Id<'contacts'>,
					doublonId: doublonId as Id<'contacts'>
				});
				ventes += res.ventes;
				devis += res.devis;
				documents += res.documents;
			}
			maintenanceMessage = `Fusion effectuée : ${ventes} vente(s), ${devis} devis et ${documents} document(s) déplacés.`;
		} catch (e) {
			maintenanceError = errorMessage(e, 'Fusion impossible.');
		} finally {
			maintenanceBusy = '';
		}
	}

	async function handleBackfillAgency() {
		if (maintenanceBusy) return;
		maintenanceBusy = 'agency';
		maintenanceError = '';
		maintenanceMessage = '';
		try {
			const res = await backfillAgency({ dryRun: true });
			const total = res.contactsUpdated + res.ventesUpdated + res.devisUpdated;
			if (total === 0) {
				maintenanceMessage = 'Aucune fiche sans agence à réparer.';
				return;
			}
			if (
				!confirm(
					`Rattacher ${res.contactsUpdated} fiche(s), ${res.ventesUpdated} vente(s) et ${res.devisUpdated} devis à leur agence ?`
				)
			) {
				return;
			}
			const done = await backfillAgency({});
			maintenanceMessage = `${done.contactsUpdated} fiche(s), ${done.ventesUpdated} vente(s) et ${done.devisUpdated} devis rattachés.`;
		} catch (e) {
			maintenanceError = errorMessage(e, 'Réparation impossible.');
		} finally {
			maintenanceBusy = '';
		}
	}

	async function handleBackfillConfirmations() {
		if (maintenanceBusy) return;
		maintenanceBusy = 'confirmations';
		maintenanceError = '';
		maintenanceMessage = '';
		try {
			const res = await backfillConfirmations({ dryRun: true });
			if (res.poses + res.metrages === 0) {
				maintenanceMessage = 'Aucune étape passée à confirmer.';
				return;
			}
			if (
				!confirm(
					`Marquer ${res.poses} pose(s) et ${res.metrages} métrage(s) passés comme confirmés ? Cette action évite de traiter l'historique comme « à confirmer ».`
				)
			) {
				return;
			}
			const done = await backfillConfirmations({});
			maintenanceMessage = `${done.poses} pose(s) et ${done.metrages} métrage(s) confirmés.`;
		} catch (e) {
			maintenanceError = errorMessage(e, 'Initialisation impossible.');
		} finally {
			maintenanceBusy = '';
		}
	}
</script>

{#if isAuthorized}
	<div class="mx-auto max-w-7xl space-y-5">
		<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
			<CardHeader class="flex flex-wrap items-center justify-between gap-3 px-5 py-5">
				<div class="min-w-0">
					<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
						<PageGlyph href="/administration" />
						Administration
					</CardTitle>
					<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
						Utilisateurs, agences, GMS et validations
					</p>
				</div>
				<Badge variant="secondary" class="rounded-full bg-card2 px-2.5">
					{actifs.length} actif{actifs.length > 1 ? 's' : ''}
				</Badge>
			</CardHeader>
		</Card>

		<div
			class="flex max-w-full flex-wrap items-center gap-1 rounded-[12px] border border-line/70 bg-card2 p-1"
			role="tablist"
			aria-label="Sections de l’administration"
		>
			{#each tabsAdmin as t (t.key)}
				<button
					type="button"
					role="tab"
					aria-selected={onglet === t.key}
					onclick={() => (onglet = t.key)}
					class={[
						'qg-tab-btn flex items-center gap-2 px-3.5 py-2 text-[12px] font-bold transition-colors',
						onglet === t.key
							? 'qg-tab-active'
							: 'text-muted-foreground hover:bg-card hover:text-foreground'
					].join(' ')}
				>
					{t.label}
					{#if t.key === 'validations' && validationsEnAttente > 0}
						<span
							class={[
								'rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums',
								onglet === t.key ? 'bg-black/10' : 'bg-card text-muted-foreground'
							].join(' ')}>{validationsEnAttente}</span
						>
					{/if}
				</button>
			{/each}
		</div>

		{#if onglet === 'agences'}
			<!-- Créer une agence -->
			{#if ['administrateur', 'directeur de zone'].includes(profile.data?.role ?? '')}
				<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
					<CardHeader class="px-5 pt-5 pb-0">
						<div class="min-w-0">
							<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
								<span class="text-[15px] leading-none" aria-hidden="true">🏢</span>
								Créer une agence
							</CardTitle>
							<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
								Ajouter une ville au réseau
							</p>
						</div>
					</CardHeader>
					<CardContent class="px-5 pt-3 pb-5">
						<form onsubmit={handleCreateAgency} class="flex flex-wrap items-end gap-3">
							<div class="min-w-56 flex-1 space-y-1.5">
								<Label for="agencyName">Ville</Label>
								<Input
									id="agencyName"
									required
									placeholder="Tours"
									bind:value={agencyName}
									class="border-0 bg-card2 shadow-none"
								/>
							</div>
							<div class="min-w-40 space-y-1.5">
								<Label for="agencyZone">Zone</Label>
								<Select type="single" bind:value={agencyZone}>
									<SelectTrigger id="agencyZone" class="w-full border-0 bg-card2 shadow-none">
										<span data-slot="select-value">
											{agencyZone ? agencyZone : 'Choisir une zone'}
										</span>
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="Nord">Nord</SelectItem>
										<SelectItem value="Sud">Sud</SelectItem>
									</SelectContent>
								</Select>
							</div>
							<Button type="submit" disabled={agencyBusy}>
								{#if agencyBusy}
									<LoaderCircle class="size-4 animate-spin" />
								{/if}
								Créer l'agence
							</Button>
						</form>
						{#if agencyError}
							<p class="mt-3 text-[12px] text-destructive">{agencyError}</p>
						{/if}
					</CardContent>
				</Card>
			{/if}

			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="px-5 pt-5 pb-0">
					<div class="min-w-0">
						<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
							<Building2 class="size-4 text-brand" strokeWidth={1.8} />
							Agences du réseau
						</CardTitle>
						<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
							Villes, zones et effectifs
						</p>
					</div>
				</CardHeader>
				<CardContent class="px-5 pt-3 pb-5">
					{#if (agences.data?.length ?? 0) === 0}
						<p class="text-[13px] text-muted-foreground">Aucune agence pour le moment.</p>
					{:else}
						<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
							{#each agences.data ?? [] as agence (agence._id)}
								<div class="rounded-xl bg-card2 px-3.5 py-3">
									<p class="text-[13px] font-semibold text-foreground">{agence.name}</p>
									<p class="mt-0.5 text-[11.5px] text-muted-foreground">
										Zone {agence.zone ?? '—'} · {agence.membres} actif{agence.membres > 1
											? 's'
											: ''}
									</p>
								</div>
							{/each}
						</div>
					{/if}
				</CardContent>
			</Card>
		{:else if onglet === 'utilisateurs'}
			<!-- Créer un employé -->
			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="px-5 pt-5 pb-0">
					<div class="min-w-0">
						<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
							<span class="text-[15px] leading-none" aria-hidden="true">👤</span>
							Créer un employé
						</CardTitle>
						<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
							Créer un compte et l'affecter à une agence
						</p>
					</div>
				</CardHeader>
				<CardContent class="px-5 pt-3 pb-5">
					{#if (agences.data?.length ?? 0) === 0}
						<p class="text-[13px] text-muted-foreground">
							{['administrateur', 'directeur de zone'].includes(profile.data?.role ?? '')
								? 'Crée d’abord une agence pour pouvoir ajouter un employé.'
								: 'Aucune agence n’est disponible pour le moment.'}
						</p>
					{:else}
						<form onsubmit={handleCreateEmploye} class="space-y-4">
							<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
								<div class="space-y-1.5">
									<Label for="empFirstName">Prénom</Label>
									<Input
										id="empFirstName"
										required
										placeholder="Marie"
										bind:value={empFirstName}
										class="border-0 bg-card2 shadow-none"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="empLastName">Nom</Label>
									<Input
										id="empLastName"
										required
										placeholder="Dupont"
										bind:value={empLastName}
										class="border-0 bg-card2 shadow-none"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="empEmail">Adresse e-mail</Label>
									<Input
										id="empEmail"
										type="email"
										required
										placeholder="marie.dupont@exemple.fr"
										bind:value={empEmail}
										class="border-0 bg-card2 shadow-none"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="empBirthDate">Date de naissance</Label>
									<Input
										id="empBirthDate"
										type="date"
										bind:value={empBirthDate}
										class="border-0 bg-card2 shadow-none"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="empDateEntree">Date d'entrée</Label>
									<Input
										id="empDateEntree"
										type="date"
										required
										bind:value={empDateEntree}
										class="border-0 bg-card2 shadow-none"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="empRole">Rôle</Label>
									<Select type="single" bind:value={empRole}>
										<SelectTrigger id="empRole" class="w-full border-0 bg-card2 shadow-none">
											<span data-slot="select-value">
												{empRole ? capitalizeRole(empRole) : 'Choisir un rôle'}
											</span>
										</SelectTrigger>
										<SelectContent>
											{#each roles as role}
												<SelectItem value={role}>{capitalizeRole(role)}</SelectItem>
											{/each}
										</SelectContent>
									</Select>
								</div>
								<div class="space-y-1.5">
									<Label for="empAgency">Agence</Label>
									<Select type="single" bind:value={empAgencyId}>
										<SelectTrigger id="empAgency" class="w-full border-0 bg-card2 shadow-none">
											<span data-slot="select-value">
												{agences.data?.find((a) => a._id === empAgencyId)?.name ??
													'Choisir une agence'}
											</span>
										</SelectTrigger>
										<SelectContent>
											{#each agences.data ?? [] as agence}
												<SelectItem value={agence._id}>{agence.name}</SelectItem>
											{/each}
										</SelectContent>
									</Select>
								</div>
								<div class="space-y-1.5">
									<Label for="empPassword">Mot de passe initial</Label>
									<Input
										id="empPassword"
										type="password"
										required
										minlength={8}
										placeholder="8 caractères minimum"
										bind:value={empPassword}
										class="border-0 bg-card2 shadow-none"
									/>
								</div>
							</div>

							<div class="flex flex-wrap items-center gap-3">
								<Button type="submit" disabled={empBusy}>
									{#if empBusy}
										<LoaderCircle class="size-4 animate-spin" />
									{/if}
									Créer l'employé
								</Button>
								{#if empError}
									<p class="text-[12px] text-destructive">{empError}</p>
								{/if}
							</div>
						</form>
					{/if}
				</CardContent>
			</Card>

			<!-- Employés -->
			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-0">
					<div class="min-w-0">
						<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
							<span class="text-[15px] leading-none" aria-hidden="true">👥</span>
							Employés
						</CardTitle>
						<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
							Effectif, rôles et statuts
						</p>
					</div>
					<Badge variant="secondary" class="rounded-full bg-card2 px-2">
						{rows.length}
					</Badge>
				</CardHeader>
				<CardContent class="px-5 pt-3 pb-5">
					{#if rowError}
						<p class="mb-3 text-[12px] text-destructive">{rowError}</p>
					{/if}

					<Tabs
						value={employesTab}
						onValueChange={(value) => (employesTab = value as 'actifs' | 'vires')}
						class="mb-4 w-fit"
					>
						<TabsList class="rounded-full border-0 bg-card2">
							<TabsTrigger value="actifs" class="rounded-full">Actifs ({actifs.length})</TabsTrigger
							>
							<TabsTrigger value="vires" class="rounded-full">Virés ({vires.length})</TabsTrigger>
						</TabsList>
					</Tabs>

					<div class="overflow-x-auto rounded-2xl">
						<Table class="min-w-[780px] border-separate border-spacing-y-1.5">
							<TableHeader>
								<TableRow class="border-transparent bg-transparent hover:bg-transparent">
									<TableHead
										class="px-4 py-3 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
									>
										Employé
									</TableHead>
									<TableHead
										class="px-4 py-3 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
									>
										Rôle
									</TableHead>
									<TableHead
										class="px-4 py-3 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
									>
										Agence
									</TableHead>
									<TableHead
										class="px-4 py-3 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
									>
										Entrée
									</TableHead>
									<TableHead
										class="px-4 py-3 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
									>
										Statut
									</TableHead>
									<TableHead
										class="px-4 py-3 text-right text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
									>
										Modifier
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{#each rows as employe}
									<TableRow
										class="cursor-pointer border-0 transition-colors [&:hover>td]:bg-glass-3 [&>td]:bg-card2 [&>td:first-child]:rounded-l-xl [&>td:last-child]:rounded-r-xl"
										onclick={() => openEdit(employe)}
									>
										<TableCell class="px-4 py-3">
											<div class="flex items-center gap-2.5">
												<Avatar
													photo={employe.photo}
													label={`${employe.firstName?.[0] ?? ''}${employe.lastName?.[0] ?? ''}`}
													class="size-9 rounded-full bg-black/45 text-[11px] font-bold text-white ring-1 ring-white/25"
												/>
												<div class="min-w-0">
													<p class="text-[13px] font-medium whitespace-nowrap text-foreground">
														{employe.firstName}
														{employe.lastName}
													</p>
													<p class="text-[11.5px] whitespace-nowrap text-muted-foreground">
														{employe.email}
													</p>
												</div>
											</div>
										</TableCell>
										<TableCell class="px-4 py-3 text-[12.5px] text-foreground">
											{capitalizeRole(employe.role)}
										</TableCell>
										<TableCell class="px-4 py-3 text-[12.5px] text-muted-foreground">
											{employe.agencyName ?? '—'}
										</TableCell>
										<TableCell class="px-4 py-3 text-[12.5px] text-muted-foreground">
											{formatDate(employe.dateEntree)}
										</TableCell>
										<TableCell class="px-4 py-3">
											{#if employe.statut === 'viré'}
												<Badge
													variant="outline"
													class="gap-1.5 rounded-full border-destructive/40 bg-destructive/10 px-2.5 py-0.5 text-[11px] font-medium text-destructive"
												>
													<ShieldOff class="size-3" />
													Viré
												</Badge>
											{:else}
												<Badge
													class="rounded-full bg-glass-3 px-2.5 py-0.5 text-[11px] font-medium text-foreground"
												>
													Actif
												</Badge>
											{/if}
										</TableCell>
										<TableCell class="px-4 py-3">
											<div class="flex justify-end text-muted-foreground">
												<Pencil class="size-3.5" strokeWidth={1.7} />
											</div>
										</TableCell>
									</TableRow>
								{/each}
								{#if rows.length === 0}
									<TableRow class="border-0 hover:bg-transparent">
										<TableCell
											colspan={6}
											class="rounded-xl bg-card2/50 px-4 py-8 text-center text-[13px] text-muted-foreground"
										>
											Aucun employé dans cet onglet.
										</TableCell>
									</TableRow>
								{/if}
							</TableBody>
						</Table>
					</div>
				</CardContent>
			</Card>
		{:else if onglet === 'classement'}
			<section class="space-y-3">
				<div class="flex flex-wrap items-end justify-between gap-3">
					<div>
						<h2 class="flex items-center gap-2 font-display text-[19px] font-extrabold">
							<Trophy class="size-5 text-amber-500" strokeWidth={2} />
							Classement des niveaux
						</h2>
						<p class="mt-0.5 text-[12px] text-muted-foreground">
							Niveau actuel, progression et temps passé sur chaque palier.
						</p>
					</div>
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="rounded-full bg-card2 px-3 py-1.5 text-[11.5px] font-bold text-muted-foreground tabular-nums"
						>
							{classementLignes.length} utilisateur{classementLignes.length > 1 ? 's' : ''}
						</span>
						<span
							class="rounded-full bg-brand/12 px-3 py-1.5 text-[11.5px] font-extrabold text-brand tabular-nums"
						>
							{classementTotalXp.toLocaleString('fr-FR')} XP cumulés
						</span>
					</div>
				</div>

				{#if classementLignes.length === 0}
					<Card class="gap-0 rounded-2xl border border-line/70 bg-card py-0 shadow-none">
						<CardContent class="px-5 py-8 text-center text-[12.5px] text-muted-foreground">
							Aucun utilisateur dans ton périmètre.
						</CardContent>
					</Card>
				{:else}
					<div class="flex flex-col gap-3">
						{#each classementLignes as ligne (ligne.userId)}
							<div
								class="qg-quest-card flex flex-col gap-3 rounded-[20px] p-4"
								style={`--qg-accent:${qgRankColor(ligne.level)};`}
							>
								<div class="flex items-start gap-3">
									<QgRankBadge
										label={String(ligne.level)}
										photo={ligne.photo || null}
										color={qgRankColor(ligne.level)}
										size={56}
									/>
									<div class="min-w-0 flex-1">
										<div class="flex flex-wrap items-center gap-2">
											<span
												class="rounded-full bg-card px-2 py-0.5 text-[10px] font-extrabold text-muted-foreground tabular-nums"
												>#{ligne.rang}</span
											>
											<p class="truncate text-[13.5px] font-extrabold text-foreground">
												{ligne.name}
											</p>
										</div>
										<p
											class="mt-0.5 text-[10px] font-extrabold tracking-[0.06em] uppercase"
											style={`color:${qgRankColor(ligne.level)};`}
										>
											{qgRankLabel(ligne.level)}
										</p>
										<p
											class="mt-1 text-[12px] font-extrabold"
											style={`color:${qgRankColor(ligne.level)};`}
										>
											Niveau {ligne.level} · {ligne.title}
										</p>
									</div>
									<div class="shrink-0 text-right">
										<span
											class="inline-flex rounded-full border border-amber-400/35 bg-amber-400/10 px-2.5 py-1 text-[11px] font-extrabold text-amber-700 tabular-nums dark:text-amber-300"
											>{ligne.xpTotal.toLocaleString('fr-FR')} XP</span
										>
									</div>
								</div>

								<div>
									<div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
										<span class="font-semibold text-muted-foreground">
											{#if ligne.nextLevel}
												Prochain palier :
												<b class="font-bold text-foreground"
													>Niveau {ligne.nextLevel} · {ligne.nextTitle}</b
												>
												<span class="tabular-nums"
													>({ligne.nextMinXp.toLocaleString('fr-FR')} XP)</span
												>
											{:else}
												Palier maximum atteint
											{/if}
										</span>
										{#if ligne.nextLevel}
											{#if ligne.awaitingValidation}
												<span
													class="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-bold text-amber-700 dark:text-amber-300"
												>
													Validation admin requise
												</span>
											{:else}
												<span class="font-extrabold text-brand tabular-nums">
													Il manque {ligne.xpManquant.toLocaleString('fr-FR')} XP
												</span>
											{/if}
										{:else}
											<span
												class="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300"
											>
												<Check class="size-3" /> Niveau max
											</span>
										{/if}
									</div>
									<div class="qg-progress mt-2" style={`--qg-accent:${qgRankColor(ligne.level)};`}>
										<div style={`width:${ligne.progress}%`}></div>
									</div>
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</section>
		{:else if onglet === 'gms'}
			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-0">
					<div class="min-w-0">
						<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
							<Store class="size-4 text-brand" strokeWidth={1.8} />
							Points GMS
						</CardTitle>
						<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
							Grandes surfaces suivies et coordonnées
						</p>
					</div>
					<Button
						size="sm"
						class="h-8 gap-1.5 rounded-full px-3 text-[11.5px]"
						onclick={() => openGmsForm()}
					>
						<Plus class="size-3.5" /> Ajouter une GMS
					</Button>
				</CardHeader>
				<CardContent class="space-y-3 px-5 pt-3 pb-5">
					{#if gmsMessage}
						<p
							class="rounded-xl bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-700 dark:text-emerald-300"
						>
							{gmsMessage}
						</p>
					{/if}
					{#if gmsError}
						<p class="rounded-xl bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
							{gmsError}
						</p>
					{/if}
					{#if gmsFormOpen}
						<form
							onsubmit={(e) => {
								e.preventDefault();
								saveGms();
							}}
							class="rounded-xl bg-card2 p-3"
						>
							<div class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
								<div class="space-y-1.5 lg:col-span-2">
									<Label for="gmsLabel">Intitulé</Label>
									<Input
										id="gmsLabel"
										required
										placeholder="Ex. Super U – Tours Nord"
										bind:value={gmsLabel}
										class="border-0 bg-card shadow-none"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="gmsLat">Latitude</Label>
									<Input
										id="gmsLat"
										required
										placeholder="47.394"
										bind:value={gmsLat}
										class="border-0 bg-card shadow-none"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="gmsLng">Longitude</Label>
									<Input
										id="gmsLng"
										required
										placeholder="0.6848"
										bind:value={gmsLng}
										class="border-0 bg-card shadow-none"
									/>
								</div>
								<div class="space-y-1.5">
									<Label for="gmsAgency">Agence</Label>
									<Select type="single" bind:value={gmsAgencyId}>
										<SelectTrigger id="gmsAgency" class="w-full border-0 bg-card shadow-none">
											<span data-slot="select-value">
												{agenceNom(gmsAgencyId)}
											</span>
										</SelectTrigger>
										<SelectContent>
											{#each agences.data ?? [] as agence (agence._id)}
												<SelectItem value={agence._id}>{agence.name}</SelectItem>
											{/each}
										</SelectContent>
									</Select>
								</div>
							</div>
							<div class="mt-3 flex flex-wrap items-center gap-2">
								<Button type="submit" size="sm" disabled={gmsBusy} class="gap-1.5">
									{#if gmsBusy}
										<LoaderCircle class="size-3.5 animate-spin" />
									{:else}
										<Check class="size-3.5" />
									{/if}
									{gmsEditingId ? 'Enregistrer' : 'Ajouter'}
								</Button>
								<Button
									type="button"
									variant="outline"
									size="sm"
									class="gap-1.5"
									onclick={closeGmsForm}
								>
									<X class="size-3.5" /> Annuler
								</Button>
							</div>
						</form>
					{/if}
					{#if gmsList.length === 0}
						<p class="text-[12.5px] text-muted-foreground">
							Aucune GMS enregistrée. Ajoute un point ou trace-le depuis la carte Territoire.
						</p>
					{:else}
						<div class="divide-y divide-line rounded-xl bg-card2 px-3">
							{#each gmsList as g (g.externalId)}
								<div class="flex flex-wrap items-center justify-between gap-3 py-3 text-[12px]">
									<div class="min-w-0">
										<p class="flex items-center gap-1.5 font-semibold text-foreground">
											<MapPin class="size-3.5 text-brand" strokeWidth={1.8} />
											{g.label}
										</p>
										<p class="mt-0.5 text-[11px] text-muted-foreground tabular-nums">
											{g.latitude.toFixed(5)}, {g.longitude.toFixed(5)} · {agenceNom(g.agencyId)}
										</p>
									</div>
									<div class="flex items-center gap-1.5">
										<Button
											variant="outline"
											size="sm"
											class="h-8 gap-1.5 px-2.5 text-[11px]"
											onclick={() => openGmsForm(g)}
										>
											<Pencil class="size-3.5" /> Modifier
										</Button>
										<Button
											variant="outline"
											size="sm"
											class="h-8 gap-1.5 px-2.5 text-[11px] text-rose-500"
											disabled={gmsBusy}
											onclick={() => handleDeleteGms(g)}
										>
											<Trash2 class="size-3.5" /> Supprimer
										</Button>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</CardContent>
			</Card>

			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="px-5 pt-5 pb-0">
					<div class="min-w-0">
						<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
							<Users class="size-4 text-brand" strokeWidth={1.8} />
							Planning GMS
						</CardTitle>
						<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
							Affecte les membres à l’ouverture et à la fermeture, du lundi au samedi
						</p>
					</div>
				</CardHeader>
				<CardContent class="px-5 pt-3 pb-5">
					{#if gmsList.length === 0}
						<p class="text-[12.5px] text-muted-foreground">
							Ajoute d’abord une GMS pour pouvoir affecter l’équipe.
						</p>
					{:else}
						<GmsEnCours editable />
					{/if}
				</CardContent>
			</Card>
		{:else if onglet === 'validations'}
			{#if validationsMessage}
				<p
					class="rounded-xl bg-emerald-500/10 px-3.5 py-2.5 text-[12px] text-emerald-700 dark:text-emerald-300"
				>
					{validationsMessage}
				</p>
			{/if}
			{#if validationsError}
				<p class="rounded-xl bg-destructive/10 px-3.5 py-2.5 text-[12px] text-destructive">
					{validationsError}
				</p>
			{/if}

			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="px-5 pt-5 pb-0">
					<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
						<ClipboardCheck class="size-4 text-brand" strokeWidth={1.8} />
						Promotions QG à valider
						{#if promotionsListe.length}
							<span class="rounded-full bg-brand/12 px-2 py-0.5 text-[11px] font-bold text-brand">
								{promotionsListe.length}
							</span>
						{/if}
					</CardTitle>
					<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
						Paliers 6 à 9 atteints en XP en attente de validation administrative
					</p>
				</CardHeader>
				<CardContent class="px-5 pt-3 pb-5">
					{#if promotionsListe.length === 0}
						<p class="text-[12.5px] text-muted-foreground">Aucune promotion en attente.</p>
					{:else}
						<div class="divide-y divide-line rounded-xl bg-card2 px-3">
							{#each promotionsListe as promo (promo.userId)}
								<div class="flex flex-wrap items-center justify-between gap-3 py-3 text-[12px]">
									<div class="flex min-w-0 items-center gap-3">
										<Avatar
											photo={promo.photo || null}
											label={promo.name.slice(0, 2).toUpperCase()}
											class="size-9 rounded-full bg-brand/10 text-[11px] font-bold text-brand"
										/>
										<div class="min-w-0">
											<p class="font-semibold text-foreground">{promo.name}</p>
											<p class="mt-0.5 text-[11px] text-muted-foreground">
												{promo.agencyName ? `${promo.agencyName} · ` : ''}{promo.xpTotal} XP · Palier
												{promo.niveauActuel}
												{promo.niveauActuelTitre} → Palier
												{promo.niveauSuivant}
												{promo.niveauSuivantTitre}
											</p>
										</div>
									</div>
									<Button
										size="sm"
										class="h-8 gap-1.5 px-3 text-[11px]"
										disabled={validationsBusy === `promo-${promo.userId}-${promo.niveauSuivant}`}
										onclick={() => validerPromotion(promo)}
									>
										<Check class="size-3.5" /> Valider le palier {promo.niveauSuivant}
									</Button>
								</div>
							{/each}
						</div>
					{/if}
				</CardContent>
			</Card>

			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="px-5 pt-5 pb-0">
					<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
						<Gift class="size-4 text-brand" strokeWidth={1.8} />
						Demandes boutique à valider
						{#if demandesIndividuelles.length}
							<span
								class="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-300"
							>
								{demandesIndividuelles.length}
							</span>
						{/if}
					</CardTitle>
					<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
						Demandes individuelles en attente de validation
					</p>
				</CardHeader>
				<CardContent class="px-5 pt-3 pb-5">
					{#if demandesIndividuelles.length === 0}
						<p class="text-[12.5px] text-muted-foreground">
							Aucune demande individuelle en attente.
						</p>
					{:else}
						<div class="divide-y divide-line rounded-xl bg-card2 px-3">
							{#each demandesIndividuelles as d (d.id)}
								<div class="flex flex-wrap items-center justify-between gap-3 py-3 text-[12px]">
									<div class="min-w-0">
										<p class="font-semibold text-foreground">
											{d.userName} · {d.rewardTitle}
										</p>
										<p class="mt-0.5 text-[11px] text-muted-foreground">
											{d.agencyName ? `${d.agencyName} · ` : ''}{dateCourte(d.createdAt)} ·
											{d.cost} crédits réservés
										</p>
									</div>
									<div class="flex items-center gap-2">
										<Button
											size="sm"
											class="h-8 gap-1.5 px-3 text-[11px]"
											disabled={validationsBusy === d.id}
											onclick={() => traiterDemande(d, true)}
										>
											<Check class="size-3.5" /> Valider
										</Button>
										<Button
											variant="outline"
											size="sm"
											class="h-8 gap-1.5 px-3 text-[11px] text-rose-500"
											disabled={validationsBusy === d.id}
											onclick={() => traiterDemande(d, false)}
										>
											<X class="size-3.5" /> Refuser
										</Button>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</CardContent>
			</Card>

			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="px-5 pt-5 pb-0">
					<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
						<Users class="size-4 text-brand" strokeWidth={1.8} />
						Sorties collectives à valider
						{#if demandesCollectives.length}
							<span
								class="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-300"
							>
								{demandesCollectives.length}
							</span>
						{/if}
					</CardTitle>
					<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
						Propositions de la caisse collective en attente de validation
					</p>
				</CardHeader>
				<CardContent class="px-5 pt-3 pb-5">
					{#if demandesCollectives.length === 0}
						<p class="text-[12.5px] text-muted-foreground">
							Aucune proposition collective en attente.
						</p>
					{:else}
						<div class="divide-y divide-line rounded-xl bg-card2 px-3">
							{#each demandesCollectives as d (d.id)}
								<div class="flex flex-wrap items-center justify-between gap-3 py-3 text-[12px]">
									<div class="min-w-0">
										<p class="font-semibold text-foreground">
											{d.rewardTitle} · proposé par {d.userName}
										</p>
										<p class="mt-0.5 text-[11px] text-muted-foreground">
											{d.agencyName ? `${d.agencyName} · ` : ''}{dateCourte(d.createdAt)} ·
											{d.cost} crédits collectifs
										</p>
									</div>
									<div class="flex items-center gap-2">
										<Button
											size="sm"
											class="h-8 gap-1.5 px-3 text-[11px]"
											disabled={validationsBusy === `co-${d.id}`}
											onclick={() => traiterCollectif(d, true)}
										>
											<Check class="size-3.5" /> Valider
										</Button>
										<Button
											variant="outline"
											size="sm"
											class="h-8 gap-1.5 px-3 text-[11px] text-rose-500"
											disabled={validationsBusy === `co-${d.id}`}
											onclick={() => traiterCollectif(d, false)}
										>
											<X class="size-3.5" /> Refuser
										</Button>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</CardContent>
			</Card>

			{#if estAdminGlobal}
				<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
					<CardHeader class="px-5 pt-5 pb-0">
						<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
							<Zap class="size-4 text-brand" strokeWidth={1.8} />
							Réglages QG de l’agence
						</CardTitle>
						<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
							Double XP et remise à zéro mensuelle des crédits
						</p>
					</CardHeader>
					<CardContent class="space-y-3 px-5 pt-3 pb-5">
						<div class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card2 p-3">
							<div class="min-w-0">
								<p class="text-[12.5px] font-semibold text-foreground">Double XP du jour</p>
								<p class="mt-0.5 text-[11.5px] text-muted-foreground">
									Active le doublement de l’XP et des crédits pour toute l’agence jusqu’à minuit
									(heure de Paris).
								</p>
							</div>
							<Button
								variant={doubleXpActif ? 'outline' : 'default'}
								size="sm"
								class="h-8 gap-1.5 px-3 text-[11px]"
								disabled={validationsBusy === 'double-xp'}
								onclick={basculerDoubleXpDuJour}
							>
								<Zap class="size-3.5" />
								{doubleXpActif ? 'Désactiver pour aujourd’hui' : 'Activer pour aujourd’hui'}
							</Button>
						</div>
						<div class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card2 p-3">
							<div class="min-w-0">
								<p class="text-[12.5px] font-semibold text-foreground">
									Réinitialisation mensuelle des crédits
								</p>
								<p class="mt-0.5 text-[11.5px] text-muted-foreground">
									Remet à zéro les crédits personnels et la caisse collective. L’XP et les rangs
									sont conservés.
								</p>
							</div>
							{#if resetConfirmOpen}
								<div class="flex flex-wrap items-center gap-2">
									<Button
										variant="outline"
										size="sm"
										class="h-8 text-[11px]"
										onclick={() => (resetConfirmOpen = false)}
									>
										Annuler
									</Button>
									<Button
										size="sm"
										class="h-8 text-[11px]"
										disabled={validationsBusy === 'reset-credits'}
										onclick={reinitialiserCreditsDuMois}
									>
										{validationsBusy === 'reset-credits'
											? 'Réinitialisation…'
											: 'Confirmer le reset'}
									</Button>
								</div>
							{:else}
								<Button
									variant="outline"
									size="sm"
									class="h-8 gap-1.5 px-3 text-[11px]"
									onclick={() => (resetConfirmOpen = true)}
								>
									<RotateCcw class="size-3.5" /> Réinitialiser les crédits
								</Button>
							{/if}
						</div>
					</CardContent>
				</Card>
			{/if}
		{:else if onglet === 'maintenance'}
			<!-- Maintenance des données : doublons, fiches sans agence, confirmations -->
			<Card class="gap-0 rounded-2xl border-0 py-0 shadow-none">
				<CardHeader class="px-5 pt-5 pb-0">
					<div class="min-w-0">
						<CardTitle class="flex items-center gap-2.5 text-[14px] font-semibold">
							<span class="text-[15px] leading-none" aria-hidden="true">🧰</span>
							Maintenance des données
						</CardTitle>
						<p class="mt-1 pl-6 text-[11.5px] font-medium text-muted-foreground">
							Doublons, fiches sans agence et étapes techniques à confirmer
						</p>
					</div>
				</CardHeader>
				<CardContent class="space-y-4 px-5 pt-3 pb-5">
					{#if maintenanceMessage}
						<p
							class="rounded-xl bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-700 dark:text-emerald-300"
						>
							{maintenanceMessage}
						</p>
					{/if}
					{#if maintenanceError}
						<p class="rounded-xl bg-destructive/10 px-3 py-2 text-[12px] text-destructive">
							{maintenanceError}
						</p>
					{/if}

					<div class="space-y-2">
						<p class="flex items-center gap-1.5 text-[12px] font-semibold text-foreground">
							<GitMerge class="size-3.5" strokeWidth={1.8} />
							Doublons détectés
						</p>
						{#if (doublons.data?.length ?? 0) === 0}
							<p class="text-[12px] text-muted-foreground">
								Aucun doublon dans ton périmètre. La détection croise le téléphone et le nom.
							</p>
						{:else}
							<div class="space-y-2">
								{#each doublons.data ?? [] as groupe (groupe.key)}
									<div class="rounded-xl bg-card2 p-3">
										<div class="mb-2 flex flex-wrap gap-x-3 gap-y-1">
											{#each groupe.contacts as c (c._id)}
												<span class="text-[12px] text-muted-foreground">
													<b class="text-foreground">{c.name}</b>
													{#if c.phone}· {c.phone}{/if}
													{#if c.isClient}· client{/if}
												</span>
											{/each}
										</div>
										<div class="flex flex-wrap gap-1.5">
											{#each groupe.contacts as c (c._id)}
												<Button
													variant="outline"
													size="sm"
													class="h-7 gap-1.5 text-[11.5px]"
													disabled={!!maintenanceBusy}
													onclick={() =>
														handleFusion(
															c._id,
															c.name,
															groupe.contacts.filter((x) => x._id !== c._id).map((x) => x._id)
														)}
												>
													{#if maintenanceBusy === `fusion:${c._id}`}
														<LoaderCircle class="size-3 animate-spin" />
													{/if}
													Garder « {c.name} »
												</Button>
											{/each}
										</div>
									</div>
								{/each}
							</div>
						{/if}
					</div>

					<div class="flex flex-wrap items-center gap-2 border-t border-line/60 pt-3">
						<Button
							variant="outline"
							size="sm"
							class="gap-1.5"
							disabled={!!maintenanceBusy}
							onclick={handleBackfillAgency}
						>
							{#if maintenanceBusy === 'agency'}
								<LoaderCircle class="size-3.5 animate-spin" />
							{:else}
								<Wrench class="size-3.5" />
							{/if}
							Rattacher les fiches sans agence
						</Button>
						<Button
							variant="outline"
							size="sm"
							class="gap-1.5"
							disabled={!!maintenanceBusy}
							onclick={handleBackfillConfirmations}
						>
							{#if maintenanceBusy === 'confirmations'}
								<LoaderCircle class="size-3.5 animate-spin" />
							{:else}
								<Wrench class="size-3.5" />
							{/if}
							Confirmer l'historique des poses
						</Button>
						<p class="text-[11.5px] text-muted-foreground">
							Une simulation est proposée avant chaque réparation.
						</p>
					</div>
				</CardContent>
			</Card>
		{/if}

		<!-- Modification d'un employé -->
		<Dialog
			open={editing !== null}
			onOpenChange={(open) => {
				if (!open) editing = null;
			}}
		>
			<DialogContent class="max-h-[90vh] overflow-y-auto rounded-2xl border-0 bg-card sm:max-w-lg">
				<DialogHeader>
					<DialogTitle class="text-[15px] font-semibold">
						Modifier {editing?.firstName}
						{editing?.lastName}
					</DialogTitle>
				</DialogHeader>

				{#if editing}
					<div class="space-y-4">
						<div class="flex items-center gap-3 rounded-2xl bg-card2 p-3">
							<Avatar
								photo={editPhoto || null}
								label={`${editFirstName?.[0] ?? ''}${editLastName?.[0] ?? ''}`}
								class="size-14 rounded-full bg-black/45 text-lg font-bold text-white ring-1 ring-white/25"
							/>
							<div class="min-w-0 flex-1 space-y-1.5">
								<p class="text-[12px] font-medium text-foreground">Photo de l'employé</p>
								<div class="flex flex-wrap items-center gap-2">
									<input
										bind:this={photoInput}
										type="file"
										accept="image/*"
										class="hidden"
										onchange={handlePhotoUpload}
									/>
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={photoUploading}
										onclick={() => photoInput?.click()}
										class="gap-1.5"
									>
										{#if photoUploading}
											<LoaderCircle class="size-3.5 animate-spin" />
											Chargement…
										{:else}
											{editPhoto ? 'Changer la photo' : 'Ajouter une photo'}
										{/if}
									</Button>
									{#if editPhoto}
										<Button
											type="button"
											variant="ghost"
											size="sm"
											disabled={photoUploading}
											onclick={handleRemovePhoto}
											class="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
										>
											Retirer
										</Button>
									{/if}
								</div>
								{#if photoError}
									<p class="text-[11px] text-destructive">{photoError}</p>
								{/if}
							</div>
						</div>

						<div class="grid grid-cols-2 gap-3">
							<div class="space-y-1.5">
								<Label for="editFirstName">Prénom</Label>
								<Input
									id="editFirstName"
									bind:value={editFirstName}
									class="border-0 bg-card2 shadow-none"
								/>
							</div>
							<div class="space-y-1.5">
								<Label for="editLastName">Nom</Label>
								<Input
									id="editLastName"
									bind:value={editLastName}
									class="border-0 bg-card2 shadow-none"
								/>
							</div>
						</div>

						<div class="space-y-2 rounded-2xl bg-card2 p-3">
							<div class="flex items-center justify-between gap-2">
								<p class="text-[12px] font-medium text-foreground">Mot de passe</p>
								<p class="text-[11px] text-muted-foreground">6 caractères minimum</p>
							</div>
							<div class="flex flex-wrap items-center gap-2">
								<Input
									id="editPassword"
									type="password"
									autocomplete="new-password"
									placeholder="Nouveau mot de passe"
									bind:value={newPassword}
									class="h-9 min-w-40 flex-1 bg-card shadow-none"
								/>
								<Button
									type="button"
									variant="outline"
									size="sm"
									class="gap-1.5"
									disabled={passwordBusy || newPassword.trim().length < 6}
									onclick={handleResetPassword}
								>
									{#if passwordBusy}
										<LoaderCircle class="size-3.5 animate-spin" />
									{:else}
										<KeyRound class="size-3.5" />
									{/if}
									Réinitialiser
								</Button>
							</div>
							{#if passwordDone}
								<p class="text-[11px] text-emerald-600 dark:text-emerald-300">{passwordDone}</p>
							{/if}
							{#if passwordError}
								<p class="text-[11px] text-destructive">{passwordError}</p>
							{/if}
						</div>

						<div class="grid grid-cols-2 gap-3">
							<div class="space-y-1.5">
								<Label for="editBirthDate">Date de naissance</Label>
								<Input
									id="editBirthDate"
									type="date"
									bind:value={editBirthDate}
									class="border-0 bg-card2 shadow-none"
								/>
							</div>
							<div class="space-y-1.5">
								<Label for="editDateEntree">Date d'entrée</Label>
								<Input
									id="editDateEntree"
									type="date"
									bind:value={editDateEntree}
									class="border-0 bg-card2 shadow-none"
								/>
							</div>
						</div>

						<div class="grid grid-cols-2 gap-3">
							<div class="space-y-1.5">
								<Label for="editRole">Rôle</Label>
								<Select type="single" bind:value={editRole}>
									<SelectTrigger id="editRole" class="w-full border-0 bg-card2 shadow-none">
										<span data-slot="select-value">
											{editRole ? capitalizeRole(editRole) : 'Choisir un rôle'}
										</span>
									</SelectTrigger>
									<SelectContent>
										{#each roles as role}
											<SelectItem value={role}>{capitalizeRole(role)}</SelectItem>
										{/each}
									</SelectContent>
								</Select>
							</div>
							<div class="space-y-1.5">
								<Label for="editAgency">Agence</Label>
								<Select type="single" bind:value={editAgencyId}>
									<SelectTrigger id="editAgency" class="w-full border-0 bg-card2 shadow-none">
										<span data-slot="select-value">
											{agences.data?.find((a) => a._id === editAgencyId)?.name ??
												'Choisir une agence'}
										</span>
									</SelectTrigger>
									<SelectContent>
										{#each agences.data ?? [] as agence}
											<SelectItem value={agence._id}>{agence.name}</SelectItem>
										{/each}
									</SelectContent>
								</Select>
							</div>
						</div>

						{#if editError}
							<p class="text-[12px] text-destructive">{editError}</p>
						{/if}

						<div class="rounded-2xl bg-card2 p-3">
							<p
								class="mb-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase"
							>
								Historique des postes
							</p>
							<div class="space-y-1">
								{#each (editing.roleHistory ?? []).slice().reverse() as entry}
									<div class="flex items-center justify-between rounded-xl bg-base px-2.5 py-1.5">
										<span class="text-[12.5px] font-medium text-foreground">
											{capitalizeRole(entry.role)}
										</span>
										<span class="text-[11px] text-muted-foreground">
											{formatDate(entry.at)}
										</span>
									</div>
								{/each}
								{#if (editing.roleHistory?.length ?? 0) === 0}
									<p class="text-[12px] text-muted-foreground">Aucun historique.</p>
								{/if}
							</div>
						</div>
					</div>
				{/if}

				<DialogFooter class="gap-2">
					{#if editing?.statut !== 'viré'}
						<Button
							variant="ghost"
							disabled={editBusy}
							onclick={() => {
								if (editing) {
									handleFire(editing._id, `${editing.firstName} ${editing.lastName}`);
									editing = null;
								}
							}}
							class="gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
						>
							<ShieldOff class="size-3.5" />
							Virer
						</Button>
					{/if}
					<div class="flex-1"></div>
					<Button variant="ghost" onclick={() => (editing = null)} disabled={editBusy}>
						Annuler
					</Button>
					<Button type="button" onclick={handleSaveEdit} disabled={editBusy || !editing}>
						{#if editBusy}
							<LoaderCircle class="size-4 animate-spin" />
						{/if}
						Enregistrer
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	</div>
{/if}
