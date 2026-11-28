import { auth } from "@/lib/auth/auth";
import { isAdminUser } from "@/lib/db/auth/user";
import { prisma } from "@/lib/db/prisma";
import { buildAbilityForUser } from "@/lib/authz/ability";
import type { GuardSpec } from "@/lib/authz/guard";
import type { AppAbility } from "@/lib/authz/types";

export async function requireAdmin(): Promise<string | null> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { user_meta_data: true, roles: true },
  });
  if (!user) return null;
  if (isAdminUser(user) || user.roles.includes("admin")) return userId;
  return null;
}

// Admin pages are open to any role given the matching permission (User, Role, Permission,
// Subject, Topic, Subtopic). Returns the caller's id when allowed; admins hold every permission.
export async function requireAccess(spec: GuardSpec): Promise<string | null> {
  const caller = await getCaller();
  if (!caller) return null;
  return caller.ability.can(spec.action, spec.subject) ? caller.userId : null;
}

export async function getCaller(): Promise<{ userId: string; ability: AppAbility; isAdmin: boolean } | null> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;
  const { ability } = await buildAbilityForUser(userId);
  return { userId, ability, isAdmin: ability.can("manage", "all") };
}

export async function isAdminAccount(userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { user_meta_data: true, roles: true } });
  return !!user && (isAdminUser(user) || user.roles.includes("admin"));
}

// Managing roles and users must not hand out more access than the caller has, or anyone allowed
// to edit roles could make themselves an admin. A permission may only be granted by someone who
// holds it; deny rules (inverted) only take access away, so they're always allowed.
export async function ungrantable(
  ability: AppAbility,
  permissionIds: string[],
  inverted = false,
): Promise<string[]> {
  if (ability.can("manage", "all") || inverted) return [];
  const perms = await prisma.permission.findMany({ where: { id: { in: permissionIds } } });
  return perms
    .filter((p) => !p.inverted)
    .filter((p) => !(p.field ? ability.can(p.action as never, p.subject as never, p.field) : ability.can(p.action as never, p.subject as never)))
    .map((p) => `${p.action} ${p.subject}${p.field ? `:${p.field}` : ""}`);
}
