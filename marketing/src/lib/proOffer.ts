/**
 * How the site describes Pro access (692: "Unvibe is free for everyone"). There are no paid plans.
 * Pro is granted server-side to a signed-in user who submits app feedback. Only Unvibe 0.1.58 and later send that
 * feedback signed in (0.1.56 sends it anonymously), so the version is part of the claim (Security S-2 on #459,
 * finding 1). One sentence for every surface; proOffer.test.ts pins it word for word.
 */
export const PRO_SENTENCE = "Pro unlocks free when you sign in and share feedback in Unvibe 0.1.58 or later.";
