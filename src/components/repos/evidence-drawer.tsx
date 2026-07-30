"use client";

import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

import { useRepositorySelection } from "./table-controls";

/**
 * Drawer shell.
 *
 * The contents are rendered on the server and passed in as children, so the
 * evidence view is a real, linkable URL (`?repo=prj.4231`) rather than client
 * state — paste the link into a ticket and the reviewer sees the same evidence.
 */
/**
 * Restores focus to the row that opened the drawer.
 *
 * Radix normally returns focus to whatever was focused when the dialog mounted,
 * but this drawer is opened by a URL change rather than a `Dialog.Trigger`, and
 * closing it navigates — so by the time Radix restores, the row button has been
 * re-rendered and its old node is gone. We therefore take over `onCloseAutoFocus`
 * and re-find the trigger by repository id, retrying across a few frames because
 * the row reappears only after the router has re-rendered the table.
 */
function focusRowTrigger(repositoryId: string): void {
  const selector = `[data-repo-trigger="${CSS.escape(repositoryId)}"]`;
  let attempts = 0;
  const attempt = (): void => {
    const target = document.querySelector<HTMLElement>(selector);
    if (target) {
      target.focus();
      return;
    }
    if (attempts < 30) {
      attempts += 1;
      requestAnimationFrame(attempt);
    }
  };
  requestAnimationFrame(attempt);
}

export function EvidenceDrawer({
  repositoryId,
  title,
  subtitle,
  children,
}: {
  repositoryId: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  const { clear } = useRepositorySelection();

  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) clear();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/25 animate-overlay" />
        <Dialog.Content
          aria-describedby="drawer-subtitle"
          onCloseAutoFocus={(event) => {
            // Covers Escape, the close button and an overlay click alike.
            event.preventDefault();
            focusRowTrigger(repositoryId);
          }}
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[560px] flex-col border-l border-line bg-surface pop-shadow animate-drawer"
        >
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-[15px] font-semibold tracking-tight text-ink">
                {title}
              </Dialog.Title>
              <p
                id="drawer-subtitle"
                className="mt-0.5 truncate font-mono text-[11.5px] text-muted"
              >
                {subtitle}
              </p>
            </div>
            <Dialog.Close
              aria-label="Close evidence panel"
              className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line text-muted transition-colors hover:bg-sunken hover:text-ink"
            >
              <svg viewBox="0 0 14 14" aria-hidden="true" className="size-3.5">
                <path
                  d="M3 3l8 8M11 3l-8 8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
