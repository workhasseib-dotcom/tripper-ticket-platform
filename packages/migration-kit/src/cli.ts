#!/usr/bin/env node
// travel-os-migration profile <file.csv> — prints a PII-free structure profile (stage 1). Runs locally; sends nothing.
import { readFileSync } from 'node:fs';
import { profileCsv } from './profile.js';

const [command, file] = process.argv.slice(2);
if (command !== 'profile' || !file) {
  process.stderr.write('usage: travel-os-migration profile <file.csv>\n');
  process.exit(2);
}
process.stdout.write(`${JSON.stringify(profileCsv(readFileSync(file, 'utf8')), null, 2)}\n`);
