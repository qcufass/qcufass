"use client";

import { useActionState, useState } from "react";
import { signIn, signUp, type AuthState } from "@/app/auth/actions";
import type { Role } from "@/lib/types";

type Props = { role: Role };

const COPY: Record<Role, { emailPlaceholder: string }> = {
  student: { emailPlaceholder: "juan.delacruz@student.qcu.edu.ph" },
  professor: { emailPlaceholder: "a.delacruz@qcu.edu.ph" },
  admin: { emailPlaceholder: "registrar@qcu.edu.ph" },
};

export function AuthForm({ role }: Props) {
  const [mode, setMode] = useState<"in" | "out">("in");
  const action = mode === "in" ? signIn : signUp;
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    action,
    null,
  );

  return (
    <div>
      <div className="flex items-center gap-0 border-b border-line">
        <button
          type="button"
          onClick={() => setMode("in")}
          className={`-mb-px border-b-2 px-1 pb-3 pr-6 font-mono text-[11px] uppercase tracking-[0.14em] transition ${
            mode === "in"
              ? "border-navy text-ink"
              : "border-transparent text-ink-soft hover:text-ink"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => setMode("out")}
          className={`-mb-px border-b-2 px-1 pb-3 pr-6 font-mono text-[11px] uppercase tracking-[0.14em] transition ${
            mode === "out"
              ? "border-navy text-ink"
              : "border-transparent text-ink-soft hover:text-ink"
          }`}
        >
          Create account
        </button>
      </div>

      <form key={mode} action={formAction} className="mt-7 space-y-5" noValidate>
        <input type="hidden" name="portal" value={role} />
        <input type="hidden" name="role" value={role} />

        {mode === "out" && (
          <>
            <Field label="Full name" name="full_name" autoComplete="name" placeholder="Juan Dela Cruz" required />
            {role === "student" && (
              <Field
                label="Student number"
                name="student_no"
                placeholder="2023-00123"
                hint="Optional — helps the registrar match your record."
              />
            )}
            {role === "professor" && (
              <>
                <Field label="Employee ID" name="employee_no" placeholder="QCU-0417" />
                <Field label="Department / College" name="department" placeholder="College of Computer Studies" />
              </>
            )}
            {role === "admin" && (
              <Field
                label="Administrator invite code"
                name="admin_code"
                type="password"
                placeholder="Issued by the registrar"
                hint="Without the correct code the account is created as a student."
                required
              />
            )}
          </>
        )}

        <Field
          label="Email address"
          name="email"
          type="email"
          autoComplete="email"
          placeholder={COPY[role].emailPlaceholder}
          required
        />

        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete={mode === "in" ? "current-password" : "new-password"}
          placeholder={mode === "out" ? "At least 8 characters" : "••••••••"}
          required
        />

        {state?.error && (
          <p
            role="alert"
            className="border-l-2 border-red bg-red/5 px-3 py-2 text-[13px] leading-relaxed text-red"
          >
            {state.error}
          </p>
        )}
        {state?.notice && (
          <p
            role="status"
            className="border-l-2 border-navy bg-navy/5 px-3 py-2 text-[13px] leading-relaxed text-navy"
          >
            {state.notice}
          </p>
        )}

        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending
            ? "Working…"
            : mode === "in"
              ? "Sign in"
              : "Create account"}
        </button>

        <p className="text-[12px] leading-relaxed text-ink-soft">
          {mode === "in" ? (
            <>
              New here? Create an account above. Students need a class code from
              their professor before a board appears.
            </>
          ) : (
            <>
              By creating an account you agree to use F.A.S.S for official section
              scheduling only. Accounts are tied to one role.
            </>
          )}
        </p>
      </form>
    </div>
  );
}

function Field({
  label,
  name,
  hint,
  ...rest
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="label block">{label}</span>
      <input name={name} className="field mt-2" {...rest} />
      {hint && <span className="mt-1.5 block text-[11.5px] leading-snug text-ink-soft">{hint}</span>}
    </label>
  );
}
