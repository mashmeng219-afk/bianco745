import React from 'react';
import { CharacterId, DestinationId, GAME_CONFIG } from './gameConfig';
import { GameState, NReactionKind } from './gameTypes';
import { isCharacterTraveling } from './gameEngine';

const PIXEL_IMG_STYLE: React.CSSProperties = {
  imageRendering: 'pixelated',
};

/** 작은 픽셀 별 아이콘 */
export const PixelStarIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 12 12"
    shapeRendering="crispEdges"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <rect x="5" y="1" width="2" height="10" fill="#FFD94D" />
    <rect x="1" y="5" width="10" height="2" fill="#FFD94D" />
    <rect x="3" y="3" width="6" height="6" fill="#FFE680" />
    <rect x="5" y="4" width="2" height="2" fill="#FFFDF0" />
    <rect x="5" y="0" width="2" height="1" fill="#A16B1B" />
    <rect x="5" y="11" width="2" height="1" fill="#A16B1B" />
  </svg>
);

/** 아이템/기념품 픽셀 아이콘 */
export const PixelItemIcon: React.FC<{ id: string; className?: string }> = ({
  id,
  className = 'w-7 h-7',
}) => {
  switch (id) {
    case 'food_riceball':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="6" y="3" width="4" height="2" fill="#FFFDF6" />
          <rect x="4" y="5" width="8" height="4" fill="#FFFDF6" />
          <rect x="2" y="9" width="12" height="4" fill="#FFFDF6" />
          <rect x="5" y="9" width="6" height="4" fill="#2A323D" />
          <rect x="6" y="6" width="4" height="2" fill="#F09A84" />
        </svg>
      );
    case 'food_sweetpotato':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="2" y="7" width="12" height="5" fill="#9D4E7B" />
          <rect x="4" y="5" width="8" height="2" fill="#B5628E" />
          <rect x="4" y="12" width="8" height="1" fill="#6D3254" />
          <rect x="6" y="7" width="4" height="4" fill="#F4C752" />
          <rect x="7" y="8" width="2" height="2" fill="#FFE699" />
        </svg>
      );
    case 'food_yakgwa':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="5" y="3" width="6" height="10" fill="#B4692B" />
          <rect x="3" y="5" width="10" height="6" fill="#B4692B" />
          <rect x="5" y="5" width="6" height="6" fill="#DF9642" />
          <rect x="7" y="7" width="2" height="2" fill="#FFF0C2" />
        </svg>
      );
    case 'tool_tube':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="4" y="3" width="8" height="10" fill="#58A9EB" />
          <rect x="2" y="5" width="12" height="6" fill="#58A9EB" />
          <rect x="6" y="6" width="4" height="4" fill="#DDF1FF" />
          <rect x="4" y="3" width="2" height="3" fill="#FFFFFF" />
          <rect x="10" y="10" width="2" height="3" fill="#FFFFFF" />
        </svg>
      );
    case 'tool_lantern':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="6" y="2" width="4" height="2" fill="#5B4D42" />
          <rect x="4" y="4" width="8" height="2" fill="#3B3532" />
          <rect x="4" y="6" width="8" height="6" fill="#FFE07D" />
          <rect x="6" y="7" width="4" height="4" fill="#FFF8CE" />
          <rect x="4" y="12" width="8" height="2" fill="#3B3532" />
        </svg>
      );
    case 'tool_hanji_map':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="2" y="3" width="4" height="10" fill="#F4E7C5" />
          <rect x="6" y="4" width="4" height="10" fill="#E6D5A9" />
          <rect x="10" y="3" width="4" height="10" fill="#F4E7C5" />
          <rect x="4" y="7" width="2" height="2" fill="#C94B4B" />
          <rect x="6" y="8" width="4" height="1" fill="#5D7BA6" />
          <rect x="10" y="6" width="2" height="2" fill="#5D7BA6" />
        </svg>
      );
    case 'gift_shell':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="4" y="4" width="8" height="6" fill="#FFC9D4" />
          <rect x="3" y="6" width="10" height="4" fill="#FFB2C2" />
          <rect x="5" y="10" width="6" height="2" fill="#E28DA0" />
          <rect x="7" y="4" width="2" height="6" fill="#FFF0F4" />
        </svg>
      );
    case 'gift_pinecone':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="7" y="2" width="2" height="2" fill="#4C7C47" />
          <rect x="5" y="4" width="6" height="8" fill="#7D4E2D" />
          <rect x="4" y="6" width="8" height="5" fill="#996139" />
          <rect x="6" y="6" width="2" height="2" fill="#C1865A" />
          <rect x="8" y="9" width="2" height="2" fill="#C1865A" />
        </svg>
      );
    case 'gift_norigae':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="7" y="1" width="2" height="3" fill="#D94B57" />
          <rect x="5" y="4" width="6" height="4" fill="#D94B57" />
          <rect x="6" y="5" width="4" height="2" fill="#F6C84C" />
          <rect x="6" y="8" width="4" height="6" fill="#4D89C7" />
          <rect x="5" y="11" width="1" height="3" fill="#4D89C7" />
          <rect x="10" y="11" width="1" height="3" fill="#4D89C7" />
        </svg>
      );
    case 'suv_sea_1':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="6" y="2" width="4" height="2" fill="#C89F72" />
          <rect x="5" y="4" width="6" height="10" fill="#8DD0EE" />
          <rect x="6" y="6" width="4" height="6" fill="#FFF7DF" />
          <rect x="7" y="8" width="2" height="1" fill="#5D7BA6" />
        </svg>
      );
    case 'suv_sea_2':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="7" y="5" width="2" height="8" fill="#F07B8B" />
          <rect x="4" y="4" width="3" height="5" fill="#FF9AA8" />
          <rect x="9" y="3" width="3" height="6" fill="#FF9AA8" />
          <rect x="6" y="1" width="4" height="2" fill="#D9D9DF" />
        </svg>
      );
    case 'suv_sea_3':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="4" y="3" width="8" height="10" fill="#88BAEE" />
          <rect x="3" y="5" width="10" height="6" fill="#88BAEE" />
          <rect x="5" y="5" width="2" height="2" fill="#FFF8B5" />
          <rect x="9" y="8" width="2" height="2" fill="#FFF8B5" />
        </svg>
      );
    case 'suv_mtn_1':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="7" y="2" width="2" height="2" fill="#5B3820" />
          <rect x="4" y="4" width="8" height="4" fill="#7D4E2D" />
          <rect x="5" y="8" width="6" height="5" fill="#C98A54" />
        </svg>
      );
    case 'suv_mtn_2':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="2" y="3" width="12" height="10" fill="#F7F5EE" />
          <rect x="3" y="4" width="10" height="8" fill="#8BC4E6" />
          <rect x="3" y="9" width="10" height="3" fill="#5D9B5E" />
          <rect x="5" y="5" width="5" height="2" fill="#FFFFFF" />
        </svg>
      );
    case 'suv_mtn_3':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="6" y="2" width="4" height="2" fill="#C9563B" />
          <rect x="5" y="4" width="6" height="3" fill="#E8BD68" />
          <rect x="4" y="7" width="8" height="6" fill="#E8BD68" />
          <rect x="6" y="9" width="4" height="2" fill="#8CCCF0" />
        </svg>
      );
    case 'suv_han_1':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="2" y="6" width="12" height="3" fill="#3B4856" />
          <rect x="4" y="4" width="8" height="2" fill="#526274" />
          <rect x="4" y="9" width="8" height="4" fill="#EFE4CC" />
          <rect x="7" y="10" width="2" height="3" fill="#7D5A3D" />
        </svg>
      );
    case 'suv_han_2':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="3" y="8" width="10" height="4" fill="#E96D86" />
          <rect x="5" y="6" width="6" height="2" fill="#F8A1B4" />
          <rect x="4" y="11" width="8" height="2" fill="#FFFFFF" />
          <rect x="9" y="8" width="2" height="2" fill="#FFE07D" />
        </svg>
      );
    case 'suv_han_3':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="5" y="3" width="6" height="2" fill="#F6C84C" />
          <rect x="4" y="5" width="8" height="8" fill="#4D7AC9" />
          <rect x="6" y="7" width="4" height="4" fill="#FFE184" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="3" y="3" width="10" height="10" fill="#B8C7D6" />
          <rect x="6" y="6" width="4" height="4" fill="#FFFFFF" />
        </svg>
      );
  }
};

/** 집(마당) 픽셀 아트 장면: 조는 N 반응 + 키아라 힌트 말풍선 + 임시 손님 + 귀가 보따리 */
export const YardScene: React.FC<{
  state: GameState;
  nReaction: NReactionKind | null;
  nBubble: string | null;
  kiaraHint: string | null;
  onTapN: () => void;
  onTapKiara: () => void;
  onTapVisitor: () => void;
  onClickBundle: () => void;
}> = ({
  state,
  nReaction,
  nBubble,
  kiaraHint,
  onTapN,
  onTapKiara,
  onTapVisitor,
  onClickBundle,
}) => {
  const nHere = !isCharacterTraveling(state, 'n');
  const kiaraHere =
    !isCharacterTraveling(state, 'kiara') && state.kiaraOuting.status === 'home';
  const hasBundle = state.pendingLoots.length > 0;
  const hasVisitor = state.visitor.present;

  return (
    <div className="relative w-full aspect-[16/10] overflow-hidden border-2 border-[#3C4B5C] bg-[#8CCDF0] select-none">
      {/* 픽셀 배경 */}
      <svg
        viewBox="0 0 160 100"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
        className="w-full h-full block"
      >
        <rect x="0" y="0" width="160" height="62" fill="#8CCDF0" />
        <rect x="0" y="42" width="160" height="20" fill="#B8E4F8" />
        <rect x="128" y="10" width="16" height="16" fill="#FFE785" />
        <rect x="131" y="13" width="10" height="10" fill="#FFF7C7" />
        <rect x="14" y="12" width="26" height="8" fill="#FFFFFF" />
        <rect x="19" y="8" width="14" height="5" fill="#FFFFFF" />
        <rect x="74" y="18" width="22" height="6" fill="#FFFFFF" />
        <rect x="79" y="14" width="10" height="4" fill="#FFFFFF" />

        <rect x="14" y="34" width="18" height="18" fill="#5D9B59" />
        <rect x="18" y="29" width="10" height="6" fill="#77B86D" />
        <rect x="21" y="52" width="4" height="12" fill="#7A5233" />

        <rect x="52" y="28" width="56" height="32" fill="#F8F0DC" />
        <rect x="46" y="22" width="68" height="8" fill="#C9654B" />
        <rect x="52" y="16" width="56" height="6" fill="#B8563E" />
        <rect x="72" y="40" width="16" height="20" fill="#8C5D39" />
        <rect x="84" y="49" width="2" height="2" fill="#FFD94D" />
        <rect x="57" y="38" width="10" height="10" fill="#88C4E6" />
        <rect x="93" y="38" width="10" height="10" fill="#88C4E6" />
        <rect x="44" y="58" width="72" height="6" fill="#B5895A" />

        <rect x="0" y="62" width="160" height="38" fill="#7DBE6A" />
        <rect x="0" y="62" width="160" height="4" fill="#95D07B" />
        <rect x="64" y="66" width="32" height="34" fill="#E3D2AE" />
        <rect x="20" y="78" width="3" height="3" fill="#FFF099" />
        <rect x="34" y="84" width="3" height="3" fill="#FFB2C6" />
        <rect x="122" y="76" width="3" height="3" fill="#FFFFFF" />
        <rect x="138" y="86" width="3" height="3" fill="#FFF099" />
        {[6, 18, 30, 122, 134, 146].map((fx) => (
          <rect key={fx} x={fx} y="53" width="4" height="12" fill="#E6D5B8" />
        ))}
        <rect x="0" y="57" width="44" height="3" fill="#D5C09D" />
        <rect x="116" y="57" width="44" height="3" fill="#D5C09D" />
      </svg>

      {/* 둘 다 여행 중이면 잔잔한 안내 */}
      {!nHere && !kiaraHere && state.activeTrips.length > 0 && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 bg-[#FFFDF7] border-2 border-[#3C4B5C] font-pixel text-[9.5px] text-[#2E4664] whitespace-nowrap shadow-[2px_2px_0_rgba(46,70,100,0.22)]">
          마당이 조용해요 (여행 중)
        </div>
      )}

      {/* 임시 손님 (길손 참새) — 울타리 위 클릭 가능 */}
      {hasVisitor && (
        <button
          type="button"
          onClick={onTapVisitor}
          aria-label="손님 맞이하기"
          className="absolute bottom-[36%] right-[8%] flex flex-col items-center cursor-pointer pet-idle z-20"
        >
          <span className="mb-0.5 px-1.5 py-0.5 bg-[#FFF6D6] border border-[#2A3644] text-[8.5px] font-bold text-[#2A3644] whitespace-nowrap shadow-[1px_1px_0_#2A3644]">
            손님!
          </span>
          <svg viewBox="0 0 16 14" shapeRendering="crispEdges" className="w-8 h-7">
            <rect x="4" y="4" width="8" height="7" fill="#A67C52" />
            <rect x="5" y="7" width="6" height="4" fill="#F2E2C4" />
            <rect x="2" y="5" width="2" height="4" fill="#7D5435" />
            <rect x="12" y="5" width="3" height="2" fill="#F2B84B" />
            <rect x="9" y="5" width="2" height="2" fill="#1F242B" />
            <rect x="6" y="11" width="1" height="2" fill="#C97F36" />
            <rect x="9" y="11" width="1" height="2" fill="#C97F36" />
          </svg>
        </button>
      )}

      {/* N (골든 리트리버) — 클릭 시 뒤척임/하품/수면안대 내리기 */}
      {nHere && (
        <button
          type="button"
          onClick={onTapN}
          aria-label="N 쓰다듬기"
          className={`absolute bottom-[8%] left-[15%] flex flex-col items-center cursor-pointer z-10 focus:outline-none ${
            nReaction === 'toss'
              ? 'animate-[petJump_0.45s_steps(3,end)_1] -rotate-6'
              : nReaction === 'yawn'
                ? 'pet-play'
                : ''
          }`}
        >
          {nBubble ? (
            <span className="mb-1 max-w-[132px] px-2 py-0.5 bg-[#FFFDF7] border-2 border-[#3C4B5C] text-[9px] font-bold text-[#2A3644] leading-tight shadow-[2px_2px_0_rgba(46,70,100,0.2)]">
              {nBubble}
            </span>
          ) : (
            <span className="mb-0.5 text-[8.5px] font-mono font-bold text-[#3C4B5C] bg-white/85 px-1 border border-[#3C4B5C]/35">
              zzz
            </span>
          )}
          <div className="relative">
            <img
              src={GAME_CONFIG.sprites.n}
              alt="N (골든 리트리버)"
              style={PIXEL_IMG_STYLE}
              className={`w-14 h-14 object-contain drop-shadow-[0_3px_0_rgba(46,70,100,0.22)] transition-transform ${
                nReaction === 'toss' ? 'rotate-[-8deg] scale-x-[-1]' : ''
              }`}
            />
            {/* 수면안대 내리기 반응 시 눈 위치에 보라 수면안대 띠 표시 */}
            {nReaction === 'eyemask' && (
              <div
                aria-hidden="true"
                className="absolute left-[22%] right-[22%] top-[34%] h-[16%] bg-[#7B74C4] border border-[#2D2A5E]"
              />
            )}
          </div>
        </button>
      )}

      {/* 키아라 (검정 고양이) — 가끔 혼잣말로 조합 힌트 */}
      {kiaraHere && (
        <button
          type="button"
          onClick={onTapKiara}
          aria-label="키아라 말 걸기"
          className="absolute bottom-[11%] right-[16%] flex flex-col items-center cursor-pointer z-10 pet-idle focus:outline-none"
        >
          {kiaraHint && (
            <span className="mb-1 max-w-[148px] px-2 py-1 bg-[#FFFDF7] border-2 border-[#3C4B5C] text-[9px] font-bold text-[#2A3644] leading-snug text-left shadow-[2px_2px_0_rgba(46,70,100,0.22)]">
              {kiaraHint}
            </span>
          )}
          <img
            src={GAME_CONFIG.sprites.kiara}
            alt="키아라 (검정 고양이)"
            style={PIXEL_IMG_STYLE}
            className="w-14 h-14 object-contain drop-shadow-[0_3px_0_rgba(46,70,100,0.22)]"
          />
        </button>
      )}

      {/* 귀가 보따리 */}
      {hasBundle && (
        <button
          type="button"
          onClick={onClickBundle}
          className="absolute bottom-[7%] left-1/2 -translate-x-1/2 flex flex-col items-center cursor-pointer pet-idle z-20"
          aria-label="보따리 풀기"
        >
          <span className="mb-1 px-2 py-0.5 bg-[#FFD94D] text-[#2E4664] border-2 border-[#2E4664] font-pixel text-[8.5px] whitespace-nowrap shadow-[2px_2px_0_#2E4664]">
            보따리 x{state.pendingLoots.length}
          </span>
          <svg viewBox="0 0 24 20" shapeRendering="crispEdges" className="w-10 h-8">
            <rect x="8" y="2" width="8" height="3" fill="#4680FF" />
            <rect x="5" y="5" width="14" height="3" fill="#6398FF" />
            <rect x="3" y="8" width="18" height="9" fill="#4680FF" />
            <rect x="6" y="10" width="12" height="5" fill="#7AA7FF" />
            <rect x="10" y="6" width="4" height="10" fill="#FFE680" />
          </svg>
        </button>
      )}
    </div>
  );
};

/**
 * 여행 사진/엽서 생성기 (임시 픽셀 배경 + 실제로 여행한 캐릭터 PNG 겹침)
 */
export const TravelPhotoCanvas: React.FC<{
  destination: DestinationId;
  variant: 0 | 1 | 2;
  travelers: CharacterId[];
  className?: string;
}> = ({ destination, variant, travelers, className = '' }) => {
  const showN = travelers.includes('n');
  const showKiara = travelers.includes('kiara');

  const renderBackground = () => {
    if (destination === 'sea') {
      const sky = variant === 0 ? '#78C5EE' : variant === 1 ? '#F29F79' : '#1E3156';
      const water = variant === 0 ? '#3E8FDE' : variant === 1 ? '#456D9E' : '#152544';
      const sand = variant === 0 ? '#F2DDA8' : variant === 1 ? '#DFB684' : '#857762';
      return (
        <svg viewBox="0 0 120 80" preserveAspectRatio="none" shapeRendering="crispEdges" className="w-full h-full block">
          <rect x="0" y="0" width="120" height="38" fill={sky} />
          <rect x="0" y="38" width="120" height="22" fill={water} />
          <rect x="0" y="60" width="120" height="20" fill={sand} />
          <rect x="0" y="58" width="120" height="3" fill="#FFFFFF" opacity="0.65" />
          <rect x="14" y="45" width="22" height="2" fill="#FFFFFF" opacity="0.45" />
          <rect x="76" y="49" width="26" height="2" fill="#FFFFFF" opacity="0.4" />
          {variant === 2 ? (
            <>
              <rect x="92" y="10" width="10" height="10" fill="#FFF7BE" />
              <rect x="20" y="12" width="2" height="2" fill="#FFFFFF" />
              <rect x="48" y="8" width="2" height="2" fill="#FFFFFF" />
              <rect x="70" y="16" width="2" height="2" fill="#FFF7BE" />
            </>
          ) : (
            <rect x="86" y={variant === 1 ? '26' : '10'} width="14" height="14" fill={variant === 1 ? '#FFE18C' : '#FFF4A8'} />
          )}
        </svg>
      );
    }

    if (destination === 'mountain') {
      const sky = variant === 0 ? '#97CBE8' : variant === 1 ? '#C7DCE8' : '#1E2C47';
      const farPeak = variant === 0 ? '#5D9B7E' : variant === 1 ? '#789EB2' : '#2E455C';
      const nearPeak = variant === 0 ? '#3E7A56' : variant === 1 ? '#577E6F' : '#223640';
      return (
        <svg viewBox="0 0 120 80" preserveAspectRatio="none" shapeRendering="crispEdges" className="w-full h-full block">
          <rect x="0" y="0" width="120" height="80" fill={sky} />
          <polygon points="0,62 34,20 72,62" fill={farPeak} />
          <polygon points="48,62 88,16 120,62" fill={farPeak} />
          <rect x="10" y="16" width="24" height="6" fill="#FFFFFF" opacity={variant === 2 ? '0.2' : '0.88'} />
          <rect x="72" y="24" width="26" height="5" fill="#FFFFFF" opacity={variant === 2 ? '0.18' : '0.78'} />
          <rect x="0" y="54" width="120" height="26" fill={nearPeak} />
          <rect x="0" y="62" width="120" height="18" fill={variant === 2 ? '#1A2B33' : '#4E8F55'} />
          {variant === 2 && (
            <>
              <rect x="94" y="10" width="9" height="9" fill="#FFF7BE" />
              <rect x="57" y="58" width="6" height="6" fill="#FFE07D" />
            </>
          )}
        </svg>
      );
    }

    const sky = variant === 0 ? '#9ECAE6' : variant === 1 ? '#BFDDEE' : '#212D48';
    const roof = variant === 2 ? '#2B3544' : '#3E4C5E';
    const wall = variant === 2 ? '#BDB19A' : '#F3E7CC';
    return (
      <svg viewBox="0 0 120 80" preserveAspectRatio="none" shapeRendering="crispEdges" className="w-full h-full block">
        <rect x="0" y="0" width="120" height="80" fill={sky} />
        <rect x="10" y="24" width="100" height="12" fill={roof} />
        <rect x="4" y="34" width="112" height="6" fill="#2A3544" />
        <rect x="16" y="40" width="88" height="24" fill={wall} />
        <rect x="18" y="40" width="5" height="24" fill="#7D5435" />
        <rect x="58" y="40" width="5" height="24" fill="#7D5435" />
        <rect x="97" y="40" width="5" height="24" fill="#7D5435" />
        <rect x="30" y="46" width="20" height="16" fill={variant === 2 ? '#FFE39C' : '#FFFDF4'} />
        <rect x="70" y="46" width="20" height="16" fill={variant === 2 ? '#FFE39C' : '#FFFDF4'} />
        <rect x="0" y="64" width="120" height="16" fill={variant === 2 ? '#6E665B' : '#D9CBB2'} />
        {variant === 2 && (
          <>
            <rect x="24" y="36" width="6" height="9" fill="#FF7366" />
            <rect x="90" y="36" width="6" height="9" fill="#6398FF" />
          </>
        )}
      </svg>
    );
  };

  const both = showN && showKiara;
  return (
    <div className={`relative overflow-hidden border-2 border-[#3C4B5C] select-none ${className}`}>
      {renderBackground()}
      {showN && (
        <img
          src={GAME_CONFIG.sprites.n}
          alt="N"
          style={PIXEL_IMG_STYLE}
          className={`absolute h-auto object-contain drop-shadow-[0_2px_0_rgba(0,0,0,0.28)] ${
            both
              ? 'w-[34%] left-[19%] bottom-[10%]'
              : 'w-[40%] left-1/2 -translate-x-1/2 bottom-[10%]'
          }`}
        />
      )}
      {showKiara && (
        <img
          src={GAME_CONFIG.sprites.kiara}
          alt="키아라"
          style={PIXEL_IMG_STYLE}
          className={`absolute h-auto object-contain drop-shadow-[0_2px_0_rgba(0,0,0,0.28)] ${
            both
              ? 'w-[30%] right-[19%] bottom-[12%]'
              : 'w-[36%] left-1/2 -translate-x-1/2 bottom-[12%]'
          }`}
        />
      )}
    </div>
  );
};
