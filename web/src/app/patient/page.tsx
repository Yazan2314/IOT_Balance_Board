"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PatientList } from "@/components/shared/patient-list";
import { post } from "@/lib/api";
import { MENU, WHO } from "@/lib/places";
import { speak } from "@/lib/speech";

// Patient Screen, step 1: who is exercising? This patient stays chosen until somebody chooses another one
export default function Page() {
  const router = useRouter(), [problem, setProblem] = useState("");
  const pick = async (id: string) => {
    speak("Welcome."); // the browser allows the voice of the exercises only after a click
    try { await post("/api/patient/select", { id }); router.push("/patient/exercises"); }
    catch { setProblem("The patient was not chosen. The server does not answer. Try again."); }
  };
  return (
    <>
      <PatientList title={WHO.name} way={[MENU]} choose onPick={pick} />
      {problem && <p role="alert" className="fixed inset-x-0 bottom-0 z-40 bg-alert p-5 text-center text-xl font-semibold text-white">{problem}</p>}
    </>
  );
}
