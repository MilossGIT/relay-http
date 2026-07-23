const ALLOWED_METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

const BODYLESS_METHODS = new Set(['GET', 'HEAD']);

export function normalizeMethod(method) {
  const normalized = method.toUpperCase();
  if (!ALLOWED_METHODS.has(normalized)) {
    throw new Error(
      `Invalid method "${method}". Allowed: ${[...ALLOWED_METHODS].join(', ')}`,
    );
  }
  return normalized;
}

export function parseHeaders(headerStrings = []) {
  const headers = {};

  for (const header of headerStrings) {
    const separatorIndex = header.indexOf(':');
    if (separatorIndex === -1) {
      throw new Error(
        `Invalid header "${header}". Expected format: "Key: Value"`,
      );
    }

    const key = header.slice(0, separatorIndex).trim();
    const value = header.slice(separatorIndex + 1).trim();

    if (!key) {
      throw new Error(`Invalid header "${header}". Header name is required.`);
    }

    headers[key] = value;
  }

  return headers;
}

export function mergeQuery(urlString, queryString) {
  const url = new URL(urlString);

  if (queryString) {
    const extraParams = new URLSearchParams(queryString);
    for (const [key, value] of extraParams.entries()) {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
}

export function buildRequestOptions({
  method,
  url,
  headers = {},
  query,
  data,
  json = false,
  timeout = 30000,
}) {
  const normalizedMethod = normalizeMethod(method);
  const finalUrl = mergeQuery(url, query);
  const finalHeaders = { ...headers };

  let body;
  if (data !== undefined) {
    if (BODYLESS_METHODS.has(normalizedMethod)) {
      console.warn(
        `Warning: --data ignored for ${normalizedMethod} requests.`,
      );
    } else {
      body = data;
      if (
        json &&
        !Object.keys(finalHeaders).some(
          (key) => key.toLowerCase() === 'content-type',
        )
      ) {
        finalHeaders['Content-Type'] = 'application/json';
      }
    }
  }

  return {
    method: normalizedMethod,
    url: finalUrl,
    headers: finalHeaders,
    body,
    timeout,
  };
}

export async function sendRequest(options) {
  const start = performance.now();

  try {
    const response = await fetch(options.url, {
      method: options.method,
      headers: options.headers,
      body: options.body,
      signal: AbortSignal.timeout(options.timeout),
    });

    const bodyText = await response.text();
    const durationMs = Math.round(performance.now() - start);
    const sizeBytes = Buffer.byteLength(bodyText, 'utf8');
    const contentType = response.headers.get('content-type') ?? '';

    return {
      status: response.status,
      statusText: response.statusText,
      headers: [...response.headers.entries()],
      bodyText,
      contentType,
      durationMs,
      sizeBytes,
    };
  } catch (error) {
    if (error.name === 'TimeoutError') {
      const timeoutError = new Error(
        `Request timed out after ${options.timeout} ms`,
      );
      timeoutError.cause = error;
      throw timeoutError;
    }

    if (error instanceof TypeError) {
      throw new Error(`Network error: ${error.message}`);
    }

    throw error;
  }
}
