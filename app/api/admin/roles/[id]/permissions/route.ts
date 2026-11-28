import { prisma } from "@/lib/db/prisma";
import { NextRequest } from "next/server";
import { failure, success } from "@/lib/api/http";
import { addPermissionsToRole, removePermissionsFromRole } from "@/lib/db/authz";
import { applyServerPermissions } from "@/lib/authz/serverPermissions";
import { getCaller, requireAccess, ungrantable } from "../../../_auth";

const MAX_PERMISSIONS_PER_REQUEST = 5000;

// The admin role can only be changed by an admin.
async function mayChangeRole(roleId: string, callerIsAdmin: boolean | undefined) {
  const role = await prisma.role.findUnique({ where: { id: roleId }, select: { name: true } });
  return role?.name !== "admin" || !!callerIsAdmin;
}

// Accepts { permissionId } for one permission or { permissionIds } for a bulk change.
async function readPermissionIds(request: NextRequest): Promise<string[] | null> {
  const body = (await request.json().catch(() => null)) as { permissionId?: unknown; permissionIds?: unknown } | null;
  const ids = Array.isArray(body?.permissionIds) ? body.permissionIds : body?.permissionId ? [body.permissionId] : [];
  if (!ids.length || ids.length > MAX_PERMISSIONS_PER_REQUEST) return null;
  if (!ids.every((id): id is string => typeof id === "string" && id.length > 0)) return null;
  return Array.from(new Set(ids));
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await requireAccess({ action: "update", subject: "Role" })) return failure("Forbidden", 403);
  const caller = await getCaller();

  const { id } = await params;
  if (!(await mayChangeRole(id, caller?.isAdmin))) return failure("Only an admin can change the admin role", 403);
  const permissionIds = await readPermissionIds(request);
  if (!permissionIds) return failure("permissionId or permissionIds is required", 400);
  const blocked = await ungrantable(caller!.ability, permissionIds);
  if (blocked.length) return failure(`You can only grant permissions you have yourself (not: ${blocked.slice(0, 5).join(", ")}${blocked.length > 5 ? ", ..." : ""})`, 403);

  try {
    const { count } = await addPermissionsToRole(id, permissionIds);
    // Turning a page or button on also lets the server load and save what it uses.
    const serverPermissions = await applyServerPermissions(prisma, {
      roleIds: [id],
      canGrant: (action, subject, field) => caller!.ability.can(action as never, subject as never, field),
    });
    return success({ added: count, serverPermissions }, 201);
  } catch (e) {
    return failure(e instanceof Error ? e.message : "Failed to add permission", 400);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await requireAccess({ action: "update", subject: "Role" })) return failure("Forbidden", 403);
  const caller = await getCaller();

  const { id } = await params;
  if (!(await mayChangeRole(id, caller?.isAdmin))) return failure("Only an admin can change the admin role", 403);
  const permissionIds = await readPermissionIds(request);
  if (!permissionIds) return failure("permissionId or permissionIds is required", 400);

  try {
    const { count } = await removePermissionsFromRole(id, permissionIds);
    return success({ removed: count });
  } catch (e) {
    return failure(e instanceof Error ? e.message : "Failed to remove permission", 400);
  }
}
