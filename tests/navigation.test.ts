import { createUrlChangeDetector } from '../src/content/navigation';

describe('LinkedIn SPA navigation watcher', () => {
  it('reacts once when LinkedIn changes routes without a page reload', () => {
    let url = 'https://www.linkedin.com/feed/';
    const onChange = vi.fn();
    const detect = createUrlChangeDetector(() => url, onChange);

    expect(detect()).toBe(false);
    url = 'https://www.linkedin.com/messaging/';
    expect(detect()).toBe(true);
    expect(detect()).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
