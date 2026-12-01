"use client";

import { useActionState, useEffect, useRef } from "react";
import { addComment, deleteComment, type CommentState } from "@/app/(app)/comment-actions";
import { relativeTime } from "@/lib/time";

export type CommentItem = {
  id: string;
  body: string;
  created_at: string;
  author_id: string;
  author_name: string;
  author_role: string;
};

type Props = {
  classId: string;
  code: string;
  entryId?: string;
  announcementId?: string;
  comments: CommentItem[];
  currentUserId: string;
  canPost: boolean;
  canModerate: boolean;
};

export function CommentThread({
  classId,
  code,
  entryId,
  announcementId,
  comments,
  currentUserId,
  canPost,
  canModerate,
}: Props) {
  const [state, action, pending] = useActionState<CommentState, FormData>(
    addComment,
    null,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state?.ok) {
      formRef.current?.reset();
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    }
  }, [state]);

  return (
    <div className="mt-3 border-t border-line pt-3">
      {comments.length > 0 && (
        <ul className="mb-3 space-y-3">
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3">
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center border border-line-2 font-mono text-[9px] text-ink-soft">
                {c.author_name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-2">
                  <span className="text-[12.5px] font-medium">{c.author_name}</span>
                  {c.author_role === "professor" && (
                    <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-gold">
                      Faculty
                    </span>
                  )}
                  <span className="font-mono text-[9.5px] text-ink-soft">
                    {relativeTime(c.created_at)}
                  </span>
                  {(canModerate || c.author_id === currentUserId) && (
                    <form action={deleteComment} className="ml-auto">
                      <input type="hidden" name="comment_id" value={c.id} />
                      <input type="hidden" name="code" value={code} />
                      <button className="font-mono text-[9px] uppercase tracking-[0.1em] text-ink-soft transition hover:text-red">
                        Delete
                      </button>
                    </form>
                  )}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-ink/85">
                  {c.body}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}

      {canPost ? (
        <form ref={formRef} action={action} className="flex items-start gap-2">
          <input type="hidden" name="class_id" value={classId} />
          <input type="hidden" name="entry_id" value={entryId ?? ""} />
          <input type="hidden" name="announcement_id" value={announcementId ?? ""} />
          <textarea
            ref={textareaRef}
            name="body"
            rows={1}
            placeholder="Ask about this entry…"
            className="field min-h-[36px] resize-none py-[7px] text-[12.5px]"
            onInput={(e) => {
              const el = e.currentTarget;
              el.style.height = "auto";
              el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
            }}
          />
          <button
            type="submit"
            disabled={pending}
            className="btn btn-outline btn-sm shrink-0"
          >
            {pending ? "…" : "Post"}
          </button>
        </form>
      ) : (
        <p className="text-[11.5px] text-ink-soft">Join this section to comment.</p>
      )}

      {state?.error && (
        <p role="alert" className="mt-2 text-[11.5px] text-red">
          {state.error}
        </p>
      )}
    </div>
  );
}
