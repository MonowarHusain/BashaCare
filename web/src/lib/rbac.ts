import type { UserRole } from "@/lib/constants";
import { FlatMembershipLike, getAssignedFlats } from "@/lib/domainMath";

export type CanonicalRole = UserRole;
export { getAssignedFlats };
export type { FlatMembershipLike };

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
