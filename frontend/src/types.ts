import type {ThemeName} from './themes';

export type Intensity='intimate'|'show'|'gala';
export function validIntensity(value:unknown):Intensity{return value==='intimate'||value==='gala'?value:'show';}
export const INTENSITY_LABELS:Record<Intensity,string>={intimate:'Íntimo',show:'Show',gala:'Gran final'};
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
  intensity?: Intensity;
};
export type HistoryEntry = {id: string, winner: Person, finish_at: number, prize?: string, intensity?: Intensity};
export type ReactionCounts = {heart: number, paw: number};
export type Sponsor = {name: string, logo: string | null};
export type Branding = {title: string, subtitle: string, accent: string, logo: string | null, sponsors: Sponsor[]};
export type PredictionRow = {id: string, name: string, votes: number};
export type PredictionResult = {
  round: number;
  total: number;
  top: PredictionRow[];
  winner_id: string;
  winner_name: string;
  top_name: string | null;
  matched: boolean;
};
export type PredictionState = {
  open: boolean;
  round: number;
  total: number;
  top: PredictionRow[];
  my_vote: string | null;
  result: PredictionResult | null;
};
export type ReplayEvent = {id: string, at: number};
export type CrowdTile = {k: string, hue: number};
export type CrowdState = {tiles: CrowdTile[], you: string | null, total: number};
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
  intensity?: Intensity;
  branding?: Branding;
  prediction?: PredictionState;
  replay?: ReplayEvent | null;
  crowd?: CrowdState;
};

export const EMPTY_ROOM: Room = {
  revision: 0, status: 'WAITING', participants: [], draw: null, history: [],
  viewers: 0, screens: 0, server_time: 0, theme: 'classic', prize: '', theme_auto: false
};
