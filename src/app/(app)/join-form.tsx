"use client";

import { useActionState } from "react";
import { joinClass, type ActionState } from "./actions";

export function JoinForm({
  defaultCode = "",
  submitLabel = "Join section",
}: {
  defaultCode?: string;
  submitLabel?: string;
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(
    joinClass,
    null,
  );

  return (
    <form action={action}>
      <label htmlFor="class-code" className="label block">
        Class code
      </label>
      <input
        id="class-code"
        name="code"
        defaultValue={defaultCode}
        className="field field-mono mt-2 text-center text-[17px]"
        placeholder="7KQ2RM"
        maxLength={10}
        autoComplete="off"
        spellCheck={false}
        required
      />
      <button type="submit" disabled={pending} className="btn btn-primary mt-3 w-full">
        {pending ? "Checking…" : submitLabel}
      </button>
      {state?.error && (
        <p role="alert" className="mt-3 border-l-2 border-red bg-red/5 px-2 py-1.5 text-[12px] leading-snug text-red">
          {state.error}
        </p>
      )}
      <p className="mt-3 text-[11.5px] leading-snug text-ink-soft">
        Six characters, given by your professor. One code per section.
      </p>
    </form>
  );
}
