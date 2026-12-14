"use client";

import { useState, type FormEvent } from "react";
import { delight } from "@/lib/delight";
import { storedRef } from "@/lib/referral";
import { browserTrackingDisabled } from "@/lib/trackingOptOut";
import { GIFT_LINK_NOTE } from "@/lib/giftOffer";

/** Get a personal link to share Unvibe. Gift months come from the app's gift code (app 0.1.44 and later), never from the link. */
export function InviteFriend() {
  const [email, setEmail] = useState("");
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, firstName: "", lastName: "", referredBy: storedRef(), analytics: !browserTrackingDisabled() }),
      });
      const body = (await response.json().catch(() => ({}))) as { saved?: boolean; error?: string };
      if (!response.ok || !body.saved) throw new Error(body.error || "Could not make your link.");
      setLink("sent");
      delight();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not make your link.");
    } finally {
      setBusy(false);
    }
  };


  return (
    <div className="invite">
      <div className="invite__copy">
        <p className="paper-meta">Bring a friend</p>
        <h2 id="invite-title">Send a friend your invite link.</h2>
        <p className="paper-lead">Pro isn&apos;t on sale yet. New accounts get a free month of Pro, and each friend you invite adds one.</p>
        <p className="paper-lead">Your friend signs in to the Unvibe app (0.1.44 or later) and enters the code from your Share page. Up to five friends; months stack up to 12 ahead.</p>
        <p className="invite__fine">{GIFT_LINK_NOTE} Gift months never apply to an active paid subscription.</p>
      </div>
      {link ? (
        <div className="invite__result" role="status">
          <p>Check your email for your personal invite link.</p>
        </div>
      ) : (
        <form className="invite__form" onSubmit={submit}>
          <label className="invite__label" htmlFor="invite-email">Your email</label>
          <input id="invite-email" type="email" required maxLength={254} autoComplete="email" placeholder="you@example.com" aria-invalid={Boolean(error)} aria-describedby={error ? "invite-error" : undefined} value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" disabled={busy}>{busy ? "Making your link…" : "Get my link"}</button>
        </form>
      )}
      {error ? <p className="invite__error" id="invite-error" role="alert">{error}</p> : null}
    </div>
  );
}
