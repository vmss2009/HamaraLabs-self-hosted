import type { PrismaClient } from "@prisma/client";

// Server permissions that a role's screens need, derived from the UI permissions the role has.
//
// The API checks a model permission (e.g. "view School", "update Task") for every read and
// change. These rules grant each role the ones its pages and buttons use, so turning a page or
// button on for a role also lets the server do what that page or button asks.
//
// Only reads and actions that used to need just a login are covered here. Actions the server
// already checked before (e.g. editing a base activity from its report) stay as granted, and a
// role that already holds a permission in any form (e.g. principals' own-school "view School")
// is left alone, so nothing gets wider access than it had.

type Need = [action: string, subject: string, field?: string];

// Each side-menu page and the records it loads (including pickers and dialogs on the page).
export const PAGE_READS: Record<string, string[]> = {
  "nav.student-snapshot": ["Cluster", "School", "Student", "Task", "TinkeringActivity", "Subject", "Topic", "Subtopic",
    "CustomisedTinkeringActivity", "CustomisedCompetition", "CustomisedCourse"],
  "nav.tasks": ["Task", "School", "Student"],
  "nav.sarthi": ["SchoolVisit", "School", "User"],
  "nav.cluster.form": ["Cluster", "School"],
  "nav.cluster.report": ["Cluster", "School"],
  "nav.school-visits.form": ["School", "User"],
  "nav.student.form": ["Student", "School"],
  "nav.student.report": ["Student", "School"],
  "nav.school.form": ["School"],
  "nav.school.report": ["School"],
  "nav.mentor.form": ["Mentor", "School"],
  "nav.mentor.report": ["Mentor", "School"],
  "nav.tinkering-activity.form": ["TinkeringActivity", "Subject", "Topic", "Subtopic"],
  "nav.tinkering-activity.report": ["TinkeringActivity", "School", "Student"],
  "nav.competition.form": ["Competition"],
  "nav.competition.report": ["Competition", "School", "Student"],
  "nav.course.form": ["Course"],
  "nav.course.report": ["Course", "School", "Student"],
  "nav.calendar": ["Schedule", "Booking"],
  "nav.chats": ["ChatRoom", "Message", "School"],
  "nav.notifications": ["Notification"],
  "nav.admin.users": ["User", "Role", "Permission"],
  "nav.admin.roles": ["Role", "Permission"],
  "nav.admin.subjects": ["Subject", "Topic", "Subtopic"],
};

// Buttons and the changes they make. `ui` lists "Subject:key" UI permissions that must all be held.
const ACTIONS: { ui: string[]; needs: Need[] }[] = [
  // Chats: posting and managing your own messages; rooms for those who can create them.
  { ui: ["Drawer:nav.chats"], needs: [["create", "Message"], ["update", "Message"], ["delete", "Message"]] },
  { ui: ["Chats:action.create-room"], needs: [["create", "ChatRoom"], ["update", "ChatRoom"], ["delete", "ChatRoom"]] },
  // Tasks
  { ui: ["TaskReport:action.create-task"], needs: [["create", "Task"]] },
  { ui: ["TaskReport:row.edit"], needs: [["update", "Task"]] },
  { ui: ["TaskReport:row.mark-complete"], needs: [["update", "Task", "status"]] },
  { ui: ["TaskReport:row.reopen"], needs: [["update", "Task", "status"]] },
  { ui: ["TaskReport:row.delete"], needs: [["delete", "Task"]] },
  // Notifications
  { ui: ["Notifications:list.item.mark-read"], needs: [["update", "Notification"]] },
  { ui: ["Notifications:list.item.mark-unread"], needs: [["update", "Notification"]] },
  { ui: ["Notifications:action.mark-all-read"], needs: [["update", "Notification"]] },
  { ui: ["Notifications:list.item.delete"], needs: [["delete", "Notification"]] },
  // Calendar: saving availability (also the public/private switch) and removing bookings on it.
  { ui: ["Calendar:action.save"], needs: [["update", "Schedule"], ["delete", "Booking"]] },
  // Snapshot
  { ui: ["Snapshot:row.tinkering.edit", "Snapshot:modal.edit-tinkering"], needs: [["update", "CustomisedTinkeringActivity"]] },
  { ui: ["Snapshot:row.competition.edit", "Snapshot:modal.edit-competition"], needs: [["update", "CustomisedCompetition"]] },
  { ui: ["Snapshot:row.course.edit", "Snapshot:modal.edit-course"], needs: [["update", "CustomisedCourse"]] },
  { ui: ["Snapshot:row.tinkering.delete"], needs: [["delete", "CustomisedTinkeringActivity"]] },
  { ui: ["Snapshot:row.competition.delete"], needs: [["delete", "CustomisedCompetition"]] },
  { ui: ["Snapshot:row.course.delete"], needs: [["delete", "CustomisedCourse"]] },
  { ui: ["Snapshot:action.tinkering.update-status", "Snapshot:modal.status", "Snapshot:field.status"], needs: [["update", "CustomisedTinkeringActivity", "status"]] },
  { ui: ["Snapshot:action.competition.update-status", "Snapshot:modal.status", "Snapshot:field.status"], needs: [["update", "CustomisedCompetition", "status"]] },
  { ui: ["Snapshot:action.course.update-status", "Snapshot:modal.status", "Snapshot:field.status"], needs: [["update", "CustomisedCourse", "status"]] },
  // "Generate TA" saves a new activity and assigns it to the student.
  { ui: ["Snapshot:action.generate-ta"], needs: [["create", "TinkeringActivity"], ["create", "CustomisedTinkeringActivity"]] },
  // Assign on the reports creates the student's copy.
  { ui: ["TinkeringActivityReport:row.assign"], needs: [["create", "CustomisedTinkeringActivity"]] },
  { ui: ["CompetitionReport:row.assign"], needs: [["create", "CustomisedCompetition"]] },
  { ui: ["CourseReport:row.assign"], needs: [["create", "CustomisedCourse"]] },
  // Admin subjects
  { ui: ["AdminSubjects:action.create-subject"], needs: [["create", "Subject"]] },
  { ui: ["AdminSubjects:row.edit-subject"], needs: [["update", "Subject"]] },
  { ui: ["AdminSubjects:row.delete-subject"], needs: [["delete", "Subject"]] },
  { ui: ["AdminSubjects:action.create-topic"], needs: [["create", "Topic"]] },
  { ui: ["AdminSubjects:row.edit-topic"], needs: [["update", "Topic"]] },
  { ui: ["AdminSubjects:row.delete-topic"], needs: [["delete", "Topic"]] },
  { ui: ["AdminSubjects:action.create-subtopic"], needs: [["create", "Subtopic"]] },
  { ui: ["AdminSubjects:row.edit-subtopic"], needs: [["update", "Subtopic"]] },
  { ui: ["AdminSubjects:row.delete-subtopic"], needs: [["delete", "Subtopic"]] },
];

type Perm = { action: string; subject: string; field: string; inverted: boolean };

// Whether the role already holds this in some form: the same or a "manage" rule, for the whole
// record or the field (a scoped rule such as "principal-scope" counts for whole-record access).
function covered(perms: Perm[], [action, subject, field = ""]: Need) {
  return perms.some(
    (p) =>
      !p.inverted &&
      (p.subject === subject || p.subject === "all") &&
      (p.action === action || p.action === "manage") &&
      (p.field === "" || p.field === field || (field === "" && p.field === "principal-scope")),
  );
}

export function neededFor(perms: Perm[]): Need[] {
  const ui = new Set(perms.filter((p) => p.action === "view" && p.field && !p.inverted).map((p) => `${p.subject}:${p.field}`));
  const needs: Need[] = [];
  for (const [nav, subjects] of Object.entries(PAGE_READS)) {
    if (ui.has(`Drawer:${nav}`)) for (const s of subjects) needs.push(["view", s]);
  }
  for (const a of ACTIONS) if (a.ui.every((k) => ui.has(k))) needs.push(...a.needs);
  const seen = new Set<string>();
  return needs.filter((n) => {
    const k = n.join("|");
    if (seen.has(k) || covered(perms, n)) return false;
    seen.add(k);
    return true;
  });
}

// Grants roles (all of them, or just roleIds; never ones with manage:all) the server permissions
// their UI needs. Used by the seed, and by the roles dialog whenever it turns UI permissions on.
// canGrant limits it to what the person making the change holds themselves.
// Returns what was granted, as "role: action Subject[:field]".
export async function applyServerPermissions(
  prisma: PrismaClient,
  { dryRun = false, roleIds, canGrant = () => true }: {
    dryRun?: boolean;
    roleIds?: string[];
    canGrant?: (action: string, subject: string, field?: string) => boolean;
  } = {},
): Promise<string[]> {
  const roles = await prisma.role.findMany({
    where: roleIds ? { id: { in: roleIds } } : undefined,
    include: { role_permissions: { include: { permission: true } } },
  });
  const done: string[] = [];
  for (const role of roles) {
    const perms = role.role_permissions.map((rp) => rp.permission);
    if (perms.some((p) => p.action === "manage" && p.subject === "all")) continue;
    for (const [action, subject, field = ""] of neededFor(perms)) {
      if (!canGrant(action, subject, field || undefined)) continue;
      done.push(`${role.name}: ${action} ${subject}${field ? `:${field}` : ""}`);
      if (dryRun) continue;
      const p = await prisma.permission.upsert({
        where: { action_subject_field: { action, subject, field } },
        create: { action, subject, field, description: field ? `${action} ${subject} ${field} only` : `${action} ${subject}` },
        update: {},
      });
      await prisma.rolePermission.createMany({ data: [{ role_id: role.id, permission_id: p.id }], skipDuplicates: true });
    }
  }
  return done;
}
