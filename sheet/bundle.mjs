/**
 * Regenerates sheet/AppsScript.gs from the four source files plus embedded ConnectionInfo.html.
 * Run: node sheet/bundle.mjs
 *
 * Apps Script has no import system, so the combined file is a single paste target
 * for Code.gs — no extra HTML file or manifest edit required.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const scriptDir = join(here, '..', 'apps', 'script');

const sources = ['Code.gs', 'Sheet.gs', 'Api.gs', 'Setup.gs'];
const connectionInfoHtml = readFileSync(join(scriptDir, 'ConnectionInfo.html'), 'utf8');

const banner = `/**
 * Expense Manager (Munshi) — single-file Apps Script backend (generated file).
 *
 * Source of truth: apps/script/{Code,Sheet,Api,Setup}.gs + ConnectionInfo.html
 * Paste ONLY this file into your bound Apps Script project's Code.gs.
 * No extra ConnectionInfo.html or appsscript.json steps needed.
 *
 * Do not edit this generated copy; edit the sources and regenerate.
 */

var INLINE_CONNECTION_INFO_HTML_ = ${JSON.stringify(connectionInfoHtml)};
`;

const body = sources
  .map((name) => {
    const content = readFileSync(join(scriptDir, name), 'utf8');
    return `\n/* ===================== apps/script/${name} ===================== */\n${content}`;
  })
  .join('\n');

const out = join(here, 'AppsScript.gs');
writeFileSync(out, banner + body, 'utf8');
console.log(`wrote ${out}`);
