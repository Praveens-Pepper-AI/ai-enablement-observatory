"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef } from "react";

import { useAsk } from "./ask-context";
import { AskPanel, type AskMeta } from "./ask-panel";

/**
 * Two presentations of one panel.
 *
 * **Desktop** — a persistent, non-modal sidecar rendered as a flex sibling of
 * the page, exactly as the source surface renders its sidecar. The page *narrows*
 * rather than being covered: there is no scrim, clicks pass straight through to
 * the dashboard underneath, and every filter and link stays usable while the
 * panel is open. It is `sticky` rather than fixed because this dashboard scrolls
 * the document (the source surface scrolls an inner region instead), which is the one
 * structural difference between the two shells.
 *
 * **Below `xl`** — a full-width sheet on a Radix Dialog, which brings the focus
 * trap, Escape handling and scroll lock that a covering surface genuinely needs.
 * This is the same Dialog primitive the evidence drawer already uses.
 *
 * The threshold is 1280px rather than 1024px because of arithmetic: at 1024 the
 * fixed sidebar takes 232px and the sidecar 400px, leaving 392px of dashboard —
 * narrower than the phone layout. A persistent panel that leaves no room for the
 * work beside it is not the thing it claims to be. Both presentations key off
 * the single `ASK_SIDECAR_MIN_WIDTH` constant, so exactly one is ever mounted.
 *
 * Escape closes both, and focus returns to the bar's Ask control either way. On
 * desktop the Escape handler is scoped to the panel rather than the document, so
 * it cannot swallow the Escape that closes a filter popover — a non-modal panel
 * has no claim on keystrokes aimed at the page behind it.
 */

export function AskSidecar({ meta }: { meta: AskMeta }) {
  const { open, isDesktop, close } = useAsk();
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const active = open && isDesktop === true;

  // Move focus into the panel on open, so it is immediately keyboard-reachable
  // and Escape has somewhere to fire from.
  useEffect(() => {
    if (!active) return;
    const frame = requestAnimationFrame(() => closeRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [active]);

  if (!active) return null;

  return (
    <aside
      id="ask-panel"
      aria-label="Ask the estate"
      className="sticky top-0 hidden h-screen w-[400px] shrink-0 border-l border-line bg-surface pop-shadow xl:block"
    >
      <AskPanel meta={meta} onClose={close} closeRef={closeRef} onEscape={close} />
    </aside>
  );
}

export function AskSheet({ meta }: { meta: AskMeta }) {
  const { open, isDesktop, close, returnFocus } = useAsk();

  // Never mount the modal on desktop: its focus trap would fight the non-modal
  // sidecar for the same open state.
  if (isDesktop !== false) return null;

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/25 animate-overlay" />
        <Dialog.Content
          id="ask-panel"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // The bar's control swaps its label between Ask and Close, so return
            // focus explicitly rather than trusting Radix's captured node.
            event.preventDefault();
            returnFocus();
          }}
          // `dvh` rather than `vh` so the sheet tracks a mobile browser's
          // retracting toolbar; without it the composer sits under the URL bar
          // whenever the chrome is expanded. The safe-area inset keeps it clear
          // of a home indicator, and is applied inside the composer so the
          // padding is scrollable content rather than dead space.
          // Full width on a phone, capped and centred above that: between 1024
          // and 1279 an edge-to-edge sheet stretches the composer across most of
          // a laptop screen and strands the transcript in whitespace. 640px
          // matches the evidence drawer's own treatment of the same problem.
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[86dvh] max-h-[86dvh] w-full max-w-[640px] flex-col overflow-hidden rounded-t-card border border-b-0 border-line bg-surface pop-shadow animate-sheet"
        >
          <Dialog.Title className="sr-only">Ask the estate</Dialog.Title>
          <AskPanel meta={meta} onClose={close} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
