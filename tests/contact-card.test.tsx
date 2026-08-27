import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { ContactCard } from '../src/sidepanel/ContactCard';
import { sendCommand } from '../src/shared/messages';
import { addDays, toLocalDate } from '../src/shared/dates';
import { DEFAULT_STATUS_OPTIONS } from '../src/shared/statuses';
import type { Contact, Tag } from '../src/shared/types';

vi.mock('../src/shared/messages', () => ({ sendCommand: vi.fn() }));

const contact: Contact = {
  id: 'contact-1',
  linkedinConversationKey: 'thread-1',
  linkedinConversationUrl: 'https://www.linkedin.com/messaging/thread/thread-1/',
  name: 'Alex Morgan',
  title: 'VP Sales',
  company: 'Northstar',
  tagIds: ['tag-1'],
  status: 'new',
  lastActivityAt: '2026-08-01T10:00:00Z',
  lastSender: 'me',
  createdAt: '2026-08-01T10:00:00Z',
  updatedAt: '2026-08-01T10:00:00Z',
};

const tag: Tag = {
  id: 'tag-1',
  name: 'Decision maker',
  normalizedName: 'decision maker',
  createdAt: '2026-08-01T10:00:00Z',
};

const newTag: Tag = {
  id: 'tag-2',
  name: 'Enterprise',
  normalizedName: 'enterprise',
  createdAt: '2026-08-14T10:00:00Z',
};

describe('Compact contact row', () => {
  it('keeps identity compact and exposes controls inline', async () => {
    vi.mocked(sendCommand).mockResolvedValue(contact);
    const onDataChange = vi.fn().mockResolvedValue(undefined);

    render(
      <ContactCard
        contact={contact}
        tags={{ [tag.id]: tag }}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onDataChange={onDataChange}
      />,
    );

    expect(screen.getByText('Alex Morgan')).toBeTruthy();
    expect(screen.getByText('VP Sales · Northstar')).toBeTruthy();
    expect(screen.getByText('Decision maker')).toBeTruthy();
    expect(screen.getByTestId('assigned-tags').className).toContain('overflow-hidden');
    expect(screen.getByTestId('assigned-tags').className).not.toContain('overflow-x-auto');
    expect(screen.queryByText(/You wrote last/i)).toBeNull();

    fireEvent.change(screen.getByRole('combobox', { name: 'Status for Alex Morgan' }), {
      target: { value: 'waiting' },
    });
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { status: 'waiting' },
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Heat for Alex Morgan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Choose Hot for Alex Morgan' }));
    await waitFor(() => {
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { heat: 'hot' },
      });
      expect(screen.queryByRole('button', { name: 'Choose Ghost for Alex Morgan' })).toBeNull();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Heat for Alex Morgan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Choose Ghost for Alex Morgan' }));
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { heat: 'ghost' },
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Manage tags for Alex Morgan' }));
    fireEvent.click(screen.getByRole('button', { name: 'Decision maker' }));
    await waitFor(() => {
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { tagIds: [] },
      });
      expect(screen.queryByText('Edit tags')).toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Follow-up' }));
    fireEvent.click(screen.getByRole('button', { name: '+7d' }));
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: {
          nextFollowUpOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        },
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'More actions for Alex Morgan' }));
    fireEvent.click(screen.getByRole('button', { name: /^Archive contact/ }));
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { archivedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/) },
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open LinkedIn chat with Alex Morgan' }));
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'OPEN_LINKEDIN_CONVERSATION',
        contactId: contact.id,
      }),
    );
  });

  it('shows Today plus only the configured follow-up presets', () => {
    render(
      <ContactCard
        contact={contact}
        tags={{}}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        followUpPresets={[2, 9]}
        onDataChange={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Follow-up' }));
    expect(screen.getByRole('button', { name: 'Today' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '+2d' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '+9d' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '+7d' })).toBeNull();
  });

  it('restores an archived lead without changing its pipeline data', async () => {
    vi.mocked(sendCommand).mockResolvedValue(contact);
    render(
      <ContactCard
        contact={{ ...contact, archivedAt: '2026-08-14T10:00:00.000Z' }}
        tags={{ [tag.id]: tag }}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onDataChange={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More actions for Alex Morgan' }));
    fireEvent.click(screen.getByRole('button', { name: /^Restore contact/ }));
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { archivedAt: null },
      }),
    );
  });

  it('removes a contact through the guarded three-dot menu', async () => {
    vi.mocked(sendCommand).mockResolvedValue(undefined);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onDataChange = vi.fn().mockResolvedValue(undefined);
    render(
      <ContactCard
        contact={contact}
        tags={{ [tag.id]: tag }}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onDataChange={onDataChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More actions for Alex Morgan' }));
    fireEvent.click(screen.getByRole('button', { name: /Remove from Nudge/ }));

    await waitFor(() => {
      expect(confirm).toHaveBeenCalled();
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'DELETE_CONTACT',
        contactId: contact.id,
      });
      expect(onDataChange).toHaveBeenCalled();
    });
    confirm.mockRestore();
  });

  it('shows only the selected Heat until its compact menu is opened and can clear it', async () => {
    vi.mocked(sendCommand).mockResolvedValue(contact);
    render(
      <ContactCard
        contact={{ ...contact, heat: 'warm' }}
        tags={{ [tag.id]: tag }}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onDataChange={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const selector = screen.getByRole('button', { name: 'Heat for Alex Morgan' });
    expect(selector.textContent).toContain('Warm');
    expect(screen.queryByRole('button', { name: 'Choose Hot for Alex Morgan' })).toBeNull();
    fireEvent.click(selector);
    expect(screen.getByRole('button', { name: 'Choose Hot for Alex Morgan' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'No heat' }));
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { heat: null },
      }),
    );
  });

  it('sends an explicit empty value when a saved note is cleared', async () => {
    vi.mocked(sendCommand).mockResolvedValue(contact);
    render(
      <ContactCard
        contact={{ ...contact, note: 'Remove me' }}
        tags={{ [tag.id]: tag }}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onDataChange={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Note ✓' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Note for Alex Morgan' }), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { note: '' },
      }),
    );
  });

  it('creates and assigns a tag directly from the contact card', async () => {
    vi.mocked(sendCommand).mockImplementation(async (command) => {
      if (command.type === 'CREATE_TAG') return newTag;
      return contact;
    });
    const onDataChange = vi.fn().mockResolvedValue(undefined);
    render(
      <ContactCard
        contact={{ ...contact, tagIds: [] }}
        tags={{}}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onDataChange={onDataChange}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Manage tags for Alex Morgan' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'New tag for Alex Morgan' }), {
      target: { value: 'Enterprise' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => {
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'CREATE_TAG',
        name: 'Enterprise',
      });
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'PATCH_CONTACT',
        contactId: contact.id,
        patch: { tagIds: [newTag.id] },
      });
      expect(onDataChange).toHaveBeenCalled();
      expect(screen.queryByRole('textbox', { name: 'New tag for Alex Morgan' })).toBeNull();
    });
  });

  it('shows follow-up urgency with muted color bands', () => {
    render(
      <ContactCard
        contact={{ ...contact, nextFollowUpOn: addDays(toLocalDate(), 2) }}
        tags={{ [tag.id]: tag }}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onDataChange={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(
      screen.getByRole('button', { name: 'in 2 days' }).getAttribute('data-follow-up-tone'),
    ).toBe('soon');
  });

  it('never displays LinkedIn presence or device details as professional metadata', () => {
    render(
      <ContactCard
        contact={{
          ...contact,
          name: 'Alex Morgan Status is offline Chrome • 21h ago',
          title: undefined,
          company: 'Mobile',
          tagIds: [],
        }}
        tags={{}}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onDataChange={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.queryByText(/Status is offline/i)).toBeNull();
    expect(screen.queryByText(/21h ago/i)).toBeNull();
    expect(screen.getByText('Alex Morgan')).toBeTruthy();
    expect(screen.queryByText(/^Mobile$/i)).toBeNull();
    expect(screen.queryByText(/LinkedIn contact/i)).toBeNull();
  });
});
