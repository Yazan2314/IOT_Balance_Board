import { Suspense } from "react";
import { PatientApp } from "@/components/patient/patient-app";

// Patient Screen, steps 2 to 4: choose an exercise, do it, see the result.
// Suspense: the ?do= of the address is known only in the browser, not when the page is built
export default function Page() {
  return <Suspense fallback={<main className="min-h-dvh bg-level" />}><PatientApp /></Suspense>;
}
