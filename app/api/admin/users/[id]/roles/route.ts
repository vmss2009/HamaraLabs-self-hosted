import { prisma } from "@/lib/db/prisma";
import { NextRequest } from "next/server";
import { failure, success } from "@/lib/api/http";
import { assignRoleToUser, removeRoleFromUser } from "@/lib/db/authz";
import { getCaller, isAdminAccount, requireAccess, ungrantable } from "../../../_auth";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await requireAccess({ action: "update", subject: "User" })) return failure("Forbidden", 403);
  const caller = await getCaller();

  const { id } = await params;
  // Only an admin may change an admin's account (e.g. its email would let someone sign in as them).
  if ((await isAdminAccount(id)) && !caller?.isAdmin) return failure("Only an admin can change an admin account", 403);
  const { role } = await request.json();
  if (!role) return failure("role is required", 400);
  // Giving someone a role grants its permissions, so the caller must hold them all.
  const roleRow = await prisma.role.findUnique({ where: { name: role }, include: { role_permissions: true } });
  if (roleRow) {
    const blocked = await ungrantable(caller!.ability, roleRow.role_permissions.map((rp) => rp.permission_id));
    if (blocked.length) return failure(`You can only grant permissions you have yourself (not: ${blocked.slice(0, 5).join(", ")}${blocked.length > 5 ? ", ..." : ""})`, 403);
  }

  try {
    const updated = await assignRoleToUser(id, role);
    return success(updated);
  } catch (e) {
    return failure(e instanceof Error ? e.message : "Failed to assign role", 400);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!await requireAccess({ action: "update", subject: "User" })) return failure("Forbidden", 403);
  const caller = await getCaller();

  const { id } = await params;
  // Only an admin may change an admin's account (e.g. its email would let someone sign in as them).
  if ((await isAdminAccount(id)) && !caller?.isAdmin) return failure("Only an admin can change an admin account", 403);
  const { role } = await request.json();
  if (!role) return failure("role is required", 400);

  try {
    const updated = await removeRoleFromUser(id, role);
    return success(updated);
  } catch (e) {
    return failure(e instanceof Error ? e.message : "Failed to remove role", 400);
  }
}
