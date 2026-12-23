import { Suspense } from "react";
import { SummaryPage } from "@/components/summary/summary-page";

export default function Page() {
  return <Suspense><SummaryPage /></Suspense>;
}
