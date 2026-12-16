import type { Metadata } from "next";
import { LegalLayout, LegalSection } from "@/components/LegalLayout";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/contact";
import { pageMetadata } from "@/lib/pageMeta";

export const metadata: Metadata = pageMetadata({
  path: "/refund",
  title: "Refund policy",
  description: "Unvibe has no paid plans now and takes no payments, so there is nothing to refund.",
});

export default function RefundPage() {
  return (
    <LegalLayout
      title="Refund policy"
      updated="December 2026"
      intro="There are no paid plans now, and Unvibe takes no payments."
    >
      <LegalSection heading="Refunds">
        <p>
          Unvibe is free for everyone, so there is nothing to pay and nothing to refund. Pro
          unlocks free when you share feedback in the app.
        </p>
      </LegalSection>

      <LegalSection heading="Contact">
        <p>
          Questions about an earlier payment go to <a href={supportMailto}>{SUPPORT_EMAIL}</a>.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
