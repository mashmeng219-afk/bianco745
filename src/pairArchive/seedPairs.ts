import { PAIR_THEME_PRESETS, PairArchiveItem, PairCharacterSheet, PairObjects } from './types';

// Real attached archival paper & folder assets stored in /public/assets/aistudio/
export const ASSET_MEMO_KRAFT_CLIP =
  '/assets/aistudio/e53aa295e57a8ea99bf8467d68d6d528_67d17ad2.jpg';
export const ASSET_TORN_PAPER_DARK =
  '/assets/aistudio/10565c46e5e0f29c48335e2e4718fd55_ef727e17.jpg';
export const ASSET_PUNCHED_SLATE_CLIP =
  '/assets/aistudio/861ee0e540e4b91fcaae06ccc703b2f0_806df8b1.jpg';
export const ASSET_OPEN_FOLDER_DARK =
  '/assets/aistudio/7c727302cf2cddd1c9db807ff3cbcea7_6ca898ee.jpg';

export function createEmptyObjects(overrides?: Partial<PairObjects>): PairObjects {
  return {
    folderImage: null,
    documentImage: null,
    memoImage: null,
    receiptImage: null,
    clipImage: null,
    stampImage: null,
    tapeImage: null,
    polaroidImageA: null,
    polaroidImageB: null,
    openFolderBgImage: ASSET_OPEN_FOLDER_DARK,
    ...overrides,
  };
}

export function createEmptyCharacter(
  overrides?: Partial<PairCharacterSheet>
): PairCharacterSheet {
  return {
    avatarImage: null,
    koreanName: '이름',
    englishName: 'Name',
    normalAppearance: '여기에 평소 외관 설명을 적어주세요.',
    appearanceTraits: '여기에 특징적인 소품이나 인상을 적어주세요.',
    fullBodyImage: null,
    heightCm: '175',
    moeKeyword: '모에화 / 키워드',
    hairColor: '#2B2B30',
    eyeColors: ['#4A6B82', '#2E4354'],
    gallery: [null, null, null],
    memo: '여기에 자유 설명 및 관계성 메모를 적어주세요.',
    ...overrides,
  };
}

export const INITIAL_PAIR_ARCHIVE: PairArchiveItem[] = [
  {
    id: 'pair-01',
    code: 'PAIR 01',
    yearLabel: '2024–2026',
    title: 'Quiet Harbor',
    subtitle: 'Field Dossier · Espresso Manila Edition',
    stampText: 'CONFIDENTIAL',
    dateLabel: '14 OCT 2026',
    archiveNote:
      '항구 끝 오래된 기록실에 남겨진 두 사람의 첫 번째 파일입니다. 서류철을 눌러 도장을 찍고 상세 기록을 열 수 있습니다.',
    theme: { ...PAIR_THEME_PRESETS.espresso.colors },
    objects: createEmptyObjects({
      memoImage: ASSET_MEMO_KRAFT_CLIP,
      documentImage: ASSET_TORN_PAPER_DARK,
    }),
    characterA: createEmptyCharacter({
      koreanName: '이서진',
      englishName: 'Seojin',
      normalAppearance: '짙은 차콜 롱코트와 얇은 뿔테 안경, 소매가 살짝 긴 아이보리 니트를 자주 입는다.',
      appearanceTraits: '왼손 약지의 낡은 은반지, 잉크가 옅게 밴 손끝, 낮은 보이스 톤.',
      heightCm: '182',
      moeKeyword: '고양이과 · 야행성 기록관',
      hairColor: '#262326',
      eyeColors: ['#5C4B3B', '#3E3126'],
      memo: '말수가 적고 계산적으로 보이지만 상대가 챙겨둔 작은 메모지는 하나도 버리지 않는다.',
    }),
    characterB: createEmptyCharacter({
      koreanName: '윤하늘',
      englishName: 'Haneul',
      normalAppearance: '넉넉한 카멜 트렌치코트와 낡은 가죽 사첼백, 목에 두른 체크 머플러가 특징이다.',
      appearanceTraits: '웃을 때 살짝 접히는 눈꼬리, 항상 들고 다니는 만년필과 수첩.',
      heightCm: '174',
      moeKeyword: '리트리버과 · 햇살 수집가',
      hairColor: '#5B4636',
      eyeColors: ['#3D5A73', '#2B3E52'],
      memo: '먼저 말을 걸고 분위기를 녹이는 쪽. 서진의 서랍에 늘 따뜻한 찻잎과 메모를 몰래 넣어둔다.',
    }),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'pair-02',
    code: 'PAIR 02',
    yearLabel: '2025–2026',
    title: 'Silver Tide',
    subtitle: 'Archival File · Charcoal Stone Edition',
    stampText: 'OPENED',
    dateLabel: '03 NOV 2026',
    archiveNote:
      '비 내리는 오후의 유리 온실과 푸른 바인더에서 시작된 기록. 차가운 회청색 톤으로 정리된 두 번째 페어입니다.',
    theme: { ...PAIR_THEME_PRESETS.slate.colors },
    objects: createEmptyObjects({
      memoImage: ASSET_PUNCHED_SLATE_CLIP,
      documentImage: ASSET_TORN_PAPER_DARK,
    }),
    characterA: createEmptyCharacter({
      koreanName: '강도윤',
      englishName: 'Doyun',
      normalAppearance: '정돈된 네이비 수트 재킷과 흰 셔츠, 단정한 실버 커프링크스를 착용한다.',
      appearanceTraits: '차갑고 또렷한 눈매, 오른손목에 찬 빈티지 가죽 시계.',
      heightCm: '185',
      moeKeyword: '늑대과 · 완벽주의자',
      hairColor: '#1F242C',
      eyeColors: ['#2D4F7C', '#1D3354'],
      memo: '모든 일을 계획대로 움직이지만 유일하게 상대의 변덕에는 기꺼이 일정을 비워둔다.',
    }),
    characterB: createEmptyCharacter({
      koreanName: '백시우',
      englishName: 'Siu',
      normalAppearance: '루즈한 슬레이트 블루 셔츠와 와이드 슬랙스, 캔버스 토트백을 메고 다닌다.',
      appearanceTraits: '빛에 비치면 은회색이 도는 머리칼, 옅은 주근깨와 나른한 시선.',
      heightCm: '176',
      moeKeyword: '여우과 · 자유로운 화가',
      hairColor: '#8B95A1',
      eyeColors: ['#4F759B', '#7395B8'],
      memo: '도윤이 써둔 엄격한 체크리스트 옆에 작은 낙서를 남겨두고 가는 것이 습관이다.',
    }),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'pair-03',
    code: 'PAIR 03',
    yearLabel: '2026',
    title: 'Moss & Letter',
    subtitle: 'Botanical Index · Deep Olive Edition',
    stampText: 'ARCHIVE',
    dateLabel: '21 DEC 2026',
    archiveNote:
      '말린 유칼립투스 잎과 크라프트 봉투에 담긴 계절의 편지들. 세 번째 페어의 기록을 이곳에 보관합니다.',
    theme: { ...PAIR_THEME_PRESETS.moss.colors },
    objects: createEmptyObjects({
      memoImage: ASSET_MEMO_KRAFT_CLIP,
      documentImage: ASSET_TORN_PAPER_DARK,
    }),
    characterA: createEmptyCharacter({
      koreanName: '차유림',
      englishName: 'Yurim',
      normalAppearance: '올리브 톤 리넨 셔츠 위에 앞치마를 두르고, 묶은 머리에 연필을 꽂고 있다.',
      appearanceTraits: '은은한 허브 향과 햇빛에 그을린 손등, 부드러운 인상.',
      heightCm: '178',
      moeKeyword: '사슴과 · 식물학자',
      hairColor: '#3C352C',
      eyeColors: ['#4F6D52', '#334836'],
      memo: '말보다 편지로 마음을 전하는 데 익숙하며, 매달 첫날 상대에게 엽서를 보낸다.',
    }),
    characterB: createEmptyCharacter({
      koreanName: '정노아',
      englishName: 'Noa',
      normalAppearance: '크림색 가디건과 코듀로이 바지, 발목까지 오는 레이스업 부츠를 신는다.',
      appearanceTraits: '귀 끝에 걸린 작은 링 피어싱, 반짝이는 호박빛 눈동자.',
      heightCm: '171',
      moeKeyword: '다람쥐과 · 우편배달부',
      hairColor: '#6E503B',
      eyeColors: ['#8C5F34', '#5E3D20'],
      memo: '세상에서 가장 먼저 유림의 엽서를 열어보는 사람. 답장은 항상 직접 들고 찾아간다.',
    }),
    updatedAt: new Date().toISOString(),
  },
];
