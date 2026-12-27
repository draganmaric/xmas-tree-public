# A Very Long Christmas Tree

A web page with a very tall Christmas tree, decorated with your photos. Scroll down from the star, past day, dusk and night, to the presents at the bottom. Open one to see your message, with confetti.

You can keep it on your own computer, or put an encrypted copy online that only people with your link can open.

## What you need

- [Python 3](https://www.python.org/) to view the page on your computer
- To put it online: [Node.js](https://nodejs.org/) 20.11 or newer, and [ImageMagick](https://imagemagick.org/) 7 (the `magick` command)

There are no packages to install.

## Quick start

1. Download or clone this repository, and open a terminal in its folder.
2. Copy your photos into `images/`.
3. Run:

   ```bash
   python3 serve.py
   ```

4. Open <http://localhost:8000>.
5. Edit `config.js`, which was created in step 3, then refresh the page.

## Photos

Put them in `images/`, then refresh the page. The tree grows to fit them.

- **Types:** JPG, PNG, GIF, WebP, AVIF, SVG and BMP. Browsers can't be relied on to show iPhone HEIC photos, so convert those to JPG first.
- **Order:** by file name, so `2.jpg` comes before `10.jpg`. Rename files to reorder them, or use `python3 serve.py --by-date` to put the oldest file first.
- **Animations:** animated GIFs become still pictures in the online copy.

## Messages and settings

Everything is in `config.js`:

| Setting | What it does |
| --- | --- |
| `heading` | Text above the star. Use `""` for none. |
| `message.title` | Heading of the card that appears when a present is opened. |
| `message.body` | Your message. Keep the backticks around it, and line breaks will be kept. |
| `message.signoff` | The last line, such as `"With love"`. |
| `minTreeHeight` | The least height of the tree, in pixels. |
| `photoSpacing` | Roughly how far apart the photos are, in pixels. The minimum is 700. |

To start again, delete `config.js` and run `serve.py`. The title in the browser tab is in `index.html`; it isn't encrypted, so avoid putting names there.

## Put it online

> **Never upload this whole folder.** It has your original photos in it, which may include the place where each was taken. Upload only `docs/`.

1. Build the encrypted copy:

   ```bash
   node build-private.mjs
   ```

   This fills `docs/` with smaller copies of your photos (up to 1600 pixels), without location data or other metadata. The photos, message and settings are encrypted. It also prints the key for your link.

2. Preview it with `python3 serve.py`, at `http://localhost:8000/docs/#your-key`.

3. Host `docs/` on any static web host that has HTTPS. For hosts that deploy from Git, commit and push `docs/` to your own repository first:

   - **Render:** create a Static Site, leave the build command empty, and set the publish directory to `docs`.
   - **GitHub Pages:** in the repository's Pages settings, deploy from your branch and choose the `/docs` folder.

   Don't run the build on the host: it doesn't have your photos or key.

4. Send the full link, including the key:

   ```
   https://your-site.example/#your-key
   ```

To update the site, run `node build-private.mjs` again and upload or push `docs/`. The link stays the same.

### Options

| Command | What it does |
| --- | --- |
| `node build-private.mjs --url https://your-site.example/` | Prints the complete link to send. |
| `node build-private.mjs --by-date` | Puts the oldest photo file first. |
| `node build-private.mjs --new-key` | Changes the key, so the old link stops working once you upload the new copy. |

## Privacy

- Anyone with the full link can see and save the photos, so treat it like a password.
- Without the key, a visitor can see only the scenery, how many photo files there are, and their sizes.
- The key is saved in `.tree-key`. Keep a copy somewhere safe: without it, your next build will need a new link.
- `--new-key` can't protect copies that already exist. The old key still opens old versions of `docs/`, including those in your Git history.
- Git ignores `images/`, `config.js`, `images.js` and `.tree-key`, so your originals, message and key aren't committed by accident.

## Files

| File | Purpose |
| --- | --- |
| `config.example.js` | The starting point for your `config.js` |
| `serve.py` | Shows the page on your computer, and lists your photos in `images.js` |
| `build-private.mjs` | Makes the encrypted copy in `docs/` |
| `index.html`, `style.css`, `tree.js` | The page itself |
| `unlock.js` | Decrypts the online copy in the visitor's browser |

## Licence

The code is under the [MIT licence](LICENSE). The Balsamiq Sans font in `fonts/` is under the [SIL Open Font License](fonts/OFL.txt).
