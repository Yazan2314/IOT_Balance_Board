// The pages of the app. Go Back always opens the page above this one: the last place of its "way".
export type Place = { name: string; to: string };

export const MENU: Place = { name: "Main Menu", to: "/" };
export const WHO: Place = { name: "Who is exercising?", to: "/patient" };
export const THERAPIST: Place = { name: "Therapist Screen", to: "/therapist" };
export const LIVE: Place = { name: "Live Data", to: "/live-data" };
export const PATIENTS: Place = { name: "Patient List", to: "/therapist/patients" };

/** The parts of the page of one patient, with their names */
export const PARTS = { results: "Results", plan: "Plan", notes: "Exercises and notes" };
export type Part = keyof typeof PARTS;
export const dataOf = (id: string, name: string, show: Part = "results"): Place => ({ name, to: `/therapist/patient?${new URLSearchParams({ id, show })}` });
