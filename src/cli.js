#!/usr/bin/env node

import { Command } from 'commander';
import { printError, printResponse } from './format.js';
import {
  buildRequestOptions,
  parseHeaders,
  sendRequest,
} from './request.js';

const METHODS = new Set([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

const BODY_FLAGS = new Set(['-d', '--data', '-b', '--body']);

function isUrl(value) {
  return /^https?:\/\//i.test(value);
}

function hasBodyFlag(args) {
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (BODY_FLAGS.has(arg) && args[index + 1]) {
      return true;
    }
    if (arg.startsWith('-d=') || arg.startsWith('--data=')) {
      return true;
    }
    if (arg.startsWith('-b=') || arg.startsWith('--body=')) {
      return true;
    }
  }
  return false;
}

function normalizeArgs(args) {
  const normalized = [...args];
  const firstIndex = normalized.findIndex((arg) => !arg.startsWith('-'));

  if (firstIndex === -1) {
    return normalized;
  }

  const first = normalized[firstIndex];

  if (isUrl(first)) {
    const method = hasBodyFlag(normalized) ? 'POST' : 'GET';
    normalized.splice(firstIndex, 0, method);
    return normalized;
  }

  const second = normalized[firstIndex + 1];
  if (
    METHODS.has(first.toUpperCase()) &&
    second &&
    !second.startsWith('-') &&
    !isUrl(second)
  ) {
    throw new Error(`Invalid URL "${second}". URLs must start with http:// or https://`);
  }

  return normalized;
}

async function runRequest(method, url, options) {
  const timeout = Number.parseInt(options.timeout, 10);
  if (Number.isNaN(timeout) || timeout <= 0) {
    throw new Error('Invalid timeout. Use a positive number of milliseconds.');
  }

  const body = options.body ?? options.data;

  const requestOptions = buildRequestOptions({
    method,
    url,
    headers: parseHeaders(options.header),
    query: options.query,
    data: body,
    json: options.json,
    timeout,
  });

  const response = await sendRequest(requestOptions);

  printResponse({
    request: {
      method: requestOptions.method,
      url: requestOptions.url,
      headers: requestOptions.headers,
      body: requestOptions.body,
    },
    response,
    useColor: options.color,
    raw: options.raw,
  });
}

const program = new Command();

program
  .name('relay')
  .description('Send HTTP requests from the terminal with clear, structured output')
  .argument(
    '[methodOrUrl]',
    'HTTP method, or URL alone for GET (POST when -b is used)',
  )
  .argument('[url]', 'Request URL when method is provided')
  .option('-H, --header <header>', 'Request header (repeatable)', collect, [])
  .option('-q, --query <query>', 'Query string, e.g. "page=1&limit=10"')
  .option('-b, --body <body>', 'Request body')
  .option('-d, --data <body>', 'Request body (alias for -b)')
  .option('-j, --json', 'Set Content-Type to application/json when sending a body')
  .option('-t, --timeout <ms>', 'Request timeout in milliseconds', '30000')
  .option('--no-color', 'Disable colored output')
  .option('--raw', 'Print body without JSON pretty-printing')
  .action(async (methodOrUrl, url, options) => {
    try {
      let method;
      let requestUrl;

      if (!methodOrUrl) {
        throw new Error('Missing URL. Example: ./relay https://httpbin.org/get');
      }

      if (url) {
        method = methodOrUrl;
        requestUrl = url;
      } else if (isUrl(methodOrUrl)) {
        method = (options.body ?? options.data) ? 'POST' : 'GET';
        requestUrl = methodOrUrl;
      } else {
        throw new Error(
          `Invalid input "${methodOrUrl}". Use: ./relay https://api.example.com or ./relay POST https://api.example.com`,
        );
      }

      await runRequest(method, requestUrl, options);
      process.exit(0);
    } catch (error) {
      printError(error, options.color);
      process.exit(1);
    }
  });

function collect(value, previous) {
  return previous.concat([value]);
}

try {
  const normalizedArgs = normalizeArgs(process.argv.slice(2));
  program.parse(normalizedArgs, { from: 'user' });
} catch (error) {
  printError(error, process.stdout.isTTY);
  process.exit(1);
}
