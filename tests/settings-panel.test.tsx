import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { createEmptyState } from '../src/background/repository';
import { sendCommand } from '../src/shared/messages';
import { SettingsPanel } from '../src/sidepanel/SettingsPanel';

vi.mock('../src/shared/messages', () => ({ sendCommand: vi.fn() }));

describe('Settings panel', () => {
  it('shows storage pressure and safely resets workspace preferences', async () => {
    vi.mocked(sendCommand).mockImplementation(async (command) => {
      if (command.type === 'GET_STORAGE_USAGE') {
        return { bytesInUse: 7.5 * 1024 * 1024, quotaBytes: 10 * 1024 * 1024 };
      }
      return undefined;
    });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onDataChange = vi.fn().mockResolvedValue(undefined);

    render(
      <SettingsPanel state={createEmptyState()} onDataChange={onDataChange} onClose={vi.fn()} />,
    );

    expect(await screen.findByText('7.50 MB')).toBeTruthy();
    expect(screen.getByText(/Storage is above 70%/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    await waitFor(() => {
      expect(confirm).toHaveBeenCalled();
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'RESET_STATUS_PREFERENCES',
      });
      expect(onDataChange).toHaveBeenCalled();
    });
    confirm.mockRestore();
  });

  it('requires the exact DELETE phrase before clearing local data', async () => {
    vi.mocked(sendCommand).mockImplementation(async (command) => {
      if (command.type === 'GET_STORAGE_USAGE') {
        return { bytesInUse: 100, quotaBytes: 10 * 1024 * 1024 };
      }
      return undefined;
    });
    const prompt = vi
      .spyOn(window, 'prompt')
      .mockReturnValueOnce('delete')
      .mockReturnValue('DELETE');
    const onDataChange = vi.fn().mockResolvedValue(undefined);
    render(
      <SettingsPanel state={createEmptyState()} onDataChange={onDataChange} onClose={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete all' }));
    expect(vi.mocked(sendCommand)).not.toHaveBeenCalledWith({ type: 'CLEAR_ALL_DATA' });
    fireEvent.click(screen.getByRole('button', { name: 'Delete all' }));

    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({ type: 'CLEAR_ALL_DATA' }),
    );
    prompt.mockRestore();
  });

  it('keeps Today fixed and lets the user add or remove day presets', async () => {
    vi.mocked(sendCommand).mockImplementation(async (command) => {
      if (command.type === 'GET_STORAGE_USAGE') {
        return { bytesInUse: 100, quotaBytes: 10 * 1024 * 1024 };
      }
      return undefined;
    });
    const onDataChange = vi.fn().mockResolvedValue(undefined);
    render(
      <SettingsPanel state={createEmptyState()} onDataChange={onDataChange} onClose={vi.fn()} />,
    );

    expect(screen.getByText('Today · fixed')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Remove Today/i })).toBeNull();

    fireEvent.change(screen.getByRole('spinbutton', { name: 'Follow-up preset days' }), {
      target: { value: '21' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'SET_FOLLOW_UP_PRESETS',
        days: [3, 7, 14, 30, 21],
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remove +7 day follow-up preset' }));
    await waitFor(() =>
      expect(vi.mocked(sendCommand)).toHaveBeenCalledWith({
        type: 'SET_FOLLOW_UP_PRESETS',
        days: [3, 14, 30],
      }),
    );
  });
});
