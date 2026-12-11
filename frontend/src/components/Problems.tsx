import type { ReactNode } from "react";

/** Says what is wrong. It shows nothing if there are no problems. */
export function Problems({ problems }: { problems: readonly string[] }): ReactNode {
  if (problems.length === 0) return null;
  return (
    <div role="alert" className="problems">
      {problems.map((problem) => (
        <p key={problem}>{problem}</p>
      ))}
    </div>
  );
}
