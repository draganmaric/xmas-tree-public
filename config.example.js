// Your settings live in config.js, which is copied from config.example.js the first time you
// run serve.py. Git ignores config.js, so your message stays private.
// Edit config.js, save, then refresh the page.
window.TREE_CONFIG = {
  // Shown above the star. Use "" for no heading.
  heading: "Merry Christmas!",

  // Shown when someone opens a present.
  // Use backticks as below and line breaks will be kept.
  message: {
    title: "Merry Christmas!",
    body: `You made it all the way down!

Replace this text with your own message in config.js.`,
    signoff: "With love",
  },

  // The tree is at least this tall, in pixels...
  minTreeHeight: 16000,
  // ...and grows so that photos stay about this far apart.
  photoSpacing: 1200,
};
