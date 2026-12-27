"use strict";
// Used only by the hosted copy in docs/. Decrypts the page with the key after # in the link.
//
// build-private.mjs encrypts everything with AES-GCM. Each file in data/ is:
//   12 bytes IV, then the encrypted contents, ending with a 16-byte check tag.
// A wrong key fails the check, so nothing is shown.
(async () => {
  // Show a message in the middle of the screen instead of the tree.
  const say = (text) => {
    const h = document.getElementById("heading");
    h.textContent = text;
    h.style.cssText =
      "position:fixed;inset:0;margin:auto;height:fit-content;padding:0 20px;z-index:9";
    document.getElementById("world").replaceChildren(h);
    document.getElementById("hint").remove();
  };
  // Pasting a different key into the address bar should try that key.
  addEventListener("hashchange", () => location.reload());

  // 1. Read the key from the link. Browsers do not send the part after # to the server.
  const hex = location.hash.slice(1).toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(hex))
    return say("This tree is private. Please open it with the full link you were sent.");
  // Browsers only offer decryption on secure pages.
  if (!window.crypto?.subtle) return say("Please open this page with https://");

  const raw = Uint8Array.from(hex.match(/../g), (b) => parseInt(b, 16));
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
  const download = async (file, options) => {
    const res = await fetch("data/" + file, options);
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return new Uint8Array(await res.arrayBuffer());
  };
  const decrypt = (b) =>
    crypto.subtle.decrypt({ name: "AES-GCM", iv: b.subarray(0, 12) }, key, b.subarray(12));

  // 2. Unlock page.bin, which holds the heading, message and list of photos.
  let locked, secret;
  try {
    locked = await download("page.bin", { cache: "no-cache" });
  } catch {
    return say("Could not load the tree. Please check your connection and refresh.");
  }
  try {
    secret = JSON.parse(new TextDecoder().decode(await decrypt(locked)));
  } catch {
    return say("This link doesn't work any more. Please ask for a new one.");
  }

  // 3. Tell tree.js how to get a photo: download it, decrypt it, and make a temporary address for it.
  const urls = new Map(); // the tree is rebuilt on resize, so keep what is already decrypted
  window.TREE_PHOTO = (file) => {
    if (!urls.has(file)) {
      urls.set(
        file,
        download(file)
          .then(decrypt)
          .then((b) => URL.createObjectURL(new Blob([b], { type: "image/jpeg" }))),
      );
    }
    return urls.get(file);
  };
  // 4. Hand everything to tree.js and start it.
  window.TREE_CONFIG = secret.config;
  window.TREE_IMAGES = secret.photos;
  const script = document.createElement("script");
  script.src = "tree.js";
  document.body.append(script);
})();
