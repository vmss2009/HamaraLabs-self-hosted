"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import SchoolVisitReport from "./school-visits/report/page";
import { Element, useAppAbility } from "@/components/authz";

export default function SarthiPage() {
  const ability = useAppAbility();
  const [activeTab, setActiveTab] = useState<'visits' | 'compliance' | 'hackathons'>('visits');
  // A tab's content shows only when its tab is allowed, not just its button.
  const canVisits = ability.can("view", "Sarthi", "tab.visits");

  return (
    <div className="flex flex-col items-center w-screen min-h-screen bg-gray-500">
      <div className="w-full max-w-7xl mt-20">
        <div className="flex gap-4 mb-4">
          <Element subject="Sarthi" elementKey="tab.visits">
            <Button
              variant={activeTab === 'visits' ? 'default' : 'outline'}
              onClick={() => setActiveTab('visits')}
              className="min-w-[120px]"
            >
              Visits
            </Button>
          </Element>
          {/* <Button
            variant={activeTab === 'compliance' ? 'default' : 'outline'}
            onClick={() => setActiveTab('compliance')}
            className="min-w-[120px]"
          >
            Compliance
          </Button>
          <Button
            variant={activeTab === 'hackathons' ? 'default' : 'outline'}
            onClick={() => setActiveTab('hackathons')}
            className="min-w-[120px]"
          >
            Hackathons
          </Button> */}
        </div>

        {activeTab === 'visits' && canVisits && (
          <div className="bg-white rounded-xl shadow-sm">
            <SchoolVisitReport />
          </div>
        )}
      </div>
    </div>
  );
}
