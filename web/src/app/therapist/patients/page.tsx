"use client";
import { useRouter } from "next/navigation";
import { PatientList } from "@/components/shared/patient-list";
import { dataOf, MENU, PATIENTS, THERAPIST } from "@/lib/places";

export default function Page() {
  const router = useRouter();
  return <PatientList title={PATIENTS.name} way={[MENU, THERAPIST]} onPick={(id) => router.push(dataOf(id, "").to)} />;
}
