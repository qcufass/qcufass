"use server";

import { redirect } from "next/navigation";
import { createClient, hasSupabaseEnv } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

export type AuthState = { error?: string; notice?: string } | null;

const ROLE_HOME: Record<Role, string> = {
  student: "/dashboard",
  professor: "/teach",
  admin: "/admin",
};

const SITE =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "http://localhost:3000";

function read(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

export async function signIn(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  if (!hasSupabaseEnv()) {
    return { error: "Supabase keys are missing. Add them to .env.local and restart." };
  }

  const portal = read(formData, "portal") as Role;
  const email = read(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      error:
        error.message === "Invalid login credentials"
          ? "Incorrect email or password."
          : error.message,
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_suspended")
    .eq("id", data.user.id)
    .maybeSingle<{ role: Role; is_suspended: boolean }>();

  if (!profile) {
    await supabase.auth.signOut();
    return { error: "No profile is attached to this account. Contact the registrar." };
  }

  if (profile.is_suspended) {
    await supabase.auth.signOut();
    return { error: "This account is suspended. Contact the registrar." };
  }

  if (portal && profile.role !== portal) {
    await supabase.auth.signOut();
    const label =
      profile.role === "professor"
        ? "faculty"
        : profile.role === "admin"
          ? "administrator"
          : "student";
    return {
      error: `This account belongs to a ${label}. Use the ${label} portal instead.`,
    };
  }

  redirect(ROLE_HOME[profile.role]);
}

export async function signUp(
  _prev: AuthState,
  formData: FormData,
): Promise<AuthState> {
  if (!hasSupabaseEnv()) {
    return { error: "Supabase keys are missing. Add them to .env.local and restart." };
  }

  const role = read(formData, "role") as Role;
  if (!["student", "professor", "admin"].includes(role)) {
    return { error: "Pick a valid account type." };
  }

  const email = read(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const fullName = read(formData, "full_name");
  const studentNo = read(formData, "student_no");
  const employeeNo = read(formData, "employee_no");
  const department = read(formData, "department");
  const adminCode = read(formData, "admin_code");

  if (!fullName) return { error: "Enter your full name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { error: "Enter a valid email address." };
  }
  if (password.length < 8) {
    return { error: "Use at least 8 characters for the password." };
  }
  if (role === "admin" && !adminCode) {
    return { error: "Administrator accounts need the invite code from the registrar." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${SITE}/auth/callback?next=${encodeURIComponent(ROLE_HOME[role])}`,
      data: {
        role,
        full_name: fullName,
        student_no: studentNo || null,
        employee_no: employeeNo || null,
        department: department || null,
        admin_code: role === "admin" ? adminCode : null,
      },
    },
  });

  if (error) return { error: error.message };

  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return { error: "That email already has an account. Sign in instead." };
  }

  if (!data.session) {
    return {
      notice:
        "Account created. Check your inbox and confirm your email, then sign in.",
    };
  }

  redirect(ROLE_HOME[role]);
}

export async function signOut() {
  if (hasSupabaseEnv()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
