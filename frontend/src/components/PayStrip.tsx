import type { ReactNode } from "react";

type StripProps = {
  count: number;
  /** From 0 to 1: the part of the pay that was withdrawn. */
  claimed: number;
  /** From 0 to 1: the part of the pay that was earned. */
  earned: number;
};

/** How much of a box is full, in percent. */
function filled(part: number, box: number, count: number): number {
  const inBox = part * count - box;
  return Math.round(Math.min(1, Math.max(0, inBox)) * 100);
}

/** The pay, one box for each day: withdrawn, earned, and not earned yet. */
export function PayStrip({ count, claimed, earned }: StripProps): ReactNode {
  return (
    <div className="strip" aria-hidden="true">
      {Array.from({ length: count }, (_, box) => {
        const blue = filled(claimed, box, count);
        const yellow = Math.max(blue, filled(earned, box, count));
        const background =
          `linear-gradient(to right, var(--blue) ${blue}%, var(--yellow) ${blue}%, ` +
          `var(--yellow) ${yellow}%, var(--paper) ${yellow}%)`;
        return (
          <div
            key={box}
            className={blue >= 20 ? "box box-dark" : "box"}
            style={{ background }}
          >
            {box + 1}
          </div>
        );
      })}
    </div>
  );
}

type LegendProps = { withdrawn: ReactNode; ready: ReactNode; locked: ReactNode };

/** What each color of the strip means. */
export function StripLegend({ withdrawn, ready, locked }: LegendProps): ReactNode {
  return (
    <div className="legend">
      <span className="legend-item legend-blue">{withdrawn}</span>
      <span className="legend-item legend-yellow">{ready}</span>
      <span className="legend-item legend-white">{locked}</span>
    </div>
  );
}
