// Makes the source pictures for app icons and splash screens from www/icon.svg.
import sharp from 'sharp';
import fs from 'fs';
const svg = fs.readFileSync('www/icon.svg', 'utf8');
const inner = svg.replace(/^[\s\S]*?<rect[^>]*\/>/, '').replace(/<\/svg>\s*$/, ''); // artwork without the rounded square
const square = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#7a1f2b"/>${inner}</svg>`;
const fg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><g transform="translate(96 96) scale(.625)">${inner}</g></svg>`;
const bg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#7a1f2b"/></svg>`;
const splash = (paper, ink) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2732 2732"><rect width="2732" height="2732" fill="${paper}"/>
  <g transform="translate(1110 980) scale(1)"><rect width="512" height="512" rx="112" fill="#7a1f2b"/>${inner}</g>
  <text x="1366" y="1700" text-anchor="middle" font-family="Georgia, serif" font-size="120" fill="${ink}">Liwanag Bible</text></svg>`;
const out = (s, f, size) => sharp(Buffer.from(s), { density: 300 }).resize(size, size).png().toFile('assets/' + f);
await out(square, 'icon-only.png', 1024);
await out(fg, 'icon-foreground.png', 1024);
await out(bg, 'icon-background.png', 1024);
await out(splash('#fbf8f1', '#1b1a17'), 'splash.png', 2732);
await out(splash('#121212', '#f1ece2'), 'splash-dark.png', 2732);
console.log(fs.readdirSync('assets'));
