import type { Metadata } from "next";
import { LegalLayout, LegalSection } from "@/components/LegalLayout";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/contact";
import { pageMetadata } from "@/lib/pageMeta";

export const metadata: Metadata = pageMetadata({
  path: "/account-deletion",
  title: "Account deletion",
  description:
    "How to delete your Unvibe account, what deletion removes, and the timeline for local and backend data.",
});

export default function AccountDeletionPage() {
  return (
    <LegalLayout
      title="Deleting your account"
      updated="July 2026"
      intro="You can delete your account at any time and remove your data from your device and our servers. Here is exactly what happens when you do."
    >
      <LegalSection heading="How to delete">
        <p>
          In the app, go to <strong>Settings → Account &amp; Plan → Delete my account</strong>. You
          will be asked to confirm, with a clear explanation of what will be removed.
        </p>
      </LegalSection>

      <LegalSection heading="What deletion does">
        <ul className="list-disc space-y-2 pl-5">
          <li>Removes your user record and all your learning events from the backend.</li>
          <li>Revokes your authentication tokens, so previous tokens stop working.</li>
          <li>Wipes your local learning store and credentials on the device.</li>
          <li>Returns the app to a clean, signed-out state.</li>
          <li>
            Leaves the Markdown files in a folder you chose for your Library (from version 0.1.57,
            Settings › Learning › Markdown copy of your Library). They are yours; delete them like
            any other file.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="Timeline">
        <ul className="list-disc space-y-2 pl-5">
          <li>After a successful request, the app wipes its local learning store.</li>
          <li>Associated rows are removed from the primary application database.</li>
          <li>
            Backup and operational-log timelines depend on the final infrastructure and
            will be published after they are verified.
          </li>
          <li>
            Code already sent to the AI provider during past reviews is governed by that
            provider&apos;s retention policy, which we do not control.
          </li>
        </ul>
      </LegalSection>

      <LegalSection heading="If you never made an account">
        <p>
          Then your lessons and history live only on your computer, plus the Markdown copy of
          your Library if you chose a folder for it (a folder that iCloud, OneDrive or Dropbox
          syncs uploads those files). To remove them, delete the app&apos;s data folder and those
          Markdown files. Our server keeps only a random install ID with a few
          dates and usage counts, never your code or prompts. Email us below if you want that
          record removed too.
        </p>
      </LegalSection>

      <LegalSection heading="Need help?">
        <p>
          Email{" "}
          <a href={supportMailto}>{SUPPORT_EMAIL}</a>
          {" "}
          and we will help you delete your account or data.
        </p>
      </LegalSection>
    </LegalLayout>
  );
}
