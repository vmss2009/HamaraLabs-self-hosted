"use client";

import React, { useState, useEffect } from "react";
import {
  DataGrid,
  GridColDef,
  GridActionsCellItem,
  GridToolbarQuickFilter,
  GridToolbarContainer,
  GridToolbarColumnsButton,
  GridRowParams,
} from "@mui/x-data-grid";
import { Button } from "@/components/ui/Button";
import { Slider } from "@mui/material";
import { useRouter } from "next/navigation";
import Alert from "@/components/ui/Alert";
import { EditIcon, DeleteIcon } from "@/components/form/Icons";
import DetailViewer, { type ColumnType } from "@/components/form/DetailViewer";
import AssignDialog from "@/components/form/DialogBox";
import ReportShell from "@/components/form/ReportShell";
import { Competition } from "@/lib/db/competition/type";
import { Element, filterDetailColumns, useAppAbility, useGridColumns } from "@/components/authz";

export default function CompetitionReport() {
  const router = useRouter();
  const ability = useAppAbility();
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedRow, setSelectedRow] = useState<Competition | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedActivity, setSelectedActivity] = useState<Competition | null>(
    null
  );
  const [rowHeight, setRowHeight] = useState(52);

  const fetchCompetitions = async () => {
    try {
      const response = await fetch("/api/competitions");
      if (!response.ok) {
        throw new Error("Failed to fetch competitions");
      }
      const data = await response.json();
      setCompetitions(data);
    } catch (error) {
      setError("Error loading competitions");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompetitions();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this competition?")) {
      return;
    }

    try {
      const response = await fetch(`/api/competitions/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          response.status === 403
            ? "You don't have permission to delete competitions"
            : errorData.message || "Failed to delete competition",
        );
      }

      setError(null);
      setSuccess("Competition record deleted sucessfully");
      setTimeout(() => setSuccess(null), 3000);

      fetchCompetitions();
    } catch (error) {
      console.error("Error deleting competition:", error);
      setError(error instanceof Error ? error.message : "Failed to delete competition");
    }
  };

  const handleRowClick = (params: GridRowParams<Competition>) => {
    if (!params || !params.row) return;
    if (!ability.can("view", "CompetitionReport", "row.click-detail")) return;
    setSelectedRow(params.row);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
  };

  const formatDate = (dateString: string): string => {
    if (!dateString) return "N/A";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString();
    } catch {
      return dateString;
    }
  };

  const handleAssign = (competition: Competition) => {
    setSelectedActivity(competition);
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

  // List fields are shown (and quick-filtered) as one comma-separated string.
  const joinList = (value: unknown) => (Array.isArray(value) ? value.filter(Boolean).join(", ") : value);

  const columns: GridColDef[] = [
    {
      field: "id",
      headerName: "S.No",
      width: 100,
      renderCell: (params) => params.api.getAllRowIds().indexOf(params.id) + 1,
    },
    { field: "name", headerName: "Name", width: 200, renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span> },
    { field: "description", headerName: "Description", width: 250, renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span> },
    { field: "organised_by", headerName: "Organised By", width: 200, renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span> },
    {
      field: "application_start_date",
      headerName: "Application Start",
      width: 150,
      valueFormatter: (params) => formatDate(params),
    },
    {
      field: "application_end_date",
      headerName: "Application End",
      width: 150,
      valueFormatter: (params) => formatDate(params),
    },
    {
      field: "competition_start_date",
      headerName: "Competition Start",
      width: 150,
      valueFormatter: (params) => formatDate(params),
    },
    {
      field: "competition_end_date",
      headerName: "Competition End",
      width: 150,
      valueFormatter: (params) => formatDate(params),
    },
    { field: "payment", headerName: "Payment", width: 100, renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span> },
    { field: "fee", headerName: "Fee", width: 120, renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span> },
    { field: "eligibility", headerName: "Eligibility", width: 200, valueGetter: joinList, renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span> },
    { field: "requirements", headerName: "Requirements", width: 200, valueGetter: joinList, renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span> },
    { field: "reference_links", headerName: "Reference Links", width: 200, valueGetter: joinList, renderCell: (params) => <span style={clampStyle}>{params.value ?? ""}</span> },
    {
      field: "actions",
      type: "actions",
      headerName: "Actions",
      width: 200,
      getActions: (params) => {
        if (!params || !params.row) return [];
        const acts: any[] = [];
        if (ability.can("view", "CompetitionReport", "row.assign")) {
          acts.push(
            <Button
              key="assign"
              variant="default"
              color="primary"
              size="sm"
              onClick={() => handleAssign(params.row)}
            >
              Assign
            </Button>,
          );
        }
        if (ability.can("view", "CompetitionReport", "row.edit")) {
          acts.push(
            <GridActionsCellItem
              key="edit"
              icon={<EditIcon />}
              label="Edit"
              onClick={() =>
                router.push(`/protected/competition/form/${params.row.id}`)
              }
            />,
          );
        }
        if (ability.can("view", "CompetitionReport", "row.delete")) {
          acts.push(
            <GridActionsCellItem
              key="delete"
              icon={<DeleteIcon />}
              label="Delete"
              onClick={() => handleDelete(params.row.id)}
              color="error"
            />,
          );
        }
        return acts;
      },
    },
  ];

  const visibleColumns = useGridColumns("CompetitionReport", columns);

  return (
    <ReportShell>
      <div className="w-full">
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
            rows={competitions}
            columns={visibleColumns}
            loading={loading}
            initialState={{
              pagination: { paginationModel: { pageSize: 10 } },
            }}
            pageSizeOptions={[5, 10, 25, 50, 100]}
            rowHeight={rowHeight}
            disableRowSelectionOnClick
            onRowClick={handleRowClick}
            slots={{
              toolbar: () => (
                <GridToolbarContainer className="bg-gray-50 p-2 flex flex-wrap gap-2 items-center">
                  <Element subject="CompetitionReport" elementKey="tool.quick-filter">
                    <GridToolbarQuickFilter sx={{ flex: 1, minWidth: 160 }} />
                  </Element>
                  <Element subject="CompetitionReport" elementKey="tool.column-visibility">
                    <GridToolbarColumnsButton />
                  </Element>
                  <div className="flex items-center gap-2 px-2">
                    <span className="text-xs text-gray-500 whitespace-nowrap">Row height</span>
                    <Slider size="small" min={52} max={300} step={4} value={rowHeight}
                      onChange={(_, v) => setRowHeight(v as number)}
                      sx={{ width: 100, color: "#6366f1" }} />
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
            index:
              competitions.findIndex(
                (competition) => competition.id === selectedRow?.id
              ) + 1,
          } : null}
          formtype="Competition"
          columns={filterDetailColumns<ColumnType>(ability, "CompetitionReport", [
            { label: "S.No", field: "index" },
            { label: "Name", field: "name" },
            { label: "Description", field: "description" },
            { label: "Organised By", field: "organised_by" },
            {
              label: "Application Start Date",
              field: "application_start_date",
              type: "date",
            },
            {
              label: "Application End Date",
              field: "application_end_date",
              type: "date",
            },
            {
              label: "Competition Start Date",
              field: "competition_start_date",
              type: "date",
            },
            {
              label: "Competition End Date",
              field: "competition_end_date",
              type: "date",
            },
            { label: "Eligibility Criteria", field: "eligibility" },
            { label: "Reference Links", field: "reference_links" },
            { label: "Requirements", field: "requirements" },
            { label: "Payment", field: "payment" },
            { label: "Fee", field: "fee" },
          ])}
        />
        
        <AssignDialog
          open={assignDialogOpen}
          formtype="Competition"
          onClose={closeAssignDialog}
          selectedActivity={selectedActivity}
          setSuccess={setSuccess}
        />
      </div>
    </ReportShell>
  );
}
