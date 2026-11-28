import React from "react";
import DrawerPanel from "@/components/form/DrawerPanel";

const NA_ELEMENT = <span className="text-gray-500">N/A</span>;

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
};

function formatDate(dateString: string | null): string {
  if (!dateString) return "";
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  } catch {
    return dateString;
  }
}

interface TaskDetailViewerProps {
  drawerOpen: boolean;
  closeDrawer: () => void;
  selectedRow: any | null;
  // Return false to hide an entry; keys match the task grid's column fields
  // (title, description, student, school, createdBy, assignedTo, status, dueDate).
  isVisible?: (field: string) => boolean;
}

function personLabel(person: { first_name?: string | null; last_name?: string | null; email: string } | null | undefined) {
  if (!person) return NA_ELEMENT;
  return `${person.first_name || ""} ${person.last_name || ""} (${person.email})`;
}

function TaskDetailViewer({
  drawerOpen,
  closeDrawer,
  selectedRow,
  isVisible = () => true,
}: TaskDetailViewerProps) {
  const formatValue = (value: unknown): React.ReactNode => {
    if (value === null || value === undefined || value === "") return NA_ELEMENT;
    return String(value);
  };

  const students: { student: { first_name: string; last_name: string } }[] = Array.isArray(selectedRow?.students)
    ? selectedRow.students
    : [];

  const entries: { field: string; label: string; value: React.ReactNode }[] = selectedRow
    ? [
        { field: "title", label: "Title", value: formatValue(selectedRow.title) },
        { field: "description", label: "Description", value: formatValue(selectedRow.description) },
        {
          field: "student",
          label: "Students",
          value: students.length
            ? students.map((s) => `${s.student.first_name} ${s.student.last_name}`).join(", ")
            : NA_ELEMENT,
        },
        { field: "school", label: "School", value: formatValue(selectedRow.school) },
        { field: "createdBy", label: "Created By", value: personLabel(selectedRow.createdBy) },
        { field: "assignedTo", label: "Assigned To", value: personLabel(selectedRow.assignedTo) },
        { field: "status", label: "Status", value: formatValue(STATUS_LABEL[selectedRow.status] || selectedRow.status) },
        { field: "dueDate", label: "Due Date", value: formatDate(selectedRow.dueDate) || NA_ELEMENT },
      ]
    : [];

  return (
    <DrawerPanel open={drawerOpen} onClose={closeDrawer} title="Task Details">
      {selectedRow ? (
        <div className="space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <div className="text-sm font-semibold text-gray-700 mb-2">S.No:</div>
            <div className="text-gray-900">{formatValue(selectedRow.index)}</div>
          </div>

          {entries
            .filter((entry) => isVisible(entry.field))
            .map((entry) => (
              <div key={entry.field} className="border-b border-gray-100 pb-4">
                <div className="text-sm font-semibold text-gray-700 mb-2">{entry.label}:</div>
                <div className="text-gray-900">{entry.value}</div>
              </div>
            ))}
        </div>
      ) : (
        <div className="text-gray-900">No data available</div>
      )}
    </DrawerPanel>
  );
}

export default TaskDetailViewer;
