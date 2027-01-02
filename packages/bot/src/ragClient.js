import config from './config.js';
import { createLogger } from './utils/logger.js';

const log = createLogger('rag-client');

function normalizeRagLanguageCode(langCode) {
  const code = (langCode ?? 'en').trim().toLowerCase();
  // Bot uses 'om' for Afaan Oromo; RAG language-names maps 'or' -> 'Afaan Oromo'.
  if (code === 'om') return 'or';
  // The API language table may use ISO-639-2 or a display-name code for Somali.
  if (code === 'som' || code === 'somali') return 'so';
  return code;
}

export function isRagConfigured() {
  return Boolean(config.ragApiUrl);
}

/**
 * Send a question to the internal RAG microservice (`POST /rag/ask`).
 */
export async function askRag({
  subjectId,
  query,
  languageCode,
  domain = 'clinical',
  religionType,
  priorTurns = [],
}) {
  if (!config.ragApiUrl) {
    throw new Error('RAG_API_URL is not configured');
  }

  const url = `${config.ragApiUrl}/rag/ask`;
  const body = {
    query,
    languageCode: normalizeRagLanguageCode(languageCode),
    domain,
    ...(religionType ? { religionType } : {}),
    priorTurns,
  };

  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-rag-subject-id': String(subjectId),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.ragTimeoutMs),
    });
  } catch (err) {
    log.warn({ err }, 'RAG service request failed');
    throw err;
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const err = new Error(payload?.message || `RAG request failed (${response.status})`);
    err.status = response.status;
    err.payload = payload;
    throw err;
  }

  return payload;
}

export default {
  isRagConfigured,
  askRag,
};
