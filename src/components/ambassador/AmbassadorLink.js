"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PencilLine } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { loadAssignments, canEditEntity } from "./assignmentData";

export function useMyAssignments() {
  const { user } = useAuth();
  const userId = user?.id;
  const [result, setResult] = useState(null);
  useEffect(() => {
    if (!userId) return;
    let current = true;
    loadAssignments(userId).then(assignments => {
      if (current) setResult({ userId, assignments });
    }).catch(() => { if (current) setResult(null); });
    return () => { current = false; };
  }, [userId]);
  return userId && result?.userId === userId ? result.assignments : [];
}

export default function AmbassadorLink(props) {
  const assignments = useMyAssignments();
  return <AssignmentLink {...props} assignments={assignments} />;
}

export function AssignmentLink({ assignments, kind, entity, label, className }) {
  const assignment = assignments.find(item => !entity || canEditEntity(item, kind, entity));
  if (!assignment) return null;
  const params = new URLSearchParams({ assignment: assignment.id });
  if (entity) {
    params.set("kind", kind);
    params.set("id", String(entity.id));
  }
  return <Link href={`/ambassador?${params}`} className={className || "inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-cyan-100 underline decoration-cyan-100/40 underline-offset-4 hover:text-white"}>
    <PencilLine size={16} aria-hidden="true" />{label || (entity ? `Edit ${kind}` : "My ambassador workspace")}
  </Link>;
}
