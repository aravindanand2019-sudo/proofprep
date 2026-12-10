"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PRACTISED_EVENT } from "@/lib/client/events";

/** Re-renders the server page (e.g. the streak card) whenever a practice is submitted. */
export function RefreshOnPractice() {
  const router = useRouter();
  useEffect(() => {
    const onPractised = () => router.refresh();
    window.addEventListener(PRACTISED_EVENT, onPractised);
    return () => window.removeEventListener(PRACTISED_EVENT, onPractised);
  }, [router]);
  return null;
}
