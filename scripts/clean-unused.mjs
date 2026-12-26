import fs from 'fs';
import path from 'path';

const ROOT = process.cwd();
const FIX_MODE = process.argv.includes('--fix');
const CHECK_MODE = process.argv.includes('--check') || !FIX_MODE;

const IGNORE_DIRS = new Set(['node_modules', '.git', '.next', '.vercel']);
const JUNK_NAMES = new Set(['Thumbs.db', 'Desktop.ini', '.DS_Store']);
const JUNK_EXTS = ['.tmp', '.bak', '.old'];
const PRESERVED_PUBLIC = new Set(['/.well-known/security.txt']);

function walkFiles(dirPath, results = []) {
  if (!fs.existsSync(dirPath)) return results;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (!IGNORE_DIRS.has(entry.name)) {
        walkFiles(full, results);
      }
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

// 1. Detect or clean workspace junk files
const allRepoFiles = walkFiles(ROOT);
const junkFiles = allRepoFiles.filter((filePath) => {
  const base = path.basename(filePath);
  const lower = base.toLowerCase();
  if (JUNK_NAMES.has(base)) return true;
  if (JUNK_EXTS.some((ext) => lower.endsWith(ext))) return true;
  if (lower.endsWith('.log') && !filePath.includes('.next')) return true;
  return false;
});

if (FIX_MODE && junkFiles.length > 0) {
  for (const jf of junkFiles) {
    fs.unlinkSync(jf);
    console.log(`[cleanup] Deleted junk file: ${path.relative(ROOT, jf)}`);
  }
}

// 2. Build searchable text corpus across src/, data/, and next.config.js
const codeEntries = [
  ...walkFiles(path.join(ROOT, 'src')),
  ...walkFiles(path.join(ROOT, 'data')),
];
const nextConfig = path.join(ROOT, 'next.config.js');
if (fs.existsSync(nextConfig)) codeEntries.push(nextConfig);

const fileTextMap = new Map();
for (const filePath of codeEntries) {
  fileTextMap.set(filePath, fs.readFileSync(filePath, 'utf8'));
}
const fullCorpus = Array.from(fileTextMap.values()).join('\n');

// 3. Detect or clean unused assets in public/
const publicDir = path.join(ROOT, 'public');
const publicAssets = walkFiles(publicDir);
const unusedPublic = [];

for (const assetPath of publicAssets) {
  const webPath = '/' + path.relative(publicDir, assetPath).replace(/\\/g, '/');
  if (PRESERVED_PUBLIC.has(webPath)) continue;
  const baseName = path.basename(assetPath);
  if (!fullCorpus.includes(webPath) && !fullCorpus.includes(baseName)) {
    unusedPublic.push({ assetPath, webPath });
  }
}

if (FIX_MODE && unusedPublic.length > 0) {
  for (const item of unusedPublic) {
    fs.unlinkSync(item.assetPath);
    console.log(`[cleanup] Deleted unused public asset: public${item.webPath}`);
  }
}

// 4. Detect unused TypeScript modules in components/lib/data/context
const moduleDirs = ['components', 'lib', 'data', 'context'];
const unusedModules = [];

for (const subDir of moduleDirs) {
  const dirFull = path.join(ROOT, 'src', subDir);
  for (const modPath of walkFiles(dirFull)) {
    const ext = path.extname(modPath);
    if (!['.ts', '.tsx', '.js', '.jsx'].includes(ext)) continue;
    const baseName = path.basename(modPath, ext);
    let referencedElsewhere = false;
    for (const [otherPath, text] of fileTextMap.entries()) {
      if (otherPath === modPath) continue;
      if (text.includes(baseName)) {
        referencedElsewhere = true;
        break;
      }
    }
    if (!referencedElsewhere) {
      unusedModules.push(path.relative(ROOT, modPath));
    }
  }
}

// Report summary
if (CHECK_MODE) {
  let hasIssues = false;
  if (!FIX_MODE && junkFiles.length > 0) {
    hasIssues = true;
    console.error('Junk files found:', junkFiles.map((f) => path.relative(ROOT, f)));
  }
  if (!FIX_MODE && unusedPublic.length > 0) {
    hasIssues = true;
    console.error('Unused public assets found:', unusedPublic.map((u) => `public${u.webPath}`));
  }
  if (unusedModules.length > 0) {
    hasIssues = true;
    console.error('Unused src modules found:', unusedModules);
  }
  if (hasIssues) {
    process.exit(1);
  }
  console.log(
    `[clean-check] Verified ${publicAssets.length} public assets & all src modules cleanly used (0 junk files).`
  );
}
