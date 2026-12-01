import type { Role } from "./types";

export type Portal = {
  role: Role;
  title: string;
  kicker: string;
  headline: string;
  description: string;
  points: string[];
};

export const PORTALS: Record<Role, Portal> = {
  student: {
    role: "student",
    title: "Student portal",
    kicker: "For enrolled students",
    headline: "Read the board.",
    description:
      "Your sections in one weekly view. See exactly what your professor published, follow the changes, and ask in the thread instead of the group chat.",
    points: [
      "Weekly and monthly views",
      "Comment on any schedule entry",
      "Device notifications when something changes",
    ],
  },
  professor: {
    role: "professor",
    title: "Faculty portal",
    kicker: "For teaching faculty",
    headline: "Publish the board.",
    description:
      "Create a section, lay out the weekly timetable and hand out a join code. Every publish reaches the students enrolled in that section.",
    points: [
      "Publish and revise entries",
      "Generate join codes for students",
      "Roster, announcements and moderation",
    ],
  },
  admin: {
    role: "admin",
    title: "Registrar console",
    kicker: "For administrators",
    headline: "Keep the record.",
    description:
      "Administrator accounts are created with an invite code. Once inside, you can see every section and every account on the system.",
    points: [
      "Directory and role assignment",
      "All sections and their owners",
      "Suspend accounts that break policy",
    ],
  },
};

export function isRole(value: string): value is Role {
  return value === "student" || value === "professor" || value === "admin";
}

export const roleHome: Record<Role, string> = {
  student: "/dashboard",
  professor: "/teach",
  admin: "/admin",
};
