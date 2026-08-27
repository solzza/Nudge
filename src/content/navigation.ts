export function createUrlChangeDetector(getUrl: () => string, onChange: () => void): () => boolean {
  let previousUrl = getUrl();
  return () => {
    const currentUrl = getUrl();
    if (currentUrl === previousUrl) return false;
    previousUrl = currentUrl;
    onChange();
    return true;
  };
}
