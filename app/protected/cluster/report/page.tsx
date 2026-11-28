"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/form/Card";
import { EditIcon, DeleteIcon } from "@/components/form/Icons";
import { useRouter } from "next/navigation";
import ReportShell from "@/components/form/ReportShell";
import Alert from "@/components/ui/Alert";
import { Element, useAppAbility } from "@/components/authz";

type ClusterSchool = { id: number; name: string };

interface ClusterHub {
  id: number;
  hub_school: ClusterSchool;
  spokes: ClusterSchool[];
}

interface Cluster {
  id: string;
  name: string;
  hubs: ClusterHub[];
}

export default function ClusterReport() {
  const [clusters, setClusters] = useState<Cluster[]>([]);
  const [selectedCluster, setSelectedCluster] = useState<Cluster | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const ability = useAppAbility();
  // Without card.view the names stay listed (so edit/delete still say which cluster)
  // but can't be opened, and the structure panel isn't shown.
  const canView = ability.can("view", "ClusterReport", "card.view");

  const fetchClusters = async () => {
    try {
      const response = await fetch("/api/cluster");
      if (!response.ok) throw new Error("Failed to fetch clusters");
      const data: Cluster[] = await response.json();
      setClusters(data);
    } catch {
      setError("Failed to load clusters. Please try again later.");
    }
  };

  useEffect(() => {
    fetchClusters();
  }, []);

  const handleDelete = async (cluster: Cluster) => {
    if (!confirm(`Are you sure you want to delete the cluster "${cluster.name}"?`)) return;
    try {
      const response = await fetch(`/api/cluster/${cluster.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || "Failed to delete cluster");
      }

      setError(null);
      if (selectedCluster?.id === cluster.id) setSelectedCluster(null);
      fetchClusters();
    } catch (error) {
      console.error("Error deleting cluster:", error);
      setError(error instanceof Error ? error.message : "Failed to delete cluster");
    }
  };

  return (
    <ReportShell>
      <div className="w-full max-w-6xl mx-auto pt-10">
        {error && (
          <Alert severity="error" className="mb-4">
            {error}
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className={canView ? undefined : "lg:col-span-4"}>
            <Card className="p-4 max-h-[80vh] overflow-auto">
              <h2 className="text-2xl font-bold text-blue-800 mb-2">Clusters</h2>
              <div className="space-y-2 h-64 overflow-y-auto">
                {clusters.map((cluster) => (
                  <div key={cluster.id} className="flex items-center space-x-2">
                    {canView ? (
                      <Button
                        variant={selectedCluster?.id === cluster.id ? "default" : "outline"}
                        className="flex-grow justify-start"
                        onClick={() => setSelectedCluster(cluster)}
                      >
                        {cluster.name}
                      </Button>
                    ) : (
                      <span className="flex-grow px-3 py-2 text-sm text-gray-800">{cluster.name}</span>
                    )}
                    <Element subject="ClusterReport" elementKey="card.edit">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/protected/cluster/form/${cluster.id}`)}
                      >
                        <EditIcon />
                      </Button>
                    </Element>
                    <Element subject="ClusterReport" elementKey="card.delete">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-red-600 hover:text-red-700"
                        onClick={() => handleDelete(cluster)}
                      >
                        <DeleteIcon />
                      </Button>
                    </Element>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {canView && (
          <div className="lg:col-span-3 bg-white rounded-lg shadow-lg p-6 overflow-auto">
            {selectedCluster ? (
              <div className="flex flex-col items-center py-8">
                <div className="cluster-node border border-gray-300 rounded-lg p-4 mb-8 bg-blue-100 text-blue-800 font-semibold">
                  {selectedCluster.name}
                </div>

                <div className="flex justify-center space-x-12 relative">
                  {selectedCluster.hubs.map((hub) => (
                    <div key={hub.id} className="flex flex-col items-center">
                      <div className="hub-node border border-gray-300 rounded-lg p-4 mb-8 bg-green-100 text-green-800 font-semibold">
                        {hub.hub_school.name}
                      </div>

                      <div className="flex flex-col items-center space-y-4 pt-8">
                        {hub.spokes.map((spoke) => (
                          <div
                            key={spoke.id}
                            className="spoke-node border border-gray-300 rounded-lg p-3 bg-white text-gray-800"
                          >
                            {spoke.name}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : clusters.length === 0 ? (
              <div className="h-full flex items-center justify-center text-gray-500">
                No clusters found
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500">
                Select a cluster to view its structure
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </ReportShell>
  );
}