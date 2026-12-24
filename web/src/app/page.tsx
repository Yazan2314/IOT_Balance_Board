import { PersonStanding, Stethoscope } from "lucide-react";
import { Menu } from "@/components/shared/menu";
import { THERAPIST, WHO } from "@/lib/places";

// The Main Menu: the first page of the app
export default function Page() {
  return <Menu title="Balance Board" here="Main Menu" items={[
    { name: "Patient Screen", what: "Choose a patient and do an exercise", icon: PersonStanding, to: WHO.to },
    { name: "Therapist Screen", what: "Live measurements and patient results", icon: Stethoscope, to: THERAPIST.to }]} />;
}
