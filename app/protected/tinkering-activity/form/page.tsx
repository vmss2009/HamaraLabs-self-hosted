"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import FormSection from "@/components/form/FormSection";
import SelectField from "@/components/form/SelectField";
import SearchableSelect from "@/components/form/SearchableSelect";
import MultiForm from "@/components/form/Multiform";
import { Input } from "@/components/form/Input";
import { Subject, Topic, Subtopic } from "@/lib/db/tinkering-activity/type";
import { Element, useAppAbility } from "@/components/authz";

export default function TinkeringActivityForm() {
  const router = useRouter();
  const ability = useAppAbility();
  const can = (key: string) => ability.can("view", "TinkeringActivityForm", key);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [introduction, setIntroduction] = useState("");

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [subtopics, setSubtopics] = useState<Subtopic[]>([]);

  const [selectedSubject, setSelectedSubject] = useState("");
  const [selectedTopic, setSelectedTopic] = useState("");
  const [selectedSubtopic, setSelectedSubtopic] = useState("");

  const [goals, setGoals] = useState<string[]>([]);
  const [materials, setMaterials] = useState<string[]>([]);
  const [instructions, setInstructions] = useState<string[]>([]);
  const [tips, setTips] = useState<string[]>([]);
  const [observations, setObservations] = useState<string[]>([]);
  const [extensions, setExtensions] = useState<string[]>([]);
  const [resources, setResources] = useState<string[]>([]);
  const [pendingFiles, setPendingFiles] = useState<Record<number, { file: File; id: string; display: string }>>({});
  const PENDING_PREFIX = '__PENDING_FILE__:';

  function setResourcesWithCleanup(newArr: string[]) {
    setResources(newArr);
    setPendingFiles((prev) => {
      const next: typeof prev = {};
      newArr.forEach((val, idx) => {
        if (val.startsWith(PENDING_PREFIX) && prev[idx]) {
          next[idx] = prev[idx];
        }
      });
      return next;
    });
  }

  useEffect(() => {
    const fetchSubjects = async () => {
      try {
        const response = await fetch("/api/subjects");
        if (!response.ok) {
          throw new Error("Failed to fetch subjects");
        }
        const data = await response.json();
        setSubjects(data);
      } catch (error) {
        console.error("Error fetching subjects:", error);
      }
    };

    fetchSubjects();
  }, []);

  useEffect(() => {
    const fetchTopics = async () => {
      if (!selectedSubject) {
        setTopics([]);
        setSelectedTopic("");
        setSubtopics([]);
        setSelectedSubtopic("");
        return;
      }

      try {
        const response = await fetch(
          `/api/topics?subjectId=${selectedSubject}`
        );
        if (!response.ok) {
          throw new Error("Failed to fetch topics");
        }
        const data = await response.json();
        setTopics(data);
      } catch (error) {
        console.error("Error fetching topics:", error);
      }
    };

    fetchTopics();
  }, [selectedSubject]);

  useEffect(() => {
    const fetchSubtopics = async () => {
      if (!selectedTopic) {
        setSubtopics([]);
        setSelectedSubtopic("");
        return;
      }

      try {
        const response = await fetch(`/api/subtopics?topicId=${selectedTopic}`);
        if (!response.ok) {
          throw new Error("Failed to fetch subtopics");
        }
        const data = await response.json();
        setSubtopics(data);
      } catch (error) {
        console.error("Error fetching subtopics:", error);
      }
    };

    fetchSubtopics();
  }, [selectedTopic]);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      // Phase 1: create activity without resources (need id for file path)
      const baseCreateData = {
        name,
        subtopicId: parseInt(selectedSubtopic),
        introduction,
        goals,
        materials,
        instructions,
        tips,
        observations,
        extensions,
        resources: [],
      };
      const createResp = await fetch("/api/tinkering-activities", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(baseCreateData),
      });
      if (!createResp.ok) {
        const errorData = await createResp.json().catch(()=>({}));
        throw new Error(errorData.message || 'Failed to create activity');
      }
      const created = await createResp.json();
      const activityId = created?.data?.id || created?.id;
      if(!activityId) throw new Error('Activity ID missing in create response');

      // Phase 2: upload pending files now that we have ID
      let finalResources = [...resources];
      const uploadEntries = Object.entries(pendingFiles);
      if (uploadEntries.length) {
        for (const [idxStr, meta] of uploadEntries) {
          const idx = parseInt(idxStr, 10);
          if (!finalResources[idx] || !finalResources[idx].startsWith(PENDING_PREFIX)) continue;
          const fd = new FormData();
          fd.append('file', meta.file);
          fd.append('taId', activityId);
          const res = await fetch('/api/storage/upload-ta-resource', { method: 'POST', body: fd });
          const data = await res.json().catch(()=>({}));
          if(!res.ok || !data?.url) throw new Error(`Failed to upload resource file: ${meta.display}`);
          finalResources[idx] = String(data.url);
        }
      }

      // Phase 3: PATCH activity to add resources (only if any)
      const cleaned = finalResources.filter(Boolean);
      if (cleaned.length) {
        const patchResp = await fetch(`/api/tinkering-activities/${activityId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name,
            subtopicId: parseInt(selectedSubtopic),
            introduction,
            goals,
            materials,
            instructions,
            tips,
            observations,
            extensions,
            resources: cleaned,
          })
        });
        if(!patchResp.ok) {
          const errJ = await patchResp.json().catch(()=>({}));
            throw new Error(errJ.message || 'Failed to update resources after upload');
        }
      }

      router.push('/protected/tinkering-activity/report');
    } catch (error) {
      if (error instanceof Error) {
        setError(error.message);
      } else {
        setError("An unexpected error occurred");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center w-screen min-h-screen bg-slate-400">
      <div className="m-10 w-full max-w-3xl p-8 bg-white bg-opacity-70 backdrop-blur-md rounded-2xl shadow-2xl">
        <div className="mb-3 bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <h1 className="text-3xl font-bold text-blue-800 mb-2">
            Tinkering Activity
          </h1>
          <p className="text-gray-600 mt-2">
            Fill out the form below to add a new tinkering activity.
          </p>
        </div>

        {error && (
          <div className="bg-red-50 flex gap-3 items-center text-red-500 p-4 rounded-md mb-3">
            <div className="flex-shrink-0">
              <svg
                className="w-6 h-6 text-red-500"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
            <div className="text-sm">
              <p className="text-red-500">{error}</p>
            </div>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-8">
          {(can("section.basic") || can("section.classification")) && (
            <FormSection title="Basic Information">
              <Element subject="TinkeringActivityForm" elementKey="section.basic">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
                  <Element subject="TinkeringActivityForm" elementKey="field.name">
                    <div className="w-full md:col-span-2">
                      <Input
                        name="name"
                        label="Activity Name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="focus:border-blue-500  focus:ring-blue-500"
                      />
                    </div>
                  </Element>
                  <Element subject="TinkeringActivityForm" elementKey="field.introduction">
                    <div className="w-full md:col-span-2">
                      <label className="block text-sm font-bold text-gray-800 mb-1.5">
                        Introduction <span className="text-red-600">*</span>
                      </label>
                      <textarea
                        name="introduction"
                        value={introduction}
                        onChange={(e) => setIntroduction(e.target.value)}
                        required
                        rows={4}
                        className="flex w-full rounded-md border border-gray-300 bg-white px-4 py-2 text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent shadow-sm"
                      />
                    </div>
                  </Element>
                </div>
              </Element>

              <Element subject="TinkeringActivityForm" elementKey="section.classification">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                  <Element subject="TinkeringActivityForm" elementKey="field.subject">
                    <SearchableSelect<string>
                      label="Subject"
                      options={subjects.map((s) => ({ value: s.id.toString(), label: s.subject_name }))}
                      value={selectedSubject || null}
                      onChange={(v) => setSelectedSubject((Array.isArray(v) ? v[0] : v) ?? "")}
                    />
                  </Element>

                  <Element subject="TinkeringActivityForm" elementKey="field.topic">
                    <SearchableSelect<string>
                      label="Topic"
                      options={topics.map((t) => ({ value: t.id.toString(), label: t.topic_name }))}
                      value={selectedTopic || null}
                      onChange={(v) => setSelectedTopic((Array.isArray(v) ? v[0] : v) ?? "")}
                      className={!selectedSubject ? "opacity-50 pointer-events-none" : ""}
                    />
                  </Element>

                  <Element subject="TinkeringActivityForm" elementKey="field.subtopic">
                    <SearchableSelect<string>
                      label="Subtopic"
                      options={subtopics.map((st) => ({ value: st.id.toString(), label: st.subtopic_name }))}
                      value={selectedSubtopic || null}
                      onChange={(v) => setSelectedSubtopic((Array.isArray(v) ? v[0] : v) ?? "")}
                      className={!selectedTopic ? "opacity-50 pointer-events-none" : ""}
                    />
                  </Element>
                </div>
              </Element>
            </FormSection>
          )}

          <Element subject="TinkeringActivityForm" elementKey="section.content">
          <FormSection title="Activity Details" className="">
            <Element subject="TinkeringActivityForm" elementKey="field.goals">
            <MultiForm
              className="mb-5"
              placeholder="Goal"
              setArray={setGoals}
              values={goals}
              legend="Goals"
              fieldLabel="Goal"
              name="goals"
              canAdd={can("field.goals.add")}
              canRemove={can("field.goals.remove")}
            />
            </Element>

            <Element subject="TinkeringActivityForm" elementKey="field.materials">
            <MultiForm
              placeholder="Material"
              className="mb-5"
              values={materials}
              setArray={setMaterials}
              legend="Materials"
              fieldLabel="Material"
              name="materials"
              canAdd={can("field.materials.add")}
              canRemove={can("field.materials.remove")}
            />
            </Element>

            <Element subject="TinkeringActivityForm" elementKey="field.instructions">
            <MultiForm
              placeholder="Instruction"
              className="mb-5"
              values={instructions}
              setArray={setInstructions}
              legend="Instructions"
              fieldLabel="Instruction"
              name="instructions"
              canAdd={can("field.instructions.add")}
              canRemove={can("field.instructions.remove")}
            />
            </Element>

            <Element subject="TinkeringActivityForm" elementKey="field.tips">
            <MultiForm
              className="mb-5"
              placeholder="Tip"
              values={tips}
              setArray={setTips}
              legend="Tips"
              fieldLabel="Tip"
              name="tips"
              canAdd={can("field.tips.add")}
              canRemove={can("field.tips.remove")}
            />
            </Element>

            <Element subject="TinkeringActivityForm" elementKey="field.observations">
            <MultiForm
              className="mb-5"
              placeholder="Observation"
              values={observations}
              setArray={setObservations}
              legend="Observations"
              fieldLabel="Observation"
              name="observations"
              canAdd={can("field.observations.add")}
              canRemove={can("field.observations.remove")}
            />
            </Element>

            <Element subject="TinkeringActivityForm" elementKey="field.extensions">
            <MultiForm
              className="mb-5"
              placeholder="Extension"
              values={extensions}
              setArray={setExtensions}
              legend="Extensions"
              fieldLabel="Extension"
              name="extensions"
              canAdd={can("field.extensions.add")}
              canRemove={can("field.extensions.remove")}
            />
            </Element>

            <Element subject="TinkeringActivityForm" elementKey="field.resources">
            <MultiForm
              className="mb-5"
              placeholder="Resource"
              values={resources}
              setArray={setResourcesWithCleanup}
              legend="Resources"
              fieldLabel="Resource"
              name="resources"
              canAdd={can("field.resources.add")}
              canRemove={can("field.resources.remove")}
              onUpload={!can("field.resources.upload") ? undefined : async (idx, file) => {
                const id = Math.random().toString(36).slice(2);
                setPendingFiles((prev) => ({ ...prev, [idx]: { file, id, display: file.name } }));
                return { value: `${PENDING_PREFIX}${id}`, display: file.name, readOnly: true };
              }}
              uploadButtonLabel="Upload"
              initializeMeta={(value) => {
                if (!value) return null;
                if (/^https?:\/\//i.test(value)) {
                  try {
                    const u = new URL(value);
                    const last = u.pathname.split('/').filter(Boolean).pop();
                    return { readOnly: true, display: last || value };
                  } catch {
                    const s = value.split('?')[0];
                    const last = s.split('/').filter(Boolean).pop();
                    return { readOnly: true, display: last || value };
                  }
                }
                return null;
              }}
            />
            </Element>
          </FormSection>
          </Element>

          <div className="flex justify-end space-x-4">
            <Element subject="TinkeringActivityForm" elementKey="cancel">
              <Button
                type="button"
                className="px-8 py-3 font-semibold rounded-full shadow-lg hover:from-purple-600 hover:to-indigo-700 transition"
                onClick={() => router.push("/protected/tinkering-activity/report")}
                variant="outline"
                size="lg"
              >
                Cancel
              </Button>
            </Element>
            <Element subject="TinkeringActivityForm" elementKey="submit">
              <Button
                type="submit"
                isLoading={isLoading}
                size="lg"
                className="px-8 py-3 font-semibold bg-gradient-to-r from-purple-500 to-indigo-600 text-white rounded-full shadow-lg hover:from-purple-600 hover:to-indigo-700 transition"
              >
                Submit
              </Button>
            </Element>
          </div>
        </form>
      </div>
    </div>
  );
}
