"use client";
import { useRouter } from "next/navigation";
import { PatientList } from "@/components/shared/patient-list";

export default function Page() {
  const router = useRouter();
  return <PatientList title="Patient List" back="/therapist" active={false} onPick={(id) => router.push("/therapist/patient?id=" + id)} />;
}
