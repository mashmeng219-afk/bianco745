/**
 * 픽셀 아트 방치형 여행 게임 — 단일 설정 파일
 * 모든 캐릭터 이름, 시간, 확률, 가격, 보상, 아이템, 조합, 임시 친구/손님 데이터를 여기서 한 번에 수정할 수 있습니다.
 */

export const GAME_CONFIG = {
  storageKey: 'star-journey-idle-v2',

  /** 첨부된 원본 32px 픽셀 아트 PNG 경로 (image-rendering: pixelated) */
  sprites: {
    kiara: '/assets/aistudio/black_cat_v3_32px_594decc0.png',
    n: '/assets/aistudio/golden_retriever_v2_32px_4c3ebd2d.png',
  },

  /** 캐릭터 표시 이름 */
  characters: {
    kiara: { name: '키아라', species: '검정 고양이' },
    n: { name: 'N', species: '골든 리트리버' },
  },

  /** 첫 시작 지급: 별 30개, 음식 1개 */
  initial: {
    stars: 30,
    foodItemId: 'food_riceball',
    foodCount: 1,
  },

  /** 키아라 별 외출 설정: 30분~2시간, 별 3~8개 (여행과 별개) */
  kiaraOuting: {
    minDurationMs: 30 * 60 * 1000,
    maxDurationMs: 120 * 60 * 1000,
    minStars: 3,
    maxStars: 8,
    /** 귀가 후 다음 별 외출까지 잠깐 쉬는 시간 (1~4분) */
    restMinMs: 60 * 1000,
    restMaxMs: 4 * 60 * 1000,
    /** 마당에 있을 때 혼잣말 힌트 확률 (클릭/일정 주기) */
    hintIntervalMs: 35 * 1000,
  },

  /** 여행 출발 대기 시간: 키아라 10분~1시간, N 3~8시간 */
  travelPrep: {
    kiaraMinMs: 10 * 60 * 1000,
    kiaraMaxMs: 60 * 60 * 1000,
    nMinMs: 180 * 60 * 1000,
    nMaxMs: 480 * 60 * 1000,
  },

  /** 두 가방이 모두 준비됐을 때 함께 출발할 확률 (20%) */
  jointTravelChance: 0.2,

  /** 여행 시간: 2~6시간 */
  travelDuration: {
    minMs: 120 * 60 * 1000,
    maxMs: 360 * 60 * 1000,
    /** 여행 진행 중 엽서 도착 시점 비율 (40%~65%) */
    postcardProgressMin: 0.4,
    postcardProgressMax: 0.65,
    minPhotos: 1,
    maxPhotos: 2,
    minSouvenirs: 1,
    maxSouvenirs: 2,
  },

  /** 아이템 가격 */
  prices: {
    food: 10,
    tool: 30,
    gift: 20,
  },

  /** 중복 기념품 자동 교환 별 수 */
  duplicateSouvenirStars: 10,

  /** 신규 사진/기념품 획득 확률 */
  newDiscoveryChance: {
    base: 0.3,
    combo: 0.7,
  },

  /** 임시 손님 방문 설정 */
  visitor: {
    name: '길손 참새',
    minIntervalMs: 45 * 60 * 1000,
    maxIntervalMs: 150 * 60 * 1000,
    stayDurationMs: 25 * 60 * 1000,
    starRewardMin: 4,
    starRewardMax: 8,
  },
} as const;

export type CharacterId = 'kiara' | 'n';
export type ItemCategory = 'food' | 'tool' | 'gift';
export type DestinationId = 'sea' | 'mountain' | 'hanok';

export interface ItemDef {
  id: string;
  name: string;
  category: ItemCategory;
  price: number;
  consumable: boolean;
  description: string;
  destinationWeights: Partial<Record<DestinationId, number>>;
}

export interface DestinationDef {
  id: DestinationId;
  name: string;
  shortDesc: string;
  baseWeight: number;
  /** 여행지 임시 친구 (추후 정식 캐릭터로 교체 예정) */
  tempFriend: {
    id: string;
    name: string;
    greeting: string;
  };
}

export interface PhotoTemplateDef {
  id: string;
  destination: DestinationId;
  variant: 0 | 1 | 2;
  title: string;
  captionSoloKiara: string;
  captionSoloN: string;
  captionBoth: string;
}

export interface SouvenirDef {
  id: string;
  destination: DestinationId;
  name: string;
  description: string;
}

export interface SecretComboDef {
  id: string;
  foodId: string;
  giftId: string;
  destination: DestinationId;
  title: string;
  /** 키아라 혼잣말 / 손님 힌트 대사 */
  hintLine: string;
}

export const DESTINATIONS: Record<DestinationId, DestinationDef> = {
  sea: {
    id: 'sea',
    name: '바다',
    shortDesc: '반짝이는 파도와 모래사장',
    baseWeight: 10,
    tempFriend: {
      id: 'friend_sea',
      name: '바다 친구 (임시)',
      greeting: '고마워! 다음에도 파도 소리가 들릴 때 놀러 와.',
    },
  },
  mountain: {
    id: 'mountain',
    name: '산',
    shortDesc: '솔바람이 부는 푸른 봉우리',
    baseWeight: 10,
    tempFriend: {
      id: 'friend_mountain',
      name: '산 친구 (임시)',
      greeting: '선물 잘 받았어! 능선에 좋은 바람이 불고 있어.',
    },
  },
  hanok: {
    id: 'hanok',
    name: '한옥마을',
    shortDesc: '따뜻한 기와와 돌담 골목',
    baseWeight: 10,
    tempFriend: {
      id: 'friend_hanok',
      name: '마을 친구 (임시)',
      greeting: '마루에서 차 한 잔 하고 가. 선물 고마워!',
    },
  },
};

/** 종류별 3개 아이템 (음식 3, 도구 3, 선물 3) */
export const ITEMS: ItemDef[] = [
  // 음식 (소모, 10별)
  {
    id: 'food_riceball',
    name: '참치 주먹밥',
    category: 'food',
    price: GAME_CONFIG.prices.food,
    consumable: true,
    description: '바닷바람이 그리울 때 챙기는 든든한 간식',
    destinationWeights: { sea: 18, hanok: 4 },
  },
  {
    id: 'food_sweetpotato',
    name: '군고구마',
    category: 'food',
    price: GAME_CONFIG.prices.food,
    consumable: true,
    description: '따끈하고 달콤해서 오르막길에 딱 좋아요',
    destinationWeights: { mountain: 18, hanok: 4 },
  },
  {
    id: 'food_yakgwa',
    name: '꿀약과',
    category: 'food',
    price: GAME_CONFIG.prices.food,
    consumable: true,
    description: '고소한 기름향과 달달한 꿀이 묻은 한과',
    destinationWeights: { hanok: 18, mountain: 4 },
  },

  // 도구 (영구 보유, 30별, 동시에 한 가방에만 장착)
  {
    id: 'tool_tube',
    name: '하늘 튜브',
    category: 'tool',
    price: GAME_CONFIG.prices.tool,
    consumable: false,
    description: '파도 위를 둥둥 떠다니게 해주는 영구 튜브',
    destinationWeights: { sea: 22 },
  },
  {
    id: 'tool_lantern',
    name: '꼬마 랜턴',
    category: 'tool',
    price: GAME_CONFIG.prices.tool,
    consumable: false,
    description: '숲길과 능선을 밝게 비춰주는 영구 랜턴',
    destinationWeights: { mountain: 22 },
  },
  {
    id: 'tool_hanji_map',
    name: '한지 지도',
    category: 'tool',
    price: GAME_CONFIG.prices.tool,
    consumable: false,
    description: '구석구석 골목이 표시된 영구 마을 지도',
    destinationWeights: { hanok: 22 },
  },

  // 선물 (소모, 20별 — 여행지 친구에게 전달)
  {
    id: 'gift_shell',
    name: '조개 핀',
    category: 'gift',
    price: GAME_CONFIG.prices.gift,
    consumable: true,
    description: '바다 쪽 친구가 좋아할 소라껍데기 장식',
    destinationWeights: { sea: 8 },
  },
  {
    id: 'gift_pinecone',
    name: '솔방울 브로치',
    category: 'gift',
    price: GAME_CONFIG.prices.gift,
    consumable: true,
    description: '산 쪽 친구가 반길 숲 내음 브로치',
    destinationWeights: { mountain: 8 },
  },
  {
    id: 'gift_norigae',
    name: '작은 노리개',
    category: 'gift',
    price: GAME_CONFIG.prices.gift,
    consumable: true,
    description: '한옥마을 친구에게 어울리는 전통 매듭',
    destinationWeights: { hanok: 8 },
  },
];

export const ITEM_MAP: Record<string, ItemDef> = Object.fromEntries(
  ITEMS.map((item) => [item.id, item])
);

/** 비밀 조합 3개 — 도감에는 성공 시에만 기록, 미발견 힌트는 키아라 혼잣말/손님 방문으로 살짝 제공 */
export const SECRET_COMBOS: SecretComboDef[] = [
  {
    id: 'combo_sea',
    foodId: 'food_riceball',
    giftId: 'gift_shell',
    destination: 'sea',
    title: '파도 소풍 세트',
    hintLine: '음~ 주먹밥이랑 바다 냄새 나는 반짝 핀을 같이 챙기면 어떨까?',
  },
  {
    id: 'combo_mountain',
    foodId: 'food_sweetpotato',
    giftId: 'gift_pinecone',
    destination: 'mountain',
    title: '산길 모닥불 세트',
    hintLine: '따끈한 고구마엔 숲에서 주운 것 같은 작은 브로치가 잘 어울릴 듯!',
  },
  {
    id: 'combo_hanok',
    foodId: 'food_yakgwa',
    giftId: 'gift_norigae',
    destination: 'hanok',
    title: '한옥 다과 세트',
    hintLine: '달콤한 약과 옆에 알록달록한 매듭을 넣어두면 기분 좋을 것 같아!',
  },
];

/** 사진 템플릿 9장 (여행지별 3장, 실제 다녀온 캐릭터에 맞춰 합성) */
export const PHOTO_TEMPLATES: PhotoTemplateDef[] = [
  {
    id: 'photo_sea_0',
    destination: 'sea',
    variant: 0,
    title: '낮 바다 물놀이',
    captionSoloKiara: '파도가 찰랑여서 발끝만 살짝 적시고 왔어!',
    captionSoloN: '햇살이 따뜻해서 모래 위에서 조금 졸다 왔어.',
    captionBoth: '파도가 반짝이는 백사장에서 둘이 나란히 쉬었어요.',
  },
  {
    id: 'photo_sea_1',
    destination: 'sea',
    variant: 1,
    title: '노을빛 수평선',
    captionSoloKiara: '주황빛 바다 앞에서 별 같은 조개를 봤어!',
    captionSoloN: '바람이 느긋하게 불어서 기분 좋게 앉아 있었어.',
    captionBoth: '노을이 물든 바다에서 오래도록 수평선을 봤어요.',
  },
  {
    id: 'photo_sea_2',
    destination: 'sea',
    variant: 2,
    title: '별밤 파도 소리',
    captionSoloKiara: '하늘의 별이 바다에도 똑같이 떠 있더라!',
    captionSoloN: '파도 소리가 자장가 같아서 눈이 스르르 감겼어.',
    captionBoth: '밤하늘과 바다가 함께 반짝이던 고요한 밤.',
  },
  {
    id: 'photo_mountain_0',
    destination: 'mountain',
    variant: 0,
    title: '초록 능선 산책',
    captionSoloKiara: '풀잎 사이로 폴짝폴짝 뛰어다녔어!',
    captionSoloN: '천천히 걸어서 쉴 만한 바위를 찾았어.',
    captionBoth: '둘이 속도를 맞춰 능선 위까지 다녀왔어요.',
  },
  {
    id: 'photo_mountain_1',
    destination: 'mountain',
    variant: 1,
    title: '구름 낀 봉우리',
    captionSoloKiara: '하얀 구름이 코앞까지 내려와서 신기했어!',
    captionSoloN: '시원한 안개 속에서 하품을 크게 했어.',
    captionBoth: '구름이 낮게 내려앉은 봉우리에서 한 장 찰칵.',
  },
  {
    id: 'photo_mountain_2',
    destination: 'mountain',
    variant: 2,
    title: '달빛 숲 야영',
    captionSoloKiara: '작은 랜턴 불빛 아래서 밤하늘을 셌어!',
    captionSoloN: '고요한 숲속이라 마음이 편안했어.',
    captionBoth: '불빛 하나 켜두고 도란도란 밤을 보냈어요.',
  },
  {
    id: 'photo_hanok_0',
    destination: 'hanok',
    variant: 0,
    title: '기와지붕 골목',
    captionSoloKiara: '담장 위 햇살을 따라 끝까지 걸어봤어!',
    captionSoloN: '조용한 돌담길 그늘이 딱 좋았어.',
    captionBoth: '포근한 오후 햇살이 내려앉은 골목에서 한 장.',
  },
  {
    id: 'photo_hanok_1',
    destination: 'hanok',
    variant: 1,
    title: '대청마루 휴식',
    captionSoloKiara: '처마 밑 풍경 소리가 맑게 울리더라!',
    captionSoloN: '시원한 마루 끝에서 푹 낮잠을 잤어.',
    captionBoth: '바람이 잘 통하는 마루에서 나란히 쉬었어요.',
  },
  {
    id: 'photo_hanok_2',
    destination: 'hanok',
    variant: 2,
    title: '청사초롱 밤길',
    captionSoloKiara: '등불 색깔이 너무 예뻐서 자꾸 돌아봤어!',
    captionSoloN: '밤공기가 부드러워서 느긋하게 걸었어.',
    captionBoth: '따뜻한 등불 사이를 둘이 천천히 거닐었어요.',
  },
];

/** 기념품 도감 9개 (여행지별 3개) */
export const SOUVENIRS: SouvenirDef[] = [
  { id: 'suv_sea_1', destination: 'sea', name: '유리병 편지', description: '파도에 밀려온 작고 푸른 유리병' },
  { id: 'suv_sea_2', destination: 'sea', name: '산호 열쇠고리', description: '분홍빛이 감도는 귀여운 산호 조각' },
  { id: 'suv_sea_3', destination: 'sea', name: '별모래 유리구슬', description: '흔들면 반짝이는 작은 구슬' },
  { id: 'suv_mtn_1', destination: 'mountain', name: '도토리 모자', description: '다람쥐가 흘리고 간 동그란 모자' },
  { id: 'suv_mtn_2', destination: 'mountain', name: '구름 그림엽서', description: '정상 우체통에서 부친 엽서' },
  { id: 'suv_mtn_3', destination: 'mountain', name: '호리병 약수통', description: '시원한 샘물이 담긴 작은 병' },
  { id: 'suv_han_1', destination: 'hanok', name: '기와 마그넷', description: '처마 곡선이 살아 있는 자석' },
  { id: 'suv_han_2', destination: 'hanok', name: '꽃신 키링', description: '수놓은 꽃이 앙증맞은 열쇠고리' },
  { id: 'suv_han_3', destination: 'hanok', name: '다과 복주머니', description: '고소한 향이 은은한 비단 주머니' },
];

export const SOUVENIR_MAP: Record<string, SouvenirDef> = Object.fromEntries(
  SOUVENIRS.map((s) => [s.id, s])
);
