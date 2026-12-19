"use client";
import { useEffect } from "react";
import { autoBackup } from "@/lib/cloud-backup/browser";

/** Renders nothing. When the app opens, uploads a backup if there are changes the cloud copy doesn't have yet. */
export function CloudBackupSync() {
  useEffect(() => { void autoBackup("open"); }, []);
  return null;
}
