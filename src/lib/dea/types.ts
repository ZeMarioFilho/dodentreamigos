import type { NormalizedPlayer, NormalizedTeam } from "./normalize";

export type EventType =
  | 'Round_Start'
  | 'round_win'
  | 'Game_Over'
  | 'Reached_Time_Limit'
  | 'Player_Connect'
  | 'Player_Entered'
  | 'Player_JoinTeam'
  | 'Player_ChangeRole'
  | 'Player_Disconnect'
  | 'Kill'
  | 'Suicide'
  | 'Death'
  | 'Capture'
  | 'Block'
  | 'Domination'
  | 'Revenge'
  | 'Capblock'
  | 'Chat'
  | 'Chat_Team'
  | 'Tick_Score'
  | 'Team_Scores'
  | 'Map_Load'
  /** Mapas de bomba — reconhecidos e preservados, sem uso estatístico atual. */
  | 'Bomb_Plant'
  | 'Bomb_Defuse'
  | 'Captured_Loc'
  | 'Kill_Planter'
  | 'Kill_Defuser'
  /** Falha de conexão com os servidores Steam — técnico, sem impacto estatístico. */
  | 'Steam_Connection_Error'
  /** Linha técnica conhecida do servidor (cvars, Steam, plugins…) — não vai para round_events. */
  | 'Technical'
  | 'UNKNOWN_EVENT';

export interface ParsedEvent {
  timestamp: string;
  type: EventType;
  player_name?: string;
  player?: NormalizedPlayer;
  team?: NormalizedTeam;
  target_name?: string;
  target?: NormalizedPlayer;
  flag_name?: string;
  value?: number;
  total_value?: number;
  metadata?: any;
  raw_line: string;
  source_line_number?: number;
}

export interface ParsedRound {
  number: number;
  start_time: string;
  end_time?: string;
  winner_team?: 'allies' | 'axis' | 'draw';
  end_reason?: string;
  events: ParsedEvent[];
}

export interface ParsedMap {
  name: string;
  start_time: string;
  end_time?: string;
  rounds: ParsedRound[];
}

export interface ParsedSession {
  date: string;
  maps: ParsedMap[];
}
