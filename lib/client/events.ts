// Tiny browser event so server-rendered widgets (the streak card) refresh after a practice submit.
export const PRACTISED_EVENT = "proofprep:practised";

export function notifyPractised(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PRACTISED_EVENT));
}
