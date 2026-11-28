"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Slider } from "@mui/material";
import {
  DataGrid,
  GridActionsCellItem,
  GridColDef,
  GridToolbarContainer,
  GridToolbarQuickFilter,
  GridRowParams,
} from "@mui/x-data-grid";
import Modal from "@/components/form/Modal";
import { Button } from "@/components/ui/Button";
import Alert from "@/components/ui/Alert";
import { Input } from "@/components/form/Input";
import { EditIcon, DeleteIcon } from "@/components/form/Icons";
import TaskDetailViewer from "@/components/form/TaskDetailViewer";
import SearchableSelect from "@/components/form/SearchableSelect";
import type { TaskStatus } from "@/lib/db/task/type";
import { Element, useAppAbility, useGridColumns } from "@/components/authz";

type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  dueDate: string | null;
  createdBy: {
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
  };
  assignedTo: {
    id: string;
    email: string;
    first_name: string | null;
    last_name: string | null;
  } | null;
  students?: {
    id: string;
    studentId: string;
    student: {
      id: string;
      first_name: string;
      last_name: string;
      school_id?: string | null;
    };
  }[];
};

type StudentOption = {
  id: string;
  first_name: string;
  last_name: string;
};

type SchoolOption = {
  id: string;
  name: string;
};

const STATUS_LABEL: Record<TaskStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
};

function formatDate(value: string | null) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleDateString();
}

export default function TasksPage() {
  const ability = useAppAbility();
  const [rowHeight, setRowHeight] = useState(52);
  const [activeTab, setActiveTab] = useState<"assigned" | "created">("assigned");
  const [assignedTasks, setAssignedTasks] = useState<TaskRow[]>([]);
  const [createdTasks, setCreatedTasks] = useState<TaskRow[]>([]);
  const [schools, setSchools] = useState<SchoolOption[]>([]);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskRow | null>(null);
  const [selectedRow, setSelectedRow] = useState<any | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [formState, setFormState] = useState({
    title: "",
    description: "",
    schoolId: "",
    studentIds: [] as string[],
    dueDate: "",
  });

  const can = (key: string) => ability.can("view", "TaskReport", key);
  // A tab's tasks show only when that tab is allowed, not just its button.
  const allowedTabs = (["assigned", "created"] as const).filter((tab) => can(`tab.${tab}`));
  const currentTab = allowedTabs.includes(activeTab) ? activeTab : allowedTabs[0];

  const schoolNameLookup = useMemo(() => {
    return schools.reduce<Record<string, string>>((acc, school) => {
      acc[school.id] = school.name;
      return acc;
    }, {});
  }, [schools]);

  const fetchSchools = useCallback(async () => {
    try {
      const res = await fetch("/api/schools");
      if (!res.ok) {
        throw new Error("Failed to load schools");
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        const options = data
          .map((school: any) => ({
            id: school.id,
            name: school.name,
          }))
          .filter((school) => school.id && school.name)
          .sort((a, b) => a.name.localeCompare(b.name));
        setSchools(options);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const fetchStudentsForSchool = useCallback(async (schoolId: string) => {
    if (!schoolId) {
      setStudents([]);
      return;
    }

    try {
      const params = new URLSearchParams({ schoolId });
      const res = await fetch(`/api/students?${params.toString()}`);
      if (!res.ok) {
        throw new Error("Failed to load students");
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        const mapped = [...data]
          .map((student: any) => ({
            id: student.id,
            first_name: student.first_name ?? "",
            last_name: student.last_name ?? "",
          }))
          .filter((student) => student.id)
          .sort((a, b) => {
            const nameA = `${a.first_name} ${a.last_name}`.trim().toLowerCase();
            const nameB = `${b.first_name} ${b.last_name}`.trim().toLowerCase();
            return nameA.localeCompare(nameB);
          });
        setStudents(mapped);
      } else {
        setStudents([]);
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  const fetchTasks = useCallback(
    async (view: "assigned" | "created") => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ view });
        const res = await fetch(`/api/tasks?${params.toString()}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(text || "Failed to fetch tasks");
        }
        const data = await res.json();
        if (!Array.isArray(data)) {
          throw new Error("Unexpected response");
        }
        if (view === "assigned") {
          setAssignedTasks(data as TaskRow[]);
        } else {
          setCreatedTasks(data as TaskRow[]);
        }
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Failed to fetch tasks");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchSchools();
  }, [fetchSchools]);

  useEffect(() => {
    fetchTasks("assigned");
    fetchTasks("created");
  }, [fetchTasks]);

  const handleStatusChange = useCallback(
    async (task: TaskRow, next: TaskStatus) => {
      try {
        const res = await fetch(`/api/tasks/${task.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: next }),
        });
        if (!res.ok) {
          const detail = await res.text();
          throw new Error(detail || "Failed to update task");
        }
        await fetchTasks("assigned");
        await fetchTasks("created");
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Failed to update task");
      }
    },
    [fetchTasks]
  );

  const handleDelete = useCallback(
    async (task: TaskRow) => {
      if (!confirm("Delete this task?")) return;
      try {
        const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
        if (!res.ok) {
          const detail = await res.text();
          throw new Error(detail || "Failed to delete task");
        }
        await fetchTasks("assigned");
        await fetchTasks("created");
      } catch (e) {
        console.error(e);
        setError(e instanceof Error ? e.message : "Failed to delete task");
      }
    },
    [fetchTasks]
  );

  const handleEdit = useCallback(
    async (task: TaskRow) => {
      setEditingTask(task);
      
      // Get all student IDs and find the school (assuming all students are from same school)
      const studentIds = task.students?.map((s) => s.studentId) || [];
      const firstStudent = task.students?.[0]?.student;
      const schoolId = firstStudent?.school_id || "";
      
      setFormState({
        title: task.title,
        description: task.description || "",
        schoolId: schoolId,
        studentIds: studentIds,
        dueDate: task.dueDate ? task.dueDate.split("T")[0] : "",
      });
      
      // Fetch students for the school if we have one
      if (schoolId) {
        await fetchStudentsForSchool(schoolId);
      } else {
        setStudents([]);
      }
      
      setEditOpen(true);
    },
    [fetchStudentsForSchool]
  );

  const handleRowClick = (params: GridRowParams) => {
    if (!can("row.click-detail")) return;
    const firstStudent = params.row.students?.[0]?.student;
    const rowWithSchool = {
      ...params.row,
      school: firstStudent?.school_id 
        ? schoolNameLookup[firstStudent.school_id] || firstStudent.school_id
        : "N/A",
      index: (currentTab === "assigned" ? assignedTasks : createdTasks).findIndex(
        (t) => t.id === params.row.id
      ) + 1,
    };
    setSelectedRow(rowWithSchool);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
  };

  const lineClamp = Math.max(1, Math.floor((rowHeight - 28) / 22));
  const clampStyle = {
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: lineClamp,
    overflow: "hidden",
    whiteSpace: "normal",
    wordBreak: "break-word",
    lineHeight: "22px",
    width: "100%",
  } as React.CSSProperties;

  const columnsAssigned: GridColDef[] = useMemo(
    () => [
      {
        field: "id",
        headerName: "S.No",
        width: 80,
        renderCell: (params) => params.api.getAllRowIds().indexOf(params.id) + 1,
      },
      {
        field: "title",
        headerName: "Title",
        flex: 1,
        minWidth: 200,
        renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
      },
      {
        field: "student",
        headerName: "Students",
        flex: 1,
        minWidth: 200,
        renderCell: (params: any) => {
          if (!params.row.students || params.row.students.length === 0)
            return <span style={clampStyle}>{""}</span>;
          const text = params.row.students
            .map((s: any) => `${s.student.first_name} ${s.student.last_name}`)
            .join(", ");
          return <span style={clampStyle}>{text}</span>;
        },
      },
      {
        field: "school",
        headerName: "School",
        minWidth: 200,
        renderCell: (params: any) => {
          const firstStudent = params.row.students?.[0]?.student;
          const text = firstStudent?.school_id
            ? schoolNameLookup[firstStudent.school_id] ?? firstStudent.school_id
            : "";
          return <span style={clampStyle}>{text}</span>;
        },
      },
      {
        field: "createdBy",
        headerName: "Created By",
        minWidth: 180,
        renderCell: (params: any) => <span style={clampStyle}>{params.row.createdBy.email}</span>,
      },
      {
        field: "status",
        headerName: "Status",
        minWidth: 140,
        valueFormatter: (value) => STATUS_LABEL[value as TaskStatus] ?? value,
      },
      {
        field: "dueDate",
        headerName: "Due Date",
        minWidth: 140,
        valueGetter: (value, row) => formatDate(row.dueDate),
      },
      {
        field: "actions",
        type: "actions",
        headerName: "Actions",
        width: 120,
        getActions: (params) => {
          const current = params.row.status as TaskStatus;
          const actions: any[] = [];
          if (ability.can("view", "TaskReport", "row.edit")) {
            actions.push(
              <GridActionsCellItem
                key="edit"
                icon={<EditIcon />}
                label="Edit"
                onClick={() => handleEdit(params.row)}
              />
            );
          }
          if (current !== "COMPLETED" && ability.can("view", "TaskReport", "row.mark-complete")) {
            actions.push(
              <GridActionsCellItem
                key="complete"
                label="Mark complete"
                showInMenu
                onClick={() => handleStatusChange(params.row, "COMPLETED")}
              />
            );
          }
          if (current === "COMPLETED" && ability.can("view", "TaskReport", "row.reopen")) {
            actions.push(
              <GridActionsCellItem
                key="reopen"
                label="Reopen"
                showInMenu
                onClick={() => handleStatusChange(params.row, "IN_PROGRESS")}
              />
            );
          }
          return actions;
        },
      },
    ],
    [schoolNameLookup, ability, lineClamp]
  );

  const columnsCreated: GridColDef[] = useMemo(
    () => [
      {
        field: "id",
        headerName: "S.No",
        width: 80,
        renderCell: (params) => params.api.getAllRowIds().indexOf(params.id) + 1,
      },
      {
        field: "title",
        headerName: "Title",
        flex: 1,
        minWidth: 200,
        renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
      },
      {
        field: "student",
        headerName: "Students",
        flex: 1,
        minWidth: 200,
        renderCell: (params: any) => {
          if (!params.row.students || params.row.students.length === 0) return <span style={clampStyle}>{""}</span>;
          const text = params.row.students
            .map((s: any) => `${s.student.first_name} ${s.student.last_name}`)
            .join(", ");
          return <span style={clampStyle}>{text}</span>;
        },
      },
      {
        field: "assignedTo",
        headerName: "Assigned To",
        minWidth: 180,
        renderCell: (params: any) => <span style={clampStyle}>{params.row.assignedTo?.email ?? "Unassigned"}</span>,
      },
      {
        field: "school",
        headerName: "School",
        minWidth: 200,
        renderCell: (params: any) => {
          const firstStudent = params.row.students?.[0]?.student;
          const text = firstStudent?.school_id
            ? schoolNameLookup[firstStudent.school_id] ?? firstStudent.school_id
            : "";
          return <span style={clampStyle}>{text}</span>;
        },
      },
      {
        field: "status",
        headerName: "Status",
        minWidth: 140,
        valueFormatter: (value) => STATUS_LABEL[value as TaskStatus] ?? value,
      },
      {
        field: "dueDate",
        headerName: "Due Date",
        minWidth: 140,
        valueGetter: (value, row) => formatDate(row.dueDate),
      },
      {
        field: "actions",
        type: "actions",
        headerName: "Actions",
        width: 120,
        getActions: (params) => {
          const acts: any[] = [];
          if (ability.can("view", "TaskReport", "row.edit")) {
            acts.push(
              <GridActionsCellItem
                key="edit"
                icon={<EditIcon />}
                label="Edit"
                onClick={() => handleEdit(params.row)}
              />
            );
          }
          if (ability.can("view", "TaskReport", "row.delete")) {
            acts.push(
              <GridActionsCellItem
                key="delete"
                icon={<DeleteIcon />}
                label="Delete"
                onClick={() => handleDelete(params.row)}
                color="error"
              />
            );
          }
          return acts;
        },
      },
    ],
    [schoolNameLookup, ability, lineClamp]
  );

  const rows = currentTab === "assigned" ? assignedTasks : currentTab === "created" ? createdTasks : [];
  const columns = currentTab === "created" ? columnsCreated : columnsAssigned;
  const visibleColumns = useGridColumns("TaskReport", columns);

  const openCreateModal = () => {
    setEditingTask(null);
    setFormState({
      title: "",
      description: "",
      schoolId: "",
      studentIds: [],
      dueDate: "",
    });
    setStudents([]);
    setCreateOpen(true);
  };

  const handleSubmit = async () => {
    if (!formState.title.trim()) {
      setError("Title is required");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        title: formState.title.trim(),
        description: formState.description.trim() || undefined,
        studentIds: formState.studentIds.length > 0 ? formState.studentIds : undefined,
        dueDate: formState.dueDate || null,
      };

      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        const message = typeof detail?.message === "string" ? detail.message : "Failed to create task";
        throw new Error(message);
      }

      setCreateOpen(false);
      await fetchTasks("assigned");
      await fetchTasks("created");
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Failed to create task");
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async () => {
    if (!formState.title.trim()) {
      setError("Title is required");
      return;
    }

    if (!editingTask) return;

    setSubmitting(true);
    setError(null);

    try {
      const payload = {
        title: formState.title.trim(),
        description: formState.description.trim() || undefined,
        studentIds: formState.studentIds,
        dueDate: formState.dueDate || null,
      };

      const res = await fetch(`/api/tasks/${editingTask.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        const message = typeof detail?.message === "string" ? detail.message : "Failed to update task";
        throw new Error(message);
      }

      setEditOpen(false);
      setEditingTask(null);
      await fetchTasks("assigned");
      await fetchTasks("created");
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "Failed to update task");
    } finally {
      setSubmitting(false);
    }
  };

  return (
  <div className="p-6 space-y-6 lg:pl-24">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-white">Tasks</h1>
        <Element subject="TaskReport" elementKey="action.create-task">
          <Button variant="default" onClick={openCreateModal}>
            New Task
          </Button>
        </Element>
      </div>

      <div className="flex gap-3">
        <Element subject="TaskReport" elementKey="tab.assigned">
          <Button
            variant={currentTab === "assigned" ? "default" : "outline"}
            onClick={() => setActiveTab("assigned")}
          >
            Assigned to me
          </Button>
        </Element>
        <Element subject="TaskReport" elementKey="tab.created">
          <Button
            variant={currentTab === "created" ? "default" : "outline"}
            onClick={() => setActiveTab("created")}
          >
            Created by me
          </Button>
        </Element>
      </div>

      {error && (
        <Alert type="error" className="flex items-center justify-between">
          <span>{error}</span>
          <button
            className="text-sm font-semibold text-red-600 underline"
            onClick={() => setError(null)}
          >
            Dismiss
          </button>
        </Alert>
      )}

      {currentTab && (
      <div className="bg-gray-50 rounded-xl shadow-sm">
        <DataGrid
          rows={rows}
          columns={visibleColumns}
          getRowId={(row) => row.id}
          loading={loading}
          rowHeight={rowHeight}
          disableRowSelectionOnClick
          onRowClick={handleRowClick}
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          pageSizeOptions={[5, 10, 25, 50]}
          sx={{
            borderRadius: "20px",
            backgroundColor: "#f3f4f6",
            "& .MuiDataGrid-cell": {
              color: "#1f2937",
              alignItems: rowHeight > 52 ? "flex-start" : "center",
              paddingTop: rowHeight > 52 ? "12px" : "10px",
              paddingBottom: "10px",
            },
            "& .MuiDataGrid-columnHeaders": {
              backgroundColor: "#eef2ff",
              color: "#1f2937",
            },
            "& .MuiDataGrid-row": {
              cursor: "pointer",
            },
          }}
          slots={{
            toolbar: () => (
              <GridToolbarContainer className="bg-gray-50 p-2 flex flex-wrap gap-2 items-center">
                <Element subject="TaskReport" elementKey="tool.quick-filter">
                  <GridToolbarQuickFilter sx={{ flex: 1, minWidth: 160 }} />
                </Element>
                <div className="flex items-center gap-2 ml-2" style={{ minWidth: 200 }}>
                  <span className="text-xs text-gray-500 whitespace-nowrap">Row height</span>
                  <Slider
                    size="small"
                    min={36}
                    max={200}
                    value={rowHeight}
                    onChange={(_, v) => setRowHeight(v as number)}
                    sx={{ width: 120, color: "#6366f1" }}
                  />
                  <span className="text-xs text-gray-500 w-8 text-right">{rowHeight}</span>
                </div>
              </GridToolbarContainer>
            ),
          }}
        />
      </div>
      )}

      <TaskDetailViewer
        drawerOpen={drawerOpen}
        closeDrawer={closeDrawer}
        selectedRow={selectedRow}
        // The drawer follows the grid's column permissions; description has no column.
        isVisible={(field) => field === "description" || can(`column.${field}`)}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create task"
        footer={
          <>
            <Element subject="TaskForm" elementKey="cancel">
              <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>
                Cancel
              </Button>
            </Element>
            <Element subject="TaskForm" elementKey="submit">
              <Button variant="default" onClick={handleSubmit} disabled={submitting}>
                {submitting ? "Saving..." : "Save"}
              </Button>
            </Element>
          </>
        }
      >
        <div className="space-y-4">
          <Element subject="TaskForm" elementKey="field.title">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Title</label>
              <Input
                value={formState.title}
                onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                placeholder="Follow up with student"
              />
            </div>
          </Element>

          <Element subject="TaskForm" elementKey="field.description">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <textarea
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
                value={formState.description}
                onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
              />
            </div>
          </Element>

          <Element subject="TaskForm" elementKey="field.school_id">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">School</label>
              <select
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={formState.schoolId}
                onChange={(e) => {
                  const nextSchoolId = e.target.value;
                  setFormState((s) => ({ ...s, schoolId: nextSchoolId, studentIds: [] }));
                  if (nextSchoolId) {
                    fetchStudentsForSchool(nextSchoolId);
                  } else {
                    setStudents([]);
                  }
                }}
              >
                <option value="">-- Select school --</option>
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))}
              </select>
            </div>
          </Element>

          <Element subject="TaskForm" elementKey="field.student_ids">
            <div className="space-y-2">
              <SearchableSelect<string>
                label="Students *"
                options={students.map((student) => ({
                  value: student.id,
                  label: `${student.first_name} ${student.last_name}`,
                }))}
                value={formState.studentIds}
                onChange={(vals) => {
                  const list = (Array.isArray(vals) ? vals : vals ? [vals] : []) as string[];
                  setFormState((s) => ({ ...s, studentIds: list }));
                }}
                multiple
                placeholder="Search and select students..."
                disabled={!formState.schoolId}
              />
              {formState.studentIds.length > 0 && (
                <div className="text-sm text-gray-600">
                  {formState.studentIds.length} student(s) selected
                </div>
              )}
            </div>
          </Element>

          <Element subject="TaskForm" elementKey="field.due_date">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Due date</label>
              <Input
                type="date"
                value={formState.dueDate}
                onChange={(e) => setFormState((s) => ({ ...s, dueDate: e.target.value }))}
              />
            </div>
          </Element>
        </div>
      </Modal>

      <Modal
        open={editOpen}
        onClose={() => {
          setEditOpen(false);
          setEditingTask(null);
        }}
        title="Edit task"
        footer={
          <>
            <Element subject="TaskForm" elementKey="cancel">
              <Button
                variant="outline"
                onClick={() => {
                  setEditOpen(false);
                  setEditingTask(null);
                }}
                disabled={submitting}
              >
                Cancel
              </Button>
            </Element>
            <Element subject="TaskForm" elementKey="submit">
              <Button variant="default" onClick={handleEditSubmit} disabled={submitting}>
                {submitting ? "Updating..." : "Update"}
              </Button>
            </Element>
          </>
        }
      >
        <div className="space-y-4">
          <Element subject="TaskForm" elementKey="field.title">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Title</label>
              <Input
                value={formState.title}
                onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
                placeholder="Follow up with student"
              />
            </div>
          </Element>

          <Element subject="TaskForm" elementKey="field.description">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Description</label>
              <textarea
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                rows={3}
                value={formState.description}
                onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
              />
            </div>
          </Element>

          <Element subject="TaskForm" elementKey="field.school_id">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">School</label>
              <select
                className="w-full rounded-md border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={formState.schoolId}
                onChange={(e) => {
                  const nextSchoolId = e.target.value;
                  setFormState((s) => ({ ...s, schoolId: nextSchoolId, studentIds: [] }));
                  if (nextSchoolId) {
                    fetchStudentsForSchool(nextSchoolId);
                  } else {
                    setStudents([]);
                  }
                }}
              >
                <option value="">-- Select school --</option>
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>
                    {school.name}
                  </option>
                ))}
              </select>
            </div>
          </Element>

          <Element subject="TaskForm" elementKey="field.student_ids">
            <div className="space-y-2">
              <SearchableSelect<string>
                label="Students *"
                options={students.map((student) => ({
                  value: student.id,
                  label: `${student.first_name} ${student.last_name}`,
                }))}
                value={formState.studentIds}
                onChange={(vals) => {
                  const list = (Array.isArray(vals) ? vals : vals ? [vals] : []) as string[];
                  setFormState((s) => ({ ...s, studentIds: list }));
                }}
                multiple
                placeholder="Search and select students..."
                disabled={!formState.schoolId}
              />
              {formState.studentIds.length > 0 && (
                <div className="text-sm text-gray-600">
                  {formState.studentIds.length} student(s) selected
                </div>
              )}
            </div>
          </Element>

          <Element subject="TaskForm" elementKey="field.due_date">
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Due date</label>
              <Input
                type="date"
                value={formState.dueDate}
                onChange={(e) => setFormState((s) => ({ ...s, dueDate: e.target.value }))}
              />
            </div>
          </Element>
        </div>
      </Modal>
    </div>
  );
}
