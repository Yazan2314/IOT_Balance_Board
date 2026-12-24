import { Suspense } from "react";
import { PatientData } from "@/components/therapist/patient-data";

// Suspense: the ?id= of the address is known only in the browser, not when the page is built
export default function Page() {
  return <Suspense><PatientData /></Suspense>;
}
