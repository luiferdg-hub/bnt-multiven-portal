import { TIMELINE, type TimelineStep } from "@/lib/domain";

export function StatusTimeline({ step, labels }: { step: TimelineStep; labels: readonly string[] }) {
  const current = TIMELINE.indexOf(step);
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label={labels[current]}>
      {TIMELINE.map((name, index) => {
        const done = index <= current;
        return (
          <li key={name} className="flex flex-col items-center gap-2 text-center">
            <span className={`grid h-9 w-9 place-items-center rounded-full text-sm font-bold ${done ? "bg-[var(--color-accent)] text-[var(--color-accent-ink)]" : "bg-[var(--color-line)] text-[var(--color-muted)]"}`}>
              {index + 1}
            </span>
            <span className={`text-xs font-bold leading-tight ${done ? "" : "text-[var(--color-muted)]"}`}>{labels[index]}</span>
          </li>
        );
      })}
    </ol>
  );
}
