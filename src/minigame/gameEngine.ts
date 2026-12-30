import {
  CharacterId,
  DESTINATIONS,
  DestinationId,
  GAME_CONFIG,
  ITEM_MAP,
  PHOTO_TEMPLATES,
  SECRET_COMBOS,
  SOUVENIR_MAP,
  SOUVENIRS,
} from './gameConfig';
import {
  ActiveTrip,
  AlbumPhoto,
  BagState,
  GameState,
  LogEntry,
  PendingLoot,
  Postcard,
} from './gameTypes';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function makeUid(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function appendLog(logs: LogEntry[], at: number, text: string): LogEntry[] {
  return [{ id: makeUid('log'), at, text }, ...logs].slice(0, 24);
}

function formatTravelers(travelers: CharacterId[]): string {
  if (travelers.length === 2) return '키아라와 N';
  return travelers[0] === 'kiara' ? '키아라' : 'N';
}

export function isCharacterTraveling(state: GameState, charId: CharacterId): boolean {
  return state.activeTrips.some((trip) => trip.travelers.includes(charId));
}

export function hasPendingLootFor(state: GameState, charId: CharacterId): boolean {
  return state.pendingLoots.some((loot) => loot.travelers.includes(charId));
}

/** 음식, 도구, 선물의 가중치를 모두 합쳐 여행지 결정 (함께 갈 때는 두 가방 효과 합산) */
function rollDestination(
  foodIds: string[],
  toolIds: string[],
  giftIds: string[]
): DestinationId {
  const ids: DestinationId[] = ['sea', 'mountain', 'hanok'];
  const allIds = [...foodIds, ...toolIds, ...giftIds];
  const weights = ids.map((id) => {
    let w = DESTINATIONS[id].baseWeight;
    for (const itemId of allIds) {
      w += ITEM_MAP[itemId]?.destinationWeights[id] ?? 0;
    }
    return Math.max(1, w);
  });
  const total = weights.reduce((acc, w) => acc + w, 0);
  let r = Math.random() * total;
  for (let i = 0; i < ids.length; i++) {
    r -= weights[i];
    if (r <= 0) return ids[i];
  }
  return ids[0];
}

function pickWithNewBias<T>(
  pool: T[],
  getKey: (item: T) => string,
  ownedKeys: Set<string>,
  newChance: number
): T {
  const missing = pool.filter((item) => !ownedKeys.has(getKey(item)));
  const owned = pool.filter((item) => ownedKeys.has(getKey(item)));
  if (missing.length === 0) return pool[randInt(0, pool.length - 1)];
  if (owned.length === 0 || Math.random() < newChance) {
    return missing[randInt(0, missing.length - 1)];
  }
  return owned[randInt(0, owned.length - 1)];
}

function pickCaption(templateId: string, travelers: CharacterId[]): string {
  const tpl = PHOTO_TEMPLATES.find((p) => p.id === templateId);
  if (!tpl) return '';
  if (travelers.length === 2) return tpl.captionBoth;
  return travelers[0] === 'kiara' ? tpl.captionSoloKiara : tpl.captionSoloN;
}

/** 여행 중 도착하는 엽서 생성 */
function createPostcard(trip: ActiveTrip, sentAt: number): Postcard {
  const dest = DESTINATIONS[trip.destination];
  const variant = randInt(0, 2) as 0 | 1 | 2;
  const senderLabel = formatTravelers(trip.travelers);
  const messages: Record<DestinationId, string> = {
    sea:
      trip.travelers.length === 2
        ? '파도가 반짝이는 바닷가에 도착했어요. 둘 다 모래가 따뜻해서 기분 좋아해요.'
        : trip.travelers[0] === 'kiara'
          ? '바다 냄새가 정말 좋아! 반짝이는 조개들을 찾아보는 중이야.'
          : '햇살이 포근해서 바다 보며 천천히 쉬고 있어. 곧 돌아갈게.',
    mountain:
      trip.travelers.length === 2
        ? '시원한 숲바람을 맞으며 능선에 올랐어요. 구름이 가까워서 신기해요.'
        : trip.travelers[0] === 'kiara'
          ? '솔방울 굴리면서 신나게 올라왔어! 정상 바람이 최고야.'
          : '천천히 걸어서 그늘진 바위에 앉았어. 마음이 차분해져.',
    hanok:
      trip.travelers.length === 2
        ? '기와지붕이 예쁜 골목을 걷고 있어요. 대청마루가 시원해서 쉬는 중이에요.'
        : trip.travelers[0] === 'kiara'
          ? '담장 위 햇살이 반짝반짝해! 골목마다 재밌는 게 가득해.'
          : '마루 끝에서 바람을 맞으며 살짝 졸다 깼어. 평화로워.',
  };

  return {
    id: makeUid('pc'),
    destination: trip.destination,
    variant,
    travelers: [...trip.travelers],
    sentAt,
    title: `${dest.name}에서 보낸 엽서`,
    message: `${senderLabel}: "${messages[trip.destination]}"`,
    read: false,
  };
}

/** 귀가 보따리 생성 (사진 1~2장 + 기념품 1~2개 + 중복 기념품 별 10개 교환 계산) */
function createPendingLoot(state: GameState, trip: ActiveTrip, returnedAt: number): PendingLoot {
  const { destination, travelers, usedFoodIds, usedGiftIds } = trip;

  // 두 가방 합산 조합 검사 (음식×선물 중 해당 여행지와 맞는 조합이 있으면 70%)
  const matchedCombos = SECRET_COMBOS.filter(
    (combo) =>
      combo.destination === destination &&
      usedFoodIds.includes(combo.foodId) &&
      usedGiftIds.includes(combo.giftId)
  );
  const newChance =
    matchedCombos.length > 0
      ? GAME_CONFIG.newDiscoveryChance.combo
      : GAME_CONFIG.newDiscoveryChance.base;

  const ownedPhotoSet = new Set(state.album.map((p) => p.templateId));
  const destPhotos = PHOTO_TEMPLATES.filter((p) => p.destination === destination);
  const photoCount = randInt(GAME_CONFIG.travelDuration.minPhotos, GAME_CONFIG.travelDuration.maxPhotos);

  const photos: AlbumPhoto[] = [];
  const newPhotoTemplateIds: string[] = [];
  const tempOwnedPhotos = new Set(ownedPhotoSet);

  for (let i = 0; i < photoCount; i++) {
    const picked = pickWithNewBias(destPhotos, (p) => p.id, tempOwnedPhotos, newChance);
    if (!ownedPhotoSet.has(picked.id) && !newPhotoTemplateIds.includes(picked.id)) {
      newPhotoTemplateIds.push(picked.id);
    }
    tempOwnedPhotos.add(picked.id);
    photos.push({
      uid: makeUid('ph'),
      templateId: picked.id,
      destination,
      variant: picked.variant,
      title: picked.title,
      caption: pickCaption(picked.id, travelers),
      travelers: [...travelers],
      takenAt: returnedAt,
    });
  }

  const ownedSouvenirSet = new Set(
    Object.entries(state.souvenirCounts)
      .filter(([, count]) => count > 0)
      .map(([id]) => id)
  );
  const destSouvenirs = SOUVENIRS.filter((s) => s.destination === destination);
  const souvenirCount = randInt(
    GAME_CONFIG.travelDuration.minSouvenirs,
    GAME_CONFIG.travelDuration.maxSouvenirs
  );

  const souvenirIds: string[] = [];
  const newSouvenirIds: string[] = [];
  const duplicateSouvenirIds: string[] = [];
  const tempOwnedSouvenirs = new Set(ownedSouvenirSet);

  for (let i = 0; i < souvenirCount; i++) {
    const picked = pickWithNewBias(destSouvenirs, (s) => s.id, tempOwnedSouvenirs, newChance);
    souvenirIds.push(picked.id);
    if (tempOwnedSouvenirs.has(picked.id)) {
      duplicateSouvenirIds.push(picked.id);
    } else {
      newSouvenirIds.push(picked.id);
      tempOwnedSouvenirs.add(picked.id);
    }
  }

  const duplicateBonusStars = duplicateSouvenirIds.length * GAME_CONFIG.duplicateSouvenirStars;

  return {
    id: makeUid('loot'),
    travelers: [...travelers],
    destination,
    photos,
    souvenirIds,
    newPhotoTemplateIds,
    newSouvenirIds,
    duplicateSouvenirIds,
    duplicateBonusStars,
    deliveredGiftIds: [...usedGiftIds],
    matchedComboIds: matchedCombos.map((c) => c.id),
    returnedAt,
  };
}

function scheduleNextPrep(charId: CharacterId, now: number): number {
  if (charId === 'kiara') {
    return now + randInt(GAME_CONFIG.travelPrep.kiaraMinMs, GAME_CONFIG.travelPrep.kiaraMaxMs);
  }
  return now + randInt(GAME_CONFIG.travelPrep.nMinMs, GAME_CONFIG.travelPrep.nMaxMs);
}

/** 첫 시작 상태: 별 30개, 음식 1개 지급 */
export function createInitialGameState(now: number = Date.now()): GameState {
  const nextVisitorMs = randInt(
    GAME_CONFIG.visitor.minIntervalMs,
    GAME_CONFIG.visitor.maxIntervalMs
  );
  return {
    version: 2,
    stars: GAME_CONFIG.initial.stars,
    consumables: {
      [GAME_CONFIG.initial.foodItemId]: GAME_CONFIG.initial.foodCount,
    },
    ownedTools: [],
    bags: {
      kiara: { foodId: null, toolId: null, giftId: null },
      n: { foodId: null, toolId: null, giftId: null },
    },
    kiaraOuting: {
      status: 'home',
      nextActionAt: now + GAME_CONFIG.kiaraOuting.restMinMs,
      lastRewardStars: 0,
    },
    prep: {
      kiara: { departAt: null },
      n: { departAt: null },
    },
    activeTrips: [],
    pendingLoots: [],
    album: [],
    souvenirCounts: {},
    discoveredComboIds: [],
    postcards: [],
    visitor: {
      present: false,
      nextEventAt: now + nextVisitorMs,
      rewardClaimed: false,
    },
    lastSavedAt: now,
    logs: [
      {
        id: makeUid('log'),
        at: now,
        text: `시작 선물로 별 ${GAME_CONFIG.initial.stars}개와 ${ITEM_MAP[GAME_CONFIG.initial.foodItemId].name} 1개를 받았어요.`,
      },
      {
        id: makeUid('log'),
        at: now,
        text: '키아라와 N이 마당에 함께 있어요.',
      },
    ],
  };
}

/** 특정 캐릭터 가방에 음식을 소모하고 여행을 출발시키는 내부 헬퍼 */
function consumeBagForTrip(state: GameState, charId: CharacterId): {
  foodId: string | null;
  toolId: string | null;
  giftId: string | null;
} {
  const bag: BagState = state.bags[charId];
  const foodId = bag.foodId;
  const toolId = bag.toolId;
  const giftId = bag.giftId;

  if (foodId) {
    const nextCount = Math.max(0, (state.consumables[foodId] ?? 0) - 1);
    state.consumables[foodId] = nextCount;
    if (nextCount <= 0) {
      state.bags[charId].foodId = null;
      // 다른 가방에도 같은 소모 음식이 장착되어 있고 수량이 0이면 해제
      const other: CharacterId = charId === 'kiara' ? 'n' : 'kiara';
      if (state.bags[other].foodId === foodId) {
        state.bags[other].foodId = null;
        state.prep[other].departAt = null;
      }
    }
  }
  if (giftId) {
    const nextCount = Math.max(0, (state.consumables[giftId] ?? 0) - 1);
    state.consumables[giftId] = nextCount;
    if (nextCount <= 0) {
      state.bags[charId].giftId = null;
      const other: CharacterId = charId === 'kiara' ? 'n' : 'kiara';
      if (state.bags[other].giftId === giftId) {
        state.bags[other].giftId = null;
      }
    }
  }
  // 도구는 영구 보유라 유지
  return { foodId, toolId, giftId };
}

/**
 * 저장된 시각을 기준으로 현재 시각(`now`)까지의 모든 이벤트를 정산.
 */
export function tickGameState(input: GameState, now: number = Date.now()): GameState {
  let state: GameState = input;
  let changed = false;

  const ensureClone = () => {
    if (!changed) {
      state = {
        ...input,
        consumables: { ...input.consumables },
        ownedTools: [...input.ownedTools],
        bags: {
          kiara: { ...input.bags.kiara },
          n: { ...input.bags.n },
        },
        kiaraOuting: { ...input.kiaraOuting },
        prep: {
          kiara: { ...input.prep.kiara },
          n: { ...input.prep.n },
        },
        activeTrips: input.activeTrips.map((t) => ({ ...t, travelers: [...t.travelers] })),
        pendingLoots: [...input.pendingLoots],
        album: [...input.album],
        souvenirCounts: { ...input.souvenirCounts },
        discoveredComboIds: [...input.discoveredComboIds],
        postcards: [...input.postcards],
        visitor: { ...input.visitor },
        logs: [...input.logs],
      };
      changed = true;
    }
  };

  // 1. 진행 중인 여행의 엽서 도착 & 귀가 처리
  const remainingTrips: ActiveTrip[] = [];
  for (const trip of input.activeTrips) {
    let workingTrip = trip;
    if (!trip.postcardSent && now >= trip.postcardAt) {
      ensureClone();
      const postcard = createPostcard(trip, trip.postcardAt);
      state.postcards = [postcard, ...state.postcards];
      workingTrip = { ...trip, postcardSent: true };
      state.logs = appendLog(
        state.logs,
        trip.postcardAt,
        `${formatTravelers(trip.travelers)}에게서 ${DESTINATIONS[trip.destination].name} 엽서가 도착했어요!`
      );
    }

    if (now >= workingTrip.returnAt) {
      ensureClone();
      const loot = createPendingLoot(state, workingTrip, workingTrip.returnAt);
      state.pendingLoots = [...state.pendingLoots, loot];
      state.logs = appendLog(
        state.logs,
        workingTrip.returnAt,
        `${formatTravelers(workingTrip.travelers)}이(가) ${DESTINATIONS[workingTrip.destination].name} 여행에서 보따리를 들고 돌아왔어요!`
      );
    } else {
      remainingTrips.push(workingTrip);
    }
  }
  if (changed) {
    state.activeTrips = remainingTrips;
  }

  // 2. 가방 준비 타이머 유지 (음식이 들어있고, 여행 중/보따리 대기 중이 아니면 자동 출발 타이머 시작)
  const chars: CharacterId[] = ['kiara', 'n'];
  for (const charId of chars) {
    const busy = isCharacterTraveling(state, charId) || hasPendingLootFor(state, charId);
    const hasFood = Boolean(state.bags[charId].foodId && (state.consumables[state.bags[charId].foodId!] ?? 0) > 0);
    if (busy || !hasFood) {
      if (state.prep[charId].departAt !== null) {
        ensureClone();
        state.prep[charId].departAt = null;
      }
      continue;
    }
    if (state.prep[charId].departAt === null) {
      ensureClone();
      state.prep[charId].departAt = scheduleNextPrep(charId, now);
    }
  }

  // 3. 자동 출발 확인 (둘 다 준비됐을 때 20% 확률로 함께 출발)
  const kiaraReady =
    state.prep.kiara.departAt !== null &&
    !isCharacterTraveling(state, 'kiara') &&
    !hasPendingLootFor(state, 'kiara');
  const nReady =
    state.prep.n.departAt !== null &&
    !isCharacterTraveling(state, 'n') &&
    !hasPendingLootFor(state, 'n');

  const launchTrip = (travelers: CharacterId[], departAt: number) => {
    ensureClone();
    const usedFoodIds: string[] = [];
    const usedToolIds: string[] = [];
    const usedGiftIds: string[] = [];

    for (const c of travelers) {
      const used = consumeBagForTrip(state, c);
      if (used.foodId) usedFoodIds.push(used.foodId);
      if (used.toolId) usedToolIds.push(used.toolId);
      if (used.giftId) usedGiftIds.push(used.giftId);
      state.prep[c].departAt = null;
    }

    const destination = rollDestination(usedFoodIds, usedToolIds, usedGiftIds);
    const durationMs = randInt(GAME_CONFIG.travelDuration.minMs, GAME_CONFIG.travelDuration.maxMs);
    const postcardRatio =
      GAME_CONFIG.travelDuration.postcardProgressMin +
      Math.random() *
        (GAME_CONFIG.travelDuration.postcardProgressMax - GAME_CONFIG.travelDuration.postcardProgressMin);

    const newTrip: ActiveTrip = {
      id: makeUid('trip'),
      travelers,
      destination,
      departAt,
      returnAt: departAt + durationMs,
      postcardAt: departAt + Math.round(durationMs * postcardRatio),
      postcardSent: false,
      usedFoodIds,
      usedToolIds,
      usedGiftIds,
    };

    state.activeTrips = [...state.activeTrips, newTrip];
    state.logs = appendLog(
      state.logs,
      departAt,
      travelers.length === 2
        ? `키아라와 N이 함께 ${DESTINATIONS[destination].name}(으)로 여행을 떠났어요!`
        : `${formatTravelers(travelers)}이(가) 혼자 ${DESTINATIONS[destination].name}(으)로 출발했어요.`
    );
  };

  if (kiaraReady && nReady) {
    const kAt = state.prep.kiara.departAt!;
    const nAt = state.prep.n.departAt!;
    if (now >= Math.min(kAt, nAt)) {
      const earliest = Math.min(kAt, nAt);
      if (Math.random() < GAME_CONFIG.jointTravelChance) {
        launchTrip(['kiara', 'n'], earliest);
      } else if (now >= kAt) {
        launchTrip(['kiara'], kAt);
      } else if (now >= nAt) {
        launchTrip(['n'], nAt);
      }
    }
  } else if (kiaraReady && now >= state.prep.kiara.departAt!) {
    launchTrip(['kiara'], state.prep.kiara.departAt!);
  } else if (nReady && now >= state.prep.n.departAt!) {
    launchTrip(['n'], state.prep.n.departAt!);
  }

  // 4. 키아라의 별 외출 루프 (여행과 별개 — 여행 중이 아닐 때 계속 동작)
  if (!isCharacterTraveling(state, 'kiara')) {
    let safety = 0;
    while (now >= state.kiaraOuting.nextActionAt && safety < 24) {
      safety++;
      ensureClone();
      const eventAt = state.kiaraOuting.nextActionAt;
      if (state.kiaraOuting.status === 'outing') {
        const reward = randInt(GAME_CONFIG.kiaraOuting.minStars, GAME_CONFIG.kiaraOuting.maxStars);
        state.stars += reward;
        state.kiaraOuting.lastRewardStars = reward;
        state.kiaraOuting.status = 'home';
        state.kiaraOuting.nextActionAt =
          eventAt + randInt(GAME_CONFIG.kiaraOuting.restMinMs, GAME_CONFIG.kiaraOuting.restMaxMs);
        state.logs = appendLog(state.logs, eventAt, `키아라가 별 ${reward}개를 물어왔어요!`);
      } else {
        state.kiaraOuting.status = 'outing';
        state.kiaraOuting.nextActionAt =
          eventAt + randInt(GAME_CONFIG.kiaraOuting.minDurationMs, GAME_CONFIG.kiaraOuting.maxDurationMs);
        state.logs = appendLog(state.logs, eventAt, '키아라가 별을 찾으러 나갔어요.');
      }
    }
  }

  // 5. 임시 손님 방문 루프
  if (now >= state.visitor.nextEventAt) {
    ensureClone();
    if (!state.visitor.present) {
      state.visitor.present = true;
      state.visitor.rewardClaimed = false;
      state.visitor.nextEventAt = now + GAME_CONFIG.visitor.stayDurationMs;
      state.logs = appendLog(state.logs, now, `마당에 ${GAME_CONFIG.visitor.name}가 놀러 왔어요!`);
    } else {
      state.visitor.present = false;
      state.visitor.rewardClaimed = false;
      state.visitor.nextEventAt =
        now + randInt(GAME_CONFIG.visitor.minIntervalMs, GAME_CONFIG.visitor.maxIntervalMs);
    }
  }

  if (changed) {
    state.lastSavedAt = now;
  }
  return state;
}

export function loadGameState(now: number = Date.now()): GameState {
  try {
    const raw = window.localStorage.getItem(GAME_CONFIG.storageKey);
    if (!raw) return createInitialGameState(now);
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (parsed.version !== 2 || typeof parsed.stars !== 'number') {
      return createInitialGameState(now);
    }
    const base = createInitialGameState(now);
    const merged: GameState = {
      ...base,
      ...parsed,
      consumables: { ...(parsed.consumables ?? {}) },
      ownedTools: Array.isArray(parsed.ownedTools) ? parsed.ownedTools : [],
      bags: {
        kiara: { ...base.bags.kiara, ...(parsed.bags?.kiara ?? {}) },
        n: { ...base.bags.n, ...(parsed.bags?.n ?? {}) },
      },
      kiaraOuting: { ...base.kiaraOuting, ...(parsed.kiaraOuting ?? {}) },
      prep: {
        kiara: { ...base.prep.kiara, ...(parsed.prep?.kiara ?? {}) },
        n: { ...base.prep.n, ...(parsed.prep?.n ?? {}) },
      },
      activeTrips: Array.isArray(parsed.activeTrips) ? parsed.activeTrips : [],
      pendingLoots: Array.isArray(parsed.pendingLoots) ? parsed.pendingLoots : [],
      album: Array.isArray(parsed.album) ? parsed.album : [],
      souvenirCounts: { ...(parsed.souvenirCounts ?? {}) },
      discoveredComboIds: Array.isArray(parsed.discoveredComboIds) ? parsed.discoveredComboIds : [],
      postcards: Array.isArray(parsed.postcards) ? parsed.postcards : [],
      visitor: { ...base.visitor, ...(parsed.visitor ?? {}) },
      logs: Array.isArray(parsed.logs) ? parsed.logs : base.logs,
    };
    return tickGameState(merged, now);
  } catch {
    return createInitialGameState(now);
  }
}

export function saveGameState(state: GameState): void {
  try {
    window.localStorage.setItem(GAME_CONFIG.storageKey, JSON.stringify(state));
  } catch {
    // 저장 공간 부족 시 무시
  }
}

export function buyItem(state: GameState, itemId: string, now: number = Date.now()): GameState {
  const item = ITEM_MAP[itemId];
  if (!item || state.stars < item.price) return state;
  if (!item.consumable && state.ownedTools.includes(itemId)) return state;

  const next: GameState = {
    ...state,
    stars: state.stars - item.price,
    consumables: { ...state.consumables },
    ownedTools: [...state.ownedTools],
    lastSavedAt: now,
    logs: appendLog(state.logs, now, `${item.name}을(를) 구매했어요.`),
  };

  if (item.consumable) {
    next.consumables[itemId] = (next.consumables[itemId] ?? 0) + 1;
  } else {
    next.ownedTools.push(itemId);
  }
  return next;
}

/**
 * 캐릭터별 가방 슬롯 장착/해제
 * - 도구는 영구 보유이며 동시에 한 가방에만 장착 가능 (다른 가방 장착 중이면 자동으로 옮겨옴)
 */
export function equipBagSlot(
  state: GameState,
  charId: CharacterId,
  slot: 'food' | 'tool' | 'gift',
  itemId: string | null,
  now: number = Date.now()
): GameState {
  if (isCharacterTraveling(state, charId) || hasPendingLootFor(state, charId)) {
    return state;
  }

  if (itemId !== null) {
    const item = ITEM_MAP[itemId];
    if (!item || item.category !== slot) return state;
    if (item.consumable && (state.consumables[itemId] ?? 0) <= 0) return state;
    if (!item.consumable && !state.ownedTools.includes(itemId)) return state;
  }

  const nextBags: Record<CharacterId, BagState> = {
    kiara: { ...state.bags.kiara },
    n: { ...state.bags.n },
  };
  const otherChar: CharacterId = charId === 'kiara' ? 'n' : 'kiara';

  // 도구는 동시에 한 가방에만 장착 가능 (다른 가방에 있었다면 이동)
  if (slot === 'tool' && itemId !== null && nextBags[otherChar].toolId === itemId) {
    if (isCharacterTraveling(state, otherChar)) return state;
    nextBags[otherChar].toolId = null;
  }

  // 소모 아이템 1개만 보유했는데 두 가방에 동시에 넣지 않도록 이동 처리
  if (itemId !== null && ITEM_MAP[itemId].consumable) {
    const owned = state.consumables[itemId] ?? 0;
    const otherSameSlotId = slot === 'food' ? nextBags[otherChar].foodId : nextBags[otherChar].giftId;
    if (owned < 2 && otherSameSlotId === itemId) {
      if (isCharacterTraveling(state, otherChar)) return state;
      if (slot === 'food') nextBags[otherChar].foodId = null;
      if (slot === 'gift') nextBags[otherChar].giftId = null;
    }
  }

  if (slot === 'food') nextBags[charId].foodId = itemId;
  if (slot === 'tool') nextBags[charId].toolId = itemId;
  if (slot === 'gift') nextBags[charId].giftId = itemId;

  const next: GameState = {
    ...state,
    bags: nextBags,
    prep: {
      kiara: { ...state.prep.kiara },
      n: { ...state.prep.n },
    },
    lastSavedAt: now,
  };

  if (!nextBags[charId].foodId) {
    next.prep[charId].departAt = null;
  }

  return tickGameState(next, now);
}

/** 보따리 하나 열기: 사진·기념품 저장 + 중복 기념품 별 10개 자동 교환 + 조합 도감 기록 */
export function unpackNextLoot(
  state: GameState,
  now: number = Date.now()
): { nextState: GameState; opened: PendingLoot | null } {
  if (state.pendingLoots.length === 0) return { nextState: state, opened: null };
  const [opened, ...restLoots] = state.pendingLoots;

  const nextSouvenirCounts = { ...state.souvenirCounts };
  for (const sid of opened.souvenirIds) {
    nextSouvenirCounts[sid] = (nextSouvenirCounts[sid] ?? 0) + 1;
  }

  const nextCombos = [...state.discoveredComboIds];
  for (const cid of opened.matchedComboIds) {
    if (!nextCombos.includes(cid)) nextCombos.push(cid);
  }

  const nextStars = state.stars + opened.duplicateBonusStars;
  let nextLogs = appendLog(
    state.logs,
    now,
    `${formatTravelers(opened.travelers)}의 ${DESTINATIONS[opened.destination].name} 보따리를 풀었어요.`
  );
  if (opened.duplicateBonusStars > 0) {
    const dupNames = opened.duplicateSouvenirIds.map((id) => SOUVENIR_MAP[id]?.name ?? id).join(', ');
    nextLogs = appendLog(
      nextLogs,
      now,
      `중복 기념품(${dupNames})이 별 ${opened.duplicateBonusStars}개로 교환됐어요!`
    );
  }
  if (opened.deliveredGiftIds.length > 0) {
    const friendName = DESTINATIONS[opened.destination].tempFriend.name;
    nextLogs = appendLog(
      nextLogs,
      now,
      `${friendName}에게 선물을 전해주었어요.`
    );
  }

  const nextState: GameState = {
    ...state,
    stars: nextStars,
    pendingLoots: restLoots,
    album: [...opened.photos, ...state.album],
    souvenirCounts: nextSouvenirCounts,
    discoveredComboIds: nextCombos,
    lastSavedAt: now,
    logs: nextLogs,
  };

  return { nextState: tickGameState(nextState, now), opened };
}

/** 손님 클릭 보상: 별 또는 미발견 조합 힌트 */
export function greetVisitor(
  state: GameState,
  now: number = Date.now()
): { nextState: GameState; message: string } {
  if (!state.visitor.present) {
    return { nextState: state, message: '' };
  }

  const undiscovered = SECRET_COMBOS.filter((c) => !state.discoveredComboIds.includes(c.id));
  const giveHint = undiscovered.length > 0 && Math.random() < 0.5;
  let message = '';
  let nextStars = state.stars;

  if (giveHint) {
    const picked = undiscovered[randInt(0, undiscovered.length - 1)];
    message = `${GAME_CONFIG.visitor.name}: "${picked.hintLine}"`;
  } else {
    const stars = randInt(GAME_CONFIG.visitor.starRewardMin, GAME_CONFIG.visitor.starRewardMax);
    nextStars += stars;
    message = `${GAME_CONFIG.visitor.name}가 별 ${stars}개를 두고 갔어요!`;
  }

  const nextState: GameState = {
    ...state,
    stars: nextStars,
    visitor: {
      present: false,
      rewardClaimed: true,
      nextEventAt:
        now + randInt(GAME_CONFIG.visitor.minIntervalMs, GAME_CONFIG.visitor.maxIntervalMs),
    },
    lastSavedAt: now,
    logs: appendLog(state.logs, now, message),
  };

  return { nextState, message };
}

export function summonVisitorForTest(state: GameState, now: number = Date.now()): GameState {
  return {
    ...state,
    visitor: {
      present: true,
      rewardClaimed: false,
      nextEventAt: now + GAME_CONFIG.visitor.stayDurationMs,
    },
    lastSavedAt: now,
    logs: appendLog(state.logs, now, `[테스트] ${GAME_CONFIG.visitor.name}가 마당에 도착했어요!`),
  };
}

export function markPostcardRead(state: GameState, postcardId: string): GameState {
  return {
    ...state,
    postcards: state.postcards.map((p) => (p.id === postcardId ? { ...p, read: true } : p)),
  };
}

/** 테스트 모드 시간 점프 (모든 시각을 과거로 당겨 실제 경과와 동일하게 localStorage 저장) */
export function fastForwardGameState(
  state: GameState,
  deltaMs: number,
  now: number = Date.now()
): GameState {
  const shifted: GameState = {
    ...state,
    kiaraOuting: {
      ...state.kiaraOuting,
      nextActionAt: state.kiaraOuting.nextActionAt - deltaMs,
    },
    prep: {
      kiara: {
        departAt: state.prep.kiara.departAt ? state.prep.kiara.departAt - deltaMs : null,
      },
      n: {
        departAt: state.prep.n.departAt ? state.prep.n.departAt - deltaMs : null,
      },
    },
    activeTrips: state.activeTrips.map((t) => ({
      ...t,
      departAt: t.departAt - deltaMs,
      returnAt: t.returnAt - deltaMs,
      postcardAt: t.postcardAt - deltaMs,
    })),
    visitor: {
      ...state.visitor,
      nextEventAt: state.visitor.nextEventAt - deltaMs,
    },
    lastSavedAt: now,
  };
  return tickGameState(shifted, now);
}

export function formatRemaining(targetMs: number | null, now: number): string {
  if (!targetMs) return '-';
  const diff = Math.max(0, targetMs - now);
  if (diff === 0) return '곧 완료';
  const totalSec = Math.ceil(diff / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분 ${String(s).padStart(2, '0')}초`;
  return `${s}초`;
}
