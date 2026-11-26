import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const rootFiles = [
  'tsconfig.json',
  'vite.config.ts',
  'tailwind.config.js',
  'postcss.config.js',
  'index.html',
  'package.json',
  'scripts/pack.js',
];

function getAllFilesInDir(dir, fileList = []) {
  if (!fs.existsSync(dir)) return fileList;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== 'dist' && entry.name !== '.git') {
        getAllFilesInDir(full, fileList);
      }
    } else {
      const rel = path.relative(rootDir, full).replace(/\\/g, '/');
      fileList.push(rel);
    }
  }
  return fileList;
}

const allTargets = [
  ...rootFiles,
  ...getAllFilesInDir(path.resolve(rootDir, 'src')),
];

const bundle = {};
for (const rel of allTargets) {
  const full = path.resolve(rootDir, rel);
  if (fs.existsSync(full)) {
    bundle[rel] = fs.readFileSync(full, 'utf8');
  }
}

const scriptContent = `import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const files = ${JSON.stringify(bundle, null, 2)};

export function writeAllFiles() {
  console.log('Populating files to disk...');
  let count = 0;
  for (const [relPath, content] of Object.entries(files)) {
    const fullPath = path.resolve(__dirname, relPath);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(fullPath, content, 'utf8');
    console.log('  ✓ Written: ' + relPath);
    count++;
  }
  console.log('Successfully populated ' + count + ' files directly to disk!');
}

writeAllFiles();
`;

fs.writeFileSync(path.resolve(rootDir, 'populate-files.js'), scriptContent, 'utf8');
console.log('Generated populate-files.js with ' + Object.keys(bundle).length + ' bundled files.');
