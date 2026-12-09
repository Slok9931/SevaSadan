// Fails when a colour literal appears anywhere in the web source except the
// single theme file. Keeps every colour behind a CSS variable.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const ROOT = new URL('../apps/web/src/', import.meta.url).pathname;
const THEME_FILE = ['styles', 'theme.css'].join(sep);
const COLOUR_LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla)\(/;
const SOURCE_FILE = /\.(css|ts|tsx)$/;

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (SOURCE_FILE.test(path)) yield path;
  }
}

const offenders = [];
for (const file of walk(ROOT)) {
  const rel = relative(ROOT, file);
  if (rel === THEME_FILE) continue;
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, index) => {
      if (COLOUR_LITERAL.test(line)) offenders.push(`${rel}:${index + 1}  ${line.trim()}`);
    });
}

if (offenders.length > 0) {
  console.error('Colour literals found outside styles/theme.css:\n' + offenders.join('\n'));
  process.exit(1);
}
console.log('Theme check passed: all colours come from styles/theme.css.');
