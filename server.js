"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { STATUS_PAYLOAD, LOCKED_ROUTE_PREFIXES } = require("./lib/status");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = path.resolve(__dirname, "public");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
};

const SHOWCASE_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'";

function isLockedRoute(pathname) {
  return LOCKED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + "/")
  );
}

function sendHeaders(res, statusCode, contentType, extraHeaders) {
  const headers = Object.assign(
    {
      "Content-Type": contentType,
      "Cache-Control": "no-cache"
    },
    SECURITY_HEADERS,
    extraHeaders
  );
  res.writeHead(statusCode, headers);
}

function sendJson(res, method, statusCode, payload) {
  const body = Buffer.from(JSON.stringify(payload, null, 2), "utf8");
  sendHeaders(res, statusCode, "application/json; charset=utf-8", {
    "Content-Length": body.length,
    "Cache-Control": "no-store"
  });
  if (method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendFile(res, method, filePath, statusCode, cacheControl, extraHeaders) {
  fs.stat(filePath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      sendNotFound(res, method);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const defaultCache =
      ext === ".html" || ext === ".css" || ext === ".js"
        ? "no-cache"
        : "public, max-age=86400";

    sendHeaders(
      res,
      statusCode,
      contentType,
      Object.assign(
        {
          "Content-Length": stats.size,
          "Cache-Control": cacheControl || defaultCache
        },
        extraHeaders
      )
    );

    if (method === "HEAD") {
      res.end();
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.on("error", () => {
      if (!res.headersSent) {
        sendHeaders(res, 500, "text/plain; charset=utf-8", { "Cache-Control": "no-store" });
      }
      res.end("Internal Server Error");
    });
    stream.pipe(res);
  });
}

function sendNotFound(res, method) {
  const notFoundPath = path.join(PUBLIC_DIR, "404.html");
  fs.stat(notFoundPath, (err, stats) => {
    if (err || !stats.isFile()) {
      const body = Buffer.from("404 Not Found", "utf8");
      sendHeaders(res, 404, "text/plain; charset=utf-8", {
        "Content-Length": body.length,
        "Cache-Control": "no-store"
      });
      res.end(method === "HEAD" ? undefined : body);
      return;
    }
    sendFile(res, method, notFoundPath, 404, "no-store");
  });
}

function handleRequest(req, res) {
  const method = req.method || "GET";
  if (method !== "GET" && method !== "HEAD") {
    const body = Buffer.from("Method Not Allowed", "utf8");
    sendHeaders(res, 405, "text/plain; charset=utf-8", {
      Allow: "GET, HEAD",
      "Content-Length": body.length,
      "Cache-Control": "no-store"
    });
    res.end(body);
    return;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  } catch {
    const body = Buffer.from("Bad Request", "utf8");
    sendHeaders(res, 400, "text/plain; charset=utf-8", {
      "Content-Length": body.length,
      "Cache-Control": "no-store"
    });
    res.end(body);
    return;
  }

  let pathname;
  try {
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    const body = Buffer.from("Bad Request", "utf8");
    sendHeaders(res, 400, "text/plain; charset=utf-8", {
      "Content-Length": body.length,
      "Cache-Control": "no-store"
    });
    res.end(body);
    return;
  }

  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }

  if (pathname === "/api/health") {
    sendJson(res, method, 200, { ok: true });
    return;
  }

  if (pathname === "/api/status") {
    sendJson(res, method, 200, STATUS_PAYLOAD);
    return;
  }

  if (pathname === "/") {
    sendFile(res, method, path.join(PUBLIC_DIR, "index.html"), 200, "no-cache");
    return;
  }

  if (pathname === "/privacy" || pathname === "/privacy.html") {
    sendFile(res, method, path.join(PUBLIC_DIR, "privacy.html"), 200, "no-cache");
    return;
  }

  if (pathname === "/terms" || pathname === "/terms.html") {
    sendFile(res, method, path.join(PUBLIC_DIR, "terms.html"), 200, "no-cache");
    return;
  }

  if (pathname === "/origami" || pathname === "/origami/index.html") {
    sendFile(res, method, path.join(PUBLIC_DIR, "origami", "index.html"), 200, "no-cache");
    return;
  }

  const showcaseMap = {
    "/pratishtha": "pratishtha.html",
    "/pratishtha.html": "pratishtha.html",
    "/reveal": "reveal.html",
    "/reveal.html": "reveal.html",
    "/heritage": "heritage.html",
    "/heritage.html": "heritage.html"
  };
  if (Object.prototype.hasOwnProperty.call(showcaseMap, pathname)) {
    sendFile(res, method, path.join(PUBLIC_DIR, showcaseMap[pathname]), 200, "no-cache", {
      "Content-Security-Policy": SHOWCASE_CSP
    });
    return;
  }

  if (pathname === "/favicon.ico") {
    sendFile(res, method, path.join(PUBLIC_DIR, "assets", "favicon.svg"), 200, "public, max-age=86400");
    return;
  }

  if (isLockedRoute(pathname)) {
    sendFile(res, method, path.join(PUBLIC_DIR, "index.html"), 200, "no-cache");
    return;
  }

  if (pathname.includes("\0")) {
    sendNotFound(res, method);
    return;
  }

  const relativePath = pathname.replace(/^\/+/, "");
  const segments = relativePath.split(/[\\/]+/);
  if (segments.some((seg) => seg.startsWith(".") || seg === "..")) {
    sendNotFound(res, method);
    return;
  }

  const candidatePath = path.resolve(PUBLIC_DIR, relativePath);
  if (candidatePath !== PUBLIC_DIR && !candidatePath.startsWith(PUBLIC_DIR + path.sep)) {
    sendNotFound(res, method);
    return;
  }

  sendFile(res, method, candidatePath, 200);
}

const server = http.createServer(handleRequest);

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Set PORT=<number> and try again.`);
    process.exit(1);
  }
  console.error("Server error:", err);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const displayHost = HOST === "0.0.0.0" ? "localhost" : HOST;
  console.log(`Pratishtha 2026 pre-theme-reveal server running at http://${displayHost}:${PORT}`);
});

function shutdown() {
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
