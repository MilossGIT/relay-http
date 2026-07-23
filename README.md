# Relay

Send HTTP requests from your **terminal** or **browser** with clear, structured output.

---

## Browser extension

Load the extension in Chrome, Edge, or Brave:

1. Open `chrome://extensions` (or `edge://extensions`)
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `extension` folder in this project

Click the **Relay** icon in your toolbar to open the popup.

### In the popup

- Choose method (GET, POST, PUT, etc.)
- Enter URL and click **Send**
- Add headers with **+ Add header**
- Add a JSON body for POST/PUT/PATCH
- View status, time, size, response headers, and highlighted JSON body

Your last request is saved automatically between sessions.

### Firefox

1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on**
3. Select `extension/manifest.json`

---

## Terminal CLI

### Setup (once)

```bash
git clone https://github.com/MilossGIT/relay-http.git
cd relay-http
npm install
chmod +x relay
```

### Simplest usage

From the project folder:

```bash
# GET (method is optional)
./relay https://httpbin.org/get

# GET with query params
./relay https://httpbin.org/get -q "page=1"

# POST JSON (method auto-detected when you send a body)
./relay https://httpbin.org/post -j -b '{"name":"test"}'

# Explicit method
./relay POST https://httpbin.org/post -j -b '{"name":"test"}'
```

Optional global shortcut:

```bash
npm link
relay https://httpbin.org/get
```

### Command shape

```bash
./relay [METHOD] <URL> [options]
```

- **URL only** → GET request
- **URL + body (`-b`)** → POST request (unless you set METHOD)
- **METHOD + URL** → use that method explicitly

### Options

| Flag | Description |
|------|-------------|
| `-H, --header "Key: Value"` | Request header (repeatable) |
| `-q, --query "a=1&b=2"` | Query string |
| `-b, --body '<json or text>'` | Request body |
| `-d, --data '<json or text>'` | Request body (alias for `-b`) |
| `-j, --json` | Set `Content-Type: application/json` |
| `-t, --timeout <ms>` | Timeout in ms (default: 30000) |
| `--no-color` | Plain text output |
| `--raw` | Skip JSON pretty-printing |

Methods: GET, POST, PUT, PATCH, DELETE, HEAD, OPTIONS

### Examples

```bash
# Auth header
./relay https://api.example.com/me -H "Authorization: Bearer TOKEN"

# POST login
./relay https://api.example.com/login -j -b '{"email":"you@example.com","password":"secret"}'

# PUT / DELETE
./relay PUT https://api.example.com/users/42 -j -b '{"name":"Updated"}'
./relay DELETE https://api.example.com/users/42 -H "Authorization: Bearer TOKEN"

# Timeout (2 seconds)
./relay https://httpbin.org/delay/5 -t 2000
```

### Output

Each request prints:

1. Request line (method + URL)
2. Status, time, and size (color-coded)
3. Response headers
4. Response body (JSON is pretty-printed)

### VS Code

```bash
./relay https://httpbin.org/get
```

Or:

```bash
npm run relay -- https://httpbin.org/get
```

### Exit codes

- `0` — request completed (including 404/500 responses)
- `1` — invalid input, network error, or timeout
