import { NextRequest } from "next/server";
import { failure, success } from "@/lib/api/http";
import { addPermissionsToRole, removePermissionsFromRole } from "@/lib/db/authz";
import { requireAdmin } from "../../../_auth";

const MAX_PERMISSIONS_PER_REQUEST = 5000;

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
  if (!await requireAdmin()) return failure("Forbidden", 403);

  const { id } = await params;
  const permissionIds = await readPermissionIds(request);
  if (!permissionIds) return failure("permissionId or permissionIds is required", 400);

  try {
    const { count } = await addPermissionsToRole(id, permissionIds);
    return success({ added: count }, 201);
  } catch (e) {
    return failure(e instanceof Error ? e.message : "Failed to add permission", 400);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await requireAdmin()) return failure("Forbidden", 403);

  const { id } = await params;
  const permissionIds = await readPermissionIds(request);
  if (!permissionIds) return failure("permissionId or permissionIds is required", 400);

  try {
    const { count } = await removePermissionsFromRole(id, permissionIds);
    return success({ removed: count });
  } catch (e) {
    return failure(e instanceof Error ? e.message : "Failed to remove permission", 400);
  }
}
