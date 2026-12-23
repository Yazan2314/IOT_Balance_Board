import { Suspense } from "react";
import { GoBack } from "@/components/shared/go-back";
import { PatientData } from "@/components/therapist/patient-data";

// Suspense: the ?id= of the address is known only in the browser, not when the page is built
export default function Page() {
  return <Suspense fallback={<main className="p-5 md:px-10"><GoBack to="/therapist/patients" /></main>}><PatientData /></Suspense>;
}
