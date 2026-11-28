import { auth } from "@/lib/auth/auth";
import { failure } from "@/lib/api/http";
import { hasValidHMAC } from "@/lib/auth/hmac";
import { buildAbilityForUser } from "./ability";
import type { AppAbility, AppAction, AppSubject } from "./types";

type AnyHandler = (
  request: Request,
  context: { params: Promise<Record<string, string>> },
  extras: { ability: AppAbility; userId: string },
) => Promise<Response> | Response;

export type GuardSpec = {
  action: AppAction;
  subject: AppSubject;
  field?: string;
};

export function withPermission(
  spec: GuardSpec | GuardSpec[],
  handler: AnyHandler,
) {
  return async (
    request: Request,
    context: { params: Promise<Record<string, string>> },
  ) => {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return failure("Not authenticated", 401, { code: "UNAUTHENTICATED" });
    }

    const { ability } = await buildAbilityForUser(userId);
    const specs = Array.isArray(spec) ? spec : [spec];
    for (const s of specs) {
      const ok = s.field
        ? ability.can(s.action, s.subject, s.field)
        : ability.can(s.action, s.subject);
      if (!ok) {
        return failure("Forbidden", 403, {
          code: "FORBIDDEN",
          details: { action: s.action, subject: s.subject, field: s.field },
        });
      }
    }

    return handler(request, context, { ability, userId });
  };
}

export async function checkPermission(spec: GuardSpec): Promise<{
  allowed: boolean;
  ability: AppAbility | null;
  userId: string | null;
}> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id ?? null;
  if (!userId) return { allowed: false, ability: null, userId: null };
  const { ability } = await buildAbilityForUser(userId);
  const allowed = spec.field
    ? ability.can(spec.action, spec.subject, spec.field)
    : ability.can(spec.action, spec.subject);
  return { allowed, ability, userId };
}

// Guard for route handlers that are also called by services signing requests with SALT_KEY.
// Returns the response to send when access is denied, or null when the handler may proceed.
// With several specs, every one must be allowed.
export async function requireApiAccess(
  request: Request,
  spec?: GuardSpec | GuardSpec[],
): Promise<Response | null> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;

  if (!userId) {
    if (await hasValidHMAC(new URL(request.url).searchParams)) return null;
    return failure("Not authenticated", 401, { code: "UNAUTHENTICATED" });
  }

  const specs = spec === undefined ? [] : Array.isArray(spec) ? spec : [spec];
  if (!specs.length) return null;

  const { ability } = await buildAbilityForUser(userId);
  for (const s of specs) {
    const ok = s.field ? ability.can(s.action, s.subject, s.field) : ability.can(s.action, s.subject);
    if (!ok) {
      return failure("Forbidden", 403, {
        code: "FORBIDDEN",
        details: { action: s.action, subject: s.subject, field: s.field },
      });
    }
  }
  return null;
}

// One "update" spec per field a request writes. A plain `can("update", subject)` passes for a
// role that may update only some fields (e.g. just "status"), so updates are checked field by
// field instead. keepSnapshotAttachmentUrls deletes attachments, so it counts as "attachments".
export function updateFieldSpecs(subject: AppSubject, fields: Iterable<string>): GuardSpec[] {
  const set = new Set([...fields].map((f) => (f === "keepSnapshotAttachmentUrls" ? "attachments" : f)));
  if (!set.size) return [{ action: "update", subject }];
  return [...set].map((field) => ({ action: "update" as const, subject, field }));
}

// Top-level keys of a JSON request body, read from a clone so the handler can still read it.
export async function requestBodyKeys(request: Request): Promise<string[]> {
  const body = await request.clone().json().catch(() => null);
  return body && typeof body === "object" && !Array.isArray(body) ? Object.keys(body) : [];
}

export async function requireSelfOrAdmin(targetUserId: string): Promise<Response | null> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return failure("Not authenticated", 401, { code: "UNAUTHENTICATED" });
  }
  if (userId === targetUserId) return null;

  const { ability } = await buildAbilityForUser(userId);
  if (ability.can("manage", "all")) return null;

  return failure("Forbidden", 403, { code: "FORBIDDEN" });
}

// Like requireApiAccess, but passes when any one of the specs is allowed (for a route that
// several screens share, e.g. a file upload used by both a create form and an edit dialog).
export async function requireAnyApiAccess(request: Request, specs: GuardSpec[]): Promise<Response | null> {
  const session = await auth();
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    if (await hasValidHMAC(new URL(request.url).searchParams)) return null;
    return failure("Not authenticated", 401, { code: "UNAUTHENTICATED" });
  }
  const { ability } = await buildAbilityForUser(userId);
  if (specs.some((s) => (s.field ? ability.can(s.action, s.subject, s.field) : ability.can(s.action, s.subject)))) return null;
  return failure("Forbidden", 403, { code: "FORBIDDEN", details: { anyOf: specs } });
}
