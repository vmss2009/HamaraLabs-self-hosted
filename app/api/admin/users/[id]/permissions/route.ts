import { prisma } from "@/lib/db/prisma";
import { NextRequest } from "next/server";
import { failure, success } from "@/lib/api/http";
import { getUserPermissionState, addUserPermission, removeUserPermission } from "@/lib/db/authz";
import { getCaller, isAdminAccount, requireAccess, ungrantable } from "../../../_auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await requireAccess({ action: "view", subject: "User" })) return failure("Forbidden", 403);
  const { id } = await params;
  const state = await getUserPermissionState(id);
  return success(state);
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await requireAccess({ action: "update", subject: "User" })) return failure("Forbidden", 403);
  const caller = await getCaller();
  const { id } = await params;
  // Only an admin may change an admin's account (e.g. its email would let someone sign in as them).
  if ((await isAdminAccount(id)) && !caller?.isAdmin) return failure("Only an admin can change an admin account", 403);
  const { permissionId, inverted } = await request.json();
  if (!permissionId) return failure("permissionId is required", 400);
  const blocked = await ungrantable(caller!.ability, [permissionId], inverted === true);
  if (blocked.length) return failure(`You can only grant permissions you have yourself (not: ${blocked.slice(0, 5).join(", ")}${blocked.length > 5 ? ", ..." : ""})`, 403);
  try {
    await addUserPermission(id, permissionId, inverted ?? false);
    return success({ added: true }, 201);
  } catch (e) {
    return failure(e instanceof Error ? e.message : "Failed to add permission", 400);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await requireAccess({ action: "update", subject: "User" })) return failure("Forbidden", 403);
  const { id } = await params;
  const { permissionId } = await request.json();
  if (!permissionId) return failure("permissionId is required", 400);
  try {
    await removeUserPermission(id, permissionId);
    return success({ removed: true });
  } catch (e) {
    return failure(e instanceof Error ? e.message : "Failed to remove permission", 400);
  }
}
