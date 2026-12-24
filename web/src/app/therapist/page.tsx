import { Activity, Users } from "lucide-react";
import { Menu } from "@/components/shared/menu";
import { LIVE, MENU, PATIENTS, THERAPIST } from "@/lib/places";

// The Therapist Screen: only a menu
export default function Page() {
  return <Menu title={THERAPIST.name} way={[MENU]} items={[
    { name: LIVE.name, what: "What the board measures now", icon: Activity, to: LIVE.to },
    { name: PATIENTS.name, what: "Results, plan and notes of each patient", icon: Users, to: PATIENTS.to }]} />;
}
