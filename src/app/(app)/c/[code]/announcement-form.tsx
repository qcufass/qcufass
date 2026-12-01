"use client";

import { useActionState, useEffect, useRef } from "react";
import { createAnnouncement, type FormState } from "@/app/(app)/teach/actions";

export function AnnouncementForm({ classId }: { classId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    createAnnouncement,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      if (detailsRef.current) detailsRef.current.open = false;
    }
  }, [state]);

  return (
    <details ref={detailsRef}>
      <summary className="btn btn-outline btn-sm cursor-pointer list-none">
        + Announcement
      </summary>
      <form
        ref={formRef}
        action={action}
        className="mt-3 space-y-3 border border-line bg-paper p-4"
      >
        <input type="hidden" name="class_id" value={classId} />
        <label className="block">
          <span className="label block">Title</span>
          <input
            name="title"
            required
            placeholder="Quiz moved to Thursday"
            className="field mt-1.5"
          />
        </label>
        <label className="block">
          <span className="label block">Message</span>
          <textarea
            name="body"
            rows={4}
            required
            placeholder="We will take the quiz at the start of the Thursday lab instead."
            className="field mt-1.5"
          />
        </label>
        {state?.error && <p className="text-[12px] text-red">{state.error}</p>}
        {state?.ok && <p className="text-[12px] text-navy">{state.ok}</p>}
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
          {pending ? "Posting…" : "Post & notify"}
        </button>
      </form>
    </details>
  );
}
