import { resolveLinkedInPageUrl } from '../src/content/pageUrl';

describe('LinkedIn frame URL resolution', () => {
  it('uses the top Messaging route for LinkedIn preload frames', () => {
    expect(
      resolveLinkedInPageUrl(
        'https://www.linkedin.com/preload/',
        'https://www.linkedin.com/messaging/thread/2-fixture/',
      ),
    ).toBe('https://www.linkedin.com/messaging/thread/2-fixture/');
  });

  it('does not borrow an unrelated top-level route', () => {
    expect(
      resolveLinkedInPageUrl('https://www.linkedin.com/preload/', 'https://www.linkedin.com/feed/'),
    ).toBe('https://www.linkedin.com/preload/');
  });
});
