import { createRng, normalizeSeed, shuffle } from '../prng.js';

export const HWATU_LEVELS = {
  '8': {
    level: '8',
    label: '쉬움 8장 (4×2)',
    shortLabel: '8장 쉬움',
    pairs: 4,
    cols: 4,
    rows: 2,
  },
  '12': {
    level: '12',
    label: '보통 12장 (4×3)',
    shortLabel: '12장 보통',
    pairs: 6,
    cols: 4,
    rows: 3,
  },
  '16': {
    level: '16',
    label: '도전 16장 (4×4)',
    shortLabel: '16장 도전',
    pairs: 8,
    cols: 4,
    rows: 4,
  },
};

export function normalizeHwatuLevel(level) {
  const key = String(level || '8');
  return HWATU_LEVELS[key] ? key : '8';
}

function kwangSeal(x = 18, y = 20) {
  return `
    <circle cx="${x}" cy="${y}" r="11" fill="#C81D25" stroke="#FDE68A" stroke-width="1.8" />
    <text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="900" fill="#FFFBEB">光</text>
  `;
}

export const HWATU_CARDS = [
  {
    id: 'jan',
    month: 1,
    name: '1월 송학광',
    subtitle: '소나무와 학',
    svg: `
      <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-svg">
        <rect x="2" y="2" width="116" height="140" rx="8" fill="#FFF8EB" stroke="#C81D25" stroke-width="4" />
        <!-- 붉은 해 -->
        <circle cx="84" cy="34" r="21" fill="#DC2626" />
        <!-- 소나무 가지 -->
        <path d="M12 138 C22 104, 34 80, 18 46" stroke="#5C3A21" stroke-width="10" fill="none" stroke-linecap="round" />
        <path d="M22 74 C44 68, 60 56, 78 58" stroke="#5C3A21" stroke-width="7" fill="none" stroke-linecap="round" />
        <!-- 솔잎 뭉치 -->
        <ellipse cx="26" cy="40" rx="22" ry="13" fill="#166534" />
        <ellipse cx="48" cy="54" rx="20" ry="11" fill="#15803D" />
        <ellipse cx="82" cy="56" rx="18" ry="10" fill="#166534" />
        <path d="M10 38 L42 38 M20 32 L32 46 M38 52 L58 52 M72 55 L92 55" stroke="#86EFAC" stroke-width="1.6" stroke-linecap="round" />
        <!-- 학 (두루미) -->
        <ellipse cx="78" cy="108" rx="24" ry="14" fill="#FFFFFF" stroke="#1F2937" stroke-width="2" />
        <path d="M62 114 C72 118, 92 118, 102 108 L92 122 L66 122 Z" fill="#1F2937" />
        <path d="M60 104 C50 96, 52 80, 62 76" stroke="#FFFFFF" stroke-width="8" fill="none" stroke-linecap="round" />
        <path d="M60 104 C50 96, 52 80, 62 76" stroke="#1F2937" stroke-width="2" fill="none" stroke-linecap="round" />
        <circle cx="63" cy="75" r="6" fill="#FFFFFF" stroke="#1F2937" stroke-width="1.8" />
        <circle cx="64" cy="72" r="2.6" fill="#DC2626" />
        <polygon points="68,74 82,77 68,79" fill="#F59E0B" stroke="#1F2937" stroke-width="1" />
        <line x1="72" y1="122" x2="70" y2="138" stroke="#1F2937" stroke-width="2.4" />
        <line x1="84" y1="122" x2="86" y2="138" stroke="#1F2937" stroke-width="2.4" />
        ${kwangSeal(22, 22)}
      </svg>
    `,
  },
  {
    id: 'mar',
    month: 3,
    name: '3월 벚꽃광',
    subtitle: '벚꽃과 장막',
    svg: `
      <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-svg">
        <rect x="2" y="2" width="116" height="140" rx="8" fill="#FFF7F8" stroke="#C81D25" stroke-width="4" />
        <!-- 벚꽃 가지 -->
        <path d="M10 44 Q52 24 108 38" stroke="#4B2E1E" stroke-width="6" fill="none" stroke-linecap="round" />
        <path d="M46 32 Q66 56 96 64" stroke="#4B2E1E" stroke-width="4.5" fill="none" stroke-linecap="round" />
        <!-- 벚꽃 송이들 -->
        <g fill="#F472B6" stroke="#BE185D" stroke-width="1.2">
          <circle cx="38" cy="30" r="8" /><circle cx="48" cy="24" r="8" /><circle cx="52" cy="35" r="8" /><circle cx="39" cy="40" r="7" />
          <circle cx="82" cy="32" r="8" /><circle cx="93" cy="28" r="8" /><circle cx="94" cy="40" r="8" /><circle cx="82" cy="43" r="7" />
          <circle cx="64" cy="58" r="8" /><circle cx="75" cy="54" r="8" /><circle cx="76" cy="66" r="8" /><circle cx="64" cy="68" r="7" />
        </g>
        <circle cx="45" cy="32" r="4" fill="#FDE047" />
        <circle cx="88" cy="35" r="4" fill="#FDE047" />
        <circle cx="70" cy="61" r="4" fill="#FDE047" />
        <!-- 전통 장막(만막) -->
        <rect x="10" y="92" width="100" height="44" rx="4" fill="#DC2626" stroke="#7F1D1D" stroke-width="2" />
        <path d="M10 92 Q35 110 60 92 Q85 110 110 92" fill="#FEF3C7" stroke="#1E3A8A" stroke-width="3" />
        <rect x="24" y="106" width="14" height="30" fill="#1E3A8A" />
        <rect x="53" y="106" width="14" height="30" fill="#F59E0B" />
        <rect x="82" y="106" width="14" height="30" fill="#1E3A8A" />
        <circle cx="60" cy="92" r="5" fill="#FDE047" stroke="#92400E" stroke-width="1.5" />
        ${kwangSeal(22, 22)}
      </svg>
    `,
  },
  {
    id: 'may',
    month: 5,
    name: '5월 난초',
    subtitle: '창포와 다리',
    svg: `
      <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-svg">
        <rect x="2" y="2" width="116" height="140" rx="8" fill="#F0F9FF" stroke="#C81D25" stroke-width="4" />
        <!-- 물결 -->
        <rect x="6" y="96" width="108" height="42" rx="4" fill="#93C5FD" />
        <path d="M14 114 Q28 108 42 114 T70 114 T98 114" stroke="#1D4ED8" stroke-width="2.5" fill="none" />
        <path d="M22 128 Q38 122 54 128 T86 128" stroke="#1E40AF" stroke-width="2" fill="none" />
        <!-- 팔교 나무다리 -->
        <polygon points="8,108 74,78 96,86 30,122" fill="#D97706" stroke="#78350F" stroke-width="2.5" />
        <polygon points="56,88 112,102 112,116 48,98" fill="#F59E0B" stroke="#78350F" stroke-width="2.5" />
        <!-- 창포/난초 잎 -->
        <path d="M26 112 Q18 64 34 26 Q34 68 38 112 Z" fill="#15803D" />
        <path d="M46 110 Q48 60 66 22 Q60 66 56 110 Z" fill="#166534" />
        <path d="M78 106 Q92 64 102 34 Q96 70 86 106 Z" fill="#15803D" />
        <!-- 보라색 창포 꽃 -->
        <g fill="#6D28D9" stroke="#3B0764" stroke-width="1.4">
          <ellipse cx="36" cy="36" rx="11" ry="15" transform="rotate(-15 36 36)" />
          <ellipse cx="48" cy="38" rx="10" ry="13" transform="rotate(20 48 38)" />
          <ellipse cx="78" cy="42" rx="11" ry="15" transform="rotate(-10 78 42)" />
          <ellipse cx="90" cy="45" rx="10" ry="13" transform="rotate(18 90 45)" />
        </g>
        <circle cx="42" cy="38" r="4.5" fill="#FDE047" />
        <circle cx="84" cy="44" r="4.5" fill="#FDE047" />
      </svg>
    `,
  },
  {
    id: 'aug',
    month: 8,
    name: '8월 보름달',
    subtitle: '공산명월과 기러기',
    svg: `
      <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-svg">
        <rect x="2" y="2" width="116" height="140" rx="8" fill="#DC2626" stroke="#991B1B" stroke-width="4" />
        <!-- 크고 밝은 보름달 -->
        <circle cx="54" cy="44" r="28" fill="#FFFDF7" stroke="#FDE68A" stroke-width="2.5" />
        <!-- 기러기 3마리 -->
        <path d="M72 28 Q80 20 88 26 Q94 18 102 24" stroke="#1A1A1A" stroke-width="3.2" fill="none" stroke-linecap="round" />
        <path d="M62 46 Q70 38 78 44 Q84 36 92 42" stroke="#1A1A1A" stroke-width="3" fill="none" stroke-linecap="round" />
        <path d="M78 62 Q86 55 94 61 Q100 54 108 60" stroke="#1A1A1A" stroke-width="2.8" fill="none" stroke-linecap="round" />
        <!-- 공산(검은 언덕) -->
        <path d="M4 138 L4 102 Q36 62 72 86 Q96 102 116 90 L116 138 Z" fill="#18181B" />
        <!-- 은은한 억새 물결 -->
        <path d="M18 134 Q44 106 74 114 T110 112" stroke="#52525B" stroke-width="2.5" fill="none" />
        ${kwangSeal(22, 22)}
      </svg>
    `,
  },
  {
    id: 'sep',
    month: 9,
    name: '9월 국화',
    subtitle: '국화와 술잔',
    svg: `
      <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-svg">
        <rect x="2" y="2" width="116" height="140" rx="8" fill="#FFFBEB" stroke="#C81D25" stroke-width="4" />
        <!-- 국화 잎 -->
        <path d="M18 134 C22 106, 40 94, 52 104 C44 120, 34 132, 18 134 Z" fill="#15803D" />
        <path d="M104 132 C98 102, 78 94, 68 104 C76 118, 86 130, 104 132 Z" fill="#166534" />
        <!-- 붉은 술잔 (국진) -->
        <path d="M32 30 C32 54, 44 64, 60 64 C76 64, 88 54, 88 30 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="2.5" />
        <ellipse cx="60" cy="30" rx="28" ry="8" fill="#FDE68A" stroke="#991B1B" stroke-width="2" />
        <rect x="53" y="62" width="14" height="10" fill="#B91C1C" />
        <ellipse cx="60" cy="74" rx="16" ry="5" fill="#991B1B" />
        <text x="60" y="51" text-anchor="middle" font-size="16" font-weight="900" fill="#FDE047">壽</text>
        <!-- 풍성한 노란 국화꽃 -->
        <g transform="translate(60, 104)">
          <ellipse cx="0" cy="-18" rx="7" ry="14" fill="#F59E0B" />
          <ellipse cx="0" cy="18" rx="7" ry="14" fill="#F59E0B" />
          <ellipse cx="-18" cy="0" rx="14" ry="7" fill="#F59E0B" />
          <ellipse cx="18" cy="0" rx="14" ry="7" fill="#F59E0B" />
          <ellipse cx="-13" cy="-13" rx="7" ry="13" transform="rotate(-45 -13 -13)" fill="#FBBF24" />
          <ellipse cx="13" cy="-13" rx="7" ry="13" transform="rotate(45 13 -13)" fill="#FBBF24" />
          <ellipse cx="-13" cy="13" rx="7" ry="13" transform="rotate(45 -13 13)" fill="#FBBF24" />
          <ellipse cx="13" cy="13" rx="7" ry="13" transform="rotate(-45 13 13)" fill="#FBBF24" />
          <circle cx="0" cy="0" r="11" fill="#D97706" stroke="#FEF3C7" stroke-width="2" />
        </g>
      </svg>
    `,
  },
  {
    id: 'nov',
    month: 11,
    name: '11월 오동광',
    subtitle: '오동나무와 봉황',
    svg: `
      <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-svg">
        <rect x="2" y="2" width="116" height="140" rx="8" fill="#FEFCE8" stroke="#C81D25" stroke-width="4" />
        <!-- 봉황 날개 & 몸통 -->
        <path d="M18 52 Q42 20 62 46 Q82 18 104 48 Q84 62 62 56 Q38 64 18 52 Z" fill="#DC2626" stroke="#92400E" stroke-width="2" />
        <path d="M26 48 Q44 30 60 48 Q78 30 96 46" stroke="#FDE047" stroke-width="4" fill="none" stroke-linecap="round" />
        <circle cx="62" cy="40" r="9" fill="#F59E0B" stroke="#78350F" stroke-width="1.8" />
        <polygon points="62,48 56,58 68,58" fill="#FACC15" />
        <!-- 봉황 꼬리 깃 -->
        <path d="M52 56 Q44 74 36 82 M62 56 L62 84 M72 56 Q80 74 88 82" stroke="#15803D" stroke-width="3.5" stroke-linecap="round" />
        <!-- 오동나무 잎 -->
        <path d="M14 136 C12 104, 34 86, 60 98 C86 86, 108 104, 106 136 Z" fill="#18181B" />
        <path d="M60 98 L60 136 M60 112 L34 124 M60 112 L86 124" stroke="#A3E635" stroke-width="2.4" stroke-linecap="round" />
        <!-- 보라 오동꽃 -->
        <circle cx="30" cy="86" r="6" fill="#7E22CE" />
        <circle cx="38" cy="78" r="5" fill="#9333EA" />
        <circle cx="90" cy="86" r="6" fill="#7E22CE" />
        <circle cx="82" cy="78" r="5" fill="#9333EA" />
        ${kwangSeal(22, 22)}
      </svg>
    `,
  },
  {
    id: 'dec',
    month: 12,
    name: '12월 비광',
    subtitle: '우산 선비와 버들',
    svg: `
      <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-svg">
        <rect x="2" y="2" width="116" height="140" rx="8" fill="#EFF6FF" stroke="#C81D25" stroke-width="4" />
        <!-- 빗줄기 -->
        <g stroke="#2563EB" stroke-width="1.8" stroke-linecap="round" opacity="0.7">
          <line x1="20" y1="16" x2="12" y2="38" />
          <line x1="48" y1="12" x2="40" y2="34" />
          <line x1="76" y1="16" x2="68" y2="38" />
          <line x1="102" y1="14" x2="94" y2="36" />
          <line x1="98" y1="54" x2="90" y2="76" />
        </g>
        <!-- 버드나무 가지 -->
        <path d="M108 12 Q86 38 92 84" stroke="#15803D" stroke-width="4" fill="none" />
        <path d="M100 18 Q76 46 80 78" stroke="#16A34A" stroke-width="3" fill="none" />
        <!-- 전통 우산 -->
        <path d="M22 68 Q56 32 90 68 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="2.2" />
        <path d="M38 68 Q56 44 74 68 Z" fill="#FDE047" />
        <line x1="56" y1="42" x2="56" y2="96" stroke="#78350F" stroke-width="3" />
        <!-- 우산 쓴 선비 -->
        <circle cx="56" cy="78" r="8" fill="#FDE68A" stroke="#1F2937" stroke-width="1.8" />
        <path d="M38 126 L46 88 L66 88 L74 126 Z" fill="#1E3A8A" stroke="#111827" stroke-width="2" />
        <!-- 개울과 다리 -->
        <rect x="6" y="124" width="108" height="14" rx="3" fill="#60A5FA" />
        <circle cx="94" cy="118" r="6" fill="#16A34A" stroke="#14532D" stroke-width="1.5" />
        ${kwangSeal(22, 22)}
      </svg>
    `,
  },
  {
    id: 'feb',
    month: 2,
    name: '2월 매조·홍단',
    subtitle: '매화·꾀꼬리·홍단',
    svg: `
      <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-svg">
        <rect x="2" y="2" width="116" height="140" rx="8" fill="#FFFDF5" stroke="#C81D25" stroke-width="4" />
        <!-- 매화 가지 -->
        <path d="M12 108 Q42 74 64 52 Q84 34 106 24" stroke="#451A03" stroke-width="6.5" fill="none" stroke-linecap="round" />
        <path d="M44 72 Q28 54 20 34" stroke="#451A03" stroke-width="4.5" fill="none" stroke-linecap="round" />
        <!-- 홍매화 꽃 -->
        <g fill="#E11D48" stroke="#881337" stroke-width="1.2">
          <circle cx="24" cy="36" r="8" /><circle cx="34" cy="46" r="7" />
          <circle cx="88" cy="30" r="8" /><circle cx="98" cy="40" r="7" />
          <circle cx="24" cy="96" r="7" />
        </g>
        <circle cx="24" cy="36" r="3" fill="#FDE047" />
        <circle cx="88" cy="30" r="3" fill="#FDE047" />
        <!-- 꾀꼬리 -->
        <ellipse cx="62" cy="48" rx="16" ry="10" fill="#FACC15" stroke="#854D0E" stroke-width="1.8" />
        <circle cx="48" cy="42" r="7.5" fill="#FDE047" stroke="#854D0E" stroke-width="1.8" />
        <polygon points="41,42 32,45 41,46" fill="#EA580C" />
        <circle cx="46" cy="41" r="1.8" fill="#111827" />
        <path d="M74 48 L92 40 L86 54 Z" fill="#15803D" />
        <!-- 홍단 띠 -->
        <path d="M18 112 Q60 94 102 114 L98 132 Q60 114 22 130 Z" fill="#DC2626" stroke="#7F1D1D" stroke-width="2" />
        <text x="60" y="121" text-anchor="middle" font-size="13" font-weight="900" fill="#FFFBEB">홍 단</text>
      </svg>
    `,
  },
];

export const HWATU_CARD_BACK_SVG = `
  <svg viewBox="0 0 120 144" aria-hidden="true" class="hwatu-back-svg">
    <rect x="2" y="2" width="116" height="140" rx="8" fill="#B91C1C" stroke="#7F1D1D" stroke-width="4" />
    <rect x="11" y="11" width="98" height="122" rx="5" fill="none" stroke="#FDE68A" stroke-width="2" stroke-dasharray="4 3" />
    <circle cx="60" cy="72" r="24" fill="#991B1B" stroke="#FDE68A" stroke-width="2.5" />
    <text x="60" y="79" text-anchor="middle" font-size="20" font-weight="900" fill="#FEF3C7">화투</text>
  </svg>
`;

/**
 * 시드와 난이도로 결정론적 화투 카드 덱 생성 (짝맞추기용)
 */
export function generateHwatuDeck(levelInput, seedInput) {
  const level = normalizeHwatuLevel(levelInput);
  const seed = normalizeSeed(seedInput);
  const config = HWATU_LEVELS[level];
  const rng = createRng(`hwatu:${level}:${seed}`);

  const chosenTypes = shuffle(HWATU_CARDS, rng).slice(0, config.pairs);
  const doubled = [];
  for (const card of chosenTypes) {
    doubled.push({ ...card, uid: `${card.id}-a` });
    doubled.push({ ...card, uid: `${card.id}-b` });
  }

  const deck = shuffle(doubled, rng);

  return {
    level,
    seed,
    config,
    deck,
  };
}
