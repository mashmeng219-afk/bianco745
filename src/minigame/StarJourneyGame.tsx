import React, { useEffect, useState } from 'react';
import {
  Backpack,
  BookOpen,
  FastForward,
  Home,
  Image as ImageIcon,
  Mail,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CharacterId,
  DESTINATIONS,
  GAME_CONFIG,
  ITEM_MAP,
  ITEMS,
  ItemCategory,
  PHOTO_TEMPLATES,
  SECRET_COMBOS,
  SOUVENIR_MAP,
  SOUVENIRS,
} from './gameConfig';
import {
  buyItem,
  createInitialGameState,
  equipBagSlot,
  fastForwardGameState,
  formatRemaining,
  greetVisitor,
  hasPendingLootFor,
  isCharacterTraveling,
  loadGameState,
  markPostcardRead,
  saveGameState,
  summonVisitorForTest,
  tickGameState,
  unpackNextLoot,
} from './gameEngine';
import {
  AlbumPhoto,
  GameState,
  GameTab,
  NReactionKind,
  PendingLoot,
  Postcard,
} from './gameTypes';
import { PixelItemIcon, PixelStarIcon, TravelPhotoCanvas, YardScene } from './PixelScenes';

const CATEGORY_META: { id: ItemCategory; label: string; hint: string }[] = [
  { id: 'food', label: '음식', hint: `소모 · ${GAME_CONFIG.prices.food}별` },
  { id: 'tool', label: '도구', hint: `영구 · 한 가방에만 · ${GAME_CONFIG.prices.tool}별` },
  { id: 'gift', label: '선물', hint: `친구 전달/소모 · ${GAME_CONFIG.prices.gift}별` },
];

const N_REACTIONS: { kind: NReactionKind; text: string }[] = [
  { kind: 'toss', text: '으음… 뒤척뒤척' },
  { kind: 'yawn', text: '하아암… 졸리네' },
  { kind: 'eyemask', text: '5분만 더 잘래…' },
];

export const StarJourneyGame: React.FC = () => {
  const [state, setState] = useState<GameState>(() => loadGameState(Date.now()));
  const [now, setNow] = useState(() => Date.now());
  const [tab, setTab] = useState<GameTab>('home');
  const [bagOwner, setBagOwner] = useState<CharacterId>('kiara');
  const [bagPickerSlot, setBagPickerSlot] = useState<ItemCategory | null>(null);
  const [showTestBar, setShowTestBar] = useState(false);

  const [openedLoot, setOpenedLoot] = useState<PendingLoot | null>(null);
  const [zoomPhoto, setZoomPhoto] = useState<AlbumPhoto | null>(null);
  const [openedPostcard, setOpenedPostcard] = useState<Postcard | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [nReaction, setNReaction] = useState<NReactionKind | null>(null);
  const [nBubble, setNBubble] = useState<string | null>(null);
  const [kiaraHint, setKiaraHint] = useState<string | null>(null);

  // localStorage 자동 저장
  useEffect(() => {
    saveGameState(state);
  }, [state]);

  // 1초마다 현재 시각 갱신 및 방치 이벤트 정산 (숨겨진 탭에서는 일시 정지)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const t = Date.now();
      setNow(t);
      setState((prev) => tickGameState(prev, t));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // 앱 재활성화 시 즉시 정산
  useEffect(() => {
    const syncNow = () => {
      if (document.hidden) return;
      const t = Date.now();
      setNow(t);
      setState((prev) => tickGameState(prev, t));
    };
    window.addEventListener('focus', syncNow);
    document.addEventListener('visibilitychange', syncNow);
    return () => {
      window.removeEventListener('focus', syncNow);
      document.removeEventListener('visibilitychange', syncNow);
    };
  }, []);

  // 키아라가 마당에 있을 때 가끔 혼잣말로 조합 힌트 표시 (숨겨진 탭에서는 정지)
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const undiscovered = SECRET_COMBOS.filter(
        (c) => !state.discoveredComboIds.includes(c.id)
      );
      if (
        undiscovered.length > 0 &&
        state.kiaraOuting.status === 'home' &&
        !isCharacterTraveling(state, 'kiara')
      ) {
        const picked = undiscovered[Math.floor(Math.random() * undiscovered.length)];
        setKiaraHint(picked.hintLine);
        window.setTimeout(() => setKiaraHint(null), 6500);
      }
    }, GAME_CONFIG.kiaraOuting.hintIntervalMs);
    return () => window.clearInterval(id);
  }, [state]);

  const showToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 4000);
  };

  const handleTapN = () => {
    const picked = N_REACTIONS[Math.floor(Math.random() * N_REACTIONS.length)];
    setNReaction(picked.kind);
    setNBubble(picked.text);
    window.setTimeout(() => {
      setNReaction(null);
      setNBubble(null);
    }, 2400);
  };

  const handleTapKiara = () => {
    const undiscovered = SECRET_COMBOS.filter(
      (c) => !state.discoveredComboIds.includes(c.id)
    );
    const text =
      undiscovered.length > 0
        ? undiscovered[Math.floor(Math.random() * undiscovered.length)].hintLine
        : '이제 모든 비밀 조합을 찾았어! 신난다!';
    setKiaraHint(text);
    window.setTimeout(() => setKiaraHint(null), 6000);
  };

  const handleTapVisitor = () => {
    const { nextState, message } = greetVisitor(state, Date.now());
    setState(nextState);
    if (message) showToast(message);
  };

  const handleOpenBundle = () => {
    const { nextState, opened } = unpackNextLoot(state, Date.now());
    setState(nextState);
    if (opened) {
      setOpenedLoot(opened);
      if (opened.duplicateBonusStars > 0) {
        showToast(
          `중복 기념품 ${opened.duplicateSouvenirIds.length}개 → 별 ${opened.duplicateBonusStars}개로 자동 교환!`
        );
      }
    }
  };

  const handleFastForward = (ms: number) => {
    const t = Date.now();
    setNow(t);
    setState((prev) => fastForwardGameState(prev, ms, t));
  };

  const handleOpenPostcard = (pc: Postcard) => {
    setOpenedPostcard(pc);
    if (!pc.read) {
      setState((prev) => markPostcardRead(prev, pc.id));
    }
  };

  const ownedUniquePhotos = new Set(state.album.map((p) => p.templateId)).size;
  const ownedUniqueSouvenirs = Object.values(state.souvenirCounts).filter((c) => c > 0).length;
  const unreadPostcards = state.postcards.filter((p) => !p.read).length;

  const currentBag = state.bags[bagOwner];
  const otherChar: CharacterId = bagOwner === 'kiara' ? 'n' : 'kiara';
  const canEditCurrentBag =
    !isCharacterTraveling(state, bagOwner) && !hasPendingLootFor(state, bagOwner);

  return (
    <div className="relative flex flex-col w-full h-full min-h-[480px] bg-[#F6F2E8] text-[#2A3644] font-sans select-none overflow-hidden">
      {/* 상단 바: 보유 별 + 보따리 배지 + 테스트 토글 */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#E9F1F6] border-b-2 border-[#3C4B5C] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#FFFDF6] border-2 border-[#3C4B5C] shadow-[2px_2px_0_rgba(60,75,92,0.2)]">
            <PixelStarIcon className="w-4 h-4" />
            <span className="font-pixel text-[11px] tabular-nums">{state.stars}</span>
          </div>
          {state.pendingLoots.length > 0 && (
            <button
              type="button"
              onClick={handleOpenBundle}
              className="px-1.5 py-0.5 bg-[#FFD94D] text-[#2A3644] border border-[#2A3644] font-pixel text-[9px] cursor-pointer animate-pulse"
            >
              보따리 {state.pendingLoots.length}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowTestBar((v) => !v)}
          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold border-2 border-[#3C4B5C] cursor-pointer transition-colors ${
            showTestBar
              ? 'bg-[#4680FF] text-white'
              : 'bg-[#FFFDF6] text-[#2A3644] hover:bg-[#DCEAF7]'
          }`}
        >
          <FastForward className="w-3 h-3" />
          <span>테스트</span>
        </button>
      </div>

      {/* 테스트 모드 바 */}
      {showTestBar && (
        <div className="px-2 py-1.5 bg-[#2A3644] text-white border-b-2 border-[#1A2430] flex flex-wrap items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => handleFastForward(10 * 60 * 1000)}
            className="px-1.5 py-0.5 text-[9.5px] bg-[#4680FF] hover:bg-[#336BEB] cursor-pointer"
          >
            +10분
          </button>
          <button
            type="button"
            onClick={() => handleFastForward(60 * 60 * 1000)}
            className="px-1.5 py-0.5 text-[9.5px] bg-[#4680FF] hover:bg-[#336BEB] cursor-pointer"
          >
            +1시간
          </button>
          <button
            type="button"
            onClick={() => handleFastForward(3 * 60 * 60 * 1000)}
            className="px-1.5 py-0.5 text-[9.5px] bg-[#4680FF] hover:bg-[#336BEB] cursor-pointer"
          >
            +3시간
          </button>
          <button
            type="button"
            onClick={() => handleFastForward(24 * 60 * 60 * 1000)}
            className="px-1.5 py-0.5 text-[9.5px] bg-[#4680FF] hover:bg-[#336BEB] cursor-pointer"
          >
            +하루
          </button>
          <button
            type="button"
            onClick={() => setState((prev) => summonVisitorForTest(prev, Date.now()))}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9.5px] bg-[#5DA87E] hover:bg-[#4E926C] cursor-pointer"
          >
            <UserPlus className="w-2.5 h-2.5" />
            손님
          </button>
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({
                ...prev,
                stars: prev.stars + 30,
                lastSavedAt: Date.now(),
              }))
            }
            className="px-1.5 py-0.5 text-[9.5px] bg-[#E5A924] text-[#1A2430] font-bold hover:bg-[#FFD94D] cursor-pointer"
          >
            별+30
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenedLoot(null);
              setZoomPhoto(null);
              setOpenedPostcard(null);
              setBagPickerSlot(null);
              setKiaraHint(null);
              setState(createInitialGameState(Date.now()));
            }}
            className="ml-auto inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[9.5px] bg-[#C94B4B] hover:bg-[#B03C3C] cursor-pointer"
            title="저장 초기화"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            리셋
          </button>
        </div>
      )}

      {/* 알림 토스트 (중복 기념품 별 교환, 손님 선물 등) */}
      {notice && (
        <div
          role="status"
          className="mx-2.5 mt-2 px-2.5 py-1.5 bg-[#FFF6D6] border-2 border-[#2A3644] text-[10.5px] font-bold text-[#2A3644] shadow-[2px_2px_0_rgba(42,54,68,0.2)] shrink-0"
        >
          {notice}
        </div>
      )}

      {/* 본문 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2.5">
        {/* ==================== 1. 집(마당) ==================== */}
        {tab === 'home' && (
          <>
            <YardScene
              state={state}
              nReaction={nReaction}
              nBubble={nBubble}
              kiaraHint={kiaraHint}
              onTapN={handleTapN}
              onTapKiara={handleTapKiara}
              onTapVisitor={handleTapVisitor}
              onClickBundle={handleOpenBundle}
            />

            {state.pendingLoots.length > 0 && (
              <button
                type="button"
                onClick={handleOpenBundle}
                className="w-full py-2 px-3 bg-[#FFD94D] hover:bg-[#FFE478] text-[#2A3644] border-2 border-[#2A3644] shadow-[3px_3px_0_#2A3644] font-pixel text-[10.5px] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>
                  {DESTINATIONS[state.pendingLoots[0].destination].name} 보따리 풀기 (
                  {state.pendingLoots.length})
                </span>
              </button>
            )}

            {/* 캐릭터 2명 상태 카드 */}
            <div className="grid grid-cols-2 gap-2">
              {/* 키아라 */}
              <div className="p-2 bg-[#FFFDF6] border-2 border-[#3C4B5C] flex items-start gap-2">
                <img
                  src={GAME_CONFIG.sprites.kiara}
                  alt="키아라"
                  style={{ imageRendering: 'pixelated' }}
                  className="w-9 h-9 object-contain shrink-0 mt-0.5"
                />
                <div className="min-w-0 text-[10px]">
                  <p className="font-bold truncate">키아라</p>
                  <p className="text-[#4680FF] font-medium truncate">
                    {isCharacterTraveling(state, 'kiara')
                      ? '여행 중'
                      : state.kiaraOuting.status === 'outing'
                        ? '별 찾는 중'
                        : '마당 휴식'}
                  </p>
                  {isCharacterTraveling(state, 'kiara') ? (
                    <p className="text-[9px] text-[#2A3644]/65 tabular-nums">
                      귀가 {formatRemaining(state.activeTrips.find((t) => t.travelers.includes('kiara'))?.returnAt ?? null, now)}
                    </p>
                  ) : state.prep.kiara.departAt ? (
                    <p className="text-[9px] text-[#2E54B5] tabular-nums">
                      출발 {formatRemaining(state.prep.kiara.departAt, now)}
                    </p>
                  ) : (
                    <p className="text-[9px] text-[#2A3644]/60 tabular-nums">
                      {formatRemaining(state.kiaraOuting.nextActionAt, now)}
                    </p>
                  )}
                </div>
              </div>

              {/* N */}
              <div className="p-2 bg-[#FFFDF6] border-2 border-[#3C4B5C] flex items-start gap-2">
                <img
                  src={GAME_CONFIG.sprites.n}
                  alt="N"
                  style={{ imageRendering: 'pixelated' }}
                  className="w-9 h-9 object-contain shrink-0 mt-0.5"
                />
                <div className="min-w-0 text-[10px]">
                  <p className="font-bold truncate">N</p>
                  <p className="text-[#5B7A9E] font-medium truncate">
                    {isCharacterTraveling(state, 'n')
                      ? '여행 중'
                      : state.prep.n.departAt
                        ? '출발 대기'
                        : '느긋하게 낮잠'}
                  </p>
                  {isCharacterTraveling(state, 'n') ? (
                    <p className="text-[9px] text-[#2A3644]/65 tabular-nums">
                      귀가 {formatRemaining(state.activeTrips.find((t) => t.travelers.includes('n'))?.returnAt ?? null, now)}
                    </p>
                  ) : state.prep.n.departAt ? (
                    <p className="text-[9px] text-[#2E54B5] tabular-nums">
                      출발 {formatRemaining(state.prep.n.departAt, now)}
                    </p>
                  ) : (
                    <p className="text-[9px] text-[#2A3644]/60">눌러서 장난</p>
                  )}
                </div>
              </div>
            </div>

            {/* 진행 중 여행 요약 */}
            {state.activeTrips.length > 0 && (
              <div className="p-2 bg-[#EEF4FF] border-2 border-[#4680FF] space-y-1">
                {state.activeTrips.map((trip) => (
                  <div key={trip.id} className="flex items-center justify-between text-[10.5px]">
                    <span className="font-bold text-[#2E54B5]">
                      {trip.travelers.length === 2
                        ? '키아라 & N'
                        : trip.travelers[0] === 'kiara'
                          ? '키아라'
                          : 'N'}{' '}
                      · {DESTINATIONS[trip.destination].name}
                    </span>
                    <span className="text-[10px] tabular-nums text-[#2A3644]/80">
                      {formatRemaining(trip.returnAt, now)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* 최근 소식 */}
            <div className="p-2 bg-[#EFEADF] border border-[#3C4B5C]/40">
              <p className="text-[9.5px] font-bold text-[#2A3644]/70 mb-1">최근 소식</p>
              <ul className="space-y-0.5">
                {state.logs.slice(0, 4).map((entry) => (
                  <li key={entry.id} className="text-[10px] text-[#2A3644]/85 leading-snug">
                    · {entry.text}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        {/* ==================== 2. 상점 ==================== */}
        {tab === 'shop' && (
          <div className="space-y-3">
            {CATEGORY_META.map((cat) => (
              <div key={cat.id} className="space-y-1.5">
                <div className="flex items-baseline justify-between px-0.5">
                  <h3 className="text-xs font-bold">{cat.label}</h3>
                  <span className="text-[9.5px] text-[#2A3644]/65">{cat.hint}</span>
                </div>
                <div className="space-y-1.5">
                  {ITEMS.filter((item) => item.category === cat.id).map((item) => {
                    const isOwnedTool = !item.consumable && state.ownedTools.includes(item.id);
                    const count = item.consumable ? (state.consumables[item.id] ?? 0) : 0;
                    const canBuy = !isOwnedTool && state.stars >= item.price;

                    return (
                      <div
                        key={item.id}
                        className="p-2 bg-[#FFFDF6] border-2 border-[#3C4B5C] flex items-center gap-2.5"
                      >
                        <div className="w-9 h-9 bg-[#EDF3F8] border border-[#3C4B5C]/30 flex items-center justify-center shrink-0">
                          <PixelItemIcon id={item.id} className="w-6 h-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-bold truncate">{item.name}</span>
                            {item.consumable && count > 0 && (
                              <span className="text-[9px] px-1 bg-[#DCEAF7] font-bold">
                                x{count}
                              </span>
                            )}
                            {isOwnedTool && (
                              <span className="text-[9px] px-1 bg-[#4680FF] text-white font-bold">
                                보유
                              </span>
                            )}
                          </div>
                          <p className="text-[9.5px] text-[#2A3644]/70 truncate">
                            {item.description}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!canBuy}
                          onClick={() => setState((prev) => buyItem(prev, item.id, Date.now()))}
                          className={`px-2 py-1 text-[10px] font-bold border-2 border-[#3C4B5C] inline-flex items-center gap-1 shrink-0 ${
                            isOwnedTool
                              ? 'bg-[#E5E2D9] text-[#2A3644]/50 cursor-default'
                              : canBuy
                                ? 'bg-[#FFD94D] hover:bg-[#FFE680] cursor-pointer shadow-[2px_2px_0_#3C4B5C]'
                                : 'bg-[#EDEAE2] text-[#2A3644]/40 cursor-not-allowed'
                          }`}
                        >
                          {isOwnedTool ? (
                            <span>완료</span>
                          ) : (
                            <>
                              <PixelStarIcon className="w-3 h-3" />
                              <span>{item.price}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ==================== 3. 가방 (캐릭터별) ==================== */}
        {tab === 'bag' && (
          <div className="space-y-2.5">
            {/* 캐릭터 가방 전환 탭 */}
            <div className="grid grid-cols-2 gap-1.5">
              {(['kiara', 'n'] as CharacterId[]).map((cid) => {
                const active = bagOwner === cid;
                const traveling = isCharacterTraveling(state, cid);
                return (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => {
                      setBagOwner(cid);
                      setBagPickerSlot(null);
                    }}
                    className={`p-1.5 border-2 flex items-center justify-center gap-1.5 text-[11px] font-bold cursor-pointer ${
                      active
                        ? 'bg-[#4680FF] text-white border-[#2A3644]'
                        : 'bg-[#FFFDF6] text-[#2A3644] border-[#3C4B5C]'
                    }`}
                  >
                    <img
                      src={GAME_CONFIG.sprites[cid]}
                      alt=""
                      style={{ imageRendering: 'pixelated' }}
                      className="w-6 h-6 object-contain"
                    />
                    <span>{GAME_CONFIG.characters[cid].name}</span>
                    {traveling && <span className="text-[8.5px] opacity-85">(여행 중)</span>}
                  </button>
                );
              })}
            </div>

            <div className="p-2 bg-[#E9F1F6] border-2 border-[#3C4B5C] text-[10px] leading-relaxed">
              {isCharacterTraveling(state, bagOwner) ? (
                <p className="font-bold text-[#4680FF]">
                  여행 중이라 가방을 바꿀 수 없어요.
                </p>
              ) : hasPendingLootFor(state, bagOwner) ? (
                <p className="font-bold">먼저 마당에서 돌아온 보따리를 풀어주세요!</p>
              ) : currentBag.foodId ? (
                <p>
                  준비 완료! <strong className="text-[#4680FF]">{formatRemaining(state.prep[bagOwner].departAt, now)}</strong> 뒤에 스스로 출발해요.
                  {state.prep.kiara.departAt && state.prep.n.departAt && (
                    <span className="block text-[#2E54B5]">
                      ✦ 두 가방이 모두 준비돼서 20% 확률로 함께 출발할 수 있어요!
                    </span>
                  )}
                </p>
              ) : (
                <p>
                  <strong>음식</strong>을 넣으면 일정 시간 뒤 스스로 출발해요. (즉시 출발 불가)
                </p>
              )}
            </div>

            {/* 음식 / 도구 / 선물 3슬롯 */}
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['food', '음식', false, currentBag.foodId],
                  ['tool', '도구', true, currentBag.toolId],
                  ['gift', '선물', true, currentBag.giftId],
                ] as [ItemCategory, string, boolean, string | null][]
              ).map(([slot, label, optional, itemId]) => {
                const item = itemId ? ITEM_MAP[itemId] : null;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={!canEditCurrentBag}
                    onClick={() => setBagPickerSlot(slot)}
                    className={`p-2 min-h-[100px] bg-[#FFFDF6] border-2 flex flex-col items-center justify-center gap-1 text-center ${
                      bagPickerSlot === slot ? 'border-[#4680FF] bg-[#EEF4FF]' : 'border-[#3C4B5C]'
                    } ${canEditCurrentBag ? 'cursor-pointer hover:bg-[#F3F8FC]' : 'opacity-65 cursor-not-allowed'}`}
                  >
                    <span className="text-[9px] font-bold text-[#2A3644]/65">
                      {label}
                      {optional ? ' (선택)' : ''}
                    </span>
                    {item ? (
                      <>
                        <PixelItemIcon id={item.id} className="w-8 h-8" />
                        <span className="text-[10px] font-bold leading-tight">{item.name}</span>
                      </>
                    ) : (
                      <div className="w-7 h-7 border-2 border-dashed border-[#3C4B5C]/35 flex items-center justify-center text-[#3C4B5C]/45 text-xs">
                        +
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {bagPickerSlot && canEditCurrentBag && (
              <div className="p-2 bg-[#FFFDF6] border-2 border-[#3C4B5C] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10.5px] font-bold">
                    {CATEGORY_META.find((c) => c.id === bagPickerSlot)?.label} 선택
                  </span>
                  <button
                    type="button"
                    onClick={() => setBagPickerSlot(null)}
                    className="text-[10px] text-[#2A3644]/60 cursor-pointer"
                  >
                    닫기
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setState((prev) => equipBagSlot(prev, bagOwner, bagPickerSlot, null, Date.now()));
                    setBagPickerSlot(null);
                  }}
                  className="w-full py-1 px-2 text-[10px] text-left border border-dashed border-[#3C4B5C]/40 hover:bg-[#EFEADF] cursor-pointer"
                >
                  비워두기
                </button>

                {ITEMS.filter((item) => item.category === bagPickerSlot).map((item) => {
                  const ownedCount = item.consumable
                    ? (state.consumables[item.id] ?? 0)
                    : state.ownedTools.includes(item.id)
                      ? 1
                      : 0;
                  const equippedOther =
                    !item.consumable && state.bags[otherChar].toolId === item.id;
                  const otherTraveling = isCharacterTraveling(state, otherChar);
                  const disabled = ownedCount <= 0 || (equippedOther && otherTraveling);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setState((prev) =>
                          equipBagSlot(prev, bagOwner, bagPickerSlot, item.id, Date.now())
                        );
                        setBagPickerSlot(null);
                      }}
                      className={`w-full p-1.5 border border-[#3C4B5C] flex items-center gap-2 text-left ${
                        disabled
                          ? 'bg-[#EEECE6] opacity-50 cursor-not-allowed'
                          : 'bg-white hover:bg-[#EEF4FF] cursor-pointer'
                      }`}
                    >
                      <PixelItemIcon id={item.id} className="w-6 h-6 shrink-0" />
                      <span className="flex-1 text-[10px] font-bold">{item.name}</span>
                      <span className="text-[9px] text-[#2A3644]/70 shrink-0">
                        {equippedOther
                          ? `${GAME_CONFIG.characters[otherChar].name} 장착 중`
                          : item.consumable
                            ? `보유 ${ownedCount}`
                            : ownedCount > 0
                              ? '영구'
                              : '없음'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ==================== 4. 앨범 ==================== */}
        {tab === 'album' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span>여행 사진 앨범</span>
              <span className="text-[#4680FF] tabular-nums">
                {ownedUniquePhotos} / {PHOTO_TEMPLATES.length}종 (총 {state.album.length}장)
              </span>
            </div>

            {state.album.length === 0 ? (
              <div className="p-6 bg-[#FFFDF6] border-2 border-dashed border-[#3C4B5C]/35 text-center space-y-1">
                <ImageIcon className="w-6 h-6 mx-auto text-[#3C4B5C]/40" />
                <p className="text-[11px] font-bold text-[#2A3644]/70">아직 사진이 없어요</p>
                <p className="text-[10px] text-[#2A3644]/55">
                  가방에 음식을 넣어 첫 여행을 보내보세요!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {state.album.map((photo) => (
                  <button
                    key={photo.uid}
                    type="button"
                    onClick={() => setZoomPhoto(photo)}
                    className="p-1.5 bg-[#FFFDF6] border-2 border-[#3C4B5C] text-left cursor-pointer hover:border-[#4680FF]"
                  >
                    <TravelPhotoCanvas
                      destination={photo.destination}
                      variant={photo.variant}
                      travelers={photo.travelers}
                      className="w-full aspect-[3/2] border border-[#3C4B5C]/60"
                    />
                    <p className="text-[10px] font-bold mt-1 truncate">{photo.title}</p>
                    <p className="text-[9px] text-[#2A3644]/60">
                      {DESTINATIONS[photo.destination].name} ·{' '}
                      {photo.travelers.length === 2
                        ? '함께'
                        : photo.travelers[0] === 'kiara'
                          ? '키아라'
                          : 'N'}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ==================== 5. 도감 (기념품·조합) ==================== */}
        {tab === 'dex' && (
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>기념품 도감</span>
                <span className="text-[#4680FF] tabular-nums">
                  {ownedUniqueSouvenirs} / {SOUVENIRS.length}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {SOUVENIRS.map((suv) => {
                  const count = state.souvenirCounts[suv.id] ?? 0;
                  const unlocked = count > 0;
                  return (
                    <div
                      key={suv.id}
                      className={`p-1.5 border-2 text-center flex flex-col items-center gap-0.5 ${
                        unlocked
                          ? 'bg-[#FFFDF6] border-[#3C4B5C]'
                          : 'bg-[#E5E2DA] border-[#3C4B5C]/30 opacity-75'
                      }`}
                    >
                      <div className="w-7 h-7 flex items-center justify-center">
                        {unlocked ? (
                          <PixelItemIcon id={suv.id} className="w-6 h-6" />
                        ) : (
                          <span className="font-pixel text-[10px] text-[#3C4B5C]/45">?</span>
                        )}
                      </div>
                      <p className="text-[9px] font-bold leading-tight truncate w-full">
                        {unlocked ? suv.name : '미발견'}
                      </p>
                      <p className="text-[8px] text-[#2A3644]/60">
                        {DESTINATIONS[suv.destination].name}
                        {unlocked ? ` · x${count}` : ''}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span>발견한 여행 조합</span>
                <span className="text-[#4680FF] tabular-nums">
                  {state.discoveredComboIds.length} / {SECRET_COMBOS.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {SECRET_COMBOS.map((combo, idx) => {
                  const found = state.discoveredComboIds.includes(combo.id);
                  return (
                    <div
                      key={combo.id}
                      className={`p-2 border-2 flex items-center justify-between gap-2 text-[10px] ${
                        found
                          ? 'bg-[#EEF4FF] border-[#4680FF]'
                          : 'bg-[#E8E4DC] border-[#3C4B5C]/30'
                      }`}
                    >
                      <span className="font-bold">
                        {found
                          ? `${ITEM_MAP[combo.foodId].name} + ${ITEM_MAP[combo.giftId].name}`
                          : `비밀 조합 ${idx + 1}: ??? + ???`}
                      </span>
                      <span className="text-[9px] text-[#2A3644]/70 shrink-0">
                        {found ? DESTINATIONS[combo.destination].name : '미발견'}
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[9.5px] text-[#2A3644]/60">
                · 힌트는 마당의 키아라나 손님에게서 들을 수 있어요.
              </p>
            </div>
          </div>
        )}

        {/* ==================== 6. 엽서함 ==================== */}
        {tab === 'postcards' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span>여행 엽서함</span>
              <span className="text-[#4680FF] tabular-nums">{state.postcards.length}통</span>
            </div>

            {state.postcards.length === 0 ? (
              <div className="p-6 bg-[#FFFDF6] border-2 border-dashed border-[#3C4B5C]/35 text-center space-y-1">
                <Mail className="w-6 h-6 mx-auto text-[#3C4B5C]/40" />
                <p className="text-[11px] font-bold text-[#2A3644]/70">도착한 엽서가 없어요</p>
                <p className="text-[10px] text-[#2A3644]/55">
                  여행 중간에 엽서가 한 통씩 날아와요.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {state.postcards.map((pc) => (
                  <button
                    key={pc.id}
                    type="button"
                    onClick={() => handleOpenPostcard(pc)}
                    className={`w-full p-2 border-2 flex items-center gap-2.5 text-left cursor-pointer ${
                      pc.read
                        ? 'bg-[#FFFDF6] border-[#3C4B5C]'
                        : 'bg-[#EEF4FF] border-[#4680FF]'
                    }`}
                  >
                    <TravelPhotoCanvas
                      destination={pc.destination}
                      variant={pc.variant}
                      travelers={pc.travelers}
                      className="w-16 aspect-[3/2] shrink-0 border border-[#3C4B5C]/60"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10.5px] font-bold truncate">{pc.title}</span>
                        {!pc.read && (
                          <span className="px-1 bg-[#4680FF] text-white text-[8px] font-bold">
                            NEW
                          </span>
                        )}
                      </div>
                      <p className="text-[9.5px] text-[#2A3644]/75 line-clamp-2 mt-0.5">
                        {pc.message}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 하단 6탭 내비게이션 */}
      <nav
        aria-label="게임 메뉴"
        className="grid grid-cols-6 bg-[#E9F1F6] border-t-2 border-[#3C4B5C] shrink-0"
      >
        {(
          [
            ['home', '집', Home, 0],
            ['shop', '상점', ShoppingBag, 0],
            ['bag', '가방', Backpack, 0],
            ['album', '앨범', ImageIcon, 0],
            ['dex', '도감', BookOpen, 0],
            ['postcards', '엽서', Mail, unreadPostcards],
          ] as [GameTab, string, React.ComponentType<{ className?: string }>, number][]
        ).map(([id, label, Icon, badge]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`relative py-2 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                active ? 'bg-[#4680FF] text-white' : 'text-[#2A3644]/80 hover:bg-[#DCEAF7]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="text-[9.5px] font-bold">{label}</span>
              {badge > 0 && (
                <span className="absolute top-1 right-1.5 w-3.5 h-3.5 rounded-full bg-[#E5584B] text-white text-[8px] font-bold flex items-center justify-center">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* ==================== 보따리 풀기 모달 ==================== */}
      {openedLoot && (
        <div className="absolute inset-0 z-30 bg-[#1C2A3B]/60 flex items-center justify-center p-3">
          <div className="w-full max-w-[320px] max-h-[90%] overflow-y-auto bg-[#FFFDF6] border-2 border-[#2A3644] shadow-[4px_4px_0_#2A3644] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold">
                {DESTINATIONS[openedLoot.destination].name} 여행 보따리!
              </h3>
              <button
                type="button"
                onClick={() => setOpenedLoot(null)}
                aria-label="닫기"
                className="p-0.5 hover:bg-[#EFEADF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {openedLoot.deliveredGiftIds.length > 0 && (
              <div className="px-2 py-1.5 bg-[#FFF6E5] border border-[#C99B49] text-[10px] text-[#5B4118] leading-snug">
                <strong>{DESTINATIONS[openedLoot.destination].tempFriend.name}</strong>에게 선물(
                {openedLoot.deliveredGiftIds.map((id) => ITEM_MAP[id]?.name).join(', ')}) 전달 완료!
                <br />"{DESTINATIONS[openedLoot.destination].tempFriend.greeting}"
              </div>
            )}

            {openedLoot.matchedComboIds.length > 0 && (
              <div className="px-2 py-1 bg-[#EEF4FF] border border-[#4680FF] text-[10px] font-bold text-[#2E54B5]">
                ✦ 특별한 조합을 발견했어요! 도감에 기록되었습니다.
              </div>
            )}

            {openedLoot.duplicateBonusStars > 0 && (
              <div className="px-2 py-1.5 bg-[#FFF6D6] border border-[#C99B20] text-[10px] font-bold text-[#5E4700] flex items-center gap-1.5">
                <PixelStarIcon className="w-3.5 h-3.5" />
                <span>
                  이미 있는 기념품 {openedLoot.duplicateSouvenirIds.length}개 → 별{' '}
                  {openedLoot.duplicateBonusStars}개로 자동 교환!
                </span>
              </div>
            )}

            <div className="space-y-1">
              <p className="text-[10px] font-bold text-[#2A3644]/70">
                사진 {openedLoot.photos.length}장
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {openedLoot.photos.map((photo) => (
                  <div key={photo.uid} className="relative border border-[#3C4B5C] p-1 bg-white">
                    {openedLoot.newPhotoTemplateIds.includes(photo.templateId) && (
                      <span className="absolute top-0 left-0 z-10 px-1 bg-[#4680FF] text-white text-[8px] font-bold">
                        NEW
                      </span>
                    )}
                    <TravelPhotoCanvas
                      destination={photo.destination}
                      variant={photo.variant}
                      travelers={photo.travelers}
                      className="w-full aspect-[3/2]"
                    />
                    <p className="text-[9.5px] font-bold mt-0.5 truncate">{photo.title}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <p className="text-[10px] font-bold text-[#2A3644]/70">
                기념품 {openedLoot.souvenirIds.length}개
              </p>
              <div className="flex flex-wrap gap-1.5">
                {openedLoot.souvenirIds.map((sid, i) => {
                  const suv = SOUVENIR_MAP[sid];
                  const isNew = openedLoot.newSouvenirIds.includes(sid);
                  const isDup = openedLoot.duplicateSouvenirIds.includes(sid) && !isNew;
                  return (
                    <div
                      key={`${sid}_${i}`}
                      className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#F3EFE4] border border-[#3C4B5C] text-[10px] font-bold"
                    >
                      <PixelItemIcon id={sid} className="w-5 h-5" />
                      <span>{suv?.name ?? sid}</span>
                      {isNew && <span className="text-[8px] px-1 bg-[#4680FF] text-white">NEW</span>}
                      {isDup && (
                        <span className="text-[8px] px-1 bg-[#FFD94D] text-[#2A3644]">
                          +{GAME_CONFIG.duplicateSouvenirStars}★
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setOpenedLoot(null)}
              className="w-full py-2 bg-[#4680FF] hover:bg-[#336BEB] text-white font-bold text-[11px] border-2 border-[#2A3644] cursor-pointer"
            >
              앨범·도감에 담기
            </button>
          </div>
        </div>
      )}

      {/* ==================== 사진 확대 모달 ==================== */}
      {zoomPhoto && (
        <div
          className="absolute inset-0 z-30 bg-[#1C2A3B]/70 flex items-center justify-center p-3"
          onClick={() => setZoomPhoto(null)}
        >
          <div
            className="w-full max-w-[320px] bg-[#FFFDF6] border-2 border-[#2A3644] shadow-[4px_4px_0_#2A3644] p-2.5 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold">{zoomPhoto.title}</span>
              <button
                type="button"
                onClick={() => setZoomPhoto(null)}
                aria-label="사진 닫기"
                className="p-0.5 hover:bg-[#EFEADF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <TravelPhotoCanvas
              destination={zoomPhoto.destination}
              variant={zoomPhoto.variant}
              travelers={zoomPhoto.travelers}
              className="w-full aspect-[3/2]"
            />
            <p className="text-[10.5px] leading-snug text-[#2A3644]/90">{zoomPhoto.caption}</p>
            <div className="text-[9.5px] text-[#2A3644]/60 flex items-center justify-between pt-1 border-t border-[#3C4B5C]/20">
              <span>{DESTINATIONS[zoomPhoto.destination].name}</span>
              <span>{new Date(zoomPhoto.takenAt).toLocaleDateString('ko-KR')}</span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 엽서 열람 모달 ==================== */}
      {openedPostcard && (
        <div
          className="absolute inset-0 z-30 bg-[#1C2A3B]/70 flex items-center justify-center p-3"
          onClick={() => setOpenedPostcard(null)}
        >
          <div
            className="w-full max-w-[320px] bg-[#FFFDF6] border-2 border-[#2A3644] shadow-[4px_4px_0_#2A3644] p-2.5 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold">{openedPostcard.title}</span>
              <button
                type="button"
                onClick={() => setOpenedPostcard(null)}
                aria-label="엽서 닫기"
                className="p-0.5 hover:bg-[#EFEADF] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <TravelPhotoCanvas
              destination={openedPostcard.destination}
              variant={openedPostcard.variant}
              travelers={openedPostcard.travelers}
              className="w-full aspect-[3/2]"
            />
            <p className="text-[10.5px] leading-relaxed text-[#2A3644]">{openedPostcard.message}</p>
            <p className="text-[9px] text-[#2A3644]/55 text-right">
              {new Date(openedPostcard.sentAt).toLocaleString('ko-KR')}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
