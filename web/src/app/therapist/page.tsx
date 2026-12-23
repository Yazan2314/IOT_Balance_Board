import { Activity, Users } from "lucide-react";
import { Menu } from "@/components/shared/menu";

// The Therapist Screen: only a menu
export default function Page() {
  return <Menu title="Therapist Screen" back="/" items={[
    { name: "Live Data", what: "What the board measures now", icon: Activity, href: "/live-data" },
    { name: "Patient List", what: "Results, plan and notes of each patient", icon: Users, href: "/therapist/patients" }]} />;
}
