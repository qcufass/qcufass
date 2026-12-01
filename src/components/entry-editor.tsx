"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  createEntry,
  updateEntry,
  type FormState,
} from "@/app/(app)/teach/actions";
import { WEEK_DAYS } from "@/lib/time";

export type EditableEntry = {
  id: string;
  title: string;
  day_of_week: number | null;
  event_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  room: string | null;
  delivery: string;
  notes: string | null;
  is_published: boolean;
};

type Props = {
  classId: string;
  entry?: EditableEntry;
  variant?: "create" | "edit";
};

export function EntryEditor({ classId, entry, variant = "create" }: Props) {
  const isEdit = variant === "edit" && entry;
  const [kind, setKind] = useState<"weekly" | "once">(
    entry?.event_date ? "once" : "weekly",
  );
  const [state, action, pending] = useActionState<FormState, FormData>(
    isEdit ? updateEntry : createEntry,
    null,
  );
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      if (detailsRef.current) detailsRef.current.open = false;
    }
  }, [state]);

  return (
    <details ref={detailsRef} className="group/edit">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft transition hover:text-navy">
        {isEdit ? "Edit" : "+ Add entry"}
      </summary>

      <form
        ref={formRef}
        action={action}
        className="mt-3 space-y-3 border border-line bg-paper p-4"
      >
        <input type="hidden" name="class_id" value={classId} />
        {isEdit && <input type="hidden" name="entry_id" value={entry.id} />}

        <label className="block">
          <span className="label block">Title</span>
          <input
            name="title"
            defaultValue={entry?.title ?? ""}
            placeholder="Lecture — Data Structures"
            className="field mt-1.5"
            required
          />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label block">Repeats</span>
            <select
              name="kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as "weekly" | "once")}
              className="field mt-1.5"
            >
              <option value="weekly">Every week</option>
              <option value="once">One-off date</option>
            </select>
          </label>

          {kind === "weekly" ? (
            <label className="block">
              <span className="label block">Day</span>
              <select
                name="day"
                defaultValue={String(entry?.day_of_week ?? 1)}
                className="field mt-1.5"
                required
              >
                {WEEK_DAYS.map((d) => (
                  <option key={d.iso} value={d.iso}>
                    {d.long}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="block">
              <span className="label block">Date</span>
              <input
                type="date"
                name="event_date"
                defaultValue={entry?.event_date ?? ""}
                className="field mt-1.5"
                required
              />
            </label>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label block">Starts</span>
            <input
              type="time"
              name="start"
              defaultValue={entry?.starts_at?.slice(0, 5) ?? "08:00"}
              className="field mt-1.5"
              required
            />
          </label>
          <label className="block">
            <span className="label block">Ends</span>
            <input
              type="time"
              name="end"
              defaultValue={entry?.ends_at?.slice(0, 5) ?? "09:30"}
              className="field mt-1.5"
              required
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="label block">Room / link</span>
            <input
              name="room"
              defaultValue={entry?.room ?? ""}
              placeholder="Rm 304 or meet.google.com/…"
              className="field mt-1.5"
            />
          </label>
          <label className="block">
            <span className="label block">Delivery</span>
            <select
              name="delivery"
              defaultValue={entry?.delivery ?? "onsite"}
              className="field mt-1.5"
            >
              <option value="onsite">Onsite</option>
              <option value="online">Online</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </label>
        </div>

        <label className="block">
          <span className="label block">Notes for students</span>
          <textarea
            name="notes"
            rows={2}
            defaultValue={entry?.notes ?? ""}
            placeholder="Bring the problem set; quiz after the break."
            className="field mt-1.5"
          />
        </label>

        <label className="flex items-center gap-2 text-[12.5px] text-ink-soft">
          <input
            type="checkbox"
            name="publish"
            defaultChecked={entry ? entry.is_published : true}
            className="h-3.5 w-3.5 accent-[#13294b]"
          />
          Publish now and notify the section
        </label>

        {state?.error && (
          <p role="alert" className="border-l-2 border-red bg-red/5 px-2 py-1.5 text-[12px] text-red">
            {state.error}
          </p>
        )}
        {state?.ok && (
          <p role="status" className="border-l-2 border-navy bg-navy/5 px-2 py-1.5 text-[12px] text-navy">
            {state.ok}
          </p>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button type="submit" disabled={pending} className="btn btn-primary btn-sm">
            {pending ? "Saving…" : isEdit ? "Save changes" : "Add to board"}
          </button>
        </div>
      </form>
    </details>
  );
}
