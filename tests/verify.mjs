import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  SUDOKU_LEVELS,
  SUDOKU_PRESET_SEEDS,
  countSolutions,
  generateSudokuPuzzle,
  isValidSolution,
} from '../js/data/sudoku.js';
import { HWATU_CARDS, HWATU_LEVELS, generateHwatuDeck } from '../js/data/hwatu.js';
import { PROVERB_DATA, PROVERB_MODES, generateProverbRound } from '../js/data/proverbs.js';
import { createRng, shuffle } from '../js/prng.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');

let passedChecks = 0;

function pass(label) {
  passedChecks += 1;
  console.log(`  [PASS] ${label}`);
}

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.length > 24 && buf.subarray(0, 8).equals(pngSig), `유효한 PNG가 아닙니다: ${filePath}`);
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height, bytes: buf.length };
}

console.log('=== 1. 시드 PRNG 결정론적 동일성 검증 ===');
{
  const r1 = createRng('20261128');
  const r2 = createRng('20261128');
  const seq1 = Array.from({ length: 20 }, () => r1());
  const seq2 = Array.from({ length: 20 }, () => r2());
  assert.deepEqual(seq1, seq2, '같은 시드는 동일한 난수열을 반환해야 합니다');

  const r3 = createRng('20261129');
  const seq3 = Array.from({ length: 20 }, () => r3());
  assert.notDeepEqual(seq1, seq3, '다른 시드는 다른 난수열을 반환해야 합니다');

  const base = [1, 2, 3, 4, 5, 6, 7, 8];
  const s1 = shuffle(base, createRng('seed-abc'));
  const s2 = shuffle(base, createRng('seed-abc'));
  assert.deepEqual(s1, s2, '같은 시드 셔플은 동일해야 합니다');
  pass('PRNG 난수열 및 셔플 결정론적 동일성 확인');
}

console.log('\n=== 2. 스도쿠 전 난이도·시드 무결성 및 유일해 검증 ===');
{
  for (const level of Object.keys(SUDOKU_LEVELS)) {
    const cfg = SUDOKU_LEVELS[level];
    assert.ok(SUDOKU_PRESET_SEEDS.length >= 10, '프리셋 시드가 10개 이상이어야 합니다');

    for (const seed of SUDOKU_PRESET_SEEDS) {
      const genA = generateSudokuPuzzle(level, seed);
      const genB = generateSudokuPuzzle(level, seed);

      assert.deepEqual(genA.puzzle, genB.puzzle, `스도쿠 ${level} 시드 ${seed} 퍼즐 불일치`);
      assert.deepEqual(genA.solution, genB.solution, `스도쿠 ${level} 시드 ${seed} 해답 불일치`);

      assert.equal(
        isValidSolution(genA.solution, cfg.size, cfg.boxRows, cfg.boxCols),
        true,
        `스도쿠 ${level} 시드 ${seed} 해답이 유효하지 않습니다`
      );

      let blanks = 0;
      for (let r = 0; r < cfg.size; r += 1) {
        for (let c = 0; c < cfg.size; c += 1) {
          const v = genA.puzzle[r][c];
          if (v === 0) {
            blanks += 1;
          } else {
            assert.equal(
              v,
              genA.solution[r][c],
              `스도쿠 ${level} 시드 ${seed} (${r},${c}) 고정 숫자가 해답과 다릅니다`
            );
          }
        }
      }
      assert.ok(blanks > 0, `스도쿠 ${level} 시드 ${seed}에 빈칸이 없습니다`);

      const solCount = countSolutions(genA.puzzle, cfg.size, cfg.boxRows, cfg.boxCols, 2);
      assert.equal(
        solCount,
        1,
        `스도쿠 ${level} 시드 ${seed}의 해답 수가 ${solCount}개입니다 (1개여야 함)`
      );
    }
    pass(`스도쿠 ${cfg.label}: ${SUDOKU_PRESET_SEEDS.length}개 시드 유효성·정답 일치·유일해 통과`);
  }
}

console.log('\n=== 3. 화투 그림 짝맞추기 데이터·덱 결정론성 검증 ===');
{
  assert.ok(HWATU_CARDS.length >= 8, `화투 카드 종류는 8쌍 이상이어야 함 (현재 ${HWATU_CARDS.length})`);
  const ids = new Set();
  for (const card of HWATU_CARDS) {
    assert.ok(card.id && !ids.has(card.id), `중복 화투 카드 ID: ${card.id}`);
    ids.add(card.id);
    assert.ok(card.name && card.name.length >= 3, `화투 패 이름 누락: ${card.id}`);
    assert.ok(card.svg.includes('<svg') && card.svg.includes('</svg>'), `SVG 누락: ${card.id}`);
  }

  for (const level of Object.keys(HWATU_LEVELS)) {
    const cfg = HWATU_LEVELS[level];
    const deckA = generateHwatuDeck(level, '20261128');
    const deckB = generateHwatuDeck(level, '20261128');
    assert.deepEqual(
      deckA.deck.map((c) => c.uid),
      deckB.deck.map((c) => c.uid),
      `화투 ${level}장 같은 시드 배치 불일치`
    );
    assert.equal(deckA.deck.length, cfg.pairs * 2, `화투 ${level}장 카드 개수 오류`);

    const counts = new Map();
    for (const c of deckA.deck) {
      counts.set(c.id, (counts.get(c.id) || 0) + 1);
    }
    assert.equal(counts.size, cfg.pairs, `화투 ${level}장 쌍 개수 오류`);
    for (const [id, cnt] of counts.entries()) {
      assert.equal(cnt, 2, `화투 카드 ${id}는 정확히 2장이어야 합니다`);
    }
  }
  pass(`화투 민화투 SVG ${HWATU_CARDS.length}종 및 전 난이도 덱 결정론성 통과`);
}

console.log('\n=== 4. 속담·사자성어 데이터 무결성 및 시드 추출 검증 ===');
{
  const proverbs = PROVERB_DATA.filter((x) => x.type === 'proverb');
  const idioms = PROVERB_DATA.filter((x) => x.type === 'idiom');
  assert.ok(proverbs.length >= 35, `속담은 35문항 이상이어야 함 (현재 ${proverbs.length})`);
  assert.ok(idioms.length >= 25, `사자성어는 25문항 이상이어야 함 (현재 ${idioms.length})`);
  assert.ok(PROVERB_DATA.length >= 60, `총 60문항 이상이어야 함 (현재 ${PROVERB_DATA.length})`);

  const seenIds = new Set();
  const seenQuestions = new Set();

  for (const item of PROVERB_DATA) {
    assert.ok(item.id && !seenIds.has(item.id), `중복 문항 ID: ${item.id}`);
    seenIds.add(item.id);
    assert.ok(item.type === 'proverb' || item.type === 'idiom', `유효하지 않은 타입: ${item.id}`);
    assert.ok(item.questionWithBlank.includes('____'), `빈칸(____) 누락: ${item.id}`);
    assert.ok(!seenQuestions.has(item.questionWithBlank), `중복 문제: ${item.id}`);
    seenQuestions.add(item.questionWithBlank);

    assert.ok(Array.isArray(item.choices) && item.choices.length === 4, `선택지 4개 필수: ${item.id}`);
    const uniqueChoices = new Set(item.choices);
    assert.equal(uniqueChoices.size, 4, `선택지 중복 발생: ${item.id}`);
    assert.ok(
      Number.isInteger(item.answerIndex) && item.answerIndex >= 0 && item.answerIndex <= 3,
      `정답 인덱스 범위 오류: ${item.id}`
    );
    assert.equal(
      item.choices[item.answerIndex],
      item.blankAnswer,
      `choices[answerIndex]와 blankAnswer 불일치: ${item.id}`
    );
    assert.ok(
      typeof item.explanation === 'string' && item.explanation.trim().length >= 10,
      `뜻풀이 누락: ${item.id}`
    );
  }

  for (const mode of Object.keys(PROVERB_MODES)) {
    const rA = generateProverbRound(mode, '20261128');
    const rB = generateProverbRound(mode, '20261128');
    assert.equal(rA.questions.length, 10, `모드 ${mode}는 10문제여야 합니다`);
    assert.deepEqual(
      rA.questions.map((q) => q.id),
      rB.questions.map((q) => q.id),
      `모드 ${mode} 같은 시드 추출 불일치`
    );
    const uniqueRoundIds = new Set(rA.questions.map((q) => q.id));
    assert.equal(uniqueRoundIds.size, 10, `모드 ${mode} 라운드 내 중복 문항`);
  }

  pass(
    `속담 ${proverbs.length}문항 + 사자성어 ${idioms.length}문항 (총 ${PROVERB_DATA.length}문항) 무결성 및 시드 추출 통과`
  );
}

console.log('\n=== 5. 프로덕션 OG·PWA·배포 설정 무결성 검증 ===');
{
  const ogDim = readPngDimensions(path.join(projectRoot, 'assets/og-image.png'));
  assert.equal(ogDim.width, 1200, 'og-image.png 너비는 1200px이어야 합니다');
  assert.equal(ogDim.height, 630, 'og-image.png 높이는 630px이어야 합니다');

  const icon192 = readPngDimensions(path.join(projectRoot, 'assets/icon-192.png'));
  assert.equal(icon192.width, 192);
  assert.equal(icon192.height, 192);

  const icon512 = readPngDimensions(path.join(projectRoot, 'assets/icon-512.png'));
  assert.equal(icon512.width, 512);
  assert.equal(icon512.height, 512);

  const favSvg = fs.readFileSync(path.join(projectRoot, 'assets/favicon.svg'), 'utf8');
  assert.ok(favSvg.includes('<svg') && favSvg.includes('</svg>'), 'favicon.svg 형식 확인');

  const manifest = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'manifest.webmanifest'), 'utf8')
  );
  assert.equal(manifest.id, './');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.name, '반짝 두뇌 놀이터');
  assert.equal(manifest.short_name, '두뇌놀이터');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.background_color, '#FFFDF7');
  assert.equal(manifest.theme_color, '#1B6B4A');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
  for (const icon of manifest.icons) {
    const rel = icon.src.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(projectRoot, rel)), `manifest 아이콘 파일 누락: ${icon.src}`);
  }

  const pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'simple-brain-games');
  assert.equal(pkg.homepage, 'https://jinypia.github.io/simple-brain-games/');

  const adsenseSrc =
    'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9378823482882988';
  const indexHtml = fs.readFileSync(path.join(projectRoot, 'index.html'), 'utf8');
  for (const requiredMeta of [
    'rel="canonical"',
    'og:type',
    'og:url',
    'og:title',
    'og:description',
    'og:image',
    'og:locale',
    'ko_KR',
    'twitter:card',
    'summary_large_image',
    'https://jinypia.github.io/simple-brain-games/',
    'https://jinypia.github.io/simple-brain-games/assets/og-image.png',
    './assets/favicon.svg',
    './manifest.webmanifest',
    './css/styles.css',
    './js/app.js',
    adsenseSrc,
    '로그인·서버 저장 없이 내 기기에만 안전하게 기록됩니다',
  ]) {
    assert.ok(indexHtml.includes(requiredMeta), `index.html 필수 메타/문구 누락: ${requiredMeta}`);
  }

  const headMatch = indexHtml.match(/<head>([\s\S]*?)<\/head>/i);
  assert.ok(headMatch, 'index.html <head> 영역을 찾을 수 없습니다');
  assert.ok(
    headMatch[1].includes(adsenseSrc) && headMatch[1].includes('crossorigin="anonymous"'),
    'index.html <head> 영역에 Google AdSense 스크립트(ca-pub-9378823482882988)가 올바르게 포함되어야 합니다'
  );

  const sitemapXml = fs.readFileSync(path.join(projectRoot, 'sitemap.xml'), 'utf8');
  assert.ok(
    sitemapXml.includes('https://jinypia.github.io/simple-brain-games/'),
    'sitemap.xml 배포 URL 불일치'
  );
  const robotsTxt = fs.readFileSync(path.join(projectRoot, 'robots.txt'), 'utf8');
  assert.ok(
    robotsTxt.includes('https://jinypia.github.io/simple-brain-games/sitemap.xml'),
    'robots.txt Sitemap URL 불일치'
  );

  const swSrc = fs.readFileSync(path.join(projectRoot, 'sw.js'), 'utf8');
  assert.ok(swSrc.includes('CACHE_NAME'), 'sw.js 캐시 버전 키 누락');
  assert.ok(swSrc.includes('simple-brain-games-v3'), 'sw.js 캐시 버전명 확인');
  assert.ok(
    swSrc.includes('url.origin !== self.location.origin'),
    'sw.js 외부 도메인(cross-origin) 네트워크 통과 가드 누락'
  );
  const precacheMatches = [...swSrc.matchAll(/'(\.\/[^']+)'/g)].map((m) => m[1]);
  assert.ok(precacheMatches.length >= 15, 'sw.js 프리캐시 목록 부족');
  for (const entry of precacheMatches) {
    if (entry === './') continue;
    const rel = entry.replace(/^\.\//, '');
    assert.ok(fs.existsSync(path.join(projectRoot, rel)), `sw.js 프리캐시 대상 파일 없음: ${entry}`);
  }

  const expectedAdsTxtLine = 'google.com, pub-9378823482882988, DIRECT, f08c47fec0942fa0';
  const adsTxtPath = path.join(projectRoot, 'ads.txt');
  assert.ok(fs.existsSync(adsTxtPath), '루트 ads.txt 파일이 존재해야 합니다');
  const adsTxt = fs.readFileSync(adsTxtPath, 'utf8');
  assert.equal(
    adsTxt,
    `${expectedAdsTxtLine}\n`,
    '루트 ads.txt 내용이 정확한 Google AdSense 레코드(1줄+개행)와 일치해야 합니다'
  );

  for (const deployFile of [
    '_headers',
    'ads.txt',
    'robots.txt',
    'sitemap.xml',
    'DEPLOY.md',
    'scripts/build-static.mjs',
    '.github/workflows/deploy-pages.yml',
  ]) {
    assert.ok(fs.existsSync(path.join(projectRoot, deployFile)), `배포 설정 파일 누락: ${deployFile}`);
  }

  const distDir = path.join(projectRoot, 'dist');
  if (fs.existsSync(distDir)) {
    for (const mustHave of [
      'index.html',
      'manifest.webmanifest',
      'sw.js',
      '_headers',
      'ads.txt',
      'robots.txt',
      'sitemap.xml',
      '.nojekyll',
      'assets/og-image.png',
      'assets/favicon.svg',
      'assets/icon-192.png',
      'assets/icon-512.png',
      'css/styles.css',
      'js/app.js',
    ]) {
      assert.ok(fs.existsSync(path.join(distDir, mustHave)), `dist/ 필수 파일 누락: ${mustHave}`);
    }
    for (const mustExclude of ['server.js', 'tests', 'scripts', 'README.md', 'DEPLOY.md', 'package.json']) {
      assert.equal(
        fs.existsSync(path.join(distDir, mustExclude)),
        false,
        `dist/에 개발 파일이 포함되면 안 됩니다: ${mustExclude}`
      );
    }
    const distIndexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.ok(
      distIndexHtml.includes(adsenseSrc) && distIndexHtml.includes('crossorigin="anonymous"'),
      'dist/index.html에 Google AdSense 스크립트(ca-pub-9378823482882988)가 포함되어야 합니다'
    );
    const distAdsTxt = fs.readFileSync(path.join(distDir, 'ads.txt'), 'utf8');
    assert.equal(
      distAdsTxt,
      `${expectedAdsTxtLine}\n`,
      'dist/ads.txt 내용이 정확한 Google AdSense 레코드(1줄+개행)와 일치해야 합니다'
    );
  }

  pass('OG 이미지(1200×630)·PWA 아이콘·manifest·SW 프리캐시·배포 설정 무결성 통과');
}

console.log('\n=== 6. 전체 프로젝트 금기어 및 구 프로젝트명 잔여 0건 검사 ===');
{
  const blockedWords = [
    String.fromCharCode(0xce58, 0xb9e4),
    String.fromCharCode(0xc778, 0xc9c0, 0xc7a5, 0xc560),
    String.fromCharCode(0xc758, 0xb8cc),
    String.fromCharCode(0xce58, 0xb8cc),
    String.fromCharCode(0xc608, 0xbc29),
  ];
  const legacySlug = `${String.fromCharCode(115, 101, 110, 105, 111, 114)}-brain-games`;

  const textExts = new Set([
    '.html',
    '.css',
    '.js',
    '.mjs',
    '.json',
    '.webmanifest',
    '.md',
    '.txt',
    '.svg',
    '.xml',
    '.yml',
    '.yaml',
  ]);
  const textNames = new Set(['_headers']);
  const hits = [];
  const legacyHits = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (
        textNames.has(entry.name) ||
        textExts.has(path.extname(entry.name).toLowerCase())
      ) {
        const content = fs.readFileSync(fullPath, 'utf8');
        for (const word of blockedWords) {
          if (content.includes(word)) {
            hits.push(`${path.relative(projectRoot, fullPath)} -> ${word}`);
          }
        }
        if (content.toLowerCase().includes(legacySlug)) {
          legacyHits.push(`${path.relative(projectRoot, fullPath)} -> ${legacySlug}`);
        }
      }
    }
  }

  walk(projectRoot);
  assert.equal(hits.length, 0, `금기어 발견:\n${hits.join('\n')}`);
  assert.equal(legacyHits.length, 0, `구 프로젝트명 잔여 발견:\n${legacyHits.join('\n')}`);
  pass('전체 프로젝트(배포 설정·dist 포함) 금기어 0건 및 구 프로젝트명 잔여 0건 확인');
}

console.log(`\n✅ 모든 자동 검증 통과! (총 ${passedChecks}개 검증 묶음 통과)`);
