import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import next from "next";

// These requests must be rejected before the server uses any Firebase credentials.
const app = next({ dev: false, hostname: "127.0.0.1" });
const server = createServer(app.getRequestHandler());
let origin;

before(async () => {
  await app.prepare();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise(resolve => server.close(resolve));
  await app.close();
});

for (const route of ["copyFile", "moveFile", "moveAllFiles", "download-album", "txt2img"]) {
  test(`POST /api/${route} requires authentication before processing the body`, async () => {
    const response = await fetch(`${origin}/api/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    });
    assert.equal(response.status, 401);
    assert.equal((await response.json()).success, false);
  });
}
