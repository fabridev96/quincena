import { bundledBlueprint } from "../blueprint.generated.js";

// The on-chain validators. `npm run bundle-blueprint` copies them from
// ../../../blueprint/plutus.json into the package before each build.

/** Plutus language version the on-chain validators are compiled to. */
export const LANGUAGE_VERSION = "V3" as const;

/** The parts of the CIP-57 blueprint (`aiken build`) that this package reads. */
export type Blueprint = {
  validators: { title: string; compiledCode: string; [key: string]: unknown }[];
  [key: string]: unknown;
};

/** Whether the on-chain code was built before this package. */
export function hasBundledBlueprint(): boolean {
  return bundledBlueprint !== null;
}

/**
 * The compiled code of a validator, by the end of its title. Aiken puts the
 * module name first: "deposit_certificate.deposit_certificate.mint".
 */
export function findValidator(blueprint: Blueprint, suffix: string): string {
  const validator = blueprint.validators.find(
    (v) => v.title === suffix || v.title.endsWith(`.${suffix}`),
  );
  if (!validator) {
    const known = blueprint.validators.map((v) => v.title).join(", ");
    throw new Error(
      `Validator "${suffix}" not found in blueprint. Available: ${known}`,
    );
  }
  return validator.compiledCode;
}

/** `findValidator` in the blueprint of this build. */
export function bundledValidator(suffix: string): string {
  if (bundledBlueprint === null) {
    throw new Error("No blueprint bundled. Run `just build` from the project root.");
  }
  return findValidator(bundledBlueprint, suffix);
}
