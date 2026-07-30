/**
 * The synthetic enterprise.
 *
 * Shaped after a large regulated financial-services group: a handful of
 * top-level GitLab groups per division, two to three levels of subgroups, and a
 * long tail of repositories whose ownership nobody has curated.
 */

export const ENTERPRISE_NAME = "Meridian Group";

export interface OrgSeed {
  name: string;
  path: string;
  division: string;
  /** Rough share of the estate. Normalised at generation time. */
  weight: number;
  /**
   * Baseline enablement propensity, 0–1. Divisions differ enormously: a data
   * platform group and a mainframe group are not on the same curve.
   */
  propensity: number;
  subgroups: SubgroupSeed[];
}

export interface SubgroupSeed {
  name: string;
  /** Multiplier on the parent's propensity. */
  propensity: number;
  children?: string[];
  /** Language mix bias for repositories under this subgroup. */
  stack: StackProfile;
}

export type StackProfile =
  | "web"
  | "backend_jvm"
  | "backend_python"
  | "backend_go"
  | "data"
  | "mobile"
  | "infra"
  | "legacy"
  | "mixed";

export const ORG_SEEDS: OrgSeed[] = [
  {
    name: "Digital Channels",
    path: "digital-channels",
    division: "Consumer",
    weight: 18,
    propensity: 0.72,
    subgroups: [
      { name: "web", propensity: 1.15, stack: "web", children: ["storefront", "account", "design-system"] },
      { name: "mobile", propensity: 1.0, stack: "mobile", children: ["ios", "android"] },
      { name: "experimentation", propensity: 1.2, stack: "web" },
      { name: "content", propensity: 0.7, stack: "web" },
    ],
  },
  {
    name: "Payments Platform",
    path: "payments-platform",
    division: "Consumer",
    weight: 15,
    propensity: 0.61,
    subgroups: [
      { name: "core-ledger", propensity: 0.75, stack: "backend_jvm", children: ["posting", "settlement"] },
      { name: "card-services", propensity: 0.9, stack: "backend_jvm" },
      { name: "realtime-rails", propensity: 1.05, stack: "backend_go", children: ["gateway", "clearing"] },
      { name: "merchant-tools", propensity: 1.1, stack: "web" },
    ],
  },
  {
    name: "Data & Analytics",
    path: "data-analytics",
    division: "Enterprise",
    weight: 16,
    propensity: 0.84,
    subgroups: [
      { name: "platform", propensity: 1.1, stack: "data", children: ["ingestion", "warehouse", "lineage"] },
      { name: "ml-engineering", propensity: 1.25, stack: "backend_python", children: ["feature-store", "serving"] },
      { name: "reporting", propensity: 0.85, stack: "data" },
      { name: "governance", propensity: 0.6, stack: "mixed" },
    ],
  },
  {
    name: "Capital Markets Technology",
    path: "capital-markets-tech",
    division: "Institutional",
    weight: 14,
    propensity: 0.38,
    subgroups: [
      { name: "trading-systems", propensity: 0.55, stack: "backend_jvm", children: ["order-management", "market-data"] },
      { name: "post-trade", propensity: 0.7, stack: "backend_jvm" },
      { name: "quant-research", propensity: 1.35, stack: "backend_python" },
      { name: "legacy-fix", propensity: 0.25, stack: "legacy" },
    ],
  },
  {
    name: "Risk & Compliance Engineering",
    path: "risk-compliance-eng",
    division: "Institutional",
    weight: 11,
    propensity: 0.34,
    subgroups: [
      { name: "model-risk", propensity: 1.1, stack: "backend_python" },
      { name: "surveillance", propensity: 0.7, stack: "data" },
      { name: "regulatory-reporting", propensity: 0.5, stack: "backend_jvm", children: ["emir", "mifid"] },
      { name: "controls", propensity: 0.4, stack: "mixed" },
    ],
  },
  {
    name: "Core Banking",
    path: "core-banking",
    division: "Consumer",
    weight: 10,
    propensity: 0.27,
    subgroups: [
      { name: "deposits", propensity: 0.8, stack: "backend_jvm" },
      { name: "lending", propensity: 0.9, stack: "backend_jvm", children: ["origination", "servicing"] },
      { name: "host-integration", propensity: 0.3, stack: "legacy" },
    ],
  },
  {
    name: "Platform Engineering",
    path: "platform-engineering",
    division: "Enterprise",
    weight: 12,
    propensity: 0.88,
    subgroups: [
      { name: "developer-experience", propensity: 1.3, stack: "infra", children: ["tooling", "templates"] },
      { name: "kubernetes", propensity: 1.05, stack: "infra" },
      { name: "observability", propensity: 1.0, stack: "backend_go" },
      { name: "identity", propensity: 0.8, stack: "backend_go" },
    ],
  },
  {
    name: "Corporate Technology",
    path: "corporate-tech",
    division: "Enterprise",
    weight: 4,
    propensity: 0.22,
    subgroups: [
      { name: "hr-systems", propensity: 0.7, stack: "mixed" },
      { name: "finance-systems", propensity: 0.6, stack: "legacy" },
      { name: "workplace", propensity: 1.0, stack: "web" },
    ],
  },
];

/** Language mix by stack profile: [language, weight]. */
export const STACK_LANGUAGES: Record<StackProfile, ReadonlyArray<readonly [string, number]>> = {
  web: [
    ["TypeScript", 46],
    ["JavaScript", 18],
    ["CSS", 12],
    ["HTML", 8],
    ["Vue", 6],
    ["Shell", 4],
  ],
  backend_jvm: [
    ["Java", 44],
    ["Kotlin", 18],
    ["Scala", 8],
    ["Groovy", 6],
    ["SQL", 8],
    ["Shell", 6],
  ],
  backend_python: [
    ["Python", 58],
    ["SQL", 12],
    ["Shell", 8],
    ["Dockerfile", 5],
    ["Jupyter Notebook", 10],
  ],
  backend_go: [
    ["Go", 62],
    ["Shell", 10],
    ["Dockerfile", 8],
    ["Makefile", 5],
    ["Protocol Buffer", 8],
  ],
  data: [
    ["Python", 34],
    ["SQL", 30],
    ["Scala", 12],
    ["Jupyter Notebook", 12],
    ["Shell", 6],
  ],
  mobile: [
    ["Swift", 30],
    ["Kotlin", 30],
    ["Objective-C", 10],
    ["Dart", 12],
    ["Ruby", 6],
  ],
  infra: [
    ["HCL", 34],
    ["Go", 20],
    ["Shell", 18],
    ["Python", 12],
    ["Dockerfile", 8],
  ],
  legacy: [
    ["COBOL", 22],
    ["Java", 24],
    ["PL/SQL", 18],
    ["Shell", 14],
    ["Perl", 8],
    ["C", 8],
  ],
  mixed: [
    ["Python", 20],
    ["TypeScript", 20],
    ["Java", 18],
    ["Shell", 12],
    ["SQL", 12],
    ["Ruby", 8],
  ],
};

/** Repository name fragments by stack, so paths read like a real estate. */
export const REPO_NOUNS: Record<StackProfile, readonly string[]> = {
  web: [
    "storefront", "checkout-ui", "account-portal", "design-tokens", "web-shell",
    "onboarding-flow", "offers-widget", "search-ui", "notifications-ui", "help-centre",
    "banner-service", "session-proxy", "consent-ui", "cart-experience",
  ],
  backend_jvm: [
    "posting-engine", "settlement-service", "ledger-api", "fee-calculator",
    "batch-orchestrator", "statement-generator", "limits-service", "dispute-service",
    "reconciliation-worker", "account-service", "product-catalogue", "interest-engine",
  ],
  backend_python: [
    "feature-store", "model-registry", "scoring-service", "backtest-runner",
    "data-quality", "training-pipeline", "inference-gateway", "signal-library",
    "risk-simulator", "notebook-utils", "labelling-service",
  ],
  backend_go: [
    "edge-gateway", "clearing-router", "rate-limiter", "event-bus", "config-service",
    "token-broker", "metrics-agent", "webhook-relay", "queue-consumer", "healthcheck-probe",
  ],
  data: [
    "ingest-connectors", "warehouse-models", "lineage-collector", "dbt-core-models",
    "stream-processors", "catalogue-sync", "report-builder", "extract-scheduler",
    "quality-monitors", "semantic-layer",
  ],
  mobile: [
    "ios-app", "android-app", "mobile-sdk", "push-client", "biometrics-module",
    "offline-cache", "release-tooling", "feature-flags-mobile",
  ],
  infra: [
    "terraform-modules", "cluster-bootstrap", "policy-bundles", "ci-templates",
    "secrets-operator", "cost-reporter", "image-baseline", "runner-fleet",
    "service-catalog", "backstage-plugins",
  ],
  legacy: [
    "host-bridge", "cobol-copybooks", "mq-adapter", "batch-jcl", "green-screen-proxy",
    "file-transfer-agent", "legacy-etl", "tandem-connector",
  ],
  mixed: [
    "internal-tools", "shared-libs", "docs-site", "scripts", "integration-tests",
    "workflow-automation", "reference-data", "admin-console",
  ],
};

export const TEAM_NAMES: readonly string[] = [
  "Aurora", "Basalt", "Cobalt", "Delta Squad", "Everest", "Foundry", "Granite",
  "Harbour", "Ionic", "Juniper", "Keystone", "Lattice", "Meridian Core", "Northstar",
  "Obsidian", "Pioneer", "Quarry", "Redwood", "Sentinel", "Tidewater", "Umbra",
  "Vantage", "Wavelength", "Yardstick", "Zephyr", "Blue Ridge", "Copperhead",
  "Driftwood", "Elmwood", "Fairweather",
];

export const TOPIC_POOL: readonly string[] = [
  "tier-1", "tier-2", "tier-3", "pci", "gdpr", "internal", "deprecated",
  "golden-path", "spring-boot", "kubernetes", "batch", "public-api", "sox",
  "regulated", "sunset-2027",
];
