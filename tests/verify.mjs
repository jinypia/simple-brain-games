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

      // 결정론성
      assert.deepEqual(genA.puzzle, genB.puzzle, `스도쿠 ${level} 시드 ${seed} 퍼즐 불일치`);
      assert.deepEqual(genA.solution, genB.solution, `스도쿠 ${level} 시드 ${seed} 해답 불일치`);

      // 해답 행/열/박스 유효성
      assert.equal(
        isValidSolution(genA.solution, cfg.size, cfg.boxRows, cfg.boxCols),
        true,
        `스도쿠 ${level} 시드 ${seed} 해답이 유효하지 않습니다`
      );

      // 고정 숫자 일치 및 빈칸 수 검증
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

      // 유일해 검증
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
    assert.ok(
      item.type === 'proverb' || item.type === 'idiom',
      `유효하지 않은 타입: ${item.id}`
    );
    assert.ok(
      item.questionWithBlank.includes('____'),
      `빈칸(____) 누락: ${item.id}`
    );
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

  pass(`속담 ${proverbs.length}문항 + 사자성어 ${idioms.length}문항 (총 ${PROVERB_DATA.length}문항) 무결성 및 시드 추출 통과`);
}

console.log('\n=== 5. 전체 프로젝트 금기어 0건 검사 ===');
{
  // 리터럴 문자열을 코드에 남기지 않도록 유니코드 코드포인트로 조합
  const blockedWords = [
    String.fromCharCode(0xce58, 0xb9e4),
    String.fromCharCode(0xc778, 0xc9c0, 0xc7a5, 0xc560),
    String.fromCharCode(0xc758, 0xb8cc),
    String.fromCharCode(0xce58, 0xb8cc),
    String.fromCharCode(0xc608, 0xbc29),
  ];

  const textExts = new Set(['.html', '.css', '.js', '.mjs', '.json', '.md', '.txt', '.svg']);
  const hits = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === '.git' || entry.name === 'node_modules') continue;
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (textExts.has(path.extname(entry.name).toLowerCase())) {
        const content = fs.readFileSync(fullPath, 'utf8');
        for (const word of blockedWords) {
          if (content.includes(word)) {
            hits.push(`${path.relative(projectRoot, fullPath)} -> ${word}`);
          }
        }
      }
    }
  }

  walk(projectRoot);
  assert.equal(hits.length, 0, `금기어 발견:\n${hits.join('\n')}`);
  pass('전체 프로젝트 텍스트 파일 금기어 0건 확인');
}

console.log(`\n✅ 모든 자동 검증 통과! (총 ${passedChecks}개 검증 묶음 통과)`);
