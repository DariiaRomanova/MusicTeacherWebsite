export const siteUrl = import.meta.env.SITE_URL?.replace(/\/$/, '') || '';
export const indexingEnabled = import.meta.env.ENABLE_INDEXING === 'true';
if (siteUrl) {
  const parsed = new URL(siteUrl);
  if (
    parsed.protocol !== 'https:' ||
    parsed.origin !== siteUrl ||
    parsed.username ||
    parsed.password ||
    !/^[a-z0-9.-]+$/i.test(parsed.hostname) ||
    /localhost|example\./.test(parsed.hostname)
  ) {
    throw new Error('SITE_URL must be a real HTTPS origin without a path.');
  }
}
if (indexingEnabled && (!siteUrl || import.meta.env.RELEASE_APPROVED !== 'true')) {
  throw new Error('Indexing requires SITE_URL and explicit RELEASE_APPROVED=true.');
}
