const POSITIONED_ATTRIBUTE = 'data-nudge-chat-positioned';
const PREVIOUS_POSITION_ATTRIBUTE = 'data-nudge-chat-previous-position';

function emojiInsertionAnchor(emojiButton: HTMLElement): HTMLElement {
  const emojiControl = emojiButton.closest('.msg-form__emoji-toggle') ?? emojiButton;
  return (
    emojiControl.closest<HTMLElement>('li') ??
    emojiControl.parentElement ??
    emojiButton.parentElement ??
    document.body
  );
}

function prepareAnchor(anchor: HTMLElement): void {
  const view = anchor.ownerDocument.defaultView;
  if (!view || view.getComputedStyle(anchor).position !== 'static') return;
  anchor.setAttribute(PREVIOUS_POSITION_ATTRIBUTE, anchor.style.position);
  anchor.setAttribute(POSITIONED_ATTRIBUTE, 'true');
  anchor.style.position = 'relative';
}

function restoreAnchor(anchor: HTMLElement | null): void {
  if (anchor?.getAttribute(POSITIONED_ATTRIBUTE) !== 'true') return;
  const previousPosition = anchor.getAttribute(PREVIOUS_POSITION_ATTRIBUTE) ?? '';
  if (previousPosition) anchor.style.position = previousPosition;
  else anchor.style.removeProperty('position');
  anchor.removeAttribute(POSITIONED_ATTRIBUTE);
  anchor.removeAttribute(PREVIOUS_POSITION_ATTRIBUTE);
}

export function detachNudgePlacement(element: HTMLElement): void {
  restoreAnchor(element.parentElement);
  element.remove();
}

export function placeNudgeNextToEmoji(element: HTMLElement, emojiButton: HTMLElement): void {
  const anchor = emojiInsertionAnchor(emojiButton);
  if (!anchor) return;

  // The control is absolutely anchored to LinkedIn's composer action instead of
  // floating against the viewport. It moves and disappears with the composer,
  // while absolute positioning keeps it out of the toolbar's flex layout.
  if (element.parentElement !== anchor) {
    restoreAnchor(element.parentElement);
    prepareAnchor(anchor);
    anchor.append(element);
  }
  element.style.position = 'absolute';
  const anchorRect = anchor.getBoundingClientRect();
  const emojiRect = emojiButton.getBoundingClientRect();
  const left = emojiRect.right - anchorRect.left + 8;
  const top = emojiRect.top - anchorRect.top + Math.max(emojiRect.height, 32) / 2;

  element.style.left = `${Math.round(left)}px`;
  element.style.top = `${Math.round(top)}px`;
  element.style.zIndex = '2147483646';
}
