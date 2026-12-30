import { LineArtMode } from '../utils/lineArtProcessor';

// User-attached vintage objects saved under /public/assets/aistudio/
export const ASSET_FRUIT_ETCHING =
  '/assets/aistudio/626a75c255e86a875215a35dd15f878a_1ed3924e.jpg';
export const ASSET_CANDLE_PHOTO =
  '/assets/aistudio/19291e2020c43e89b57fdf7e90e8fa59_4362d11f.jpg';
export const ASSET_WINE_SKETCH =
  '/assets/aistudio/79af346a531330e26a840183003503b9_42833d70.jpg';
export const ASSET_PRINCESS_MASK =
  '/assets/aistudio/ac8ec982e56fa16693b2cfd71793e998_fe586454.jpg';

export interface StageObjectItem {
  id: string;
  name: string;
  src: string;
  /** Offset from stage center in percent (-45..45) */
  x: number;
  y: number;
  /** Relative scale multiplier (0.25..2.2) */
  scale: number;
  /** Rotation in degrees (-45..45) */
  rotate: number;
  /** Layer z-order (1..40) */
  zIndex: number;
  /** 'lineart' runs the Canvas blue ink pipeline, 'original' renders raw image */
  renderMode: 'lineart' | 'original';
  /** 'auto' | 'ink' | 'sobel' */
  lineArtMode: LineArtMode;
  /** Line density / threshold (10..95) */
  strength: number;
  /** Contrast multiplier (0.8..2.6) */
  contrast: number;
  /** Optional per-object ink override; falls back to pair.inkColor */
  inkColor?: string;
}

export interface PairCharacterData {
  avatarImage: string | null;
  koreanName: string;
  englishName: string;
  normalAppearance: string;
  appearanceTraits: string;
  fullBodyImage: string | null;
  heightCm: string;
  moeKeyword: string;
  hairColor: string;
  eyeColors: [string, string];
  gallery: [string | null, string | null, string | null];
  memo: string;
}

export interface BlueprintPairItem {
  id: string;
  code: string;
  edition: string;
  title: string;
  subtitle: string;
  dateLabel: string;
  inkColor: string;     // Primary vintage blueprint ink color
  stampColor: string;   // Crimson or deep indigo ink stamp color
  stampText: string;    // e.g. "CONFIDENTIAL", "OPENED", "ARCHIVE"
  objects: StageObjectItem[];
  characterA: PairCharacterData;
  characterB: PairCharacterData;
  updatedAt: string;
}

const STORAGE_KEY = 'bianco_blueprint_pair_archive_v1';

export function createBlankCharacter(overrides?: Partial<PairCharacterData>): PairCharacterData {
  return {
    avatarImage: null,
    koreanName: '이름',
    englishName: 'Name',
    normalAppearance: '여기에 평소 외관 설명을 적어주세요.',
    appearanceTraits: '여기에 외관 특징을 적어주세요.',
    fullBodyImage: null,
    heightCm: '175',
    moeKeyword: '모에화 / 키워드',
    hairColor: '#1E3A8A',
    eyeColors: ['#1D4ED8', '#3B82F6'],
    gallery: [null, null, null],
    memo: '여기에 자유 설명 및 관계성 메모를 적어주세요.',
    ...overrides,
  };
}

export const INITIAL_BLUEPRINT_PAIRS: BlueprintPairItem[] = [
  {
    id: 'pair-01',
    code: 'PAIR 01',
    edition: 'PLATE I · 2024–2026',
    title: 'Bianco',
    subtitle: 'Crack Logs & Pair',
    dateLabel: '14 OCT 2026',
    inkColor: '#1E3A8A',
    stampColor: '#9E2A2B',
    stampText: 'CONFIDENTIAL',
    objects: [
      {
        id: 'obj-p1-fruit',
        name: 'Fruit Bowl Etching',
        src: ASSET_FRUIT_ETCHING,
        x: -14,
        y: -2,
        scale: 1.04,
        rotate: -4,
        zIndex: 8,
        renderMode: 'lineart',
        lineArtMode: 'ink',
        strength: 62,
        contrast: 1.25,
      },
      {
        id: 'obj-p1-wine',
        name: 'Wine & Grapes Sketch',
        src: ASSET_WINE_SKETCH,
        x: 18,
        y: 3,
        scale: 0.94,
        rotate: 4,
        zIndex: 10,
        renderMode: 'lineart',
        lineArtMode: 'ink',
        strength: 68,
        contrast: 1.35,
      },
      {
        id: 'obj-p1-mask',
        name: 'Princess Sleep Mask',
        src: ASSET_PRINCESS_MASK,
        x: 14,
        y: -22,
        scale: 0.56,
        rotate: -12,
        zIndex: 14,
        renderMode: 'lineart',
        lineArtMode: 'ink',
        strength: 58,
        contrast: 1.4,
      },
      {
        id: 'obj-p1-candle',
        name: 'Candle & Pearl Stand',
        src: ASSET_CANDLE_PHOTO,
        x: -24,
        y: 16,
        scale: 0.58,
        rotate: -7,
        zIndex: 12,
        renderMode: 'lineart',
        lineArtMode: 'sobel',
        strength: 68,
        contrast: 1.3,
      },
    ],
    characterA: createBlankCharacter({
      koreanName: '이서진',
      englishName: 'Seojin',
      normalAppearance: '짙은 남색 코트와 얇은 은테 안경, 정갈하게 여민 아이보리 셔츠 차림.',
      appearanceTraits: '왼손에 묻어나는 만년필 잉크 자국과 차분하고 낮은 시선.',
      heightCm: '182',
      moeKeyword: '고양이과 · 청사진 기록관',
      hairColor: '#1E293B',
      eyeColors: ['#1E3A8A', '#3B82F6'],
      memo: '오래된 유리잔과 청사진 잉크 냄새가 배어 있는 기록실의 주인.',
    }),
    characterB: createBlankCharacter({
      koreanName: '윤하늘',
      englishName: 'Haneul',
      normalAppearance: '크림색 가디건과 레이스 칼라, 낡은 가죽 사첼백을 즐겨 멘다.',
      appearanceTraits: '진주 목걸이와 잔잔한 미소, 언제나 곁에 둔 스케치북.',
      heightCm: '174',
      moeKeyword: '리트리버과 · 촛불 수집가',
      hairColor: '#5B4636',
      eyeColors: ['#1D4ED8', '#60A5FA'],
      memo: '밤늦게까지 책상 앞에 앉아 있는 서진을 위해 늘 따뜻한 잔을 건넨다.',
    }),
    updatedAt: new Date().toISOString(),
  },
];

export function loadBlueprintPairs(): BlueprintPairItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_BLUEPRINT_PAIRS;
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_BLUEPRINT_PAIRS;
    const first = parsed[0] as BlueprintPairItem;
    return [
      {
        ...first,
        subtitle:
          !first.subtitle || first.subtitle === 'Midnight Still Life & Pearl Notes'
            ? 'Crack Logs & Pair'
            : first.subtitle,
      },
    ];
  } catch {
    return INITIAL_BLUEPRINT_PAIRS;
  }
}

export function saveBlueprintPairs(pairs: BlueprintPairItem[]): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pairs));
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `저장 공간(localStorage)이 부족합니다: ${err.message}`
          : '브라우저 저장에 실패했습니다. 이미지 크기를 줄여 주세요.',
    };
  }
}

export function generateBlueprintPairId(): string {
  return `bp-pair-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function generateObjectId(): string {
  return `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}
