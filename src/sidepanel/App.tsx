import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { VIEW_LABELS } from '../shared/constants';
import { sendCommand } from '../shared/messages';
import { EMPTY_FILTERS } from '../shared/types';
import { contactMatchesSearch, defaultSortDirection, selectContacts } from '../shared/query';
import { cloneContactFilters, defaultTabFilters, tabFilterId } from '../shared/tabFilters';
import {
  buildStatusOptions,
  mergeVisibleStatusOrder,
  orderStatusOptions,
  previewStatusReorder,
} from '../shared/statuses';
import type { ContactFilters, CustomStatus, SortDirection, SortKey, ViewId } from '../shared/types';
import { ContactCard } from './ContactCard';
import { FilterPanel } from './FilterPanel';
import { SettingsPanel } from './SettingsPanel';
import { useNudgeState, useSelectedContact } from './hooks';

export function App() {
  const { state, loading, error, reload } = useNudgeState();
  const { selectedContactId, selectContact } = useSelectedContact();
  const [view, setView] = useState<ViewId>('today');
  const [filters, setFilters] = useState<ContactFilters>(() => cloneContactFilters());
  const [sort, setSort] = useState<SortKey>('most_overdue');
  const [sortDirection, setSortDirection] = useState<SortDirection>('ascending');
  const [showFilters, setShowFilters] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [focusedContactId, setFocusedContactId] = useState<string>();
  const [selectedStatusId, setSelectedStatusId] = useState('new');
  const [showStatusCreator, setShowStatusCreator] = useState(false);
  const [newStatusName, setNewStatusName] = useState('');
  const [statusError, setStatusError] = useState<string>();
  const [searchQuery, setSearchQuery] = useState('');
  const [showTabManager, setShowTabManager] = useState(false);
  const [renamingStatusId, setRenamingStatusId] = useState<string>();
  const [renamingStatusName, setRenamingStatusName] = useState('');
  const [draggedStatusId, setDraggedStatusId] = useState<string>();
  const [dragPreviewOrder, setDragPreviewOrder] = useState<string[]>();
  const statusTabElements = useRef(new Map<string, HTMLDivElement>());
  const previousStatusTabRects = useRef(new Map<string, DOMRect>());
  const dropCommitted = useRef(false);
  const activeDraggedStatusId = useRef<string | undefined>(undefined);
  const lastHoveredStatusId = useRef<string | undefined>(undefined);
  const temporarilyUnfilteredTabId = useRef<string | undefined>(undefined);
  const activeTabId = tabFilterId(view, selectedStatusId);
  const savedFilters = useMemo(
    () => state.tabFilters[activeTabId] ?? defaultTabFilters(view, selectedStatusId),
    [activeTabId, selectedStatusId, state.tabFilters, view],
  );

  const contacts = useMemo(() => Object.values(state.contacts), [state.contacts]);
  const missingCount = useMemo(
    () =>
      selectContacts(
        contacts,
        'missing',
        state.tabFilters[tabFilterId('missing')] ?? EMPTY_FILTERS,
        'follow_up',
      ).length,
    [contacts, state.tabFilters],
  );
  const archivedFilteredCount = useMemo(
    () =>
      selectContacts(
        contacts,
        'archived',
        state.tabFilters[tabFilterId('archived')] ?? EMPTY_FILTERS,
        'follow_up',
      ).length,
    [contacts, state.tabFilters],
  );
  const allCount = useMemo(
    () =>
      selectContacts(
        contacts,
        'all',
        state.tabFilters[tabFilterId('all')] ?? EMPTY_FILTERS,
        'follow_up',
      ).length,
    [contacts, state.tabFilters],
  );
  const tags = useMemo(
    () => Object.values(state.tags).sort((a, b) => a.name.localeCompare(b.name)),
    [state.tags],
  );
  const statusOptions = useMemo(
    () =>
      orderStatusOptions(
        buildStatusOptions(state.customStatuses, contacts, state.statusLabelOverrides),
        state.statusOrder,
      ),
    [contacts, state.customStatuses, state.statusLabelOverrides, state.statusOrder],
  );
  const baseStatusLabels = useMemo(
    () =>
      Object.fromEntries(
        buildStatusOptions(state.customStatuses, contacts).map((status) => [
          status.id,
          status.label,
        ]),
      ) as Record<string, string>,
    [contacts, state.customStatuses],
  );
  const visibleStatusOptions = useMemo(
    () => statusOptions.filter((status) => !state.hiddenStatusIds.includes(status.id)),
    [state.hiddenStatusIds, statusOptions],
  );
  const visible = useMemo(
    () =>
      selectContacts(
        contacts,
        view === 'status' ? 'all' : view,
        filters,
        sort,
        new Date(),
        undefined,
        sortDirection,
      ).filter((contact) => contactMatchesSearch(contact, searchQuery)),
    [contacts, view, filters, sort, sortDirection, searchQuery],
  );
  const todayCount = useMemo(
    () =>
      selectContacts(
        contacts,
        'today',
        state.tabFilters[tabFilterId('today')] ?? EMPTY_FILTERS,
        'most_overdue',
      ).length,
    [contacts, state.tabFilters],
  );
  const statusCounts = useMemo(
    () =>
      Object.fromEntries(
        statusOptions.map((status) => [
          status.id,
          selectContacts(
            contacts,
            'all',
            state.tabFilters[tabFilterId('status', status.id)] ??
              defaultTabFilters('status', status.id),
            'follow_up',
          ).length,
        ]),
      ) as Record<string, number>,
    [contacts, state.tabFilters, statusOptions],
  );
  const viewTitle =
    view === 'status'
      ? (() => {
          const selectedStatus = statusOptions.find((status) => status.id === selectedStatusId);
          return selectedStatus ? `${selectedStatus.emoji} ${selectedStatus.label}` : 'Status';
        })()
      : VIEW_LABELS[view];
  const activeFilterCount = Object.values(filters).filter((values) => values.length > 0).length;

  useEffect(() => {
    if (showFilters) return;
    if (temporarilyUnfilteredTabId.current === activeTabId) return;
    setFilters(cloneContactFilters(savedFilters));
  }, [activeTabId, savedFilters, showFilters]);

  useLayoutEffect(() => {
    const previousRects = previousStatusTabRects.current;
    if (previousRects.size === 0) return;

    for (const [statusId, element] of statusTabElements.current) {
      const previous = previousRects.get(statusId);
      if (!previous) continue;
      const current = element.getBoundingClientRect();
      const deltaX = previous.left - current.left;
      const deltaY = previous.top - current.top;
      if (Math.abs(deltaX) < 1 && Math.abs(deltaY) < 1) continue;
      element.animate(
        [{ transform: `translate(${deltaX}px, ${deltaY}px)` }, { transform: 'translate(0, 0)' }],
        { duration: 190, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      );
    }
    previousRects.clear();
  }, [dragPreviewOrder]);

  useEffect(() => {
    if (!selectedContactId || !state.contacts[selectedContactId]) return;
    setFocusedContactId(selectedContactId);
    const targetView = state.contacts[selectedContactId].archivedAt ? 'archived' : 'all';
    temporarilyUnfilteredTabId.current = tabFilterId(targetView);
    setFilters(cloneContactFilters());
    setView(targetView);
    setSort('follow_up');
    setSortDirection(defaultSortDirection('follow_up'));
    setSearchQuery('');
    void selectContact(undefined);
    window.setTimeout(() => {
      document
        .getElementById(`contact-${selectedContactId}`)
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 80);
    window.setTimeout(() => setFocusedContactId(undefined), 3500);
  }, [selectContact, selectedContactId, state.contacts]);

  function switchView(next: ViewId, statusId?: string) {
    temporarilyUnfilteredTabId.current = undefined;
    const nextStatusId = statusId ?? selectedStatusId;
    setFilters(
      cloneContactFilters(
        state.tabFilters[tabFilterId(next, nextStatusId)] ?? defaultTabFilters(next, nextStatusId),
      ),
    );
    setView(next);
    if (statusId) {
      setSelectedStatusId(statusId);
    }
    const nextSort = next === 'today' ? 'most_overdue' : 'follow_up';
    setSort(nextSort);
    setSortDirection(defaultSortDirection(nextSort));
  }

  function openTabFilters(nextView = view, statusId = selectedStatusId) {
    temporarilyUnfilteredTabId.current = undefined;
    const nextTabId = tabFilterId(nextView, statusId);
    if (nextView === 'status') setSelectedStatusId(statusId);
    setView(nextView);
    setFilters(
      cloneContactFilters(state.tabFilters[nextTabId] ?? defaultTabFilters(nextView, statusId)),
    );
    setShowSettings(false);
    setShowFilters(true);
  }

  function cancelTabFilters() {
    setFilters(cloneContactFilters(savedFilters));
    setShowFilters(false);
  }

  async function saveTabFilters(nextFilters: ContactFilters, closePanel = false) {
    temporarilyUnfilteredTabId.current = undefined;
    setFilters(cloneContactFilters(nextFilters));
    try {
      await sendCommand({ type: 'SET_TAB_FILTERS', tabId: activeTabId, filters: nextFilters });
      setStatusError(undefined);
      if (closePanel) setShowFilters(false);
      await reload();
    } catch (saveError) {
      setStatusError(
        saveError instanceof Error ? saveError.message : 'Could not save tab filters.',
      );
    }
  }

  function toggleQuickTag(tagId: string) {
    const nextFilters = {
      ...filters,
      tagIds: filters.tagIds.includes(tagId)
        ? filters.tagIds.filter((id) => id !== tagId)
        : [...filters.tagIds, tagId],
    };
    void saveTabFilters(nextFilters);
  }

  async function createStatus() {
    if (!newStatusName.trim()) return;
    try {
      const status = await sendCommand<CustomStatus>({
        type: 'CREATE_STATUS',
        name: newStatusName,
      });
      setNewStatusName('');
      setStatusError(undefined);
      setShowStatusCreator(false);
      setSelectedStatusId(status.id);
      setView('status');
      setSort('follow_up');
      setSortDirection(defaultSortDirection('follow_up'));
      await reload();
      setFilters(cloneContactFilters());
      setShowFilters(true);
    } catch (createError) {
      setStatusError(
        createError instanceof Error ? createError.message : 'Could not create status.',
      );
    }
  }

  async function removeStatus(statusId: string, label: string) {
    const contactCount = contacts.filter((contact) => contact.status === statusId).length;
    const contactMessage =
      contactCount === 0
        ? ''
        : ` ${contactCount} ${contactCount === 1 ? 'lead' : 'leads'} will move to New.`;
    if (!window.confirm(`Delete “${label}”?${contactMessage}`)) return;
    try {
      await sendCommand({ type: 'DELETE_STATUS', statusId });
      setStatusError(undefined);
      if (view === 'status' && selectedStatusId === statusId) {
        setSelectedStatusId('new');
        setView('status');
      }
      await reload();
    } catch (deleteError) {
      setStatusError(
        deleteError instanceof Error ? deleteError.message : 'Could not delete status.',
      );
    }
  }

  function beginStatusRename(statusId: string, label: string) {
    setRenamingStatusId(statusId);
    setRenamingStatusName(label);
    setStatusError(undefined);
  }

  async function saveStatusName(statusId: string, name: string) {
    if (!name.trim()) {
      setStatusError('Status name cannot be empty.');
      return;
    }
    try {
      await sendCommand({ type: 'RENAME_STATUS', statusId, name });
      setRenamingStatusId(undefined);
      setRenamingStatusName('');
      setStatusError(undefined);
      await reload();
    } catch (renameError) {
      setStatusError(
        renameError instanceof Error ? renameError.message : 'Could not rename status.',
      );
    }
  }

  async function saveStatusNavigation(statusOrder: string[], hiddenStatusIds: string[]) {
    try {
      await sendCommand({ type: 'SET_STATUS_NAVIGATION', statusOrder, hiddenStatusIds });
      setStatusError(undefined);
      await reload();
    } catch (navigationError) {
      setStatusError(
        navigationError instanceof Error
          ? navigationError.message
          : 'Could not update status tabs.',
      );
    }
  }

  function captureStatusTabPositions() {
    previousStatusTabRects.current = new Map(
      [...statusTabElements.current].map(([statusId, element]) => [
        statusId,
        element.getBoundingClientRect(),
      ]),
    );
  }

  function previewStatusMove(targetId: string) {
    const draggedId = activeDraggedStatusId.current;
    if (!draggedId || draggedId === targetId) return;
    const currentOrder =
      dragPreviewOrder ?? visibleStatusOptions.map((statusOption) => statusOption.id);
    const nextOrder = previewStatusReorder(currentOrder, draggedId, targetId);
    if (nextOrder === currentOrder) return;
    captureStatusTabPositions();
    setDragPreviewOrder(nextOrder);
  }

  async function commitStatusMove() {
    const visibleOrder =
      dragPreviewOrder ?? visibleStatusOptions.map((statusOption) => statusOption.id);
    const nextOrder = mergeVisibleStatusOrder(
      statusOptions.map((statusOption) => statusOption.id),
      visibleOrder,
    );
    await saveStatusNavigation(nextOrder, state.hiddenStatusIds);
    captureStatusTabPositions();
    setDragPreviewOrder(undefined);
  }

  function setStatusHidden(statusId: string, hidden: boolean) {
    const hiddenStatusIds = hidden
      ? [...new Set([...state.hiddenStatusIds, statusId])]
      : state.hiddenStatusIds.filter((id) => id !== statusId);
    if (hidden && view === 'status' && selectedStatusId === statusId) setView('all');
    void saveStatusNavigation(
      statusOptions.map((status) => status.id),
      hiddenStatusIds,
    );
  }

  return (
    <main className="min-h-screen w-full min-w-0 overflow-x-hidden">
      <header className="nudge-brand-header sticky top-0 z-20 px-4 pb-3 pt-4 text-white shadow-lg">
        <div className="flex items-start justify-between">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              className="h-10 w-10 rounded-xl shadow-[0_6px_18px_rgba(0,0,0,0.25)]"
              src="icons/nudge-logo.png"
              alt=""
            />
            <div className="min-w-0">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.2em] text-[#a7b5ca]">
                Your follow-up desk
              </p>
              <h1 className="text-2xl font-black tracking-[-0.04em]">
                Nudge<span className="text-[#ffd21c]">.</span>
              </h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              className="nudge-focus grid h-9 w-9 place-items-center rounded-xl border border-white/20 bg-white/10 text-[#d4ddea] hover:bg-white/15 hover:text-white"
              type="button"
              title="Settings"
              aria-label="Open settings"
              onClick={() => {
                setShowFilters(false);
                setShowSettings(true);
              }}
            >
              <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 20 20">
                <path
                  d="M8.7 2.3h2.6l.5 2a6 6 0 0 1 1.2.7l2-.6 1.3 2.2-1.5 1.4a6 6 0 0 1 0 1.4l1.5 1.4-1.3 2.2-2-.6a6 6 0 0 1-1.2.7l-.5 2H8.7l-.5-2a6 6 0 0 1-1.2-.7l-2 .6-1.3-2.2 1.5-1.4a6 6 0 0 1 0-1.4L3.7 6.6 5 4.4 7 5a6 6 0 0 1 1.2-.7l.5-2Z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
                <circle
                  cx="10"
                  cy="8.7"
                  r="2.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
              </svg>
            </button>
            <button
              className="nudge-focus relative rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-sm font-bold hover:bg-white/15"
              type="button"
              onClick={() => {
                openTabFilters();
              }}
            >
              Edit filters
              {activeFilterCount > 0 && (
                <span className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-[#ff6a16] px-1 text-[10px] text-white">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>
        <div className="mt-4 rounded-xl bg-white/8 p-1">
          <nav
            className="scrollbar-none flex gap-1 overflow-x-auto"
            aria-label="Nudge views and statuses"
          >
            <button
              className={`nudge-focus min-w-[72px] shrink-0 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${view === 'today' ? 'bg-[#ffd21c] text-[#07152d] shadow-sm' : 'text-[#c6d1e1] hover:bg-white/10'}`}
              style={{ order: 0 }}
              type="button"
              onClick={() => switchView('today')}
            >
              <span className="block">Today</span>
              <span className="text-[9px] opacity-65">{todayCount}</span>
            </button>
            {visibleStatusOptions.map((status, statusIndex) => {
              const active = view === 'status' && selectedStatusId === status.id;
              const previewIndex = dragPreviewOrder?.indexOf(status.id) ?? statusIndex;
              return (
                <div
                  className={`relative flex shrink-0 cursor-grab items-stretch rounded-lg text-[11px] font-bold active:cursor-grabbing ${active ? 'bg-[#ffd21c] text-[#07152d] shadow-sm' : 'text-[#c6d1e1] hover:bg-white/10'}`}
                  key={status.id}
                  draggable
                  title="Drag to reorder"
                  ref={(element) => {
                    if (element) statusTabElements.current.set(status.id, element);
                    else statusTabElements.current.delete(status.id);
                  }}
                  style={{ order: 10 + previewIndex }}
                  onDragStart={(event) => {
                    dropCommitted.current = false;
                    activeDraggedStatusId.current = status.id;
                    lastHoveredStatusId.current = status.id;
                    setDraggedStatusId(status.id);
                    setDragPreviewOrder(
                      visibleStatusOptions.map((statusOption) => statusOption.id),
                    );
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', status.id);
                  }}
                  onDragEnter={() => {
                    if (lastHoveredStatusId.current === status.id) return;
                    lastHoveredStatusId.current = status.id;
                    previewStatusMove(status.id);
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    dropCommitted.current = true;
                    activeDraggedStatusId.current = undefined;
                    setDraggedStatusId(undefined);
                    void commitStatusMove();
                  }}
                  onDragEnd={() => {
                    activeDraggedStatusId.current = undefined;
                    lastHoveredStatusId.current = undefined;
                    setDraggedStatusId(undefined);
                    if (!dropCommitted.current) {
                      captureStatusTabPositions();
                      setDragPreviewOrder(undefined);
                    }
                    dropCommitted.current = false;
                  }}
                >
                  <button
                    className={`nudge-focus rounded-lg px-2.5 py-1.5 transition-[opacity,transform,box-shadow] duration-150 ${draggedStatusId === status.id ? 'scale-95 opacity-20 shadow-[inset_0_0_0_1px_rgba(255,210,28,0.8)]' : ''}`}
                    type="button"
                    onClick={() => switchView('status', status.id)}
                  >
                    <span className="block whitespace-nowrap">
                      {status.emoji} {status.label}
                    </span>
                    <span className="text-[9px] opacity-65">{statusCounts[status.id] ?? 0}</span>
                  </button>
                </div>
              );
            })}
            <button
              className="nudge-focus grid min-w-8 shrink-0 place-items-center rounded-lg px-2 text-base font-black text-[#ffd21c] hover:bg-white/10"
              style={{ order: 1000 }}
              type="button"
              title="Create tab"
              aria-label="Create tab"
              onClick={() => {
                setShowTabManager(false);
                setShowStatusCreator((current) => !current);
              }}
            >
              +
            </button>
            <button
              className={`nudge-focus grid min-w-8 shrink-0 place-items-center rounded-lg px-2 text-base font-black ${showTabManager ? 'bg-white/10 text-[#ffd21c]' : 'text-[#c6d1e1] hover:bg-white/10'}`}
              style={{ order: 1001 }}
              type="button"
              title="Manage tabs"
              aria-label="Manage status tabs"
              aria-expanded={showTabManager}
              onClick={() => {
                setShowStatusCreator(false);
                setShowTabManager((current) => !current);
              }}
            >
              ⋯
            </button>
            <span
              className="mx-1 my-1.5 w-px shrink-0 self-stretch bg-white/20"
              style={{ order: 1002 }}
              aria-hidden="true"
            />
            <button
              className={`nudge-focus min-w-[72px] shrink-0 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${view === 'all' ? 'bg-[#ffd21c] text-[#07152d] shadow-sm' : 'text-[#c6d1e1] hover:bg-white/10'}`}
              style={{ order: 1003 }}
              type="button"
              onClick={() => switchView('all')}
            >
              <span className="block">All</span>
              <span className="text-[9px] opacity-65">{allCount}</span>
            </button>
            <button
              className={`nudge-focus min-w-[72px] shrink-0 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${view === 'missing' ? 'bg-[#ffd21c] text-[#07152d] shadow-sm' : 'text-[#c6d1e1] hover:bg-white/10'}`}
              style={{ order: 1004 }}
              type="button"
              onClick={() => switchView('missing')}
            >
              <span className="block">Missing</span>
              <span className="text-[9px] opacity-65">{missingCount}</span>
            </button>
            <button
              className={`nudge-focus min-w-[72px] shrink-0 rounded-lg px-2 py-1.5 text-[11px] font-bold transition ${view === 'archived' ? 'bg-[#ffd21c] text-[#07152d] shadow-sm' : 'text-[#c6d1e1] hover:bg-white/10'}`}
              style={{ order: 1005 }}
              type="button"
              onClick={() => switchView('archived')}
            >
              <span className="block">Archived</span>
              <span className="text-[9px] opacity-65">{archivedFilteredCount}</span>
            </button>
          </nav>
          {showStatusCreator && (
            <div className="mt-1.5 flex gap-1.5 border-t border-white/10 px-1 pt-1.5">
              <input
                className="min-w-0 flex-1 rounded-lg border border-white/20 bg-white px-2 py-1.5 text-xs text-[#07152d]"
                placeholder="New tab"
                value={newStatusName}
                autoFocus
                onChange={(event) => setNewStatusName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void createStatus();
                  if (event.key === 'Escape') setShowStatusCreator(false);
                }}
              />
              <button
                className="rounded-lg bg-[#ffd21c] px-3 text-xs font-black text-[#07152d] disabled:opacity-40"
                type="button"
                disabled={!newStatusName.trim()}
                onClick={() => void createStatus()}
              >
                Next
              </button>
            </div>
          )}
          {showTabManager && (
            <div className="mt-1.5 border-t border-white/10 px-1 pb-1 pt-2">
              <div className="mb-1.5 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-white">
                    Manage tabs
                  </p>
                  <p className="text-[9px] text-[#a7b5ca]">Drag visible tabs to reorder.</p>
                </div>
                <button
                  className="rounded-md bg-white/10 px-2 py-1 text-[9px] font-bold text-white"
                  type="button"
                  onClick={() => setShowTabManager(false)}
                >
                  Done
                </button>
              </div>
              <div className="scrollbar-none mb-1.5 flex gap-1 overflow-x-auto">
                {(
                  [
                    ['today', 'Today'],
                    ['all', 'All'],
                    ['missing', 'Missing'],
                    ['archived', 'Archived'],
                  ] as Array<[Exclude<ViewId, 'status'>, string]>
                ).map(([fixedView, label]) => (
                  <button
                    className="shrink-0 rounded-md bg-white/10 px-2 py-1 text-[9px] font-bold text-[#d4ddea] hover:bg-white/15"
                    type="button"
                    key={fixedView}
                    onClick={() => {
                      setShowTabManager(false);
                      openTabFilters(fixedView);
                    }}
                  >
                    {label} filters
                  </button>
                ))}
              </div>
              <div className="scrollbar-subtle grid max-h-44 gap-1 overflow-y-auto pr-1">
                {statusOptions.map((status) => {
                  const hidden = state.hiddenStatusIds.includes(status.id);
                  const renaming = renamingStatusId === status.id;
                  if (renaming) {
                    return (
                      <div
                        className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-1 rounded-md bg-white/10 p-1.5"
                        key={status.id}
                      >
                        <input
                          className="min-w-0 rounded-md border border-white/20 bg-white px-2 py-1 text-[10px] font-bold text-[#07152d]"
                          aria-label={`Rename ${status.label}`}
                          maxLength={32}
                          value={renamingStatusName}
                          autoFocus
                          onChange={(event) => setRenamingStatusName(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              void saveStatusName(status.id, renamingStatusName);
                            }
                            if (event.key === 'Escape') setRenamingStatusId(undefined);
                          }}
                        />
                        <button
                          className="rounded-md bg-[#ffd21c] px-2 py-1 text-[9px] font-black text-[#07152d] disabled:opacity-40"
                          type="button"
                          disabled={!renamingStatusName.trim()}
                          onClick={() => void saveStatusName(status.id, renamingStatusName)}
                        >
                          Save
                        </button>
                        <div className="col-span-2 flex justify-end gap-1">
                          {state.statusLabelOverrides[status.id] && (
                            <button
                              className="rounded-md bg-white/10 px-2 py-1 text-[9px] font-bold text-[#d4ddea] hover:bg-white/15"
                              type="button"
                              onClick={() =>
                                void saveStatusName(
                                  status.id,
                                  baseStatusLabels[status.id] ?? status.label,
                                )
                              }
                            >
                              Reset name
                            </button>
                          )}
                          <button
                            className="rounded-md bg-white/10 px-2 py-1 text-[9px] font-bold text-[#d4ddea] hover:bg-white/15"
                            type="button"
                            onClick={() => setRenamingStatusId(undefined)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div
                      className="flex min-w-0 items-center gap-1 rounded-md bg-white/10 px-2 py-1.5"
                      key={status.id}
                    >
                      <span className="min-w-0 flex-1 truncate text-[10px] font-bold text-white">
                        {status.emoji} {status.label}
                      </span>
                      <button
                        className="rounded-md bg-white/10 px-2 py-1 text-[9px] font-bold text-[#d4ddea] hover:bg-white/15"
                        type="button"
                        onClick={() => {
                          setShowTabManager(false);
                          openTabFilters('status', status.id);
                        }}
                      >
                        Filters
                      </button>
                      <button
                        className="rounded-md bg-white/10 px-2 py-1 text-[9px] font-bold text-[#d4ddea] hover:bg-white/15"
                        type="button"
                        onClick={() => beginStatusRename(status.id, status.label)}
                      >
                        Rename
                      </button>
                      <button
                        className="rounded-md bg-white/10 px-2 py-1 text-[9px] font-bold text-[#d4ddea] hover:bg-white/15"
                        type="button"
                        onClick={() => setStatusHidden(status.id, !hidden)}
                      >
                        {hidden ? 'Show' : 'Hide'}
                      </button>
                      {status.custom && (
                        <button
                          className="rounded-md bg-[#7a2f27] px-2 py-1 text-[9px] font-bold text-[#ffd8d1] hover:bg-[#923a30]"
                          type="button"
                          onClick={() => void removeStatus(status.id, status.label)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {statusError && (
            <p className="px-2 pb-1 pt-1.5 text-[10px] text-[#ffd6c7]">{statusError}</p>
          )}
        </div>
      </header>

      <section className="w-full min-w-0 overflow-x-hidden px-4 pb-8 pt-4">
        {error && (
          <div className="mb-4 rounded-xl bg-[#fff0e5] p-3 text-sm text-[#a43a19]">
            {error}
            <button
              className="ml-2 font-black underline"
              type="button"
              onClick={() => void reload()}
            >
              Retry
            </button>
          </div>
        )}
        <div className="mb-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-[#637087]">
                {visible.length} {visible.length === 1 ? 'contact' : 'contacts'}
              </p>
              <h2 className="text-2xl font-black tracking-tight">{viewTitle}</h2>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <select
                className="min-w-0 max-w-36 rounded-lg border border-[#d8e0ec] bg-white px-2 py-2 text-xs font-bold text-[#0a1830]"
                value={sort}
                aria-label="Sort contacts"
                onChange={(event) => {
                  const nextSort = event.target.value as SortKey;
                  setSort(nextSort);
                  setSortDirection(defaultSortDirection(nextSort));
                }}
              >
                <option value="follow_up">Follow-up date</option>
                <option value="most_overdue">Most overdue</option>
                <option value="oldest_contact">Oldest contact</option>
                <option value="latest_activity">Latest activity</option>
                <option value="heat">Heat</option>
                <option value="name">Name</option>
              </select>
              <button
                className="nudge-focus grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#d8e0ec] bg-white text-lg font-black leading-none text-[#17365f]"
                type="button"
                title={sortDirection === 'ascending' ? 'Ascending order' : 'Descending order'}
                aria-label={
                  sortDirection === 'ascending'
                    ? 'Sort ascending; click for descending'
                    : 'Sort descending; click for ascending'
                }
                data-sort-direction={sortDirection}
                onClick={() =>
                  setSortDirection((current) =>
                    current === 'ascending' ? 'descending' : 'ascending',
                  )
                }
              >
                <span aria-hidden="true">{sortDirection === 'ascending' ? '↑' : '↓'}</span>
              </button>
            </div>
          </div>
          <div className="relative mt-3">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#637087]"
              viewBox="0 0 16 16"
            >
              <circle
                cx="6.75"
                cy="6.75"
                r="4.25"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="m10 10 3.5 3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <input
              className="nudge-focus w-full rounded-lg border border-[#d8e0ec] bg-white py-2 pl-8 pr-8 text-xs text-[#0a1830] placeholder:text-[#8490a2]"
              type="search"
              aria-label="Search people"
              placeholder="Search people…"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            {searchQuery && (
              <button
                className="nudge-focus absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full text-sm text-[#637087] hover:bg-[#eef2f8]"
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
              >
                ×
              </button>
            )}
          </div>
          {tags.length > 0 && (
            <div className="mt-2 flex min-w-0 items-center gap-1.5">
              <span className="shrink-0 text-[10px] font-black uppercase tracking-wider text-[#637087]">
                Tags
              </span>
              <div className="scrollbar-none flex min-w-0 gap-1 overflow-x-auto">
                <button
                  className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${filters.tagIds.length === 0 ? 'border-[#f59a0a] bg-[#fff2c2] text-[#7a4b00]' : 'border-[#d8e0ec] bg-white text-[#52627a]'}`}
                  type="button"
                  onClick={() => void saveTabFilters({ ...filters, tagIds: [] })}
                >
                  All
                </button>
                {tags.map((tag) => (
                  <button
                    className={`shrink-0 rounded-full border px-2 py-1 text-[10px] font-bold ${filters.tagIds.includes(tag.id) ? 'border-[#f59a0a] bg-[#fff2c2] text-[#7a4b00]' : 'border-[#d8e0ec] bg-white text-[#52627a]'}`}
                    key={tag.id}
                    type="button"
                    onClick={() => toggleQuickTag(tag.id)}
                  >
                    {tag.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <EmptyState title="Loading Nudge…" body="Reading your local follow-up list." />
        ) : visible.length === 0 ? (
          <EmptyState
            title={
              contacts.length === 0
                ? 'No contacts yet'
                : searchQuery.trim()
                  ? 'No people found'
                  : 'Nothing matches'
            }
            body={
              contacts.length === 0
                ? 'Open a LinkedIn conversation and click the Nudge button beside the emoji control.'
                : searchQuery.trim()
                  ? 'Try another name, title, or company.'
                  : 'Try another view or filter combination.'
            }
          />
        ) : (
          <div className="grid w-full min-w-0 grid-cols-[minmax(0,1fr)] gap-2 overflow-hidden">
            {visible.map((contact) => (
              <ContactCard
                contact={contact}
                statusOptions={statusOptions}
                followUpPresets={state.followUpPresets}
                tags={state.tags}
                key={contact.id}
                highlighted={focusedContactId === contact.id}
                onDataChange={reload}
              />
            ))}
          </div>
        )}
      </section>

      {showFilters && (
        <FilterPanel
          filters={filters}
          tabName={viewTitle}
          fixedFilterSummary={
            view === 'today'
              ? 'Follow-up is due today or overdue.'
              : view === 'status'
                ? 'No fixed rule. This tab is fully controlled by the saved filters below.'
                : view === 'missing'
                  ? 'A tag or follow-up date is missing.'
                  : view === 'archived'
                    ? 'Contact is archived.'
                    : 'Contact is not archived.'
          }
          showStatusFilters
          statusOptions={statusOptions}
          tags={tags}
          onChange={setFilters}
          onDataChange={reload}
          onReset={() => setFilters(cloneContactFilters())}
          onCancel={cancelTabFilters}
          onSave={() => saveTabFilters(filters, true)}
        />
      )}
      {showSettings && (
        <SettingsPanel state={state} onDataChange={reload} onClose={() => setShowSettings(false)} />
      )}
    </main>
  );
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-10 rounded-3xl border border-dashed border-[#bac6d8] bg-white/55 px-6 py-10 text-center">
      <img
        className="mx-auto mb-4 h-12 w-12 rounded-2xl shadow-md"
        src="icons/nudge-logo.png"
        alt=""
      />
      <h3 className="text-lg font-black">{title}</h3>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-6 text-[#637087]">{body}</p>
    </div>
  );
}
