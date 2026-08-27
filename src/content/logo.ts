import embeddedLogoUrl from '../../public/icons/icon-32.png?inline';

// Content-script UI uses an embedded data URL so extension reloads cannot leave
// revoked chrome-extension:// image requests behind in LinkedIn tabs.
export const CONTENT_LOGO_URL = embeddedLogoUrl;
