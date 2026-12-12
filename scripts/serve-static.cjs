const { readdir, readFile } = require("node:fs/promises");
const { createServer } = require("node:http");
const { join, relative, sep, extname } = require("node:path");
const { gzipSync } = require("node:zlib");

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".woff2": "font/woff2",
};

async function serveStatic(roots) {
  const files = new Map();
  for (const [prefix, root] of Object.entries(roots)) {
    for (const entry of await readdir(root, { recursive: true, withFileTypes: true })) {
      const type = contentTypes[extname(entry.name)];
      if (!entry.isFile() || !type) continue;
      const path = join(entry.parentPath, entry.name);
      const key = relative(root, path).split(sep).join("/");
      const body = await readFile(path);
      const file = { type, body, gzip: gzipSync(body) };
      files.set(prefix + key, file);
      if (key === "index.html") files.set(prefix, file);
    }
  }

  const server = createServer((request, response) => {
    const file = files.get(request.url.split("?")[0]);
    if (!file || request.method !== "GET") {
      response.writeHead(404).end();
      return;
    }
    const compressed = /\bgzip\b/.test(request.headers["accept-encoding"] ?? "");
    const body = compressed ? file.gzip : file.body;
    response.writeHead(200, {
      "Content-Type": file.type,
      "Content-Length": body.length,
      "Cache-Control": "no-store",
      "Vary": "Accept-Encoding",
      ...(compressed ? { "Content-Encoding": "gzip" } : {}),
    }).end(body);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  return {
    origin: "http://127.0.0.1:" + server.address().port,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    }),
  };
}

module.exports = { serveStatic };
