const STATUS_TEXT = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  422: 'Unprocessable Entity',
  500: 'Internal Server Error',
};

const BODYLESS_METHODS = new Set(['GET', 'HEAD']);

const methodSelect = document.getElementById('method');
const urlInput = document.getElementById('url');
const bodyPanel = document.getElementById('body-panel');
const bodyInput = document.getElementById('body');
const jsonMode = document.getElementById('json-mode');
const headersList = document.getElementById('headers-list');
const addHeaderBtn = document.getElementById('add-header');
const requestForm = document.getElementById('request-form');
const sendBtn = document.getElementById('send-btn');
const responseSection = document.getElementById('response-section');
const errorBox = document.getElementById('error-box');
const statusBadge = document.getElementById('status-badge');
const timeBadge = document.getElementById('time-badge');
const sizeBadge = document.getElementById('size-badge');
const responseHeaders = document.getElementById('response-headers');
const responseBody = document.getElementById('response-body');
const contentTypeLabel = document.getElementById('content-type-label');
const headerCount = document.getElementById('header-count');
const responseHeaderCount = document.getElementById('response-header-count');

init();

function init() {
  addHeaderRow('', '');
  loadSavedState();
  updateMethodStyle();
  updateBodyPanel();
  updateHeaderCount();

  methodSelect.addEventListener('change', () => {
    updateMethodStyle();
    updateBodyPanel();
    saveState();
  });

  addHeaderBtn.addEventListener('click', () => {
    addHeaderRow('', '');
    updateHeaderCount();
  });
  requestForm.addEventListener('submit', handleSubmit);

  urlInput.addEventListener('input', saveState);
  bodyInput.addEventListener('input', saveState);
  jsonMode.addEventListener('change', saveState);

  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      requestForm.requestSubmit();
    }
  });
}

function updateMethodStyle() {
  methodSelect.className = methodSelect.value.toLowerCase();
}

function updateBodyPanel() {
  const bodyless = BODYLESS_METHODS.has(methodSelect.value);
  bodyPanel.open = !bodyless;
  bodyInput.disabled = bodyless;
  bodyPanel.classList.toggle('disabled', bodyless);
}

function updateHeaderCount() {
  const count = [...headersList.querySelectorAll('.kv-row')].filter((row) => {
    const [keyInput] = row.querySelectorAll('input');
    return keyInput.value.trim().length > 0;
  }).length;

  headerCount.textContent =
    count === 1 ? '1 header' : `${count} headers`;
}

function addHeaderRow(key = '', value = '') {
  const row = document.createElement('div');
  row.className = 'kv-row';

  const keyInput = document.createElement('input');
  keyInput.type = 'text';
  keyInput.placeholder = 'Header name';
  keyInput.value = key;
  keyInput.addEventListener('input', () => {
    saveState();
    updateHeaderCount();
  });

  const valueInput = document.createElement('input');
  valueInput.type = 'text';
  valueInput.placeholder = 'Header value';
  valueInput.value = value;
  valueInput.addEventListener('input', saveState);

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'icon-btn';
  removeBtn.textContent = '×';
  removeBtn.title = 'Remove header';
  removeBtn.addEventListener('click', () => {
    row.remove();
    if (headersList.children.length === 0) {
      addHeaderRow('', '');
    }
    saveState();
    updateHeaderCount();
  });

  row.append(keyInput, valueInput, removeBtn);
  headersList.append(row);
}

function getHeadersFromForm() {
  const headers = {};

  for (const row of headersList.querySelectorAll('.kv-row')) {
    const [keyInput, valueInput] = row.querySelectorAll('input');
    const key = keyInput.value.trim();
    const value = valueInput.value.trim();

    if (key) {
      headers[key] = value;
    }
  }

  return headers;
}

function formatBytes(bytes) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function statusClass(status) {
  if (status >= 500) {
    return 'error';
  }
  if (status >= 400) {
    return 'warning';
  }
  if (status >= 300) {
    return 'redirect';
  }
  return 'success';
}

function formatStatus(status, statusText) {
  const label = STATUS_TEXT[status] ?? statusText ?? 'Unknown Status';
  return `${status} ${label}`;
}

function escapeHtml(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function highlightJson(jsonText) {
  const escaped = escapeHtml(jsonText);
  return escaped.replace(
    /("(\\u[\dA-Fa-f]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          return `<span class="json-key">${match.slice(0, -1)}</span>:`;
        }
        return `<span class="json-string">${match}</span>`;
      }
      if (/true|false/.test(match)) {
        return `<span class="json-boolean">${match}</span>`;
      }
      if (match === 'null') {
        return `<span class="json-null">${match}</span>`;
      }
      return `<span class="json-number">${match}</span>`;
    },
  );
}

function formatBody(bodyText, contentType) {
  if (!bodyText) {
    return { html: '<span class="empty-note">(empty body)</span>', isJson: false };
  }

  const looksLikeJson =
    contentType.includes('application/json') ||
    contentType.includes('+json') ||
    bodyText.trim().startsWith('{') ||
    bodyText.trim().startsWith('[');

  if (!looksLikeJson) {
    return { html: escapeHtml(bodyText), isJson: false };
  }

  try {
    const formatted = JSON.stringify(JSON.parse(bodyText), null, 2);
    return { html: highlightJson(formatted), isJson: true };
  } catch {
    return { html: escapeHtml(bodyText), isJson: false };
  }
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.classList.remove('hidden');
  responseSection.classList.add('hidden');
}

function hideError() {
  errorBox.classList.add('hidden');
}

function renderResponse(result) {
  const { status, statusText, headers, bodyText, contentType, durationMs, sizeBytes } =
    result;

  statusBadge.textContent = formatStatus(status, statusText);
  statusBadge.className = `status-badge ${statusClass(status)}`;
  timeBadge.textContent = `${durationMs} ms`;
  sizeBadge.textContent = formatBytes(sizeBytes);
  contentTypeLabel.textContent = contentType
    ? contentType.split(';')[0].trim()
    : 'text/plain';
  responseHeaderCount.textContent =
    headers.length === 1 ? '1 header' : `${headers.length} headers`;

  responseHeaders.innerHTML = '';
  if (headers.length === 0) {
    responseHeaders.innerHTML = '<div class="empty-note">No response headers</div>';
  } else {
    for (const [key, value] of headers) {
      const row = document.createElement('div');
      row.className = 'header-row';
      row.innerHTML = `<span class="key">${escapeHtml(key)}</span><span class="value">${escapeHtml(value)}</span>`;
      responseHeaders.append(row);
    }
  }

  const formatted = formatBody(bodyText, contentType);
  responseBody.innerHTML = formatted.html;

  responseSection.classList.remove('hidden');
}

async function handleSubmit(event) {
  event.preventDefault();
  hideError();

  const method = methodSelect.value;
  const url = urlInput.value.trim();
  const headers = getHeadersFromForm();
  const bodyValue = bodyInput.value.trim();
  const bodyless = BODYLESS_METHODS.has(method);

  if (!url) {
    showError('Please enter a URL.');
    return;
  }

  let requestBody;
  if (!bodyless && bodyValue) {
    requestBody = bodyValue;
    if (
      jsonMode.checked &&
      !Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')
    ) {
      headers['Content-Type'] = 'application/json';
    }
  }

  sendBtn.disabled = true;
  sendBtn.textContent = 'Sending…';

  const started = performance.now();

  try {
    const response = await fetch(url, {
      method,
      headers,
      body: requestBody,
    });

    const bodyText = await response.text();
    const durationMs = Math.round(performance.now() - started);
    const sizeBytes = new TextEncoder().encode(bodyText).length;
    const contentType = response.headers.get('content-type') ?? '';

    renderResponse({
      status: response.status,
      statusText: response.statusText,
      headers: [...response.headers.entries()],
      bodyText,
      contentType,
      durationMs,
      sizeBytes,
    });

    saveState();
  } catch (error) {
    showError(error.message || 'Request failed.');
  } finally {
    sendBtn.disabled = false;
    sendBtn.textContent = 'Send';
  }
}

function saveState() {
  const headers = [...headersList.querySelectorAll('.kv-row')].map((row) => {
    const [keyInput, valueInput] = row.querySelectorAll('input');
    return { key: keyInput.value, value: valueInput.value };
  });

  chrome.storage.local.set({
    relayState: {
      method: methodSelect.value,
      url: urlInput.value,
      headers,
      body: bodyInput.value,
      jsonMode: jsonMode.checked,
    },
  });
}

function loadSavedState() {
  chrome.storage.local.get(['relayState', 'pmanState'], (result) => {
    const state = result.relayState ?? result.pmanState;
    if (!state) {
      urlInput.value = 'https://httpbin.org/get';
      return;
    }

    methodSelect.value = state.method ?? 'GET';
    urlInput.value = state.url ?? '';
    bodyInput.value = state.body ?? '';
    jsonMode.checked = state.jsonMode ?? true;

    headersList.innerHTML = '';
    const savedHeaders = state.headers ?? [];
    if (savedHeaders.length === 0) {
      addHeaderRow('', '');
    } else {
      for (const header of savedHeaders) {
        addHeaderRow(header.key ?? '', header.value ?? '');
      }
    }

    updateMethodStyle();
    updateBodyPanel();
    updateHeaderCount();
  });
}
