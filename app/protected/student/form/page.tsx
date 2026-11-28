"use client";

import { useState, useEffect } from "react";
import TextFieldGroup from "@/components/form/TextFieldGroup";
import { Button } from "@/components/ui/Button";
import FormSection from "@/components/form/FormSection";
import SelectField from "@/components/form/SelectField";
import RadioButtonGroup from "@/components/form/RadioButtonGroup";
import GuardianMultiform, { Guardian } from "@/components/form/GuardianMultiform";
import { useRouter } from "next/navigation";
import { Element, useAppAbility } from "@/components/authz";

const STUDENT_FIELD_MAP: Record<string, string> = {
  firstName: "field.first_name",
  lastName: "field.last_name",
  email: "field.email",
  class: "field.class",
  section: "field.section",
  aspiration: "field.aspiration",
  comments: "field.comments",
};

export default function StudentForm() {
  const router = useRouter();
  const ability = useAppAbility();
  const [schools, setSchools] = useState<Array<{ id: number; name: string }>>(
    []
  );
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedSchool, setSelectedSchool] = useState<string>("");
  const [gender, setGender] = useState<string>("");
  const [guardians, setGuardians] = useState<Guardian[]>([
    { name: '', relationship: '', email: '' }
  ]);

  useEffect(() => {
    const fetchSchools = async () => {
      try {
        const response = await fetch("/api/schools");
        if (!response.ok) {
          throw new Error("Failed to fetch schools");
        }
        const data = await response.json();
        setSchools(data);
        if (data.length === 1) {
          setSelectedSchool(data[0].id.toString());
        }
      } catch (error) {
        console.error("Error fetching schools:", error);
      }
    };

    fetchSchools();
  }, []);

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const formData = new FormData(event.target as HTMLFormElement);

      // Filter out empty guardians
      const validGuardians = guardians.filter(
        (g) => g.name.trim() || g.relationship.trim() || g.email.trim()
      );

      const studentData = {
        schoolId: selectedSchool.toString(),
        first_name: formData.get("firstName"),
        last_name: formData.get("lastName"),
        gender: formData.get("gender"),
        aspiration: formData.get("aspiration"),
        email: formData.get("email"),
        class: formData.get("class"),
        section: formData.get("section"),
        comments: formData.get("comments"),
        guardians: validGuardians.length > 0 ? validGuardians : undefined,
      };

      const response = await fetch("/api/students", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(studentData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to submit the form");
      }

      router.push("/protected/student/report");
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
            {" "}
            Student Registration
          </h1>
          <p className="text-gray-600">
            Fill out the form below to register a new student.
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
          <Element subject="StudentForm" elementKey="section.school">
          <FormSection title="School Information">
            <Element subject="StudentForm" elementKey="field.school_id">
              <SelectField
                label="Select School"
                name="school"
                options={schools.map((school) => ({
                  value: school.id.toString(),
                  label: school.name,
                }))}
                value={selectedSchool}
                onChange={(e) => setSelectedSchool(e.target.value)}
                required
                className="w-full px-4 py-2rounded-md focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </Element>
          </FormSection>
          </Element>

          <Element subject="StudentForm" elementKey="section.basic">
          <FormSection title="Basic Information">
            <TextFieldGroup
              fields={[
                { name: "firstName", label: "First Name", required: true },
                { name: "lastName", label: "Last Name", required: true },
                { name: "email", label: "Email", type: "email", required: true, placeholder: "student@example.com" },
                { name: "class", label: "Class", required: true },
                { name: "section", label: "Section", required: true },
                { name: "aspiration", label: "Aspiration", required: true },
                { name: "comments", label: "Comments", required: false, multiline: true, rows: 3 },
              ].filter(f => !STUDENT_FIELD_MAP[f.name] || ability.can("view", "StudentForm", STUDENT_FIELD_MAP[f.name]))}
            />
            {ability.can("view", "StudentForm", "field.gender") && (
              <RadioButtonGroup
                legend="Gender"
                name="gender"
                options={[
                  { value: "Male", label: "Male" },
                  { value: "Female", label: "Female" },
                  { value: "Other", label: "Other" },
                ]}
                value={gender}
                onChange={(value) => setGender(value)}
                required
                className="mt-5"
              />
            )}
          </FormSection>
          </Element>

          <Element subject="StudentForm" elementKey="section.guardians">
          <FormSection title="Guardian Information">
            <Element subject="StudentForm" elementKey="field.guardians">
              <GuardianMultiform
                guardians={guardians}
                onChange={setGuardians}
              />
            </Element>
          </FormSection>
          </Element>

          <div className="flex justify-end space-x-4 mt-6">
            <Element subject="StudentForm" elementKey="cancel">
              <Button
                type="button"
                className="px-8 py-3 font-semibold rounded-full shadow-lg hover:from-purple-600 hover:to-indigo-700 transition"
                onClick={() => router.push("/protected/student/report")}
                variant="outline"
                size="lg"
              >
                Cancel
              </Button>
            </Element>
            <Element subject="StudentForm" elementKey="submit">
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
