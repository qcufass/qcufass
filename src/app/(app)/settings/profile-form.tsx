"use client";

import { useActionState } from "react";
import { updateProfile, type ProfileState } from "./actions";
import type { Profile } from "@/lib/types";

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(
    updateProfile,
    null,
  );

  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="label block">Full name</span>
        <input
          name="full_name"
          defaultValue={profile.full_name}
          required
          className="field mt-1.5"
        />
      </label>

      {profile.role === "student" ? (
        <label className="block">
          <span className="label block">Student number</span>
          <input
            name="student_no"
            defaultValue={profile.student_no ?? ""}
            placeholder="2023-00123"
            className="field mt-1.5"
          />
        </label>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label block">Employee ID</span>
            <input
              name="employee_no"
              defaultValue={profile.employee_no ?? ""}
              className="field mt-1.5"
            />
          </label>
          <label className="block">
            <span className="label block">Department</span>
            <input
              name="department"
              defaultValue={profile.department ?? ""}
              className="field mt-1.5"
            />
          </label>
        </div>
      )}

      <p className="text-[11.5px] leading-relaxed text-ink-soft">
        Email addresses and account roles are managed by the registrar and cannot be
        changed here.
      </p>

      {state?.error && (
        <p role="alert" className="border-l-2 border-red bg-red/5 px-3 py-2 text-[13px] text-red">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="border-l-2 border-navy bg-navy/5 px-3 py-2 text-[13px] text-navy">
          {state.ok}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary">
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
