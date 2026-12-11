import { useSyncExternalStore } from "react";

// The pages of the app. The address is in the hash, so any static server works.

export type Route =
  | { page: "home" }
  | { page: "new-deposit" }
  | { page: "deposit"; certificate: string }
  | { page: "proof"; certificate: string };

const CERTIFICATE = /[0-9a-f]{64}/;

/** The certificate in a text: a link to a deposit, or the certificate alone. */
export function certificateIn(text: string): string | null {
  return CERTIFICATE.exec(text.toLowerCase())?.[0] ?? null;
}

export const HOME = "#/";
export const NEW_DEPOSIT = "#/new";
export const depositPath = (certificate: string): string => `#/deposit/${certificate}`;

const PROOF = "#/proof/";
export const proofPath = (certificate: string): string => PROOF + certificate;

/** The full link to a page, to send it to other people. */
export function linkTo(path: string): string {
  const { origin, pathname } = window.location;
  return origin + pathname + path;
}

function routeOf(hash: string): Route {
  if (hash === NEW_DEPOSIT) return { page: "new-deposit" };
  const certificate = certificateIn(hash);
  if (certificate === null) return { page: "home" };
  return { page: hash.startsWith(PROOF) ? "proof" : "deposit", certificate };
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
  };
}

export function useRoute(): Route {
  return routeOf(useSyncExternalStore(subscribe, () => window.location.hash));
}
