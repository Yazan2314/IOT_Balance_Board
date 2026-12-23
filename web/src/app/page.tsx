import { PersonStanding, Stethoscope } from "lucide-react";
import { Menu } from "@/components/shared/menu";

// The Main Menu: the first page of the app
export default function Page() {
  return <Menu title="Balance Board" items={[
    { name: "Patient Screen", what: "Choose a patient and do an exercise", icon: PersonStanding, href: "/patient" },
    { name: "Therapist Screen", what: "Live measurements and patient results", icon: Stethoscope, href: "/therapist" }]} />;
}
