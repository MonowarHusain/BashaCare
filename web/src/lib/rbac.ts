export type CanonicalRole = "admin" | "manager" | "owner" | "tenant";

export interface RoleFlags {
  normalizedRole: CanonicalRole;
  isAdmin: boolean;
  isManager: boolean;
  isOwner: boolean;
  isTenant: boolean;
  isManagerOrAdmin: boolean;
}

/**
 * Derives case-insensitive 4-role RBAC flags consistently across the Web portal.
 */
export function getRoleFlags(
  role?: string | null,
  isFoundingOwner?: boolean | null
): RoleFlags {
  const raw = (role || "").trim().toLowerCase();
  const founding = Boolean(isFoundingOwner);
  const isAdmin = raw === "admin" || founding;
  const isManager = !isAdmin && raw === "manager";
  const isOwner = !isAdmin && !isManager && raw === "owner";
  const isTenant = !isAdmin && !isManager && !isOwner;

  const normalizedRole: CanonicalRole = isAdmin
    ? "admin"
    : isManager
    ? "manager"
    : isOwner
    ? "owner"
    : "tenant";

  return {
    normalizedRole,
    isAdmin,
    isManager,
    isOwner,
    isTenant,
    isManagerOrAdmin: isAdmin || isManager,
  };
}

export interface FlatMembershipLike {
  flatId?: string | null;
  flatIds?: string[] | null;
}

/**
 * Returns unique, non-empty uppercase flat identifiers assigned to a membership.
 * Falls back to `[flatId]` for backward compatibility with single-flat documents.
 */
export function getAssignedFlats(membership?: FlatMembershipLike | null): string[] {
  if (!membership) return [];
  const rawList = Array.isArray(membership.flatIds) ? membership.flatIds : [];
  const uniqueFromArray = Array.from(
    new Set(
      rawList
        .map((item) => String(item || "").trim().toUpperCase())
        .filter((item) => item.length > 0)
    )
  );
  if (uniqueFromArray.length > 0) {
    return uniqueFromArray;
  }
  const fallbackSingle = String(membership.flatId || "").trim().toUpperCase();
  return fallbackSingle ? [fallbackSingle] : [];
}
