import chalk from 'chalk';

const STATUS_TEXT = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  301: 'Moved Permanently',
  302: 'Found',
  304: 'Not Modified',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  408: 'Request Timeout',
  409: 'Conflict',
  422: 'Unprocessable Entity',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
};

const METHOD_COLORS = {
  GET: '#22c55e',
  POST: '#6366f1',
  PUT: '#0ea5e9',
  PATCH: '#a855f7',
  DELETE: '#ef4444',
  HEAD: '#64748b',
  OPTIONS: '#14b8a6',
};

function createColorizer(useColor) {
  if (!useColor) {
    const plain = (text) => text;
    return {
      bold: plain,
      dim: plain,
      green: plain,
      cyan: plain,
      yellow: plain,
      red: plain,
      gray: plain,
      white: plain,
      magenta: plain,
      blue: plain,
      hex: () => plain,
      bgHex: () => plain,
    };
  }

  return {
    bold: chalk.bold,
    dim: chalk.dim,
    green: chalk.green,
    cyan: chalk.cyan,
    yellow: chalk.yellow,
    red: chalk.red,
    gray: chalk.gray,
    white: chalk.white,
    magenta: chalk.magenta,
    blue: chalk.blue,
    hex: chalk.hex,
    bgHex: chalk.bgHex,
  };
}

function getWidth() {
  return Math.max(60, Math.min(process.stdout.columns || 80, 100));
}

function line(char = '─', width = getWidth()) {
  return char.repeat(width);
}

function truncate(text, maxLength) {
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, maxLength - 1)}…`;
}

export function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatStatusLine(status) {
  const text = STATUS_TEXT[status] ?? 'Unknown Status';
  return `${status} ${text}`;
}

function statusTone(status, colors) {
  if (status >= 500) {
    return { paint: colors.red, icon: '✕', label: 'Server Error' };
  }
  if (status >= 400) {
    return { paint: colors.yellow, icon: '⚠', label: 'Client Error' };
  }
  if (status >= 300) {
    return { paint: colors.cyan, icon: '→', label: 'Redirect' };
  }
  return { paint: colors.green, icon: '✓', label: 'Success' };
}

function methodBadge(method, colors) {
  const normalized = method.toUpperCase();
  const color = METHOD_COLORS[normalized] ?? '#7d7d7d';
  const padded = normalized.padEnd(7, ' ');

  if (colors.hex === chalk.hex) {
    return colors.bgHex(color)(colors.white(` ${padded} `));
  }

  return colors.bold(padded);
}

function formatBody(bodyText, contentType, raw) {
  if (!bodyText) {
    return { text: '(empty body)', isJson: false };
  }

  const looksLikeJson =
    contentType.includes('application/json') ||
    contentType.includes('+json') ||
    bodyText.trim().startsWith('{') ||
    bodyText.trim().startsWith('[');

  if (raw || !looksLikeJson) {
    return { text: bodyText, isJson: false };
  }

  try {
    return {
      text: JSON.stringify(JSON.parse(bodyText), null, 2),
      isJson: true,
    };
  } catch {
    return { text: bodyText, isJson: false };
  }
}

function highlightJson(jsonText, colors) {
  if (colors.hex !== chalk.hex) {
    return jsonText;
  }

  return jsonText.replace(
    /("(\\u[\dA-Fa-f]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          return colors.blue(match.slice(0, -1)) + colors.white(':');
        }
        return colors.green(match);
      }

      if (/true|false/.test(match)) {
        return colors.yellow(match);
      }

      if (match === 'null') {
        return colors.gray(match);
      }

      return colors.magenta(match);
    },
  );
}

function printSectionTitle(title, meta, colors) {
  const suffix = meta ? colors.dim(`  ${meta}`) : '';
  console.log('');
  console.log(`  ${colors.bold(title)}${suffix}`);
  console.log(colors.dim(`  ${line()}`));
}

function printIndentedBlock(text, colors, indent = '  ') {
  for (const row of text.split('\n')) {
    console.log(`${indent}${row}`);
  }
}

function printRequestSummary(request, colors) {
  const width = getWidth();
  const url = truncate(request.url, width - 14);

  console.log('');
  console.log(colors.dim(`  ${line('─', width)}`));
  console.log(`  ${methodBadge(request.method, colors)}  ${colors.white(url)}`);
  console.log(colors.dim(`  ${line('─', width)}`));

  const hasHeaders = request.headers && Object.keys(request.headers).length > 0;
  const hasBody = Boolean(request.body);

  if (!hasHeaders && !hasBody) {
    return;
  }

  printSectionTitle('Request', null, colors);

  if (hasHeaders) {
    const entries = Object.entries(request.headers);
    const keyWidth = Math.min(
      24,
      Math.max(...entries.map(([key]) => key.length), 8),
    );

    for (const [key, value] of entries) {
      const paddedKey = key.padEnd(keyWidth, ' ');
      console.log(
        `  ${colors.gray(paddedKey)}  ${colors.dim('│')}  ${truncate(value, width - keyWidth - 8)}`,
      );
    }
  }

  if (hasBody) {
    console.log('');
    console.log(`  ${colors.dim('Body')}`);
    const bodyPreview = truncate(
      request.body.replace(/\s+/g, ' '),
      width - 4,
    );
    printIndentedBlock(bodyPreview, colors, '  ');
  }
}

function printResponseMeta(response, colors) {
  const tone = statusTone(response.status, colors);
  const statusLine = formatStatusLine(response.status);
  const width = getWidth();

  printSectionTitle('Response', tone.label, colors);

  const statusBadge = tone.paint(`${tone.icon} ${statusLine}`);
  const timeBadge = `${colors.bold(String(response.durationMs))}${colors.dim(' ms')}`;
  const sizeBadge = `${colors.bold(formatBytes(response.sizeBytes))}`;

  console.log(
    `  ${statusBadge}    ${colors.dim('Time')} ${timeBadge}    ${colors.dim('Size')} ${sizeBadge}`,
  );

  if (response.statusText && response.statusText !== STATUS_TEXT[response.status]) {
    console.log(colors.dim(`  ${truncate(response.statusText, width - 2)}`));
  }
}

function printHeaders(headers, colors) {
  printSectionTitle('Response Headers', String(headers.length), colors);

  if (headers.length === 0) {
    console.log(colors.dim('  (none)'));
    return;
  }

  const keyWidth = Math.min(
    28,
    Math.max(...headers.map(([key]) => key.length), 10),
  );

  for (const [key, value] of headers) {
    const paddedKey = key.padEnd(keyWidth, ' ');
      console.log(
        `  ${colors.blue(paddedKey)}  ${colors.dim('│')}  ${truncate(value, getWidth() - keyWidth - 8)}`,
      );
  }
}

function printBody(bodyText, contentType, raw, colors) {
  const { text, isJson } = formatBody(bodyText, contentType, raw);
  const typeLabel = contentType ? contentType.split(';')[0].trim() : 'text/plain';

  printSectionTitle('Response Body', typeLabel, colors);

  if (text === '(empty body)') {
    console.log(colors.dim(`  ${text}`));
    return;
  }

  const output = isJson ? highlightJson(text, colors) : text;
  printIndentedBlock(output, colors, '  ');
}

export function printResponse({
  request,
  response,
  useColor = true,
  raw = false,
}) {
  const colors = createColorizer(useColor);

  printRequestSummary(request, colors);
  printResponseMeta(response, colors);
  printHeaders(response.headers, colors);
  printBody(response.bodyText, response.contentType, raw, colors);

  console.log('');
  console.log(colors.dim(`  ${line('─')}`));
  console.log('');
}

export function printError(error, useColor = true) {
  const colors = createColorizer(useColor);
  const width = getWidth();

  console.error('');
  console.error(colors.dim(`  ${line('─', width)}`));
  console.error(`  ${colors.red.bold('✕ Request failed')}`);
  console.error(colors.dim(`  ${line('─', width)}`));
  console.error('');
  console.error(`  ${colors.red(error.message)}`);

  if (error.cause?.name === 'TimeoutError') {
    console.error('');
    console.error(
      colors.dim('  Hint: Increase the timeout with -t <milliseconds>.'),
    );
  }

  console.error('');
  console.error(colors.dim(`  ${line('─', width)}`));
  console.error('');
}
