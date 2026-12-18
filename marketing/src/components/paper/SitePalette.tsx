"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SearchField } from "glisse";
import { track } from "@/lib/analytics";
import { BETA_INSTALL_COMMAND } from "@/lib/betaOffer";
import { trackDownloadPageClick } from "@/lib/downloadTracking";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/contact";

interface Command {
  id: string;
  label: string;
  hint: string;
  keywords?: string;
  run: () => void;
}

/** Keyboard stops the dialog keeps Tab cycling through. */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Substring match first, then a loose in-order letter match so near-misses still land. */
function matches(haystack: string, query: string): boolean {
  if (haystack.includes(query)) return true;
  let i = 0;
  for (const char of haystack) {
    if (char === query[i]) i += 1;
    if (i === query.length) return true;
  }
  return false;
}

/** Everything the palette can do; `push` is the router's client navigation. */
export function siteCommands(push: (href: string) => void): Command[] {
  const go = (href: string) => () => push(href);
  return [
    // The download page's install box, not the file: the downloaded .dmg isn't notarized yet (BOSS P0, 5 Nov).
    { id: "mac", label: "Install on Mac", hint: "Terminal line or .dmg", keywords: "download install get macos apple dmg", run: () => { trackDownloadPageClick("palette"); push("/beta"); } },
    { id: "win", label: "Install on Windows", hint: "PowerShell line or .exe", keywords: "download install get pc exe", run: () => { trackDownloadPageClick("palette"); push("/beta"); } },
    { id: "copy", label: "Copy the Mac install command", hint: "Terminal", run: () => { void navigator.clipboard?.writeText(BETA_INSTALL_COMMAND).catch(() => undefined); } },
    { id: "home", label: "Home", hint: "/", run: go("/") },
    { id: "demo", label: "Watch the demo", hint: "Real recording", run: go("/#tour") },
    { id: "pricing", label: "Pricing", hint: "Free and Pro", keywords: "price cost plans free pro feedback", run: go("/pricing") },
    { id: "resources", label: "Resources and guides", hint: "Depths, shortcuts, privacy", run: go("/resources") },
    { id: "help", label: "Help", hint: "Install, shortcut and sign-in fixes", keywords: "support stuck login google windows smartscreen troubleshoot accessibility contact", run: go("/help") },
    { id: "changelog", label: "Changelog", hint: "What shipped", keywords: "change log releases", run: go("/releases") },
    { id: "growth", label: "Growth", hint: "Building in public", run: go("/build") },
    { id: "privacy", label: "Privacy", hint: "What leaves your machine", keywords: "data security secrets policy", run: go("/privacy") },
    { id: "terms", label: "Terms", hint: "Plain language", run: go("/terms") },
    { id: "email", label: "Email support", hint: SUPPORT_EMAIL, run: () => { window.location.href = supportMailto; } },
  ];
}

/** ⌘K / Ctrl+K palette for jumping around the site. */
export function SitePalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const commands = useMemo(() => siteCommands((href) => router.push(href)), [router]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    const rank = (command: Command): number => {
      const label = command.label.toLowerCase();
      const all = `${label} ${command.hint} ${command.keywords ?? ""}`.toLowerCase();
      if (label.startsWith(q) || label.split(" ").some((word) => word.startsWith(q))) return 0;
      if (all.includes(q)) return 1;
      return matches(all, q) ? 2 : 3;
    };
    return commands
      .map((command) => ({ command, score: rank(command) }))
      .filter((item) => item.score < 3)
      .sort((a, b) => a.score - b.score)
      .map((item) => item.command);
  }, [commands, query]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => {
          if (!value) track("palette_opened", {});
          return !value;
        });
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("unvibe:palette", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("unvibe:palette", onOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setActive(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => {
      window.clearTimeout(timer);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  useEffect(() => setActive(0), [query]);

  if (!open) return null;

  const runAt = (index: number) => {
    const command = results[index];
    if (!command) return;
    setOpen(false);
    command.run();
  };

  return (
    <div className="palette" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      {/* tabIndex -1 keeps focus on the panel when its text is clicked, so Tab and Escape still land here.
          The panel is a solid sheet; the search box is Glisse's SearchField (the same <input> inside). */}
      <div
        className="palette__panel"
        role="dialog"
        aria-modal="true"
        aria-label="Search Unvibe"
        tabIndex={-1}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
            return;
          }
          if (event.key !== "Tab") return;
          const stops = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE));
          const first = stops[0];
          const last = stops[stops.length - 1];
          const current = document.activeElement;
          const atEdge = current === event.currentTarget || current === (event.shiftKey ? first : last);
          if (!first || !last || atEdge) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
          }
        }}
      >
        <SearchField
          ref={inputRef}
          className="palette__input"
          placeholder="Jump to a page or download…"
          value={query}
          onValueChange={setQuery}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") { event.preventDefault(); setActive((i) => Math.min(results.length - 1, i + 1)); }
            else if (event.key === "ArrowUp") { event.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
            else if (event.key === "Enter") { event.preventDefault(); runAt(active); }
          }}
          aria-label="Search"
          aria-controls="palette-results"
          aria-activedescendant={results[active] ? `palette-${results[active].id}` : undefined}
        />
        <ul className="palette__list" id="palette-results" role="listbox">
          {results.length === 0 ? <li className="palette__empty">No matches</li> : null}
          {results.map((command, index) => (
            <li
              key={command.id}
              id={`palette-${command.id}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? "is-active" : undefined}
              onMouseEnter={() => setActive(index)}
              onClick={() => runAt(index)}
            >
              <span>{command.label}</span>
              <small>{command.hint}</small>
            </li>
          ))}
        </ul>
        <footer className="palette__foot">
          <span><kbd>↑</kbd><kbd>↓</kbd> move</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>esc</kbd> close</span>
        </footer>
      </div>
    </div>
  );
}
