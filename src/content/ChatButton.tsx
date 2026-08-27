import { useEffect, useState } from 'react';
import { sendCommand } from '../shared/messages';
import type { Contact, DetectedConversation } from '../shared/types';
import { CONTENT_LOGO_URL } from './logo';

type ChatButtonProps = {
  detection: DetectedConversation;
};

export function ChatButton({ detection }: ChatButtonProps) {
  const [contact, setContact] = useState<Contact | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    setContact(null);
    setError(undefined);
    void sendCommand<Contact | null>({
      type: 'UPSERT_FROM_DETECTION',
      detection,
      persistIfNew: false,
    })
      .then((existing) => {
        if (active) setContact(existing);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(loadError instanceof Error ? loadError.message : 'Could not load Nudge.');
        }
      });
    return () => {
      active = false;
    };
  }, [detection]);

  async function addOrOpen() {
    if (busy) return;
    setBusy(true);
    setError(undefined);
    try {
      const saved = await sendCommand<Contact>({
        type: 'NUDGE_CONTACT',
        detection,
      });
      setContact(saved);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Could not add this contact.');
    } finally {
      setBusy(false);
    }
  }

  const label = error
    ? `Nudge error: ${error}`
    : contact
      ? `Open ${detection.name} in Nudge`
      : `Add ${detection.name} to Nudge`;
  function stopLinkedInEvent(event: React.SyntheticEvent) {
    event.stopPropagation();
  }

  function containLinkedInClick(event: React.SyntheticEvent) {
    event.preventDefault();
    stopLinkedInEvent(event);
  }

  return (
    <button
      className={`nudge-chat-button ${contact ? 'nudge-chat-button-saved' : ''} ${error ? 'nudge-chat-button-error' : ''}`}
      type="button"
      aria-label={label}
      title={label}
      disabled={busy}
      onPointerDown={containLinkedInClick}
      onPointerUp={stopLinkedInEvent}
      onMouseDown={containLinkedInClick}
      onMouseUp={stopLinkedInEvent}
      onTouchStart={stopLinkedInEvent}
      onTouchEnd={stopLinkedInEvent}
      onClick={(event) => {
        containLinkedInClick(event);
        void addOrOpen();
      }}
    >
      <img className="nudge-chat-logo" src={CONTENT_LOGO_URL} alt="" aria-hidden="true" />
      {contact && (
        <span className="nudge-chat-check" aria-hidden="true">
          ✓
        </span>
      )}
    </button>
  );
}
