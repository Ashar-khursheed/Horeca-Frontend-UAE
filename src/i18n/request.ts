import { getRequestConfig } from 'next-intl/server';
import enMessages from '../../messages/en.json';

/**
 * Static locale config — avoids calling cookies() inside getRequestConfig,
 * which previously forced every public route in the app into dynamic SSR
 * (Cache-Control: private, no-store) and bypassed CloudFront caching.
 */
export default getRequestConfig(async () => {
  return {
    locale: 'en',
    messages: enMessages,
  };
});