import { getAuthUserId } from '@convex-dev/auth/server';
import type { Doc } from './_generated/dataModel';
import type { MutationCtx, QueryCtx } from './_generated/server';

export const ROLE_ADMIN = 'administrateur';
export const ROLE_ZONE = 'directeur de zone';
export const ROLE_AGENCE = "directeur d'agence";
export const ROLE_COMMERCIAL = 'commercial';

/** Rôles proposés dans l'administration. */
export const ROLES = [ROLE_ADMIN, ROLE_ZONE, ROLE_AGENCE, ROLE_COMMERCIAL] as const;

/**
 * Normalise les anciens libellés encore présents en base :
 * - animateur de zone / animateur → directeur d'agence (même périmètre agence) ;
 * - animateur d'équipe → commercial (l'encadrement d'équipe passe par l'organigramme QG).
 */
export function normalizeRole(role: string | null | undefined): string {
	const value = String(role ?? '').trim().toLowerCase();
	if (value === 'animateur de zone' || value === 'animateur') return ROLE_AGENCE;
	if (value === "animateur d'équipe") return ROLE_COMMERCIAL;
	return value;
}

/**
 * Rôles autorisés à ÉCRIRE dans le CRM (créer/modifier/supprimer contacts,
 * clients et ventes, changer un statut). Le commercial en est exclu : il
 * consulte ses fiches et ses ventes, il ne les modifie pas. La liste est une
 * autorisation explicite : un rôle inconnu ou vide est refusé, pas accepté.
 */
export const CRM_WRITE_ROLES = [ROLE_ADMIN, ROLE_ZONE, ROLE_AGENCE] as const;

export function canWriteCrm(user: Doc<'users'>): boolean {
	return (CRM_WRITE_ROLES as readonly string[]).includes(normalizeRole(user.role));
}

/** Refus centralisé : message identique partout pour que l'UI puisse l'afficher. */
export function assertCanWriteCrm(user: Doc<'users'>): void {
	if (!canWriteCrm(user)) {
		throw new Error('Non autorisé : ton rôle est en consultation seule sur le CRM.');
	}
}

/**
 * Superviseurs de zone : exclus du tableau de stats (sauf s'ils ont du CA),
 * des onglets du bilan et de la liste de progression.
 */
export const ZONE_MANAGER_ROLES = [ROLE_ZONE] as const;

export function isZoneManager(user: Doc<'users'>): boolean {
	return normalizeRole(user.role) === ROLE_ZONE;
}

/**
 * Renvoie l'utilisateur connecté et refuse l'accès si son compte est bloqué.
 * Le rôle est normalisé pour que les anciens libellés se comportent comme les
 * nouveaux rôles simplifiés.
 */
export async function getCurrentUser(ctx: QueryCtx | MutationCtx): Promise<Doc<'users'>> {
	const userId = await getAuthUserId(ctx);
	if (userId === null) {
		throw new Error('Non connecté.');
	}
	const user = await ctx.db.get(userId);
	if (!user) {
		throw new Error('Utilisateur introuvable.');
	}
	if (user.statut === 'viré') {
		throw new Error('Accès bloqué.');
	}
	const role = normalizeRole(user.role);
	if (role !== user.role) {
		return { ...user, role: role as Doc<'users'>['role'] };
	}
	return user;
}

/**
 * Qui peut corriger « qui a pris le contact » (le commercial créateur) :
 * l'administrateur, le directeur de zone et le directeur d'agence.
 */
export function canReassignContact(user: Doc<'users'>): boolean {
	const role = normalizeRole(user.role);
	return role === ROLE_ADMIN || role === ROLE_ZONE || role === ROLE_AGENCE;
}

/**
 * Admin et directeur de zone : mêmes droits (gestion des agences, employés,
 * objectifs, événements, vue sur tout le périmètre).
 */
export function isAdmin(user: Doc<'users'>): boolean {
	const role = normalizeRole(user.role);
	return role === ROLE_ADMIN || role === ROLE_ZONE;
}

/** Admin, directeur de zone et directeur d'agence gèrent les employés. */
export function canManageEmployes(user: Doc<'users'>): boolean {
	return isAdmin(user) || normalizeRole(user.role) === ROLE_AGENCE;
}

/** Création d'événements d'agenda : admin/zone et directeur d'agence. */
export function canManageEvenements(user: Doc<'users'>): boolean {
	return isAdmin(user) || normalizeRole(user.role) === ROLE_AGENCE;
}

/** Rôles ayant accès à la page Administration. */
export function canAccessAdministration(role: string | null | undefined): boolean {
	const value = normalizeRole(role);
	return value === ROLE_ADMIN || value === ROLE_ZONE || value === ROLE_AGENCE;
}

/** Gestion des GMS (planning et points) : mêmes rôles que l'administration. */
export function canManageGms(user: Doc<'users'>): boolean {
	return canAccessAdministration(user.role);
}

/**
 * Un directeur d'agence ne gère que son agence ; admin et directeur de zone
 * gèrent toutes les agences.
 */
export function canManageAgency(
	user: Doc<'users'>,
	agence: Doc<'agences'> | null | undefined
): boolean {
	const role = normalizeRole(user.role);
	if (role === ROLE_ADMIN || role === ROLE_ZONE) {
		return true;
	}
	if (role === ROLE_AGENCE) {
		return !!agence && user.agencyId === agence._id;
	}
	return false;
}
