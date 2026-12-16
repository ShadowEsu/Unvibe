import { useState } from 'react';
import { EMPTY_PMF_DRAFT, PMF_CONSENT_LINE, PMF_MAX_ANSWER_CHARS, PMF_Q1_OPTIONS, PMF_QUESTIONS, type PmfDraft } from '../../core/pmf';

/**
 * Plan's feedback form (692): the same four survey questions as the panel's card, for a signed-in person. Send goes
 * through main's pmf:send with the session token, so the server can unlock Pro for the account; main then asks every
 * window to read the plan again. `onSent` gets the server's `proGranted` for the display only (entitlement stays
 * server-side).
 */
export function PlanFeedback({ onSent }: { onSent: (proGranted: boolean, signInAgain: boolean) => void }) {
  const [draft, setDraft] = useState<PmfDraft>({ ...EMPTY_PMF_DRAFT });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const send = async () => {
    setSending(true);
    setError('');
    const result = await window.unvibe.pmfSend(draft);
    setSending(false);
    if (result.ok) onSent(result.proGranted === true, result.signInAgain === true);
    else setError(result.error);
  };
  return (
    <form className="plan-feedback" aria-label="Share feedback" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <fieldset className="plan-feedback__q" disabled={sending}>
        <legend>{PMF_QUESTIONS.q1}</legend>
        {PMF_Q1_OPTIONS.map((option) => (
          <label key={option.id} className="plan-feedback__opt">
            <input type="radio" name="plan-pmf-q1" value={option.id} checked={draft.q1 === option.id} onChange={() => setDraft({ ...draft, q1: option.id })} />
            <span>{option.label}</span>
          </label>
        ))}
      </fieldset>
      {(['q2', 'q3', 'q4'] as const).map((key) => (
        <label key={key} className="plan-feedback__q">
          <span>{PMF_QUESTIONS[key]}</span>
          <textarea className="mles-field" rows={2} maxLength={PMF_MAX_ANSWER_CHARS} disabled={sending} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
        </label>
      ))}
      <p className="plan-feedback__consent">{PMF_CONSENT_LINE}</p>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      <button type="submit" className="m-btn m-btn--filled primary-btn" disabled={sending || !draft.q1}>{sending ? 'Sending…' : 'Send feedback'}</button>
    </form>
  );
}
