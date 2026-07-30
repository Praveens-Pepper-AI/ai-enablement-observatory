import { computeSummaries, foldObservations } from "../derive";
import { addDays } from "../dates";
import { CATALOG_VERSION, SIGNATURES } from "../signatures";
import type { Dataset } from "../types";
import { generateEstate } from "./estate";
import { generateEvidence } from "./evidence";
import { generateScans } from "./scans";

export const DATASET_SEED = 20260727;

/** The dataset's reference "today". Fixed so every build renders the same numbers. */
export const DATASET_TODAY = "2026-07-27";

/** Weekly sweeps across a rolling twelve months. */
export const SCAN_WEEKS = 52;

/** Date of the most recent completed sweep (the Friday before "today"). */
export const LATEST_SCAN_DATE = "2026-07-24";

export const REPOSITORY_COUNT = 1280;

export function buildDataset(seed: number = DATASET_SEED): Dataset {
  const runDates: string[] = [];
  for (let week = SCAN_WEEKS - 1; week >= 0; week -= 1) {
    runDates.push(addDays(LATEST_SCAN_DATE, -week * 7));
  }

  const estate = generateEstate({
    seed,
    today: DATASET_TODAY,
    repositoryCount: REPOSITORY_COUNT,
  });

  const organizationPathById = new Map(estate.organizations.map((o) => [o.id, o.path]));

  const { observations } = generateEvidence(
    estate.repositories,
    estate.profiles,
    organizationPathById,
    { seed, runDates, today: DATASET_TODAY },
  );

  const { scanRuns, scanTargets } = generateScans(estate.repositories, estate.profiles, {
    seed,
    runDates,
  });

  const latestRunId = scanRuns[scanRuns.length - 1]?.id ?? "";
  const latestScanTargets = scanTargets.filter((t) => t.scanRunId === latestRunId);

  const artifactStates = foldObservations(observations);

  const summaries = computeSummaries({
    repositories: estate.repositories,
    artifactStates,
    latestScanTargets,
    today: DATASET_TODAY,
  });

  return {
    generatedAt: DATASET_TODAY,
    seed,
    catalogVersion: CATALOG_VERSION,
    organizations: estate.organizations,
    groups: estate.groups,
    repositories: estate.repositories,
    ownership: estate.ownership,
    signatures: SIGNATURES,
    scanRuns,
    scanTargets,
    observations,
    artifactStates,
    summaries,
  };
}
