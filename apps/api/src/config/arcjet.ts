// Configures Arcjet security rules (shield, bot detection, and rate limiting).
import arcjet, { detectBot, shield, slidingWindow } from '@arcjet/node';
import { env } from './env.js';

const arcjetMode = env.NODE_ENV === 'production' ? 'LIVE' : 'DRY_RUN';

// Arcjet client is created only when ARCJET_KEY is configured so dev boots cleanly without a key.
export const aj = env.ARCJET_KEY
  ? arcjet({
      key: env.ARCJET_KEY,
      characteristics: ['ip.src'],
      rules: [
        shield({ mode: arcjetMode }),
        detectBot({
          mode: arcjetMode,
          allow: ['CATEGORY:SEARCH_ENGINE', 'CATEGORY:MONITOR'],
        }),
        slidingWindow({
          mode: arcjetMode,
          interval: '1m',
          max: 60,
        }),
      ],
    })
  : null;

// Stricter rate limit for public auth & registration endpoints.
export const ajAuth = env.ARCJET_KEY
  ? arcjet({
      key: env.ARCJET_KEY,
      characteristics: ['ip.src'],
      rules: [
        shield({ mode: arcjetMode }),
        detectBot({
          mode: arcjetMode,
          allow: [],
        }),
        slidingWindow({
          mode: arcjetMode,
          interval: '1m',
          max: 10,
        }),
      ],
    })
  : null;
