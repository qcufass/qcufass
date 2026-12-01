import Link from "next/link";

type Props = {
  invert?: boolean;
  href?: string;
  hideSubtitle?: boolean;
};

export function Wordmark({ invert, href = "/", hideSubtitle }: Props) {
  const body = (
    <span className="flex items-center gap-3">
      <span
        className={`relative grid h-9 w-9 place-items-center border ${
          invert ? "border-paper/45 text-paper" : "border-navy/40 text-navy"
        }`}
      >
        <span className="font-display text-[17px] leading-none">Q</span>
        <span className="absolute -bottom-[3px] -right-[3px] h-[6px] w-[6px] bg-gold" />
      </span>
      <span className="leading-none">
        <span
          className={`block font-display text-[20px] tracking-[0.01em] ${
            invert ? "text-paper" : "text-ink"
          }`}
        >
          QCU F.A.S.S
        </span>
        {!hideSubtitle && (
          <span
            className={`label mt-1.5 block ${invert ? "label-invert" : ""}`}
            style={{ fontSize: 9.5, letterSpacing: "0.18em" }}
          >
            Faculty Academic Scheduling System
          </span>
        )}
      </span>
    </span>
  );

  return (
    <Link href={href} aria-label="QCU F.A.S.S home" className="inline-flex">
      {body}
    </Link>
  );
}
