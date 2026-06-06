"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { PersonSummary } from "@/lib/types";
import { PersonDrawer } from "@/components/PersonDrawer";

export default function PeoplePage() {
  const [people, setPeople] = useState<PersonSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);

  useEffect(() => {
    api.people.list().then((res) => {
      setPeople(res.people);
      setLoading(false);
    }).catch((err) => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold mb-2 text-[var(--text)]">People</h1>
        <p className="text-[var(--text-muted)]">Organization members and their knowledge footprint.</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center p-12">
          <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : people.length === 0 ? (
        <p className="text-[var(--text-muted)]">No people found. Load demo data first.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {people.map((person) => (
            <div 
              key={person.id} 
              className="bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 cursor-pointer transition-colors"
              onClick={() => setSelectedPersonId(person.id)}
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-brand-600/20 text-brand-600 flex items-center justify-center text-lg font-bold">
                  {person.name.charAt(0)}
                </div>
                <div>
                  <h3 className="font-semibold text-[var(--text)]">{person.name}</h3>
                  <p className="text-xs text-[var(--text-muted)]">{person.role || "Engineer"}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-sm mt-4 pt-4 border-t border-[var(--border)]">
                <span className="text-[var(--text-subtle)]">Sole Ownerships</span>
                <span className={`font-medium ${person.sole_ownership_count > 0 ? "text-orange-500" : "text-green-500"}`}>
                  {person.sole_ownership_count}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedPersonId && (
        <PersonDrawer 
          personId={selectedPersonId} 
          onClose={() => setSelectedPersonId(null)} 
        />
      )}
    </div>
  );
}
