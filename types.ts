export enum GameMode {
  CREATOR = 'CREATOR',
  ADAPTATION = 'ADAPTATION',
  PLAYING = 'PLAYING',
  HOME = 'HOME'
}

export type ItemType = 'food' | 'medicine' | 'gear' | 'clue' | 'utility';

export type AuTrope =
  | 'canon_divergence'
  | 'fix_it'
  | 'role_swap'
  | 'missing_scene'
  | 'modern_au'
  | 'crossover';

export type NarrativePov = 'third_literary' | 'first_person' | 'screenplay';

export interface InventoryItem {
  id: string;
  name: string;
  description: string;
  type: ItemType;
  quantity: number;
  effect?: string;
}

export interface LocationNode {
  id: string;
  name: string;
  status: 'visited' | 'known' | 'unknown';
  subLocations?: LocationNode[];
}

export interface PlayerStats {
  chaos: number;
  fate: number;
  progress: number;
  health: number;
  money: number;
  currencyName: string;
  reputation: number;
}

export interface WorldState {
  inventory: InventoryItem[];
  flags: Record<string, boolean>;
  currentLocation: string;
  locationHierarchy: LocationNode[];
  chapter: number;
}

export interface ChronicleEntry {
  type: 'narrative' | 'choice';
  text: string;
  timestamp: number;
  image?: string;
  imagePrompt?: string;
  wasChoice?: boolean;
}

export interface ChatHistoryItem {
  role: 'user' | 'model';
  text: string;
}

export interface Choice {
  id: string;
  text: string;
  type: 'lore' | 'dramatic';
}

export interface GameContextState {
  stats: PlayerStats;
  world: WorldState;
  history: ChatHistoryItem[];
  chronicle: ChronicleEntry[];
  worldBible: string;
  characterLog: string;
  sceneImage?: string;
  lastImagePrompt?: string;
  narratorTone: number;
  choices: Choice[];
  auTrope?: AuTrope;
  narrativePov?: NarrativePov;
}

export interface WorldBibleResult {
  worldBible: string;
  currencyName: string;
  initialLocation: string;
  initialCharacterLog: string;
}

export interface TurnResponse {
  narrative: string;
  choices: Choice[];
  characterUpdate?: string;
  stateUpdate?: Partial<PlayerStats>;
  inventoryUpdate?: {
    add?: InventoryItem[];
    removeIds?: string[];
  };
  worldFlagsUpdate?: Record<string, boolean>;
  locationUpdate?: {
    current: string;
    hierarchyUpdate?: LocationNode[];
  };
  chapterAdvance?: boolean;
  imagePrompt?: string;
}

export interface CompiledStoryResult {
  title: string;
  premise: string;
  body: string;
}

export interface CreatorConfig {
  genre: string;
  setting: string;
  protagonist: string;
  tone: string;
  language: string;
  auTrope?: AuTrope;
  narrativePov?: NarrativePov;
}

export interface AdaptationConfig {
  sourceMaterial: string;
  deviationPoint: string;
  language: string;
  auTrope?: AuTrope;
  narrativePov?: NarrativePov;
}

export interface ChapterTwist {
  chapterTitle: string;
  twistDescription: string;
  dramaticWeight: number;
  chaosCoefficient: number;
  plotForecast: string;
  endingImpact: string;
}

export interface BookmarkedTwist {
  id: string;
  sourceMaterial: string;
  twist: string;
  timestamp: number;
}

export interface Project {
  id: string;
  title: string;
  mode: GameMode;
  sourceMode?: GameMode.CREATOR | GameMode.ADAPTATION;
  parentProjectId?: string;
  branchLabel?: string;
  config: CreatorConfig | AdaptationConfig;
  bible: string;
  savedState?: GameContextState;
  lastPlayed: number;
}

export interface GameSave {
  id: string;
  projectId: string;
  title: string;
  lastUpdated: number;
  state: GameContextState;
}
