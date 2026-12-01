"use client";

import { useActionState } from "react";
import { createClass, type FormState } from "../actions";

export function CreateSectionForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    createClass,
    null,
  );

  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="label block">Subject name *</span>
        <input
          name="name"
          required
          placeholder="Data Structures"
          className="field mt-1.5"
        />
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label block">Course code</span>
          <input name="course_code" placeholder="CS 210" className="field mt-1.5" />
        </label>
        <label className="block">
          <span className="label block">Section</span>
          <input name="section" placeholder="BSCS 2-A" className="field mt-1.5" />
        </label>
      </div>

      <label className="block">
        <span className="label block">Term</span>
        <input
          name="term"
          placeholder="1st Semester, A.Y. 2026–2027"
          className="field mt-1.5"
        />
      </label>

      <label className="block">
        <span className="label block">Description</span>
        <textarea
          name="description"
          rows={3}
          placeholder="Lecture and laboratory on linear data structures."
          className="field mt-1.5"
        />
      </label>

      {state?.error && (
        <p role="alert" className="border-l-2 border-red bg-red/5 px-3 py-2 text-[13px] text-red">
          {state.error}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Creating…" : "Create section"}
        </button>
        <p className="text-[11.5px] text-ink-soft">
          A join code is generated automatically.
        </p>
      </div>
    </form>
  );
}
