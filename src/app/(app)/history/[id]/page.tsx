"use client";
import { use } from "react";
import { SessionDetail } from "@/features/history/session-detail";

export default function SessionDetailPage({ params }: PageProps<"/history/[id]">) {
  const { id } = use(params);
  return <SessionDetail sessionId={id} />;
}
