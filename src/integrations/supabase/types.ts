export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      daily_snapshot_diagnostics: {
        Row: {
          calculated_at: string
          created_at: string
          diagnostics: NonNullable<Json>
          game_session_id: string
          source_revision: number
          stats_version: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          created_at?: string
          diagnostics: NonNullable<Json>
          game_session_id: string
          source_revision: number
          stats_version: string
          updated_at?: string
        }
        Update: {
          calculated_at?: string
          created_at?: string
          diagnostics?: NonNullable<Json>
          game_session_id?: string
          source_revision?: number
          stats_version?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_snapshot_diagnostics_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: true
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      dea_period_closures: {
        Row: {
          closed_at: string
          period_key: string
          recap: string
        }
        Insert: {
          closed_at?: string
          period_key: string
          recap: string
        }
        Update: {
          closed_at?: string
          period_key?: string
          recap?: string
        }
        Relationships: []
      }
      dea_night_operations: {
        Row: {
          actor_user_id: string
          created_at: string
          game_session_id: string
          id: string
          operation: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          created_at?: string
          game_session_id: string
          id?: string
          operation: string
          status?: string
          updated_at?: string
        }
        Update: {
          actor_user_id?: string
          created_at?: string
          game_session_id?: string
          id?: string
          operation?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "dea_night_operations_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      dea_operation_history: {
        Row: {
          actor_user_id: string
          created_at: string
          game_session_id: string
          id: string
          new_status: string | null
          old_status: string | null
          operation: string
          reason: string | null
          source_revision: number | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          created_at?: string
          game_session_id: string
          id?: string
          new_status?: string | null
          old_status?: string | null
          operation: string
          reason?: string | null
          source_revision?: number | null
        }
        Update: {
          actor_user_id?: string
          created_at?: string
          game_session_id?: string
          id?: string
          new_status?: string | null
          old_status?: string | null
          operation?: string
          reason?: string | null
          source_revision?: number | null
        }
        Relationships: []
      }
      game_session_closures: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          created_at: string
          game_session_id: string
          id: string
          reopen_reason: string | null
          reopened_at: string | null
          reopened_by: string | null
          stats_version: string | null
          status: Database["public"]["Enums"]["session_closure_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          game_session_id: string
          id?: string
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          stats_version?: string | null
          status?: Database["public"]["Enums"]["session_closure_status"]
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          created_at?: string
          game_session_id?: string
          id?: string
          reopen_reason?: string | null
          reopened_at?: string | null
          reopened_by?: string | null
          stats_version?: string | null
          status?: Database["public"]["Enums"]["session_closure_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_session_closures_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: true
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_session_player_stats: {
        Row: {
          calculated_at: string
          capblocks: number
          captures: number
          conquests: number
          deaths: number
          game_session_id: string
          id: string
          kd: number
          kills: number
          maps_played: number
          player_id: string
          ranking_points: number | null
          ranking_position: number | null
          rounds_draw: number
          rounds_lost: number
          rounds_played: number
          rounds_won: number
          score: number
          stats_version: string
          team: Database["public"]["Enums"]["stats_team_scope"]
          team_kills: number
          tick_score: number
          victory: number
          victory_bonus: number
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id: string
          id?: string
          kd?: number
          kills?: number
          maps_played?: number
          player_id: string
          ranking_points?: number | null
          ranking_position?: number | null
          rounds_draw?: number
          rounds_lost?: number
          rounds_played?: number
          rounds_won?: number
          score?: number
          stats_version: string
          team: Database["public"]["Enums"]["stats_team_scope"]
          team_kills?: number
          tick_score?: number
          victory?: number
          victory_bonus?: number
        }
        Update: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id?: string
          id?: string
          kd?: number
          kills?: number
          maps_played?: number
          player_id?: string
          ranking_points?: number | null
          ranking_position?: number | null
          rounds_draw?: number
          rounds_lost?: number
          rounds_played?: number
          rounds_won?: number
          score?: number
          stats_version?: string
          team?: Database["public"]["Enums"]["stats_team_scope"]
          team_kills?: number
          tick_score?: number
          victory?: number
          victory_bonus?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_session_player_stats_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_session_player_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      game_session_recaps: {
        Row: {
          content: string
          created_at: string
          game_session_id: string
          generated_at: string
          generated_by: string | null
          id: string
          recap_version: number
          stats_version: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          game_session_id: string
          generated_at?: string
          generated_by?: string | null
          id?: string
          recap_version?: number
          stats_version: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          game_session_id?: string
          generated_at?: string
          generated_by?: string | null
          id?: string
          recap_version?: number
          stats_version?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_session_recaps_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: true
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_session_team_stats: {
        Row: {
          calculated_at: string
          capblocks: number
          captures: number
          conquests: number
          deaths: number
          game_session_id: string
          id: string
          kills: number
          rounds: number
          rounds_draw: number
          rounds_lost: number
          rounds_won: number
          stats_version: string
          team: Database["public"]["Enums"]["stats_team"]
          team_kills: number
          tick_score: number
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id: string
          id?: string
          kills?: number
          rounds?: number
          rounds_draw?: number
          rounds_lost?: number
          rounds_won?: number
          stats_version: string
          team: Database["public"]["Enums"]["stats_team"]
          team_kills?: number
          tick_score?: number
        }
        Update: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id?: string
          id?: string
          kills?: number
          rounds?: number
          rounds_draw?: number
          rounds_lost?: number
          rounds_won?: number
          stats_version?: string
          team?: Database["public"]["Enums"]["stats_team"]
          team_kills?: number
          tick_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "game_session_team_stats_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      game_sessions: {
        Row: {
          created_at: string | null
          ended_at: string | null
          game_date: string
          id: string
          map_count: number | null
          notes: string | null
          snapshot_source_revision: number
          source_revision: number
          started_at: string | null
          status: Database["public"]["Enums"]["game_session_status"]
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          ended_at?: string | null
          game_date: string
          id?: string
          map_count?: number | null
          notes?: string | null
          snapshot_source_revision?: number
          source_revision?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["game_session_status"]
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          ended_at?: string | null
          game_date?: string
          id?: string
          map_count?: number | null
          notes?: string | null
          snapshot_source_revision?: number
          source_revision?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["game_session_status"]
          updated_at?: string | null
        }
        Relationships: []
      }
      improvement_attachments: {
        Row: {
          created_at: string
          deleted_at: string | null
          deleted_by: string | null
          file_name: string
          file_size: number
          id: string
          mime_type: string
          request_id: string
          storage_path: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          file_name: string
          file_size: number
          id?: string
          mime_type: string
          request_id: string
          storage_path: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          deleted_by?: string | null
          file_name?: string
          file_size?: number
          id?: string
          mime_type?: string
          request_id?: string
          storage_path?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "improvement_attachments_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "improvement_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      improvement_history: {
        Row: {
          actor_user_id: string
          attachment_id: string | null
          created_at: string
          description: string | null
          event_type: string
          field_name: string | null
          id: string
          new_value: string | null
          old_value: string | null
          request_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id: string
          attachment_id?: string | null
          created_at?: string
          description?: string | null
          event_type: string
          field_name?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          request_id: string
        }
        Update: {
          actor_user_id?: string
          attachment_id?: string | null
          created_at?: string
          description?: string | null
          event_type?: string
          field_name?: string | null
          id?: string
          new_value?: string | null
          old_value?: string | null
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "improvement_history_attachment_id_fkey"
            columns: ["attachment_id"]
            isOneToOne: false
            referencedRelation: "improvement_attachments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "improvement_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "improvement_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      improvement_requests: {
        Row: {
          acceptance_criteria: string | null
          cancelled_at: string | null
          category: string
          code: string | null
          code_number: number
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          description: string
          due_date: string | null
          id: string
          implementation_summary: string | null
          observations: string | null
          priority: Database["public"]["Enums"]["improvement_priority"]
          responsible_user_id: string | null
          status: Database["public"]["Enums"]["improvement_status"]
          title: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          acceptance_criteria?: string | null
          cancelled_at?: string | null
          category: string
          code?: never
          code_number?: never
          completed_at?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          description: string
          due_date?: string | null
          id?: string
          implementation_summary?: string | null
          observations?: string | null
          priority: Database["public"]["Enums"]["improvement_priority"]
          responsible_user_id?: string | null
          status?: Database["public"]["Enums"]["improvement_status"]
          title: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          acceptance_criteria?: string | null
          cancelled_at?: string | null
          category?: string
          code?: never
          code_number?: never
          completed_at?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          description?: string
          due_date?: string | null
          id?: string
          implementation_summary?: string | null
          observations?: string | null
          priority?: Database["public"]["Enums"]["improvement_priority"]
          responsible_user_id?: string | null
          status?: Database["public"]["Enums"]["improvement_status"]
          title?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      manual_bonuses: {
        Row: {
          bonus_type: Database["public"]["Enums"]["bonus_type"]
          created_at: string | null
          created_by: string | null
          id: string
          player_id: string
          points: number
          reason: string | null
          round_id: string
        }
        ComputedFields: never
        Insert: {
          bonus_type: Database["public"]["Enums"]["bonus_type"]
          created_at?: string | null
          created_by?: string | null
          id?: string
          player_id: string
          points: number
          reason?: string | null
          round_id: string
        }
        Update: {
          bonus_type?: Database["public"]["Enums"]["bonus_type"]
          created_at?: string | null
          created_by?: string | null
          id?: string
          player_id?: string
          points?: number
          reason?: string | null
          round_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_bonuses_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_bonuses_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      map_images: {
        Row: {
          created_at: string
          description: string | null
          id: string
          image_type: string
          image_url: string
          is_active: boolean
          is_primary: boolean
          map_id: string
          sort_order: number
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          image_type: string
          image_url: string
          is_active?: boolean
          is_primary?: boolean
          map_id: string
          sort_order?: number
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          image_type?: string
          image_url?: string
          is_active?: boolean
          is_primary?: boolean
          map_id?: string
          sort_order?: number
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "map_images_map_id_fkey"
            columns: ["map_id"]
            isOneToOne: false
            referencedRelation: "maps"
            referencedColumns: ["id"]
          },
        ]
      }
      map_round_conquerors: {
        Row: {
          created_at: string | null
          event_id: number | null
          id: string
          is_primary: boolean | null
          player_id: string
          round_id: string
          sequence: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_id?: number | null
          id?: string
          is_primary?: boolean | null
          player_id: string
          round_id: string
          sequence?: number
        }
        Update: {
          created_at?: string | null
          event_id?: number | null
          id?: string
          is_primary?: boolean | null
          player_id?: string
          round_id?: string
          sequence?: number
        }
        Relationships: [
          {
            foreignKeyName: "map_round_conquerors_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "round_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_round_conquerors_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_round_conquerors_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      map_session_player_stats: {
        Row: {
          calculated_at: string
          capblocks: number
          captures: number
          conquests: number
          deaths: number
          game_session_id: string
          id: string
          kd: number
          kills: number
          map_session_id: string
          player_id: string
          rounds_draw: number
          rounds_lost: number
          rounds_played: number
          rounds_won: number
          score: number
          stats_version: string
          team: Database["public"]["Enums"]["stats_team_scope"]
          team_kills: number
          tick_score: number
          victory: number
          victory_bonus: number
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id: string
          id?: string
          kd?: number
          kills?: number
          map_session_id: string
          player_id: string
          rounds_draw?: number
          rounds_lost?: number
          rounds_played?: number
          rounds_won?: number
          score?: number
          stats_version: string
          team: Database["public"]["Enums"]["stats_team_scope"]
          team_kills?: number
          tick_score?: number
          victory?: number
          victory_bonus?: number
        }
        Update: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id?: string
          id?: string
          kd?: number
          kills?: number
          map_session_id?: string
          player_id?: string
          rounds_draw?: number
          rounds_lost?: number
          rounds_played?: number
          rounds_won?: number
          score?: number
          stats_version?: string
          team?: Database["public"]["Enums"]["stats_team_scope"]
          team_kills?: number
          tick_score?: number
          victory?: number
          victory_bonus?: number
        }
        Relationships: [
          {
            foreignKeyName: "map_session_player_stats_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_session_player_stats_map_session_id_fkey"
            columns: ["map_session_id"]
            isOneToOne: false
            referencedRelation: "map_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_session_player_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      map_session_team_stats: {
        Row: {
          calculated_at: string
          capblocks: number
          captures: number
          conquests: number
          deaths: number
          game_session_id: string
          id: string
          kills: number
          map_session_id: string
          rounds: number
          rounds_draw: number
          rounds_lost: number
          rounds_won: number
          stats_version: string
          team: Database["public"]["Enums"]["stats_team"]
          team_kills: number
          tick_score: number
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id: string
          id?: string
          kills?: number
          map_session_id: string
          rounds?: number
          rounds_draw?: number
          rounds_lost?: number
          rounds_won?: number
          stats_version: string
          team: Database["public"]["Enums"]["stats_team"]
          team_kills?: number
          tick_score?: number
        }
        Update: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id?: string
          id?: string
          kills?: number
          map_session_id?: string
          rounds?: number
          rounds_draw?: number
          rounds_lost?: number
          rounds_won?: number
          stats_version?: string
          team?: Database["public"]["Enums"]["stats_team"]
          team_kills?: number
          tick_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "map_session_team_stats_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_session_team_stats_map_session_id_fkey"
            columns: ["map_session_id"]
            isOneToOne: false
            referencedRelation: "map_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      map_sessions: {
        Row: {
          created_at: string | null
          duration_seconds: number | null
          ended_at: string | null
          game_over_reason: string | null
          game_session_id: string
          id: string
          map_id: string
          sequence_number: number
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          game_over_reason?: string | null
          game_session_id: string
          id?: string
          map_id: string
          sequence_number: number
          started_at?: string | null
        }
        Update: {
          created_at?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          game_over_reason?: string | null
          game_session_id?: string
          id?: string
          map_id?: string
          sequence_number?: number
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "map_sessions_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "map_sessions_map_id_fkey"
            columns: ["map_id"]
            isOneToOne: false
            referencedRelation: "maps"
            referencedColumns: ["id"]
          },
        ]
      }
      maps: {
        Row: {
          code: string
          country: string | null
          created_at: string | null
          current_image_url: string | null
          dea_name: string | null
          description: string | null
          dod_image_url: string | null
          flags_1: number | null
          flags_2: number | null
          flags_3: number | null
          flags_4: number | null
          historical_description: string | null
          historical_image_url: string | null
          historical_location: string | null
          id: string
          is_active: boolean | null
          is_night: boolean
          is_tnt: boolean
          name: string
          size: number | null
          updated_at: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          country?: string | null
          created_at?: string | null
          current_image_url?: string | null
          dea_name?: string | null
          description?: string | null
          dod_image_url?: string | null
          flags_1?: number | null
          flags_2?: number | null
          flags_3?: number | null
          flags_4?: number | null
          historical_description?: string | null
          historical_image_url?: string | null
          historical_location?: string | null
          id?: string
          is_active?: boolean | null
          is_night?: boolean
          is_tnt?: boolean
          name: string
          size?: number | null
          updated_at?: string | null
          video_url?: string | null
        }
        Update: {
          code?: string
          country?: string | null
          created_at?: string | null
          current_image_url?: string | null
          dea_name?: string | null
          description?: string | null
          dod_image_url?: string | null
          flags_1?: number | null
          flags_2?: number | null
          flags_3?: number | null
          flags_4?: number | null
          historical_description?: string | null
          historical_image_url?: string | null
          historical_location?: string | null
          id?: string
          is_active?: boolean | null
          is_night?: boolean
          is_tnt?: boolean
          name?: string
          size?: number | null
          updated_at?: string | null
          video_url?: string | null
        }
        Relationships: []
      }
      military_avatars: {
        Row: {
          army: string
          combat_class: string
          created_at: string
          id: string
          image_url: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          army: string
          combat_class: string
          created_at?: string
          id?: string
          image_url: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          army?: string
          combat_class?: string
          created_at?: string
          id?: string
          image_url?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      player_avatars: {
        Row: {
          category: string
          created_at: string
          id: string
          image_url: string
          is_active: boolean
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          id?: string
          image_url: string
          is_active?: boolean
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          id?: string
          image_url?: string
          is_active?: boolean
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      players: {
        Row: {
          avatar_id: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string | null
          dea_name: string | null
          dea_start_year: number | null
          display_name: string
          id: string
          is_active: boolean | null
          military_avatar_id: string | null
          nickname: string
          steam_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_id?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          dea_name?: string | null
          dea_start_year?: number | null
          display_name: string
          id?: string
          is_active?: boolean | null
          military_avatar_id?: string | null
          nickname: string
          steam_id?: string | null
          updated_at?: string | null
        }
        Update: {
          avatar_id?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string | null
          dea_name?: string | null
          dea_start_year?: number | null
          display_name?: string
          id?: string
          is_active?: boolean | null
          military_avatar_id?: string | null
          nickname?: string
          steam_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "players_avatar_id_fkey"
            columns: ["avatar_id"]
            isOneToOne: false
            referencedRelation: "player_avatars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "players_military_avatar_id_fkey"
            columns: ["military_avatar_id"]
            isOneToOne: false
            referencedRelation: "military_avatars"
            referencedColumns: ["id"]
          },
        ]
      }
      round_events: {
        Row: {
          created_at: string | null
          event_hash: string | null
          event_time: string
          event_type: string
          flag_index: number | null
          flag_name: string | null
          id: number
          metadata: Json | null
          player_id: string | null
          player_name_raw: string | null
          raw_line: string
          round_id: string | null
          source_file_id: string | null
          source_line_number: number | null
          target_name_raw: string | null
          target_player_id: string | null
          team: Database["public"]["Enums"]["player_team"] | null
          total_value: number | null
          value: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          event_hash?: string | null
          event_time: string
          event_type: string
          flag_index?: number | null
          flag_name?: string | null
          id?: never
          metadata?: Json | null
          player_id?: string | null
          player_name_raw?: string | null
          raw_line: string
          round_id?: string | null
          source_file_id?: string | null
          source_line_number?: number | null
          target_name_raw?: string | null
          target_player_id?: string | null
          team?: Database["public"]["Enums"]["player_team"] | null
          total_value?: number | null
          value?: number | null
        }
        Update: {
          created_at?: string | null
          event_hash?: string | null
          event_time?: string
          event_type?: string
          flag_index?: number | null
          flag_name?: string | null
          id?: never
          metadata?: Json | null
          player_id?: string | null
          player_name_raw?: string | null
          raw_line?: string
          round_id?: string | null
          source_file_id?: string | null
          source_line_number?: number | null
          target_name_raw?: string | null
          target_player_id?: string | null
          team?: Database["public"]["Enums"]["player_team"] | null
          total_value?: number | null
          value?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "round_events_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_events_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_events_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "source_files"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_events_target_player_id_fkey"
            columns: ["target_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      round_player_participation: {
        Row: {
          created_at: string | null
          defeat_points: number | null
          id: string
          joined_at: string | null
          left_at: string | null
          participated: boolean | null
          player_id: string
          result: Database["public"]["Enums"]["round_result"] | null
          round_id: string
          team: Database["public"]["Enums"]["player_team"]
          team_at_end: Database["public"]["Enums"]["player_team"] | null
          team_at_win: Database["public"]["Enums"]["player_team"] | null
          victory: boolean
          victory_bonus: boolean
          victory_points: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          defeat_points?: number | null
          id?: string
          joined_at?: string | null
          left_at?: string | null
          participated?: boolean | null
          player_id: string
          result?: Database["public"]["Enums"]["round_result"] | null
          round_id: string
          team?: Database["public"]["Enums"]["player_team"]
          team_at_end?: Database["public"]["Enums"]["player_team"] | null
          team_at_win?: Database["public"]["Enums"]["player_team"] | null
          victory?: boolean
          victory_bonus?: boolean
          victory_points?: number | null
        }
        Update: {
          created_at?: string | null
          defeat_points?: number | null
          id?: string
          joined_at?: string | null
          left_at?: string | null
          participated?: boolean | null
          player_id?: string
          result?: Database["public"]["Enums"]["round_result"] | null
          round_id?: string
          team?: Database["public"]["Enums"]["player_team"]
          team_at_end?: Database["public"]["Enums"]["player_team"] | null
          team_at_win?: Database["public"]["Enums"]["player_team"] | null
          victory?: boolean
          victory_bonus?: boolean
          victory_points?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "round_player_participation_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_player_participation_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      round_player_stats: {
        Row: {
          calculated_at: string
          capblocks: number
          captures: number
          conquests: number
          deaths: number
          game_session_id: string
          id: string
          kd: number
          kills: number
          map_session_id: string
          player_id: string
          result: Database["public"]["Enums"]["stats_result"]
          round_id: string
          score: number
          stats_version: string
          team_at_end: Database["public"]["Enums"]["stats_team"] | null
          team_at_start: Database["public"]["Enums"]["stats_team"] | null
          team_kills: number
          tick_score: number
          victory: number
          victory_bonus: number
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id: string
          id?: string
          kd?: number
          kills?: number
          map_session_id: string
          player_id: string
          result: Database["public"]["Enums"]["stats_result"]
          round_id: string
          score?: number
          stats_version: string
          team_at_end?: Database["public"]["Enums"]["stats_team"] | null
          team_at_start?: Database["public"]["Enums"]["stats_team"] | null
          team_kills?: number
          tick_score?: number
          victory?: number
          victory_bonus?: number
        }
        Update: {
          calculated_at?: string
          capblocks?: number
          captures?: number
          conquests?: number
          deaths?: number
          game_session_id?: string
          id?: string
          kd?: number
          kills?: number
          map_session_id?: string
          player_id?: string
          result?: Database["public"]["Enums"]["stats_result"]
          round_id?: string
          score?: number
          stats_version?: string
          team_at_end?: Database["public"]["Enums"]["stats_team"] | null
          team_at_start?: Database["public"]["Enums"]["stats_team"] | null
          team_kills?: number
          tick_score?: number
          victory?: number
          victory_bonus?: number
        }
        Relationships: [
          {
            foreignKeyName: "round_player_stats_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_player_stats_map_session_id_fkey"
            columns: ["map_session_id"]
            isOneToOne: false
            referencedRelation: "map_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_player_stats_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_player_stats_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      round_team_stats: {
        Row: {
          calculated_at: string
          game_session_id: string
          id: string
          map_session_id: string
          players: number
          result: Database["public"]["Enums"]["stats_result"]
          round_id: string
          stats_version: string
          team: Database["public"]["Enums"]["stats_team"]
          tick_score: number
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string
          game_session_id: string
          id?: string
          map_session_id: string
          players?: number
          result: Database["public"]["Enums"]["stats_result"]
          round_id: string
          stats_version: string
          team: Database["public"]["Enums"]["stats_team"]
          tick_score?: number
        }
        Update: {
          calculated_at?: string
          game_session_id?: string
          id?: string
          map_session_id?: string
          players?: number
          result?: Database["public"]["Enums"]["stats_result"]
          round_id?: string
          stats_version?: string
          team?: Database["public"]["Enums"]["stats_team"]
          tick_score?: number
        }
        Relationships: [
          {
            foreignKeyName: "round_team_stats_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_team_stats_map_session_id_fkey"
            columns: ["map_session_id"]
            isOneToOne: false
            referencedRelation: "map_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "round_team_stats_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "rounds"
            referencedColumns: ["id"]
          },
        ]
      }
      rounds: {
        Row: {
          allies_at_win: number | null
          allies_tickpoints: number | null
          axis_at_win: number | null
          axis_tickpoints: number | null
          conqueror_determined: boolean | null
          created_at: string | null
          duration_seconds: number | null
          ended_at: string | null
          id: string
          map_session_id: string
          round_number: number
          started_at: string | null
          status: Database["public"]["Enums"]["round_status"]
          winner_event_id: number | null
          winner_team: Database["public"]["Enums"]["winner_team_type"] | null
        }
        ComputedFields: never
        Insert: {
          allies_at_win?: number | null
          allies_tickpoints?: number | null
          axis_at_win?: number | null
          axis_tickpoints?: number | null
          conqueror_determined?: boolean | null
          created_at?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          map_session_id: string
          round_number: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["round_status"]
          winner_event_id?: number | null
          winner_team?: Database["public"]["Enums"]["winner_team_type"] | null
        }
        Update: {
          allies_at_win?: number | null
          allies_tickpoints?: number | null
          axis_at_win?: number | null
          axis_tickpoints?: number | null
          conqueror_determined?: boolean | null
          created_at?: string | null
          duration_seconds?: number | null
          ended_at?: string | null
          id?: string
          map_session_id?: string
          round_number?: number
          started_at?: string | null
          status?: Database["public"]["Enums"]["round_status"]
          winner_event_id?: number | null
          winner_team?: Database["public"]["Enums"]["winner_team_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "rounds_map_session_id_fkey"
            columns: ["map_session_id"]
            isOneToOne: false
            referencedRelation: "map_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rounds_winner_event_id_fkey"
            columns: ["winner_event_id"]
            isOneToOne: false
            referencedRelation: "round_events"
            referencedColumns: ["id"]
          },
        ]
      }
      source_files: {
        Row: {
          created_at: string | null
          error_message: string | null
          file_hash: string | null
          file_name: string
          file_number: number | null
          file_size: number
          game_session_id: string | null
          id: string
          import_status: Database["public"]["Enums"]["source_file_status"]
          imported_at: string | null
          is_empty: boolean | null
          map_session_id: string | null
          storage_path: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          error_message?: string | null
          file_hash?: string | null
          file_name: string
          file_number?: number | null
          file_size: number
          game_session_id?: string | null
          id?: string
          import_status?: Database["public"]["Enums"]["source_file_status"]
          imported_at?: string | null
          is_empty?: boolean | null
          map_session_id?: string | null
          storage_path?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          file_hash?: string | null
          file_name?: string
          file_number?: number | null
          file_size?: number
          game_session_id?: string | null
          id?: string
          import_status?: Database["public"]["Enums"]["source_file_status"]
          imported_at?: string | null
          is_empty?: boolean | null
          map_session_id?: string | null
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "source_files_game_session_id_fkey"
            columns: ["game_session_id"]
            isOneToOne: false
            referencedRelation: "game_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "source_files_map_session_id_fkey"
            columns: ["map_session_id"]
            isOneToOne: false
            referencedRelation: "map_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      unrecognized_events: {
        Row: {
          created_at: string
          event_time: string | null
          id: string
          raw_line: string
          reason: string | null
          source_file_id: string | null
          source_line_number: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_time?: string | null
          id?: string
          raw_line: string
          reason?: string | null
          source_file_id?: string | null
          source_line_number?: number | null
        }
        Update: {
          created_at?: string
          event_time?: string | null
          id?: string
          raw_line?: string
          reason?: string | null
          source_file_id?: string | null
          source_line_number?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "unrecognized_events_source_file_id_fkey"
            columns: ["source_file_id"]
            isOneToOne: false
            referencedRelation: "source_files"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      weapons: {
        Row: {
          army: string | null
          category: string
          combat_class: string | null
          created_at: string
          dea_name: string
          dod_name: string
          id: string
          image_url: string | null
          is_active: boolean
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          army?: string | null
          category?: string
          combat_class?: string | null
          created_at?: string
          dea_name: string
          dod_name: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          sort_order?: number
          updated_at?: string
        }
        Update: {
          army?: string | null
          category?: string
          combat_class?: string | null
          created_at?: string
          dea_name?: string
          dod_name?: string
          id?: string
          image_url?: string | null
          is_active?: boolean
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      dea_assert_night_mutable: {
        Args: { p_session: string }
        Returns: undefined
      }
      dea_begin_night_operation: {
        Args: { p_actor: string; p_operation: string; p_session: string }
        Returns: string
      }
      dea_confronto: { Args: { p_a: string; p_b: string }; Returns: Json }
      dea_conquistas: { Args: Record<PropertyKey, never>; Returns: Json }
      dea_finish_night_operation: {
        Args: { p_operation: string; p_succeeded: boolean }
        Returns: undefined
      }
      dea_hall_da_historia: { Args: Record<PropertyKey, never>; Returns: Json }
      dea_jogador: { Args: { p_player: string }; Returns: Json }
      dea_jogadores_resumo: { Args: Record<PropertyKey, never>; Returns: Json }
      dea_lock_month: { Args: { p_date: string }; Returns: undefined }
      dea_replace_daily_snapshots: {
        Args: {
          p_actor: string
          p_payload: Json
          p_revisions: Json
          p_sessions: string[]
        }
        Returns: undefined
      }
      dea_row_session: {
        Args: { p_row: Json; p_table: string }
        Returns: string
      }
      dea_validate_daily_snapshots: {
        Args: { s: string; supplied: Json }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_game_session_closed: {
        Args: { _game_session_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
      bonus_type: "victory_bonus" | "defeat_bonus"
      game_session_status: "importing" | "completed" | "error"
      improvement_priority: "critica" | "alta" | "media" | "baixa"
      improvement_status:
        | "em_discussao"
        | "nao_iniciado"
        | "em_andamento"
        | "suspenso"
        | "concluido"
        | "cancelado"
      player_team: "allies" | "axis" | "spectator" | "unknown"
      round_result: "win" | "loss" | "draw" | "not_applicable"
      round_status: "completed" | "time_limit" | "unknown"
      session_closure_status: "closed" | "reopened"
      source_file_status:
        | "pending"
        | "importing"
        | "imported"
        | "skipped"
        | "error"
      stats_result: "win" | "loss" | "draw"
      stats_team: "allies" | "axis"
      stats_team_scope: "allies" | "axis" | "total"
      winner_team_type: "allies" | "axis" | "draw"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "moderator", "user"],
      bonus_type: ["victory_bonus", "defeat_bonus"],
      game_session_status: ["importing", "completed", "error"],
      improvement_priority: ["critica", "alta", "media", "baixa"],
      improvement_status: [
        "em_discussao",
        "nao_iniciado",
        "em_andamento",
        "suspenso",
        "concluido",
        "cancelado",
      ],
      player_team: ["allies", "axis", "spectator", "unknown"],
      round_result: ["win", "loss", "draw", "not_applicable"],
      round_status: ["completed", "time_limit", "unknown"],
      session_closure_status: ["closed", "reopened"],
      source_file_status: [
        "pending",
        "importing",
        "imported",
        "skipped",
        "error",
      ],
      stats_result: ["win", "loss", "draw"],
      stats_team: ["allies", "axis"],
      stats_team_scope: ["allies", "axis", "total"],
      winner_team_type: ["allies", "axis", "draw"],
    },
  },
} as const
