import { getBillingStore } from '@/billing/store';
import { billingError, errorSummary, isResponse, requireUser } from '@/billing/http';
import { checkoutOpen, lifetimeCheckoutOpen, paymentsLocked } from '@/billing/stripe';
import { publicBillingOverview } from '@/billing/presentation';
import { teamsCheckoutEnabled } from '@/billing/plans';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request): Promise<Response> {
  const user = await requireUser(req);
  if (isResponse(user)) return user;
  try {
    const workspaceId = new URL(req.url).searchParams.get('workspaceId') ?? undefined;
    const store = getBillingStore();
    const overview = await store.overview(user, workspaceId);
    // A view is only logged: a failed audit write must never fail the read (Security 2233).
    await store.recordAudit(user, overview.workspace.id, 'plan.viewed', { plan: overview.subscription.plan })
      .catch((error: unknown) => console.error('billing overview: plan.viewed audit failed', errorSummary(error)));
    return Response.json({
      overview: publicBillingOverview(overview),
      workspaces: await store.listWorkspaces(user),
      checkoutAvailable: checkoutOpen(),
      lifetimeAvailable: lifetimeCheckoutOpen(),
      teamsAvailable: checkoutOpen() && teamsCheckoutEnabled(),
      paymentsOpen: !paymentsLocked(),
      feedbackProGranted: overview.feedbackProGranted ?? false,
    });
  } catch (error) {
    return billingError(error);
  }
}
