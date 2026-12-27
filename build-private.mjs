#!/usr/bin/env node
// Make an encrypted copy of the page in docs/, safe to put on a public web host.
//
//     node build-private.mjs                              build, using the saved key
//     node build-private.mjs --by-date                    order photos oldest file first
//     node build-private.mjs --new-key                    change the key: old links stop working
//     node build-private.mjs --url https://example.com/   print the full link to send
//
// Upload only docs/. Needs Node and ImageMagick.
import { execFileSync } from "node:child_process";
import { createCipheriv, createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import vm from "node:vm";

const ROOT = import.meta.dirname;
const OUT = path.join(ROOT, "docs");
const KEY_FILE = path.join(ROOT, ".tree-key");
const MAX_SIDE = 1600; // pixels

const { values: args } = parseArgs({
  options: {
    "by-date": { type: "boolean" },
    "new-key": { type: "boolean" },
    url: { type: "string" },
  },
});

// The key is kept so that rebuilding does not change the link.
if (args["new-key"] || !fs.existsSync(KEY_FILE)) {
  fs.writeFileSync(KEY_FILE, randomBytes(16).toString("hex") + "\n", { mode: 0o600 });
}
const keyText = fs.readFileSync(KEY_FILE, "utf8").trim();
if (!/^[0-9a-f]{32}$/.test(keyText))
  throw new Error(".tree-key is damaged. Use --new-key to replace it.");
const key = Buffer.from(keyText, "hex");

// AES-GCM. File layout: 12-byte IV, ciphertext, 16-byte tag.
function encrypt(data) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-128-gcm", key, iv);
  return Buffer.concat([iv, c.update(data), c.final(), c.getAuthTag()]);
}

// Smaller, upright, and without metadata. The colour profile stays, or iPhone colours look dull.
function shrink(file) {
  return execFileSync(
    "magick",
    [
      `${file}[0]`,
      "-auto-orient",
      "+repage",
      "-resize",
      `${MAX_SIDE}x${MAX_SIDE}>`,
      "-background",
      "white",
      "-flatten",
      "+profile",
      "!icc,*",
      "+set",
      "comment",
      "-quality",
      "82",
      "jpg:-",
    ],
    { maxBuffer: 1 << 28 },
  );
}

// Refresh images.js, then read the settings and photo list by running both files.
execFileSync("python3", ["serve.py", "--build", ...(args["by-date"] ? ["--by-date"] : [])], {
  cwd: ROOT,
  stdio: "inherit",
});
const page = { window: {} };
for (const f of ["config.js", "images.js"])
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, f), "utf8"), page);
const names = page.window.TREE_IMAGES;

const data = path.join(OUT, "data");
// Encrypt every photo before touching the old copies, so a failure leaves docs/data as it was.
// File names come from the encrypted contents, so they say nothing about the photo.
const photos = names.map((name) => {
  const bytes = encrypt(shrink(path.join(ROOT, "images", name)));
  return { file: createHash("sha256").update(bytes).digest("hex").slice(0, 16) + ".bin", bytes };
});
fs.rmSync(data, { recursive: true, force: true });
fs.mkdirSync(data, { recursive: true });
for (const p of photos) fs.writeFileSync(path.join(data, p.file), p.bytes);
const secret = { config: page.window.TREE_CONFIG, photos: photos.map((p) => p.file) };
fs.writeFileSync(path.join(data, "page.bin"), encrypt(JSON.stringify(secret)));

// These hold nothing private, so they are copied as they are.
for (const f of ["style.css", "tree.js", "unlock.js"])
  fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
fs.cpSync(path.join(ROOT, "fonts"), path.join(OUT, "fonts"), { recursive: true });

// The hosted page loads unlock.js, which fetches the encrypted config and photo list.
const plain = /<script src="config\.js">[\s\S]*<script src="tree\.js"><\/script>/;
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
if (!plain.test(html)) throw new Error("index.html: could not find the script tags to replace");
fs.writeFileSync(
  path.join(OUT, "index.html"),
  html
    .replace(plain, `<script src="unlock.js"></script>`)
    .replace("</title>", `</title>\n<meta name="robots" content="noindex">`),
);

const size = photos.reduce((n, p) => n + p.bytes.length, 0) / 1e6;
console.log(
  `Encrypted ${photos.length} photo(s) into docs/ (${size.toFixed(1)} MB). Upload only that folder.`,
);
console.log(
  args.url
    ? `Link to send:  ${args.url.split("#")[0]}#${keyText}`
    : `Link to send:  <your site address>#${keyText}`,
);
console.log("Anyone with the full link can see the photos.");
