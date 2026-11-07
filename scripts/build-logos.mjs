// Gera os ficheiros SVG do logótipo em /public. Executar: node scripts/build-logos.mjs
import fs from "node:fs";

const defs = (id, light = false) => `
  <linearGradient id="${id}-g" x1="12" y1="8" x2="52" y2="58" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="#ffc58a"/>
    <stop offset="0.5" stop-color="#ff7a1a"/>
    <stop offset="1" stop-color="${light ? "#8a8f9a" : "#c9ccd3"}"/>
  </linearGradient>`;

const symbol = (id) => `
  <path d="M8 47 L11 19 L23.5 31 L32 13 L40.5 31 L53 19 L56 47 Z" fill="url(#${id}-g)" fill-opacity="0.16" stroke="url(#${id}-g)" stroke-width="3" stroke-linejoin="round"/>
  <rect x="9" y="51" width="46" height="5.5" rx="2.75" fill="url(#${id}-g)"/>
  <g stroke="url(#${id}-g)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M22 47 V41 L27 36"/>
    <path d="M42 47 V41 L37 36"/>
    <path d="M32 47 V38"/>
  </g>
  <g fill="url(#${id}-g)">
    <circle cx="11" cy="19" r="3.6"/><circle cx="32" cy="13" r="3.6"/><circle cx="53" cy="19" r="3.6"/>
    <circle cx="27" cy="35" r="2"/><circle cx="37" cy="35" r="2"/><circle cx="32" cy="36.5" r="2"/>
  </g>`;

const font = `font-family="'Segoe UI', Inter, Helvetica, Arial, sans-serif"`;

const full = (light) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 64" width="250" height="64" role="img" aria-label="KingJA">
  <defs>${defs("f", light)}</defs>
  <g>${symbol("f")}</g>
  <text x="72" y="44" ${font} font-size="36" font-weight="800" letter-spacing="-0.5" fill="${light ? "#14141a" : "#f2f2f5"}">King<tspan fill="${light ? "#e8620a" : "#ff7a1a"}">JA</tspan></text>
</svg>
`;

const sym = (light) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="KingJA">
  <defs>${defs("s", light)}</defs>
  <g>${symbol("s")}</g>
</svg>
`;

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>${defs("i")}</defs>
  <rect width="64" height="64" rx="14" fill="#0b0b0e"/>
  <rect x="1" y="1" width="62" height="62" rx="13" fill="none" stroke="#2a2a31" stroke-width="2"/>
  <g transform="translate(8 8) scale(0.75)">${symbol("i")}</g>
</svg>
`;

fs.writeFileSync("public/logo.svg", full(false));
fs.writeFileSync("public/logo-light.svg", full(true));
fs.writeFileSync("public/logo-symbol.svg", sym(false));
fs.writeFileSync("public/logo-symbol-light.svg", sym(true));
fs.writeFileSync("public/favicon.svg", favicon);
console.log("logos gerados");
