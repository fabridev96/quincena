import type { ReactNode } from "react";

const PATHS = { good: "M4 12.5l5.5 5.5L20 7", bad: "M5 5l14 14M19 5L5 19" };

type IconProps = { kind: keyof typeof PATHS };

function Icon({ kind }: IconProps): ReactNode {
  return (
    <svg className={`icon ${kind}`} aria-hidden="true" viewBox="0 0 24 24">
      <path d={PATHS[kind]} />
    </svg>
  );
}

type ItemProps = IconProps & { title: string; children?: ReactNode };

export function CheckItem({ kind, title, children }: ItemProps): ReactNode {
  return (
    <li className="check">
      <Icon kind={kind} />
      <span>
        <strong>{title}</strong>
        {children !== undefined && <span className="soft block">{children}</span>}
      </span>
    </li>
  );
}

export function CheckList({ children }: { children: ReactNode }): ReactNode {
  return <ul className="checks">{children}</ul>;
}
