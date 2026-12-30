import { CharacterId, DestinationId } from './gameConfig';

export type GameTab = 'home' | 'shop' | 'bag' | 'album' | 'dex' | 'postcards';

export type NReactionKind = 'toss' | 'yawn' | 'eyemask';

export interface BagState {
  foodId: string | null;
  toolId: string | null;
  giftId: string | null;
}

export interface KiaraOutingState {
  status: 'home' | 'outing';
  /** 외출 중이면 귀가 시각, 집이면 다음 별 외출 예정 시각 */
  nextActionAt: number;
  lastRewardStars: number;
}

export interface ActiveTrip {
  id: string;
  travelers: CharacterId[];
  destination: DestinationId;
  departAt: number;
  returnAt: number;
  postcardAt: number;
  postcardSent: boolean;
  usedFoodIds: string[];
  usedToolIds: string[];
  usedGiftIds: string[];
}

export interface CharacterPrepState {
  departAt: number | null;
}

export interface AlbumPhoto {
  uid: string;
  templateId: string;
  destination: DestinationId;
  variant: 0 | 1 | 2;
  title: string;
  caption: string;
  travelers: CharacterId[];
  takenAt: number;
}

export interface Postcard {
  id: string;
  destination: DestinationId;
  variant: 0 | 1 | 2;
  travelers: CharacterId[];
  sentAt: number;
  title: string;
  message: string;
  read: boolean;
}

export interface PendingLoot {
  id: string;
  travelers: CharacterId[];
  destination: DestinationId;
  photos: AlbumPhoto[];
  souvenirIds: string[];
  /** 신규 획득 표시용 */
  newPhotoTemplateIds: string[];
  newSouvenirIds: string[];
  /** 이미 보유해서 별 10개로 자동 교환되는 기념품 ID 목록 */
  duplicateSouvenirIds: string[];
  duplicateBonusStars: number;
  /** 선물 전달 기록 */
  deliveredGiftIds: string[];
  /** 성공한 비밀 조합 목록 */
  matchedComboIds: string[];
  returnedAt: number;
}

export interface VisitorState {
  present: boolean;
  /** 현재 손님이 떠나는 시각 또는 다음 손님 방문 예정 시각 */
  nextEventAt: number;
  rewardClaimed: boolean;
}

export interface LogEntry {
  id: string;
  at: number;
  text: string;
}

export interface GameState {
  version: 2;
  stars: number;
  /** 소모 아이템 수량 (음식, 선물) */
  consumables: Record<string, number>;
  /** 영구 보유 도구 ID 목록 (동시에 한 가방에만 장착) */
  ownedTools: string[];
  /** 캐릭터별 가방 */
  bags: Record<CharacterId, BagState>;
  /** 키아라의 별 외출 상태 (여행과 별개) */
  kiaraOuting: KiaraOutingState;
  /** 캐릭터별 출발 대기 시각 */
  prep: Record<CharacterId, CharacterPrepState>;
  /** 진행 중인 여행 목록 (각자 따로 갈 수도, 둘이 함께 갈 수도 있음) */
  activeTrips: ActiveTrip[];
  /** 귀가 후 아직 풀지 않은 보따리 큐 */
  pendingLoots: PendingLoot[];
  album: AlbumPhoto[];
  souvenirCounts: Record<string, number>;
  discoveredComboIds: string[];
  postcards: Postcard[];
  visitor: VisitorState;
  lastSavedAt: number;
  logs: LogEntry[];
}
