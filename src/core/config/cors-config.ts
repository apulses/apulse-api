const PRODUCTION_FRONTEND_ORIGIN = 'https://apulse-web.vercel.app';

export function getCorsOrigins(): string[] {
  const configuredOrigins = process.env.CORS_ORIGINS?.trim();
  const origins = configuredOrigins
    ? configuredOrigins.split(',').map((origin) => origin.trim())
    : process.env.NODE_ENV === 'production'
      ? [PRODUCTION_FRONTEND_ORIGIN]
      : ['http://localhost:3000', PRODUCTION_FRONTEND_ORIGIN];

  for (const origin of origins) {
    if (!origin || origin === '*') {
      throw new Error('CORS_ORIGINS must contain explicit HTTP(S) origins');
    }

    let parsedOrigin: URL;
    try {
      parsedOrigin = new URL(origin);
    } catch {
      throw new Error(`Invalid CORS origin: ${origin}`);
    }

    if (
      !['http:', 'https:'].includes(parsedOrigin.protocol) ||
      parsedOrigin.origin !== origin
    ) {
      throw new Error(
        `CORS_ORIGINS must contain exact HTTP(S) origins: ${origin}`,
      );
    }
  }

  return [...new Set(origins)];
}

export function getCorsConfig() {
  return {
    origin: getCorsOrigins(),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  };
}
