import { createRng, normalizeSeed, pickInt, shuffle } from '../prng.js';

export const SUDOKU_LEVELS = {
  '4': {
    level: '4',
    label: '쉬움 4×4',
    shortLabel: '4×4 쉬움',
    description: '2×2 네모 칸으로 가볍게 시작해요',
    size: 4,
    boxRows: 2,
    boxCols: 2,
    targetBlanks: 7,
  },
  '6': {
    level: '6',
    label: '보통 6×6',
    shortLabel: '6×6 보통',
    description: '2×3 네모 칸으로 적당히 즐겨요',
    size: 6,
    boxRows: 2,
    boxCols: 3,
    targetBlanks: 16,
  },
  '9': {
    level: '9',
    label: '도전 9×9',
    shortLabel: '9×9 도전',
    description: '3×3 정통 스도쿠 쉬운 난이도예요',
    size: 9,
    boxRows: 3,
    boxCols: 3,
    targetBlanks: 36,
  },
};

export const SUDOKU_PRESET_SEEDS = [
  '20261101',
  '20261102',
  '20261103',
  '20261104',
  '20261105',
  '20261106',
  '20261107',
  '20261108',
  '20261109',
  '20261110',
  '20261111',
  '20261112',
];

const BASE_GRIDS = {
  '4': [
    [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ],
    [
      [1, 2, 3, 4],
      [3, 4, 2, 1],
      [2, 1, 4, 3],
      [4, 3, 1, 2],
    ],
  ],
  '6': [
    [
      [1, 2, 3, 4, 5, 6],
      [4, 5, 6, 1, 2, 3],
      [2, 3, 1, 5, 6, 4],
      [5, 6, 4, 2, 3, 1],
      [3, 1, 2, 6, 4, 5],
      [6, 4, 5, 3, 1, 2],
    ],
    [
      [1, 2, 3, 4, 5, 6],
      [4, 5, 6, 2, 3, 1],
      [2, 3, 1, 5, 6, 4],
      [5, 6, 4, 1, 2, 3],
      [3, 1, 2, 6, 4, 5],
      [6, 4, 5, 3, 1, 2],
    ],
  ],
  '9': [
    [
      [5, 3, 4, 6, 7, 8, 9, 1, 2],
      [6, 7, 2, 1, 9, 5, 3, 4, 8],
      [1, 9, 8, 3, 4, 2, 5, 6, 7],
      [8, 5, 9, 7, 6, 1, 4, 2, 3],
      [4, 2, 6, 8, 5, 3, 7, 9, 1],
      [7, 1, 3, 9, 2, 4, 8, 5, 6],
      [9, 6, 1, 5, 3, 7, 2, 8, 4],
      [2, 8, 7, 4, 1, 9, 6, 3, 5],
      [3, 4, 5, 2, 8, 6, 1, 7, 9],
    ],
    [
      [1, 2, 3, 4, 5, 6, 7, 8, 9],
      [4, 5, 6, 7, 8, 9, 1, 2, 3],
      [7, 8, 9, 1, 2, 3, 4, 5, 6],
      [2, 3, 4, 5, 6, 7, 8, 9, 1],
      [5, 6, 7, 8, 9, 1, 2, 3, 4],
      [8, 9, 1, 2, 3, 4, 5, 6, 7],
      [3, 4, 5, 6, 7, 8, 9, 1, 2],
      [6, 7, 8, 9, 1, 2, 3, 4, 5],
      [9, 1, 2, 3, 4, 5, 6, 7, 8],
    ],
  ],
};

export function normalizeSudokuLevel(level) {
  const key = String(level || '4');
  return SUDOKU_LEVELS[key] ? key : '4';
}

export function cloneGrid(grid) {
  return grid.map((row) => [...row]);
}

export function isValidSolution(grid, size, boxRows, boxCols) {
  if (!Array.isArray(grid) || grid.length !== size) return false;
  const fullMask = (1 << (size + 1)) - 2; // bits 1..size

  for (let r = 0; r < size; r += 1) {
    if (!Array.isArray(grid[r]) || grid[r].length !== size) return false;
    let rowMask = 0;
    let colMask = 0;
    for (let c = 0; c < size; c += 1) {
      const rv = grid[r][c];
      const cv = grid[c][r];
      if (!Number.isInteger(rv) || rv < 1 || rv > size) return false;
      if (!Number.isInteger(cv) || cv < 1 || cv > size) return false;
      rowMask |= 1 << rv;
      colMask |= 1 << cv;
    }
    if (rowMask !== fullMask || colMask !== fullMask) return false;
  }

  for (let br = 0; br < size; br += boxRows) {
    for (let bc = 0; bc < size; bc += boxCols) {
      let boxMask = 0;
      for (let r = br; r < br + boxRows; r += 1) {
        for (let c = bc; c < bc + boxCols; c += 1) {
          boxMask |= 1 << grid[r][c];
        }
      }
      if (boxMask !== fullMask) return false;
    }
  }

  return true;
}

export function countSolutions(puzzle, size, boxRows, boxCols, limit = 2) {
  const board = cloneGrid(puzzle);
  const rowUsed = new Array(size).fill(0);
  const colUsed = new Array(size).fill(0);
  const numBoxCols = size / boxCols;
  const boxUsed = new Array(size).fill(0);
  const blanks = [];

  const getBoxIdx = (r, c) => Math.floor(r / boxRows) * numBoxCols + Math.floor(c / boxCols);

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const val = board[r][c];
      if (val === 0) {
        blanks.push([r, c]);
      } else {
        const bit = 1 << val;
        const b = getBoxIdx(r, c);
        if ((rowUsed[r] & bit) || (colUsed[c] & bit) || (boxUsed[b] & bit)) {
          return 0;
        }
        rowUsed[r] |= bit;
        colUsed[c] |= bit;
        boxUsed[b] |= bit;
      }
    }
  }

  const fullCandidates = (1 << (size + 1)) - 2;
  let solutions = 0;

  function popcount(mask) {
    let n = mask;
    let count = 0;
    while (n) {
      n &= n - 1;
      count += 1;
    }
    return count;
  }

  function backtrack(startIdx) {
    if (solutions >= limit) return;
    if (startIdx === blanks.length) {
      solutions += 1;
      return;
    }

    // MRV: 후보 숫자가 가장 적은 빈칸을 먼저 선택
    let bestIdx = startIdx;
    let bestMask = 0;
    let bestCount = size + 1;

    for (let i = startIdx; i < blanks.length; i += 1) {
      const [r, c] = blanks[i];
      const b = getBoxIdx(r, c);
      const avail = fullCandidates & ~(rowUsed[r] | colUsed[c] | boxUsed[b]);
      if (avail === 0) return;
      const cnt = popcount(avail);
      if (cnt < bestCount) {
        bestCount = cnt;
        bestMask = avail;
        bestIdx = i;
        if (cnt === 1) break;
      }
    }

    [blanks[startIdx], blanks[bestIdx]] = [blanks[bestIdx], blanks[startIdx]];
    const [r, c] = blanks[startIdx];
    const b = getBoxIdx(r, c);

    let mask = bestMask;
    while (mask && solutions < limit) {
      const bit = mask & -mask;
      mask ^= bit;
      rowUsed[r] |= bit;
      colUsed[c] |= bit;
      boxUsed[b] |= bit;

      backtrack(startIdx + 1);

      rowUsed[r] ^= bit;
      colUsed[c] ^= bit;
      boxUsed[b] ^= bit;
    }

    [blanks[startIdx], blanks[bestIdx]] = [blanks[bestIdx], blanks[startIdx]];
  }

  backtrack(0);
  return solutions;
}

function buildSeededSolution(config, rng) {
  const { level, size, boxRows, boxCols } = config;
  const templates = BASE_GRIDS[level];
  const base = templates[pickInt(templates.length, rng)];

  // 1. 숫자 치환 (1..size 순열)
  const digits = shuffle(
    Array.from({ length: size }, (_, i) => i + 1),
    rng
  );

  // 2. 행 블록(band) 및 블록 내 행 순열
  const bandCount = size / boxRows;
  const bandOrder = shuffle(
    Array.from({ length: bandCount }, (_, i) => i),
    rng
  );
  const rowOrder = [];
  for (const band of bandOrder) {
    const innerRows = shuffle(
      Array.from({ length: boxRows }, (_, i) => band * boxRows + i),
      rng
    );
    rowOrder.push(...innerRows);
  }

  // 3. 열 블록(stack) 및 블록 내 열 순열
  const stackCount = size / boxCols;
  const stackOrder = shuffle(
    Array.from({ length: stackCount }, (_, i) => i),
    rng
  );
  const colOrder = [];
  for (const stack of stackOrder) {
    const innerCols = shuffle(
      Array.from({ length: boxCols }, (_, i) => stack * boxCols + i),
      rng
    );
    colOrder.push(...innerCols);
  }

  let transformed = Array.from({ length: size }, (_, r) =>
    Array.from({ length: size }, (_, c) => digits[base[rowOrder[r]][colOrder[c]] - 1])
  );

  // 4. 정사각형 박스(4×4, 9×9)는 50% 확률로 전치 변환
  if (boxRows === boxCols && rng() < 0.5) {
    transformed = Array.from({ length: size }, (_, r) =>
      Array.from({ length: size }, (_, c) => transformed[c][r])
    );
  }

  return transformed;
}

/**
 * 시드와 난이도로 결정론적 + 유일해 보장 스도쿠 퍼즐 생성
 */
export function generateSudokuPuzzle(levelInput, seedInput) {
  const level = normalizeSudokuLevel(levelInput);
  const seed = normalizeSeed(seedInput);
  const config = SUDOKU_LEVELS[level];
  const rng = createRng(`sudoku:${level}:${seed}`);

  const solution = buildSeededSolution(config, rng);
  const puzzle = cloneGrid(solution);

  const allCells = [];
  for (let r = 0; r < config.size; r += 1) {
    for (let c = 0; c < config.size; c += 1) {
      allCells.push([r, c]);
    }
  }
  const order = shuffle(allCells, rng);

  let blanks = 0;
  for (const [r, c] of order) {
    if (blanks >= config.targetBlanks) break;
    const backup = puzzle[r][c];
    puzzle[r][c] = 0;

    if (countSolutions(puzzle, config.size, config.boxRows, config.boxCols, 2) === 1) {
      blanks += 1;
    } else {
      puzzle[r][c] = backup;
    }
  }

  return {
    level,
    seed,
    config,
    puzzle,
    solution,
    blankCount: blanks,
  };
}

/**
 * 입력한 숫자가 현재 보드에서 어떤 규칙과 충돌하는지 친절한 안내 문구 반환
 */
export function getConflictReason(board, row, col, num, config) {
  const { size, boxRows, boxCols } = config;
  for (let c = 0; c < size; c += 1) {
    if (c !== col && board[row][c] === num) {
      return `가로줄에 이미 ${num}이(가) 있어요. 다른 숫자를 골라볼까요?`;
    }
  }
  for (let r = 0; r < size; r += 1) {
    if (r !== row && board[r][col] === num) {
      return `세로줄에 이미 ${num}이(가) 있어요. 다른 숫자를 골라볼까요?`;
    }
  }
  const startR = Math.floor(row / boxRows) * boxRows;
  const startC = Math.floor(col / boxCols) * boxCols;
  for (let r = startR; r < startR + boxRows; r += 1) {
    for (let c = startC; c < startC + boxCols; c += 1) {
      if ((r !== row || c !== col) && board[r][c] === num) {
        return `작은 네모 칸에 이미 ${num}이(가) 있어요. 다른 숫자를 넣어보세요.`;
      }
    }
  }
  return `이 자리에는 다른 숫자가 들어가요. 천천히 다시 골라보세요.`;
}
