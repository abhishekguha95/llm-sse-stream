# 🚀 SSE Local LLM Streaming Server

A lightweight **Server-Sent Events (SSE)** server that streams real-time responses from a locally running LLM (via [Ollama](https://ollama.ai)) directly to web clients — no WebSockets, no polling, just clean unidirectional streaming over HTTP.

---

## 📐 Architecture

```
Client (Browser/curl)
        │
        │  GET /events?prompt=...
        ▼
  Express SSE Server  ──── POST /api/generate ────▶  Ollama (localhost:11434)
        │                    stream: true                      │
        │◀────────────── chunk-by-chunk JSON ─────────────────┘
        │
        │  data: token\n\n   (SSE stream)
        ▼
    Client renders tokens in real-time
```

**Flow:**
1. Client connects to `/events` via `EventSource` (SSE)
2. Server forwards prompt to Ollama with `stream: true`
3. Ollama returns newline-delimited JSON chunks
4. Each chunk is decoded, parsed, and forwarded as an SSE `data:` event
5. Connection closes gracefully when `done: true` is received

---

## ⚡ Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [Ollama](https://ollama.ai) running locally
- Mistral model pulled: `ollama pull mistral`

### Install & Run

```bash
git clone https://github.com/your-username/sse-llm-stream
cd sse-llm-stream
npm install
node server.js
```

Server starts at `http://localhost:3000`

---

## 🔌 API

### `GET /events`

Streams LLM tokens via SSE.

**Query Parameters**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `prompt` | `string` | ✅ | The prompt to send to the LLM |

**Example**

```bash
curl -N "http://localhost:3000/events?prompt=Explain+event-driven+architecture"
```

**SSE Event Format**

```
data: The
data:  event
data: -driven
data:  pattern
data:  decouples
...
data: Closing connection
```

**Browser Usage**

```javascript
const source = new EventSource(
  `http://localhost:3000/events?prompt=${encodeURIComponent("Explain microservices")}`
);

source.onmessage = (e) => {
  if (e.data === "Closing connection") return source.close();
  document.getElementById("output").textContent += e.data;
};
```

---

## 🛠️ Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Express server port |
| Ollama URL | `http://localhost:11434` | Ollama API base URL |
| Model | `mistral` | LLM model to use |

To switch models, update the `model` field in `queryLLMStream`:

```js
model: "llama3",   // or "phi3", "gemma2", etc.
```

---

## 📦 Tech Stack

- **Runtime:** Node.js
- **Framework:** Express
- **LLM Backend:** Ollama
- **Protocol:** Server-Sent Events (SSE)
- **Default Model:** Mistral 7B

---

## 🔍 How SSE Works Here

SSE uses a persistent HTTP connection with `Content-Type: text/event-stream`. Each message is a `data:` line terminated with `\n\n`. Unlike WebSockets, SSE is:

- **Unidirectional** (server → client only) — perfect for streaming LLM output
- **HTTP-native** — works through proxies, load balancers, firewalls
- **Auto-reconnecting** — browsers retry on disconnect by default

The server uses Node.js async iteration (`for await...of`) over the Fetch API's `ReadableStream`, with an accumulation buffer to handle partial JSON chunks split across network packets.

---

## ⚠️ Known Limitations & Future Improvements

- [ ] Prompt passed via query string (no auth/sanitization) — I'll try making a POST request giving stream response and take prompt in body.
- [ ] No rate limiting or connection pooling
- [ ] Single model hardcoded — make configurable via env or request param
- [ ] Add `id:` and `retry:` SSE fields for proper client reconnection handling
- [ ] CORS headers needed for cross-origin browser clients

---

## 📄 License

MIT
