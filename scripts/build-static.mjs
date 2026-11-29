/**
 * 프로덕션 정적 배포 패키지 빌더 (Cloudflare Pages / GitHub Pages 공용)
 * dist/ 폴더에 배포 필수 정적 파일만 복사하고 개발용 파일은 모두 제외합니다.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');

const INCLUDE_ENTRIES = [
  'index.html',
  'css',
  'js',
  'assets',
  'manifest.webmanifest',
  'sw.js',
  '_headers',
  'ads.txt',
  'robots.txt',
  'sitemap.xml',
];

function copyRecursive(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      if (entry === '.DS_Store') continue;
      copyRecursive(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function collectStats(dir) {
  let fileCount = 0;
  let totalBytes = 0;
  const files = [];

  function walk(cur) {
    for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
      const full = path.join(cur, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        const size = fs.statSync(full).size;
        fileCount += 1;
        totalBytes += size;
        files.push({
          rel: path.relative(distDir, full),
          size,
        });
      }
    }
  }

  walk(dir);
  files.sort((a, b) => a.rel.localeCompare(b.rel));
  return { fileCount, totalBytes, files };
}

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const entry of INCLUDE_ENTRIES) {
  const srcPath = path.join(projectRoot, entry);
  if (!fs.existsSync(srcPath)) {
    throw new Error(`필수 배포 파일이 없습니다: ${entry}`);
  }
  copyRecursive(srcPath, path.join(distDir, entry));
}

// GitHub Pages에서 Jekyll 처리를 건너뛰도록 .nojekyll 생성
fs.writeFileSync(path.join(distDir, '.nojekyll'), '');

const { fileCount, totalBytes, files } = collectStats(distDir);
console.log(`✅ dist/ 정적 배포 패키지 빌드 완료 (${fileCount}개 파일, ${(totalBytes / 1024).toFixed(1)} KB)`);
for (const f of files) {
  console.log(`  - ${f.rel} (${(f.size / 1024).toFixed(1)} KB)`);
}
