export type PairThemePresetKey = 'espresso' | 'slate' | 'moss' | 'burgundy' | 'navy' | 'custom';

export interface PairThemeColors {
  preset: PairThemePresetKey;
  deskBg: string;        // Dark desk background color
  folderColor: string;   // Folder paper surface color
  folderTabColor: string;// Folder left index tab color
  paperColor: string;    // Document / detail sheet paper color
  accentColor: string;   // Point / ink highlight color
  stampColor: string;    // Stamp ink color (typically crimson red)
}

/**
 * Separated decoration object image slots for each pair.
 * Swap any field with your own prepared PNG URL/dataURL without touching layout code.
 */
export interface PairObjects {
  folderImage: string | null;       // Closed folder texture / PNG override
  documentImage: string | null;     // Clipped document sheet texture / PNG override
  memoImage: string | null;         // Overlapping memo note PNG override
  receiptImage: string | null;      // Vintage receipt / label PNG override
  clipImage: string | null;         // Paperclip / binder clip PNG override
  stampImage: string | null;        // Custom ink stamp PNG override
  tapeImage: string | null;         // Masking tape / postal seal PNG override
  polaroidImageA: string | null;    // Specimen photo A pinned on front document
  polaroidImageB: string | null;    // Specimen photo B pinned on front document
  openFolderBgImage: string | null; // Opened two-page folder backdrop inside Stage 3
}

export interface PairCharacterSheet {
  avatarImage: string | null;       // Circular portrait icon upload slot
  koreanName: string;               // 이름 (한글)
  englishName: string;              // Name (영문)
  normalAppearance: string;         // 평소 외관
  appearanceTraits: string;         // 외관 특징
  fullBodyImage: string | null;     // 메인 전신/스탠딩 이미지
  heightCm: string;                 // 신장 (cm)
  moeKeyword: string;               // 모에화 / 특징 키워드
  hairColor: string;                // HAIR color chip hex
  eyeColors: [string, string];      // EYES 2 color chips hex
  gallery: [string | null, string | null, string | null]; // 3 square gallery slots
  memo: string;                     // 자유 설명 / 관계성 메모
}

export interface PairArchiveItem {
  id: string;
  code: string;         // e.g. "PAIR 01"
  yearLabel: string;    // Index tab vertical label, e.g. "2024–2026"
  title: string;        // Main serif headline, e.g. "Nocturne Duet"
  subtitle: string;     // Quiet editorial subline
  stampText: string;    // e.g. "CONFIDENTIAL" or "OPENED"
  dateLabel: string;    // Stamp / receipt date
  archiveNote: string;  // Front folder synopsis
  theme: PairThemeColors;
  objects: PairObjects;
  characterA: PairCharacterSheet;
  characterB: PairCharacterSheet;
  updatedAt: string;
}

export const PAIR_THEME_PRESETS: Record<
  Exclude<PairThemePresetKey, 'custom'>,
  { label: string; colors: PairThemeColors }
> = {
  espresso: {
    label: '에스프레소 마닐라',
    colors: {
      preset: 'espresso',
      deskBg: '#241712',
      folderColor: '#C59A6B',
      folderTabColor: '#8B906B',
      paperColor: '#F3EDE3',
      accentColor: '#9E2A2B',
      stampColor: '#A62328',
    },
  },
  slate: {
    label: '차콜 스톤',
    colors: {
      preset: 'slate',
      deskBg: '#14171A',
      folderColor: '#C8C5BD',
      folderTabColor: '#5B6770',
      paperColor: '#F2F0EB',
      accentColor: '#2B4C7E',
      stampColor: '#A62626',
    },
  },
  moss: {
    label: '올리브 모스',
    colors: {
      preset: 'moss',
      deskBg: '#161E18',
      folderColor: '#AEB09A',
      folderTabColor: '#5F6F52',
      paperColor: '#F1EFE7',
      accentColor: '#8E3E2E',
      stampColor: '#9F2B28',
    },
  },
  burgundy: {
    label: '버건디 크래프트',
    colors: {
      preset: 'burgundy',
      deskBg: '#211417',
      folderColor: '#C9B29E',
      folderTabColor: '#7A3E48',
      paperColor: '#F5EFE7',
      accentColor: '#8B2635',
      stampColor: '#A31F30',
    },
  },
  navy: {
    label: '딥 네이비 아카이브',
    colors: {
      preset: 'navy',
      deskBg: '#111822',
      folderColor: '#B8C2CC',
      folderTabColor: '#2A4365',
      paperColor: '#F2F3EE',
      accentColor: '#1E4D8C',
      stampColor: '#A5282C',
    },
  },
};
