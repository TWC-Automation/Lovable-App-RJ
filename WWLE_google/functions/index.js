"use strict";
// Cloud Function (2nd gen) that serves the whole WWLE Initiatives app.
//
// The app is a TanStack Start / Nitro Node server (built with the node-server preset and
// copied into ./server by CI). On the first request this wrapper starts that server on a
// private loopback port inside the instance and forwards every request to it. Forwarding
// the body from `req.rawBody` matters: Cloud Functions parses request bodies before our
// handler runs, so the original stream is already consumed.
//
// Names are deliberately unique in the shared project: codebase `wwle_initiatives`,
// function `wwle_initiatives_app` (Cloud Run service `wwle-initiatives-app`).
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { onRequest } = require("firebase-functions/v2/https");

let ready;

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function waitForPort(port, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > deadline) reject(new Error("The app server did not start in time."));
        else setTimeout(attempt, 50);
      });
    };
    attempt();
  });
}

/** Starts the bundled server once per instance; resolves to its loopback port. */
function startServer() {
  ready ??= (async () => {
    const port = await freePort();
    process.env.NITRO_PORT = String(port);
    process.env.NITRO_HOST = "127.0.0.1";
    await import(pathToFileURL(path.join(__dirname, "server", "index.mjs")).href);
    await waitForPort(port);
    return port;
  })().catch((err) => {
    ready = undefined; // let the next request retry
    throw err;
  });
  return ready;
}

exports.wwle_initiatives_app = onRequest(
  {
    region: "us-central1",
    memory: "1GiB",
    cpu: 1,
    timeoutSeconds: 300,
    concurrency: 80,
    minInstances: 0,
    // One instance keeps the RTDB transactions (quarter lock / revert) consistent.
    maxInstances: 1,
    invoker: "public",
  },
  async (req, res) => {
    let port;
    try {
      port = await startServer();
    } catch (err) {
      console.error("[wwle] could not start the app server", err);
      res.status(500).send("The app could not start. Please try again.");
      return;
    }

    const headers = { ...req.headers };
    const body = Buffer.isBuffer(req.rawBody) ? req.rawBody : undefined;
    if (body) {
      delete headers["transfer-encoding"];
      headers["content-length"] = String(body.length);
    }

    const upstream = http.request(
      {
        host: "127.0.0.1",
        port,
        method: req.method,
        path: req.originalUrl || req.url,
        headers,
      },
      (up) => {
        res.writeHead(up.statusCode || 502, up.headers);
        up.pipe(res);
      },
    );
    upstream.on("error", (err) => {
      console.error("[wwle] upstream error", err);
      if (!res.headersSent) res.status(502).send("Bad gateway");
      else res.end();
    });

    if (body) upstream.end(body);
    else if (req.method === "GET" || req.method === "HEAD") upstream.end();
    else req.pipe(upstream); // body was not pre-parsed: stream it through
  },
);
