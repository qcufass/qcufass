"use client";

import { useActionState } from "react";
import { updateSection, type FormState } from "@/app/(app)/teach/actions";

type Props = {
  classId: string;
  code: string;
  name: string;
  courseCode: string | null;
  section: string | null;
  term: string | null;
  description: string | null;
};

export function SectionEditor(props: Props) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    updateSection,
    null,
  );

  return (
    <details>
      <summary className="cursor-pointer list-none font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft transition hover:text-navy">
        Edit details
      </summary>
      <form action={action} className="mt-3 space-y-3">
        <input type="hidden" name="class_id" value={props.classId} />
        <input type="hidden" name="code" value={props.code} />

        <Field label="Subject" name="name" defaultValue={props.name} required />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Course code" name="course_code" defaultValue={props.courseCode ?? ""} />
          <Field label="Section" name="section" defaultValue={props.section ?? ""} />
        </div>
        <Field label="Term" name="term" defaultValue={props.term ?? ""} />
        <label className="block">
          <span className="label block">Description</span>
          <textarea
            name="description"
            rows={3}
            defaultValue={props.description ?? ""}
            className="field mt-1.5"
          />
        </label>

        {state?.error && <p className="text-[12px] text-red">{state.error}</p>}
        {state?.ok && <p className="text-[12px] text-navy">{state.ok}</p>}

        <button type="submit" disabled={pending} className="btn btn-outline btn-sm">
          {pending ? "Saving…" : "Save details"}
        </button>
      </form>
    </details>
  );
}

function Field({
  label,
  name,
  defaultValue,
  required,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
}) {
  return (
    <label className="block">
      <span className="label block">{label}</span>
      <input
        name={name}
        defaultValue={defaultValue}
        required={required}
        className="field mt-1.5"
      />
    </label>
  );
}
