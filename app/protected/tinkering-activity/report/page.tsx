"use client";

import React, { useState, useEffect } from "react";
import {
  DataGrid,
  GridColDef,
  GridColumnVisibilityModel,
  GridActionsCellItem,
  GridToolbarQuickFilter,
  GridToolbarContainer,
  GridToolbarColumnsButton,
  GridRowParams,
} from "@mui/x-data-grid";
import { Slider } from "@mui/material";
import { Button } from "@/components/ui/Button";
import { useRouter } from "next/navigation";
import { EditIcon, DeleteIcon } from "@/components/form/Icons";
import Alert from "@/components/ui/Alert";
import AssignDialog from "@/components/form/DialogBox";
import { TinkeringActivityWithSubtopic } from "@/lib/db/tinkering-activity/type";
import DetailViewer, { type ColumnType } from "@/components/form/DetailViewer";
import ReportShell from "@/components/form/ReportShell";
import { TinkeringActivity } from "@/lib/db/tinkering-activity/type";
import { Element, filterDetailColumns, useAppAbility, useGridColumns } from "@/components/authz";

export default function TinkeringActivityReport() {
  const router = useRouter();
  const ability = useAppAbility();
  const [activities, setActivities] = useState<TinkeringActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRow, setSelectedRow] = useState<TinkeringActivity | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [missingRelationships, setMissingRelationships] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [fullActivities, setFullActivities] = useState<TinkeringActivity[]>([]);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedActivity, setSelectedActivity] =
    useState<TinkeringActivityWithSubtopic | null>(null);
  const [rowHeight, setRowHeight] = useState(52);
  const [columnVisibilityModel, setColumnVisibilityModel] =
    useState<GridColumnVisibilityModel>({
      goals: false,
      materials: false,
      instructions: false,
      tips: false,
      observations: false,
      extensions: false,
      resources: false,
    });

  const fetchActivities = async () => {
    try {
      const response = await fetch("/api/tinkering-activities");
      if (!response.ok) {
        throw new Error("Failed to fetch tinkering activities");
      }

      const data = await response.json();

      setFullActivities(data);

      const updatedData = data.map(
        (item: {
          instructions?: string[];
          goals?: string[];
          materials?: string[];
          tips?: string[];
          observations?: string[];
          resources?: string[];
          extensions?: string[];
        }) => ({
          ...item,
          instructions: Array.isArray(item.instructions) ? item.instructions.join(" ") : "",
          goals: Array.isArray(item.goals) ? item.goals.join(" ") : "",
          materials: Array.isArray(item.materials) ? item.materials.join(" ") : "",
          tips: Array.isArray(item.tips) ? item.tips.join(" ") : "",
          observations: Array.isArray(item.observations) ? item.observations.join(" ") : "",
          resources: Array.isArray(item.resources) ? item.resources.join(" ") : "",
          extensions: Array.isArray(item.extensions) ? item.extensions.join(" ") : "",
        })
      );

      setActivities(updatedData);

      if (data.length > 0) {
        const allMissingData = data.every((activity: Record<string, unknown>) => {
          const a = activity as { subtopic_name?: string; topic_name?: string; subject_name?: string };
          return !a.subtopic_name && !a.topic_name && !a.subject_name;
        });
        if (allMissingData) {
          setMissingRelationships(true);
        }
      }
    } catch (error) {
      setError("Error loading tinkering activities");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleRowClick = (params: GridRowParams<TinkeringActivity>) => {
    if (!params || !params.row) return;
    if (!ability.can("view", "TinkeringActivityReport", "row.click-detail")) return;

    const fullRow = fullActivities.find((item) => item.id === params.row.id);

    setSelectedRow(fullRow || params.row);
    setDrawerOpen(true);
  };

  useEffect(() => {
    fetchActivities();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this tinkering activity?")) {
      return;
    }

    try {
      const response = await fetch(`/api/tinkering-activities/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          response.status === 403
            ? "You don't have permission to delete tinkering activities"
            : errorData.message || "Failed to delete tinkering activity",
        );
      }

      setError(null);
      setSuccess("Tinkering-activity Record deleted sucessfully");
      setTimeout(() => setSuccess(null), 3000);
      fetchActivities();
    } catch (error) {
      console.error("Error deleting tinkering activity:", error);
      setError(error instanceof Error ? error.message : "Failed to delete tinkering activity");
    }
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
  };


  const handleAssign = (activity: TinkeringActivityWithSubtopic) => {
    setSelectedActivity(activity);
    setAssignDialogOpen(true);
  };

  const closeAssignDialog = () => {
    setAssignDialogOpen(false);
    setSelectedActivity(null);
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

  const columns: GridColDef[] = [
    {
      field: "id",
      headerName: "S.No",
      width: 100,
      renderCell: (params) => params.api.getAllRowIds().indexOf(params.id) + 1,
    },
    {
      field: "name",
      headerName: "Activity Name",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "introduction",
      headerName: "Introduction",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "subtopic_name",
      headerName: "Subtopic",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "topic_name",
      headerName: "Topic",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "goals",
      headerName: "Goals",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "materials",
      headerName: "Materials",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "instructions",
      headerName: "Instructions",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "tips",
      headerName: "Tips",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "observations",
      headerName: "Observations",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "resources",
      headerName: "Resources",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "extensions",
      headerName: "Extensions",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "subject_name",
      headerName: "Subject",
      width: 200,
      renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span>,
    },
    {
      field: "actions",
      type: "actions",
      headerName: "Actions",
      width: 200,
      renderCell: (params) => (
        <div className="flex items-center justify-center gap-2 w-full h-full">
          {ability.can("view", "TinkeringActivityReport", "row.assign") && (
            <Button
              variant="default"
              color="primary"
              size="sm"
              onClick={() => handleAssign(params.row)}
            >
              Assign
            </Button>
          )}
          {ability.can("view", "TinkeringActivityReport", "row.edit") && (
            <GridActionsCellItem
              key="edit"
              icon={<EditIcon />}
              label="Edit"
              onClick={() =>
                router.push(`/protected/tinkering-activity/form/${params.row.id}`)
              }
            />
          )}
          {ability.can("view", "TinkeringActivityReport", "row.delete") && (
            <GridActionsCellItem
              key="delete"
              icon={<DeleteIcon />}
              label="Delete"
              onClick={() => handleDelete(params.row.id)}
              color="error"
            />
          )}
        </div>
      ),
    },
  ];

  const visibleColumns = useGridColumns("TinkeringActivityReport", columns);

  return (
    <ReportShell>
      <div className="w-full">
        {missingRelationships && (
          <Alert severity="warning" className="mx-10 mb-4">
            <div className="font-medium">Incomplete Data</div>
            <div className="text-sm mt-1">
              Some tinkering activities don&apos;t have proper subject, topic, or
              subtopic associations. Please ensure you select the proper
              Subject, Topic, and Subtopic when creating activities.
            </div>
          </Alert>
        )}

        {error && (
          <Alert severity="error" className="mx-10 mb-4">
            {error}
          </Alert>
        )}

        {success && (
          <Alert severity="success" className="mx-10 mb-4">
            {success}
          </Alert>
        )}
        
        <div className="bg-white rounded-xl shadow-sm w-[calc(100vw-5rem)] m-10">
          <DataGrid
            rows={activities}
            columns={visibleColumns}
            loading={loading}
            rowHeight={rowHeight}
            initialState={{
              pagination: { paginationModel: { pageSize: 10 } },
            }}
            pageSizeOptions={[5, 10, 25, 50, 100]}
            disableRowSelectionOnClick
            columnVisibilityModel={columnVisibilityModel}
            onColumnVisibilityModelChange={(newModel) =>
              setColumnVisibilityModel(newModel)
            }
            onRowClick={handleRowClick}
            slots={{
              toolbar: () => (
                <GridToolbarContainer className="bg-gray-50 p-2 flex flex-wrap gap-2 items-center">
                  <Element subject="TinkeringActivityReport" elementKey="tool.quick-filter">
                    <GridToolbarQuickFilter sx={{ flex: 1, minWidth: 160 }} />
                  </Element>
                  <Element subject="TinkeringActivityReport" elementKey="tool.column-visibility">
                    <GridToolbarColumnsButton />
                  </Element>
                  <div className="flex items-center gap-2 px-2">
                    <span className="text-xs text-gray-500 whitespace-nowrap">Row height</span>
                    <Slider
                      size="small"
                      min={52}
                      max={300}
                      step={4}
                      value={rowHeight}
                      onChange={(_, v) => setRowHeight(v as number)}
                      sx={{ width: 100, color: "#6366f1" }}
                    />
                    <span className="text-xs text-gray-400 w-8 text-right">{rowHeight}</span>
                  </div>
                </GridToolbarContainer>
              ),
            }}
            sx={{
              borderRadius: "12px",
              "& .MuiDataGrid-cell": {
                alignItems: rowHeight > 52 ? "flex-start" : "center",
                paddingTop: rowHeight > 52 ? "8px" : undefined,
                color: "#1f2937",
              },
              "& .MuiDataGrid-columnHeaders": {
                backgroundColor: "#f3f4f6",
                color: "#1f2937",
              },
            }}
          />
        </div>

        <DetailViewer
          drawerOpen={drawerOpen}
          closeDrawer={closeDrawer}
          selectedRow={selectedRow ? {
            ...selectedRow,
            index: activities.findIndex(a => a.id === selectedRow?.id) + 1,
            resources: Array.isArray(selectedRow.resources) ? selectedRow.resources.map(r => {
              if (!r) return r;
              if (/^https?:\/\//i.test(r)) {
                // Represent URL as object for DetailViewer links rendering by reusing existing 'links' type? We'll instead pass a special structure and adjust column to 'links'
                return { url: r };
              }
              return r;
            }) : []
          } : null}
          formtype="TinkeringActivity"
          columns={filterDetailColumns<ColumnType>(ability, "TinkeringActivityReport", [
            { label: "S.No", field: "index" },
            { label: "Name", field: "name" },
            { label: "Subject", field: "subject_name" },
            { label: "Topic", field: "topic_name" },
            { label: "Subtopic", field: "subtopic_name" },
            { label: "Introduction", field: "introduction" },
            { label: "Goals", field: "goals" },
            { label: "Materials", field: "materials" },
            { label: "Instructions", field: "instructions" },
            { label: "Tips", field: "tips" },
            { label: "Observations", field: "observations" },
            { label: "Extensions", field: "extensions" },
            { label: "Resources", type: 'links', field: 'resources' },
          ])}
        />
        
        <AssignDialog
          open={assignDialogOpen}
          formtype="Tinkering-activity"
          onClose={closeAssignDialog}
          selectedActivity={selectedActivity}
          setSuccess={setSuccess}
        />
      </div>
    </ReportShell>
  );
}
