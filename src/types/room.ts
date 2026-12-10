import type { User } from './auth';
import type { EraFilter, GenreFilter, RegionFilter, Song } from './song';

export interface RoomParticipant {
  user: User;
  isHost: boolean;
  isReady: boolean;
  score: number;
  lastPointsEarned?: number;
  lastGuessDuration?: number;
  lastGuessedRound?: number;
  lastGuessedSongId?: string | number;
  joinedAt: string;
}

export type RoomStatus = 'waiting' | 'in_game' | 'finished';
export type RoomType = 'single' | 'multi';
export type SongsPreparationStatus = 'preparing' | 'partial' | 'ready' | 'failed';

export interface RoomSettings {
  region: RegionFilter;
  genre: GenreFilter;
  era: EraFilter;
  guessTimeLimitMinutes?: number;
  gameMode?: 'short' | 'long';
  songCount?: number;
  playlistId?: string;
  playlistUrl?: string;
}

export interface Room {
  id: string;
  code: string; // Örn: GTS-7892
  name: string;
  roomType?: RoomType; // single | multi
  hostId: string;
  hostName: string;
  participants: RoomParticipant[];
  maxParticipants?: number;
  guessTimeLimitMinutes?: number;
  status: RoomStatus;
  settings?: RoomSettings;
  createdAt: string;
  currentSong?: Song | null;
  songs?: Song[];
  readySongsCount?: number;
  totalSongsCount?: number;
  songsPreparationStatus?: SongsPreparationStatus;
  currentRound?: number;
  currentRoundStartedAt?: string;
  currentRoundEndsAt?: string;
}

export interface CreateRoomRequest {
  name: string;
  roomType?: RoomType;
  maxParticipants?: number;
  guessTimeLimitMinutes?: number;
  settings?: RoomSettings;
}

export interface UpdateRoomRequest {
  name: string;
  maxParticipants?: number;
  guessTimeLimitMinutes?: number;
  settings?: RoomSettings;
}
