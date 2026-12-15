import type {ThemeName} from './themes';

export type Person = {id: string, name: string, alias?: string};
export type Draw = {
  id: string;
  spin_at: number;
  land_at: number;
  finish_at: number;
  winner_index?: number;
  winner?: Person;
  pool?: string[];
  motion?: string;
  prize?: string;
};
export type HistoryEntry = {id: string, winner: Person, finish_at: number, prize?: string};
export type ReactionCounts = {heart: number, paw: number};
export type Room = {
  revision: number;
  event_id?: string;
  status: string;
  participants: Person[];
  draw: Draw | null;
  history: HistoryEntry[];
  viewers: number;
  screens?: number;
  server_time: number;
  theme?: ThemeName | string;
  reactions?: ReactionCounts;
  unique_winners?: boolean;
  prize?: string;
  theme_auto?: boolean;
};

export const EMPTY_ROOM: Room = {
  revision: 0, status: 'WAITING', participants: [], draw: null, history: [],
  viewers: 0, screens: 0, server_time: 0, theme: 'classic', prize: '', theme_auto: false
};
