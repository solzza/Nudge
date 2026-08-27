import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, vi } from 'vitest';
import { ChatButton } from '../src/content/ChatButton';
import { sendCommand } from '../src/shared/messages';
import type { Contact, DetectedConversation } from '../src/shared/types';

vi.mock('../src/shared/messages', () => ({ sendCommand: vi.fn() }));

const detection: DetectedConversation = {
  linkedinConversationKey: 'thread-fixture',
  linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/thread-fixture/',
  name: 'Fixture Person',
  profileImageUrl: 'https://media.example.test/fixture-person.png',
  warnings: [],
};

const contact: Contact = {
  id: 'contact-fixture',
  linkedinConversationKey: detection.linkedinConversationKey,
  linkedinConversationUrl: detection.linkedinConversationUrl,
  name: detection.name,
  profileImageUrl: detection.profileImageUrl,
  tagIds: [],
  status: 'new',
  createdAt: '2026-08-01T10:00:00Z',
  updatedAt: '2026-08-01T10:00:00Z',
};

describe('LinkedIn Nudge chat button', () => {
  beforeEach(() => {
    vi.mocked(sendCommand).mockReset();
  });

  it('stays unsaved until clicked, then adds the contact and opens the side panel', async () => {
    vi.mocked(sendCommand).mockImplementation(async (command) => {
      if (command.type === 'UPSERT_FROM_DETECTION' && !command.persistIfNew) return null;
      if (command.type === 'UPSERT_FROM_DETECTION') return contact;
      if (command.type === 'NUDGE_CONTACT') return contact;
      return undefined;
    });

    const parentClick = vi.fn();
    const parentPointerDown = vi.fn();
    const parentPointerUp = vi.fn();
    const parentMouseDown = vi.fn();
    const parentMouseUp = vi.fn();
    render(
      <div
        onClick={parentClick}
        onPointerDown={parentPointerDown}
        onPointerUp={parentPointerUp}
        onMouseDown={parentMouseDown}
        onMouseUp={parentMouseUp}
      >
        <ChatButton detection={detection} />
      </div>,
    );
    const button = await screen.findByRole('button', { name: 'Add Fixture Person to Nudge' });
    expect(vi.mocked(sendCommand)).not.toHaveBeenCalledWith(
      expect.objectContaining({ persistIfNew: true }),
    );

    fireEvent.pointerDown(button);
    fireEvent.pointerUp(button);
    fireEvent.mouseDown(button);
    fireEvent.mouseUp(button);
    fireEvent.click(button);

    expect(parentPointerDown).not.toHaveBeenCalled();
    expect(parentPointerUp).not.toHaveBeenCalled();
    expect(parentMouseDown).not.toHaveBeenCalled();
    expect(parentMouseUp).not.toHaveBeenCalled();
    expect(parentClick).not.toHaveBeenCalled();

    await waitFor(() => {
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'NUDGE_CONTACT',
        detection,
      });
    });
  });

  it('opens an already saved contact without creating it again', async () => {
    vi.mocked(sendCommand).mockImplementation(async (command) => {
      if (command.type === 'UPSERT_FROM_DETECTION') return contact;
      if (command.type === 'NUDGE_CONTACT') return contact;
      return undefined;
    });

    render(<ChatButton detection={detection} />);
    const button = await screen.findByRole('button', { name: 'Open Fixture Person in Nudge' });
    fireEvent.click(button);

    await waitFor(() => {
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'NUDGE_CONTACT',
        detection,
      });
    });
  });
});
