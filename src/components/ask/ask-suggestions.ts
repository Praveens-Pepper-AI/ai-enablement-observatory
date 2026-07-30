/**
 * Page-aware suggested questions.
 *
 * Every question here is about *files in repositories* — coverage, evidence,
 * signatures, movement between sweeps — and every one is answerable, in
 * principle, from the scan evidence already behind this dashboard. That is what
 * makes them useful as suggestions rather than decoration: they show the shape
 * of a question this surface is built for.
 *
 * What none of them asks about is a person. The suggestions are the clearest
 * statement of the assistant's remit, so they are held to the same
 * measurement-language rule as any other copy in the product — including the
 * rule that we never ask how much invisible activity there might be, because
 * quantifying what leaves no trace is precisely the claim this product refuses
 * to make.
 */

export interface AskSuggestion {
  id: string;
  /** Short chip label. */
  label: string;
  /** The full question placed into the composer when the chip is used. */
  question: string;
}

const PAGE_LABEL: Record<string, string> = {
  "/": "Overview",
  "/trends": "Adoption trends",
  "/repositories": "Repositories",
  "/catalog": "Catalogue & method",
};

export function pageLabel(pathname: string): string {
  return PAGE_LABEL[pathname] ?? "This view";
}

const SUGGESTIONS: Record<string, AskSuggestion[]> = {
  "/": [
    {
      id: "thin",
      label: "Where is evidence thinnest?",
      question:
        "Which top-level groups have the lowest share of repositories carrying AI-tool configuration, against their own repository counts?",
    },
    {
      id: "unseen",
      label: "What could we not read?",
      question:
        "How many repositories did the latest sweep fail to read, and what were the reasons?",
    },
    {
      id: "moved",
      label: "What changed last sweep?",
      question:
        "How many repositories gained their first AI-tool artifact since the previous sweep, and how many lost their last one?",
    },
  ],
  "/trends": [
    {
      id: "pace",
      label: "Why has the pace changed?",
      question:
        "What happened to the weekly count of newly configured repositories over the last eight sweeps, compared with the eight before?",
    },
    {
      id: "families",
      label: "Which tools are spreading?",
      question:
        "Which tool families grew fastest across the window, and which groups drove that growth?",
    },
    {
      id: "degraded",
      label: "What happened on degraded sweeps?",
      question:
        "Which sweeps were degraded, how much coverage was lost, and does the trend line depend on them?",
    },
  ],
  "/repositories": [
    {
      id: "weak",
      label: "Only weak evidence?",
      question:
        "Which repositories in the current view carry nothing but low-confidence signatures?",
    },
    {
      id: "lapsed",
      label: "Which lapsed?",
      question:
        "Which repositories once carried AI-tool artifacts and have since removed every one of them?",
    },
    {
      id: "unreadable",
      label: "Which stay unreadable?",
      question:
        "Which repositories has the scanner failed to read on every recent sweep, and why?",
    },
  ],
  "/catalog": [
    {
      id: "caveats",
      label: "Which signatures mislead?",
      question:
        "Which detection signatures carry the strongest caveats, and how many repositories does each one currently match?",
    },
    {
      id: "blind",
      label: "What can this method not see?",
      // Qualitative only. An earlier draft asked "and how much might that
      // understate the estate?" — which asks the assistant to quantify activity
      // that leaves no trace, the one thing this product cannot and will not
      // estimate. Naming the blind spots is honest; sizing them is not.
      question:
        "Which kinds of AI-tool adoption leave no trace in a repository at all, and which signatures would never be able to catch them?",
    },
  ],
};

const FALLBACK: AskSuggestion[] = SUGGESTIONS["/"] ?? [];

export function suggestionsForPage(pathname: string): AskSuggestion[] {
  return SUGGESTIONS[pathname] ?? FALLBACK;
}

/**
 * What a connected version of this assistant could and could not answer.
 *
 * The second list is not a disclaimer bolted on at the end — it is the same
 * boundary the data model enforces. There is nowhere in this product to put a
 * per-developer figure, by design, so an assistant sitting on top of it could
 * not produce one however the question were phrased.
 */
export const COULD_ANSWER: readonly string[] = [
  "How much of the estate the last sweep could read, and what the gaps were.",
  "Where repository-visible configuration is concentrated, and where it is absent.",
  "Which detection signatures matched, how confident each one is, and what it cannot prove.",
  "How the evidence changed between two sweeps, including artifacts that were removed.",
  "Which repositories match a given evidence filter, with the population held fixed.",
];

export const COULD_NEVER_ANSWER: readonly string[] = [
  "Anything about an individual developer — the data model has nowhere to put it, by design.",
  "How often a tool was actually used, or whether anyone opened it at all.",
  "Whether any of this made a team faster, or produced better code.",
];
