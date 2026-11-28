// The side menu's pages and the Drawer permission key that shows each one. PageGuard uses the
// same list, so turning a menu key off also blocks opening that page by its address.
export const NAV_SUBJECT = "Drawer";

export type NavItem = { key: string; href: string; label: string };
export type NavSection = { title: string; items: NavItem[] };

export const SECTIONS: NavSection[] = [
    {
        title: "Student",
        items: [
            { key: "nav.student-snapshot", href: "/protected/student-snapshot", label: "Snapshot" },
            { key: "nav.tasks", href: "/protected/tasks", label: "Tasks" },
        ],
    },
    {
        title: "Sarthi",
        items: [{ key: "nav.sarthi", href: "/protected/sarthi", label: "Dashboard" }],
    },
    {
        title: "Cluster",
        items: [
            { key: "nav.cluster.form", href: "/protected/cluster/form", label: "Form" },
            { key: "nav.cluster.report", href: "/protected/cluster/report", label: "Report" },
        ],
    },
    {
        title: "Visits",
        items: [{ key: "nav.school-visits.form", href: "/protected/school-visits/form", label: "Form" }],
    },
    {
        title: "Student",
        items: [
            { key: "nav.student.form", href: "/protected/student/form", label: "Form" },
            { key: "nav.student.report", href: "/protected/student/report", label: "Report" },
        ],
    },
    {
        title: "School",
        items: [
            { key: "nav.school.form", href: "/protected/school/form", label: "Form" },
            { key: "nav.school.report", href: "/protected/school/report", label: "Report" },
        ],
    },
    {
        title: "Mentor",
        items: [
            { key: "nav.mentor.form", href: "/protected/mentor/form", label: "Form" },
            { key: "nav.mentor.report", href: "/protected/mentor/report", label: "Report" },
        ],
    },
    {
        title: "Tinkering activities",
        items: [
            { key: "nav.tinkering-activity.form", href: "/protected/tinkering-activity/form", label: "Form" },
            { key: "nav.tinkering-activity.report", href: "/protected/tinkering-activity/report", label: "Report" },
        ],
    },
    {
        title: "Competitions",
        items: [
            { key: "nav.competition.form", href: "/protected/competition/form", label: "Form" },
            { key: "nav.competition.report", href: "/protected/competition/report", label: "Report" },
        ],
    },
    {
        title: "Course",
        items: [
            { key: "nav.course.form", href: "/protected/course/form", label: "Form" },
            { key: "nav.course.report", href: "/protected/course/report", label: "Report" },
        ],
    },
    {
        title: "Calendar",
        items: [{ key: "nav.calendar", href: "/protected/calendar", label: "Calendar" }],
    },
    {
        title: "Chats",
        items: [{ key: "nav.chats", href: "/protected/chats", label: "Chats" }],
    },
    {
        title: "Admin",
        items: [
            { key: "nav.admin.users", href: "/protected/admin/users", label: "Users" },
            { key: "nav.admin.roles", href: "/protected/admin/roles", label: "Roles" },
            { key: "nav.admin.subjects", href: "/protected/admin/subjects", label: "Subjects" },
        ],
    },
];

// Linked from the bottom of the menu rather than a section.
export const NOTIFICATIONS_ITEM: NavItem = { key: "nav.notifications", href: "/protected/notifications", label: "Notifications" };

const ALL_ITEMS: NavItem[] = [...SECTIONS.flatMap((s) => s.items), NOTIFICATIONS_ITEM];

// Menu keys that allow opening a path; any one of them is enough. Pages under a menu page
// (e.g. /protected/chats/<room>) follow that page. Edit pages (/protected/<x>/form/<id>) are
// opened from the report, so the report key also allows them. Paths outside the menu need no key.
export function navKeysForPath(pathname: string): string[] {
  const path = pathname.replace(/\/+$/, "") || "/";
  const exact = ALL_ITEMS.find((i) => i.href === path);
  if (exact) return [exact.key];
  const parent = ALL_ITEMS.filter((i) => path.startsWith(i.href + "/")).sort((a, b) => b.href.length - a.href.length)[0];
  if (!parent) return [];
  if (parent.href.endsWith("/form")) {
    const report = ALL_ITEMS.find((i) => i.href === parent.href.replace(/\/form$/, "/report"));
    return report ? [parent.key, report.key] : [parent.key];
  }
  return [parent.key];
}
