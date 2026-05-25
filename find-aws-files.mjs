// find-aws-files.mjs - find ALL aws.js files
import { readdirSync, statSync } from 'fs';
import { join } from 'path';

function walk(dir, results = []) {
  try {
    for (const f of readdirSync(dir)) {
      const full = join(dir, f);
      if (f === 'node_modules' || f === '.git') continue;
      try {
        if (statSync(full).isDirectory()) walk(full, results);
        else if (f === 'aws.js') results.push(full);
      } catch {}
    }
  } catch {}
  return results;
}

const files = walk('.');
console.log('All aws.js files found:');
files.forEach(f => console.log(' •', f));
