import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { DEFAULT_STATUS_OPTIONS } from '../src/shared/statuses';
import { EMPTY_FILTERS } from '../src/shared/types';
import { FilterPanel } from '../src/sidepanel/FilterPanel';

describe('Saved tab filters', () => {
  it('edits additional filters and exposes explicit save and cancel actions', () => {
    const onChange = vi.fn();
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onCancel = vi.fn();

    render(
      <FilterPanel
        filters={EMPTY_FILTERS}
        tabName="Today"
        fixedFilterSummary="Follow-up is due today or overdue."
        showStatusFilters
        tags={[
          {
            id: 'priority',
            name: 'Priority',
            normalizedName: 'priority',
            createdAt: '2026-08-17T10:00:00.000Z',
          },
        ]}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onChange={onChange}
        onDataChange={vi.fn().mockResolvedValue(undefined)}
        onReset={vi.fn()}
        onCancel={onCancel}
        onSave={onSave}
      />,
    );

    expect(screen.getByText('Saved tab view')).toBeTruthy();
    expect(screen.getByText('Follow-up is due today or overdue.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Overdue'));
    expect(onChange).toHaveBeenCalledWith({ ...EMPTY_FILTERS, followUp: ['overdue'] });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalled();
  });

  it('lets a custom tab choose statuses like every other saved filter', () => {
    render(
      <FilterPanel
        filters={EMPTY_FILTERS}
        tabName="⏳ Waiting"
        fixedFilterSummary="No fixed rule."
        showStatusFilters
        tags={[]}
        statusOptions={DEFAULT_STATUS_OPTIONS}
        onChange={vi.fn()}
        onDataChange={vi.fn().mockResolvedValue(undefined)}
        onReset={vi.fn()}
        onCancel={vi.fn()}
        onSave={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.getByText('No fixed rule.')).toBeTruthy();
    expect(screen.getByText('Status')).toBeTruthy();
    expect(screen.getAllByText('⏳ Waiting')).toHaveLength(2);
  });
});
