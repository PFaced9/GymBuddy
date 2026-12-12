"use client";
import { use } from "react";
import { ActiveSession } from "@/features/logging/active-session";

export default function SessionPage({ params }: PageProps<"/session/[id]">) {
  const { id } = use(params);
  return <ActiveSession sessionId={id} />;
}
