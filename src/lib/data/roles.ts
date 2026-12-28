export const roles = [
	'administrateur',
	'directeur de zone',
	"directeur d'agence",
	'commercial'
] as const;

export type Role = (typeof roles)[number];

/**
 * Normalise les anciens libellés éventuellement encore présents dans une
 * session ou une réponse : animateur de zone → directeur d'agence,
 * animateur d'équipe → commercial.
 */
export function normalizeRole(role: string | null | undefined): string {
	const value = String(role ?? '')
		.trim()
		.toLowerCase();
	if (value === 'animateur de zone' || value === 'animateur') return "directeur d'agence";
	if (value === "animateur d'équipe") return 'commercial';
	return value;
}

export const ADMIN_ROLES = ['administrateur', 'directeur de zone', "directeur d'agence"] as const;

export function canAccessAdministration(role: string | null | undefined): boolean {
	return (ADMIN_ROLES as readonly string[]).includes(normalizeRole(role));
}

/**
 * Vue Direction : managers de périmètre (administrateur, directeur de zone,
 * directeur d'agence).
 */
export const PILOTAGE_ROLES = [
	'administrateur',
	'directeur de zone',
	"directeur d'agence"
] as const;

export function canViewPilotage(role: string | null | undefined): boolean {
	return (PILOTAGE_ROLES as readonly string[]).includes(normalizeRole(role));
}

/**
 * Qui peut corriger « qui a pris le contact » : l'administrateur, le directeur
 * de zone et le directeur d'agence (même règle que côté serveur, permissions.ts).
 */
export const REASSIGN_ROLES = [
	'administrateur',
	'directeur de zone',
	"directeur d'agence"
] as const;

export function canReassignContact(role: string | null | undefined): boolean {
	return (REASSIGN_ROLES as readonly string[]).includes(normalizeRole(role));
}

/**
 * Rôles qui peuvent ÉCRIRE dans le CRM sur tout leur périmètre (créer/modifier/
 * supprimer contacts, clients et ventes, changer un statut). Le commercial
 * n'est pas dans cette liste mais peut modifier ses propres fiches (créateur ou
 * commercial du RDV) : voir canWriteContact / canWrite côté serveur.
 * Même liste que CRM_WRITE_ROLES côté serveur (convex/permissions.ts).
 */
export const CRM_WRITE_ROLES = [
	'administrateur',
	'directeur de zone',
	"directeur d'agence"
] as const;

export function canWriteCrm(role: string | null | undefined): boolean {
	return (CRM_WRITE_ROLES as readonly string[]).includes(normalizeRole(role));
}

/**
 * L'administrateur seul ouvre le regroupement de chantier depuis le chiffrage
 * (et donc le déblocage d'une place par le responsable des poses).
 */
export function isAdministrateur(role: string | null | undefined): boolean {
	return normalizeRole(role) === 'administrateur';
}

export function capitalizeRole(role: string | null | undefined): string {
	const value = normalizeRole(role);
	if (!value) return '';
	return value.charAt(0).toUpperCase() + value.slice(1);
}
