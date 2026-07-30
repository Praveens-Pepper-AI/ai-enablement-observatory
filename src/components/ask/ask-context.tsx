"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";

/**
 * Shared state for the resident "Ask the estate" surface.
 *
 * Two reasons this lives above the presentations rather than inside the panel:
 *
 *  1. The bar is fixed to the viewport while the panel is a flex sibling of the
 *     page, so they cannot share component state.
 *  2. The panel has **two** presentations — a sidecar and a sheet — and only one
 *     is mounted at a time. Keeping the draft, the submitted questions and the
 *     remit toggle here is what lets a reader rotate a tablet, or drag a window
 *     across the breakpoint, without losing what they had typed. Held inside
 *     `AskPanel`, every one of those crossings silently discarded their work.
 *
 * Because `AppShell` is rendered by the root layout, this provider also survives
 * client-side route navigation: opening the panel on Overview, typing, and
 * moving to Repositories keeps the draft and the transcript. Only a full reload
 * clears them, since nothing here is persisted.
 */

/**
 * Above this width the persistent sidecar can open without squeezing the page.
 *
 * `xl`, not `lg`. At 1024px the fixed sidebar takes 232px and the sidecar 400px,
 * leaving 392px of dashboard — narrower than the phone layout, and a "persistent
 * panel beside your work" that leaves no room for the work has stopped being
 * the thing it claims to be. At 1280px the same panel leaves 648px, which is
 * enough for the tiles and charts to stay legible.
 *
 * Between 1024 and 1279 the sheet is used instead, so exactly one presentation
 * is ever mounted.
 */
export const ASK_SIDECAR_MIN_WIDTH = 1280;
const DESKTOP_QUERY = `(min-width: ${ASK_SIDECAR_MIN_WIDTH}px)`;

function subscribeToWidth(onChange: () => void): () => void {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function readWidth(): boolean {
  return window.matchMedia(DESKTOP_QUERY).matches;
}

/**
 * `null` on the server and during hydration. The panel renders nothing until the
 * real viewport is known, which is invisible in practice — the panel only ever
 * appears after a click — and avoids mounting both a sidecar and a modal sheet
 * for the same open state.
 */
function readWidthOnServer(): boolean | null {
  return null;
}

interface AskContextValue {
  open: boolean;
  /** True when the sidecar presentation applies, false for the sheet, null until known. */
  isDesktop: boolean | null;
  toggle: () => void;
  close: () => void;
  /** The control that opened the panel; focus returns here when it closes. */
  registerTrigger: (element: HTMLElement | null) => void;
  returnFocus: () => void;

  // --- Panel state, shared across both presentations -----------------------
  /** The composer's current text. */
  draft: string;
  setDraft: (value: string) => void;
  /** Questions the reader has submitted, oldest first. Never answers. */
  asked: string[];
  submitDraft: () => void;
  /** Whether the "What this assistant could answer" section is expanded. */
  remitOpen: boolean;
  setRemitOpen: (value: boolean) => void;
}

const AskContext = createContext<AskContextValue | null>(null);

export function AskProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [asked, setAsked] = useState<string[]>([]);
  const [remitOpen, setRemitOpen] = useState(false);
  const triggerRef = useRef<HTMLElement | null>(null);

  const isDesktop = useSyncExternalStore<boolean | null>(
    subscribeToWidth,
    readWidth,
    readWidthOnServer,
  );

  const registerTrigger = useCallback((element: HTMLElement | null) => {
    triggerRef.current = element;
  }, []);

  // Deferred a frame so focus lands after the panel has been removed from the
  // tree; focusing while it is still mounted lets the browser move focus back.
  //
  // The fallback matters: the bar can be collapsed while the panel is open, and
  // that swaps the Ask control for the expand pill. Focusing the detached node
  // would silently drop focus to <body>, stranding a keyboard user at the top of
  // the document — so if the registered trigger has left the DOM, focus whatever
  // control the bar is showing now.
  const returnFocus = useCallback(() => {
    requestAnimationFrame(() => {
      const target = triggerRef.current;
      if (target?.isConnected) {
        target.focus();
        return;
      }
      document.querySelector<HTMLElement>("[data-ask-bar] button")?.focus();
    });
  }, []);

  const close = useCallback(() => {
    setOpen(false);
    returnFocus();
  }, [returnFocus]);

  const toggle = useCallback(() => {
    setOpen((wasOpen) => {
      if (wasOpen) returnFocus();
      return !wasOpen;
    });
  }, [returnFocus]);

  // Reads `draft` directly rather than nesting a setState inside another
  // updater: an updater must be pure, and React may invoke it twice, which
  // would append the same question to the transcript twice.
  const submitDraft = useCallback(() => {
    const question = draft.trim();
    if (!question) return;
    setAsked((previous) => [...previous, question]);
    setDraft("");
  }, [draft]);

  const value = useMemo<AskContextValue>(
    () => ({
      open,
      isDesktop,
      toggle,
      close,
      registerTrigger,
      returnFocus,
      draft,
      setDraft,
      asked,
      submitDraft,
      remitOpen,
      setRemitOpen,
    }),
    [open, isDesktop, toggle, close, registerTrigger, returnFocus, draft, asked, submitDraft, remitOpen],
  );

  return <AskContext.Provider value={value}>{children}</AskContext.Provider>;
}

export function useAsk(): AskContextValue {
  const value = useContext(AskContext);
  if (!value) throw new Error("useAsk must be used inside AskProvider");
  return value;
}
