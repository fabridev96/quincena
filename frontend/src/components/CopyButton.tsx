import { type ReactNode, useEffect, useState } from "react";

const FEEDBACK_MS = 2_000;

type CopyButtonProps = { text: string; children: ReactNode; className?: string };

/** Copies a text to the clipboard. */
export function CopyButton({
  text,
  children,
  className = "button",
}: CopyButtonProps): ReactNode {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (!isCopied) return undefined;
    const timer = setTimeout(() => setIsCopied(false), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => setIsCopied(true),
      () => window.prompt("Copy this text:", text),
    );
  };
  return (
    <button type="button" className={className} onClick={copy}>
      {isCopied ? "Copied" : children}
    </button>
  );
}
