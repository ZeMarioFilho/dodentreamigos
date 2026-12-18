-- DEA — esquema de base do banco (schema public), gerado do banco de produção em 2026-12-18.
-- Serve para recriar o banco do zero (ambiente novo ou de teste) e como referência do esquema atual.
-- NÃO é uma migration: não rode no banco de produção, que já tem tudo isto.
-- Pré-requisitos do Supabase: schemas auth e storage, papéis anon/authenticated/service_role,
-- auth.uid() e as extensões pgcrypto e uuid-ossp.
SET check_function_bodies = false;


-- ===== Tipos (enums) =====

CREATE TYPE public.app_role AS ENUM ('admin', 'moderator', 'user');
CREATE TYPE public.bonus_type AS ENUM ('victory_bonus', 'defeat_bonus');
CREATE TYPE public.game_session_status AS ENUM ('importing', 'completed', 'error');
CREATE TYPE public.improvement_priority AS ENUM ('critica', 'alta', 'media', 'baixa');
CREATE TYPE public.improvement_status AS ENUM ('em_discussao', 'nao_iniciado', 'em_andamento', 'suspenso', 'concluido', 'cancelado');
CREATE TYPE public.player_team AS ENUM ('allies', 'axis', 'spectator', 'unknown');
CREATE TYPE public.round_result AS ENUM ('win', 'loss', 'draw', 'not_applicable');
CREATE TYPE public.round_status AS ENUM ('completed', 'time_limit', 'unknown');
CREATE TYPE public.session_closure_status AS ENUM ('closed', 'reopened');
CREATE TYPE public.source_file_status AS ENUM ('pending', 'importing', 'imported', 'skipped', 'error');
CREATE TYPE public.stats_result AS ENUM ('win', 'loss', 'draw');
CREATE TYPE public.stats_team AS ENUM ('allies', 'axis');
CREATE TYPE public.stats_team_scope AS ENUM ('allies', 'axis', 'total');
CREATE TYPE public.winner_team_type AS ENUM ('allies', 'axis', 'draw');

-- ===== Tabelas =====

CREATE TABLE public.daily_snapshot_diagnostics (
  game_session_id uuid NOT NULL,
  diagnostics jsonb NOT NULL,
  source_revision bigint NOT NULL,
  stats_version text NOT NULL,
  calculated_at timestamp with time zone DEFAULT now() NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.dea_night_operations (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_session_id uuid NOT NULL,
  actor_user_id uuid NOT NULL,
  operation text NOT NULL,
  status text DEFAULT 'running'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.dea_operation_history (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_session_id uuid NOT NULL,
  actor_user_id uuid NOT NULL,
  operation text NOT NULL,
  old_status text,
  new_status text,
  reason text,
  source_revision bigint,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.game_session_closures (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_session_id uuid NOT NULL,
  status session_closure_status DEFAULT 'closed'::session_closure_status NOT NULL,
  closed_at timestamp with time zone,
  closed_by uuid,
  reopened_at timestamp with time zone,
  reopened_by uuid,
  stats_version text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  reopen_reason text
);
CREATE TABLE public.game_session_player_stats (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_session_id uuid NOT NULL,
  player_id uuid NOT NULL,
  team stats_team_scope NOT NULL,
  rounds_played integer DEFAULT 0 NOT NULL,
  rounds_won integer DEFAULT 0 NOT NULL,
  rounds_lost integer DEFAULT 0 NOT NULL,
  rounds_draw integer DEFAULT 0 NOT NULL,
  maps_played integer DEFAULT 0 NOT NULL,
  victory integer DEFAULT 0 NOT NULL,
  victory_bonus integer DEFAULT 0 NOT NULL,
  kills integer DEFAULT 0 NOT NULL,
  deaths integer DEFAULT 0 NOT NULL,
  team_kills integer DEFAULT 0 NOT NULL,
  tick_score integer DEFAULT 0 NOT NULL,
  captures integer DEFAULT 0 NOT NULL,
  capblocks integer DEFAULT 0 NOT NULL,
  conquests integer DEFAULT 0 NOT NULL,
  kd numeric(12,4) DEFAULT 0 NOT NULL,
  score integer DEFAULT 0 NOT NULL,
  ranking_position integer,
  ranking_points integer,
  calculated_at timestamp with time zone DEFAULT now() NOT NULL,
  stats_version text NOT NULL
);
CREATE TABLE public.game_session_recaps (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_session_id uuid NOT NULL,
  content text NOT NULL,
  generated_at timestamp with time zone DEFAULT now() NOT NULL,
  generated_by uuid,
  stats_version text NOT NULL,
  recap_version integer DEFAULT 1 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.game_session_team_stats (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_session_id uuid NOT NULL,
  team stats_team NOT NULL,
  rounds integer DEFAULT 0 NOT NULL,
  rounds_won integer DEFAULT 0 NOT NULL,
  rounds_lost integer DEFAULT 0 NOT NULL,
  rounds_draw integer DEFAULT 0 NOT NULL,
  kills integer DEFAULT 0 NOT NULL,
  deaths integer DEFAULT 0 NOT NULL,
  team_kills integer DEFAULT 0 NOT NULL,
  captures integer DEFAULT 0 NOT NULL,
  capblocks integer DEFAULT 0 NOT NULL,
  conquests integer DEFAULT 0 NOT NULL,
  tick_score integer DEFAULT 0 NOT NULL,
  calculated_at timestamp with time zone DEFAULT now() NOT NULL,
  stats_version text NOT NULL
);
CREATE TABLE public.game_sessions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_date date NOT NULL,
  started_at timestamp with time zone,
  ended_at timestamp with time zone,
  map_count integer DEFAULT 0,
  status game_session_status DEFAULT 'importing'::game_session_status NOT NULL,
  notes text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  source_revision bigint DEFAULT 0 NOT NULL,
  snapshot_source_revision bigint DEFAULT 0 NOT NULL
);
CREATE TABLE public.improvement_attachments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  request_id uuid NOT NULL,
  file_name text NOT NULL,
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  file_size bigint NOT NULL,
  uploaded_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  deleted_at timestamp with time zone,
  deleted_by uuid
);
CREATE TABLE public.improvement_history (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  request_id uuid NOT NULL,
  attachment_id uuid,
  event_type text NOT NULL,
  field_name text,
  old_value text,
  new_value text,
  description text,
  actor_user_id uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.improvement_requests (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  code_number integer GENERATED ALWAYS AS IDENTITY NOT NULL,
  code text GENERATED ALWAYS AS (('DEA-'::text || lpad((code_number)::text, 3, '0'::text))) STORED,
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  priority improvement_priority NOT NULL,
  status improvement_status DEFAULT 'em_discussao'::improvement_status NOT NULL,
  responsible_user_id uuid,
  due_date date,
  acceptance_criteria text,
  observations text,
  implementation_summary text,
  created_by uuid NOT NULL,
  updated_by uuid NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  completed_at timestamp with time zone,
  cancelled_at timestamp with time zone,
  deleted_at timestamp with time zone
);
CREATE TABLE public.manual_bonuses (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  round_id uuid NOT NULL,
  player_id uuid NOT NULL,
  bonus_type bonus_type NOT NULL,
  points integer NOT NULL,
  reason text,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE public.map_images (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  map_id uuid NOT NULL,
  image_type text NOT NULL,
  image_url text NOT NULL,
  title text,
  description text,
  sort_order integer DEFAULT 0 NOT NULL,
  is_primary boolean DEFAULT false NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.map_round_conquerors (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  round_id uuid NOT NULL,
  player_id uuid NOT NULL,
  event_id bigint,
  sequence integer DEFAULT 1 NOT NULL,
  is_primary boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE public.map_session_player_stats (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  map_session_id uuid NOT NULL,
  game_session_id uuid NOT NULL,
  player_id uuid NOT NULL,
  team stats_team_scope NOT NULL,
  rounds_played integer DEFAULT 0 NOT NULL,
  rounds_won integer DEFAULT 0 NOT NULL,
  rounds_lost integer DEFAULT 0 NOT NULL,
  rounds_draw integer DEFAULT 0 NOT NULL,
  victory integer DEFAULT 0 NOT NULL,
  victory_bonus integer DEFAULT 0 NOT NULL,
  kills integer DEFAULT 0 NOT NULL,
  deaths integer DEFAULT 0 NOT NULL,
  team_kills integer DEFAULT 0 NOT NULL,
  tick_score integer DEFAULT 0 NOT NULL,
  captures integer DEFAULT 0 NOT NULL,
  capblocks integer DEFAULT 0 NOT NULL,
  conquests integer DEFAULT 0 NOT NULL,
  kd numeric(12,4) DEFAULT 0 NOT NULL,
  score integer DEFAULT 0 NOT NULL,
  calculated_at timestamp with time zone DEFAULT now() NOT NULL,
  stats_version text NOT NULL
);
CREATE TABLE public.map_session_team_stats (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  map_session_id uuid NOT NULL,
  game_session_id uuid NOT NULL,
  team stats_team NOT NULL,
  rounds integer DEFAULT 0 NOT NULL,
  rounds_won integer DEFAULT 0 NOT NULL,
  rounds_lost integer DEFAULT 0 NOT NULL,
  rounds_draw integer DEFAULT 0 NOT NULL,
  kills integer DEFAULT 0 NOT NULL,
  deaths integer DEFAULT 0 NOT NULL,
  team_kills integer DEFAULT 0 NOT NULL,
  captures integer DEFAULT 0 NOT NULL,
  capblocks integer DEFAULT 0 NOT NULL,
  conquests integer DEFAULT 0 NOT NULL,
  tick_score integer DEFAULT 0 NOT NULL,
  calculated_at timestamp with time zone DEFAULT now() NOT NULL,
  stats_version text NOT NULL
);
CREATE TABLE public.map_sessions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_session_id uuid NOT NULL,
  map_id uuid NOT NULL,
  sequence_number integer NOT NULL,
  started_at timestamp with time zone,
  ended_at timestamp with time zone,
  duration_seconds integer,
  game_over_reason text,
  created_at timestamp with time zone DEFAULT now()
);
CREATE TABLE public.maps (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  historical_location text,
  country text,
  historical_description text,
  historical_image_url text,
  current_image_url text,
  dod_image_url text,
  video_url text,
  description text,
  is_active boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  dea_name text
);
CREATE TABLE public.military_avatars (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  image_url text NOT NULL,
  army text NOT NULL,
  combat_class text NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.player_avatars (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  name text NOT NULL,
  image_url text NOT NULL,
  category text DEFAULT 'Diversos'::text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.players (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  steam_id text,
  display_name text NOT NULL,
  nickname text NOT NULL,
  is_active boolean DEFAULT true,
  avatar_url text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  dea_name text,
  bio text,
  avatar_id uuid,
  dea_start_year integer,
  military_avatar_id uuid
);
CREATE TABLE public.round_events (
  id bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
  round_id uuid,
  source_file_id uuid,
  event_type text NOT NULL,
  event_time timestamp with time zone NOT NULL,
  player_id uuid,
  player_name_raw text,
  team player_team,
  target_player_id uuid,
  target_name_raw text,
  flag_index integer,
  flag_name text,
  value integer,
  total_value integer,
  raw_line text NOT NULL,
  metadata jsonb,
  event_hash text,
  created_at timestamp with time zone DEFAULT now(),
  source_line_number integer
);
CREATE TABLE public.round_player_participation (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  round_id uuid NOT NULL,
  player_id uuid NOT NULL,
  team player_team DEFAULT 'unknown'::player_team NOT NULL,
  joined_at timestamp with time zone,
  left_at timestamp with time zone,
  team_at_end player_team,
  participated boolean DEFAULT true,
  result round_result DEFAULT 'not_applicable'::round_result,
  victory_points integer DEFAULT 0,
  defeat_points integer DEFAULT 0,
  created_at timestamp with time zone DEFAULT now(),
  team_at_win player_team,
  victory boolean DEFAULT false NOT NULL,
  victory_bonus boolean DEFAULT false NOT NULL
);
CREATE TABLE public.round_player_stats (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  round_id uuid NOT NULL,
  map_session_id uuid NOT NULL,
  game_session_id uuid NOT NULL,
  player_id uuid NOT NULL,
  team_at_start stats_team,
  team_at_end stats_team,
  result stats_result NOT NULL,
  kills integer DEFAULT 0 NOT NULL,
  deaths integer DEFAULT 0 NOT NULL,
  team_kills integer DEFAULT 0 NOT NULL,
  kd numeric(12,4) DEFAULT 0 NOT NULL,
  captures integer DEFAULT 0 NOT NULL,
  capblocks integer DEFAULT 0 NOT NULL,
  conquests integer DEFAULT 0 NOT NULL,
  victory integer DEFAULT 0 NOT NULL,
  victory_bonus integer DEFAULT 0 NOT NULL,
  tick_score integer DEFAULT 0 NOT NULL,
  score integer DEFAULT 0 NOT NULL,
  calculated_at timestamp with time zone DEFAULT now() NOT NULL,
  stats_version text NOT NULL
);
CREATE TABLE public.round_team_stats (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  round_id uuid NOT NULL,
  map_session_id uuid NOT NULL,
  game_session_id uuid NOT NULL,
  team stats_team NOT NULL,
  result stats_result NOT NULL,
  players integer DEFAULT 0 NOT NULL,
  tick_score integer DEFAULT 0 NOT NULL,
  calculated_at timestamp with time zone DEFAULT now() NOT NULL,
  stats_version text NOT NULL
);
CREATE TABLE public.rounds (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  map_session_id uuid NOT NULL,
  round_number integer NOT NULL,
  started_at timestamp with time zone,
  ended_at timestamp with time zone,
  duration_seconds integer,
  status round_status DEFAULT 'unknown'::round_status NOT NULL,
  winner_team winner_team_type,
  winner_event_id bigint,
  allies_tickpoints integer DEFAULT 0,
  axis_tickpoints integer DEFAULT 0,
  conqueror_determined boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  allies_at_win integer,
  axis_at_win integer
);
CREATE TABLE public.source_files (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  game_session_id uuid,
  file_name text NOT NULL,
  storage_path text,
  file_size bigint NOT NULL,
  file_hash text,
  file_number integer,
  is_empty boolean DEFAULT false,
  import_status source_file_status DEFAULT 'pending'::source_file_status NOT NULL,
  imported_at timestamp with time zone,
  error_message text,
  created_at timestamp with time zone DEFAULT now(),
  map_session_id uuid
);
CREATE TABLE public.unrecognized_events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  source_file_id uuid,
  source_line_number integer,
  event_time timestamp with time zone,
  raw_line text NOT NULL,
  reason text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE public.user_roles (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  role app_role NOT NULL
);
CREATE TABLE public.weapons (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  dod_name text NOT NULL,
  dea_name text NOT NULL,
  image_url text,
  category text DEFAULT 'Outros'::text NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  sort_order integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  army text,
  combat_class text
);

-- ===== Chaves e restrições =====

ALTER TABLE public.daily_snapshot_diagnostics ADD CONSTRAINT daily_snapshot_diagnostics_diagnostics_check CHECK ((jsonb_typeof(diagnostics) = 'array'::text));
ALTER TABLE public.daily_snapshot_diagnostics ADD CONSTRAINT daily_snapshot_diagnostics_pkey PRIMARY KEY (game_session_id);
ALTER TABLE public.dea_night_operations ADD CONSTRAINT dea_night_operations_pkey PRIMARY KEY (id);
ALTER TABLE public.dea_operation_history ADD CONSTRAINT dea_operation_history_pkey PRIMARY KEY (id);
ALTER TABLE public.game_session_closures ADD CONSTRAINT game_session_closures_pkey PRIMARY KEY (id);
ALTER TABLE public.game_session_closures ADD CONSTRAINT game_session_closures_session_unique UNIQUE (game_session_id);
ALTER TABLE public.game_session_player_stats ADD CONSTRAINT game_session_player_stats_pkey PRIMARY KEY (id);
ALTER TABLE public.game_session_player_stats ADD CONSTRAINT game_session_player_stats_unique UNIQUE (game_session_id, player_id, team);
ALTER TABLE public.game_session_recaps ADD CONSTRAINT game_session_recaps_pkey PRIMARY KEY (id);
ALTER TABLE public.game_session_recaps ADD CONSTRAINT game_session_recaps_session_unique UNIQUE (game_session_id);
ALTER TABLE public.game_session_team_stats ADD CONSTRAINT game_session_team_stats_pkey PRIMARY KEY (id);
ALTER TABLE public.game_session_team_stats ADD CONSTRAINT game_session_team_stats_unique UNIQUE (game_session_id, team);
ALTER TABLE public.game_sessions ADD CONSTRAINT game_sessions_date_unique UNIQUE (game_date);
ALTER TABLE public.game_sessions ADD CONSTRAINT game_sessions_pkey PRIMARY KEY (id);
ALTER TABLE public.improvement_attachments ADD CONSTRAINT improvement_attachments_check CHECK (((deleted_at IS NULL) = (deleted_by IS NULL)));
ALTER TABLE public.improvement_attachments ADD CONSTRAINT improvement_attachments_check1 CHECK ((storage_path ~~ (('requests/'::text || (request_id)::text) || '/%'::text)));
ALTER TABLE public.improvement_attachments ADD CONSTRAINT improvement_attachments_file_name_check CHECK (((length(file_name) >= 1) AND (length(file_name) <= 255)));
ALTER TABLE public.improvement_attachments ADD CONSTRAINT improvement_attachments_file_size_check CHECK (((file_size > 0) AND (file_size <= 10485760)));
ALTER TABLE public.improvement_attachments ADD CONSTRAINT improvement_attachments_pkey PRIMARY KEY (id);
ALTER TABLE public.improvement_attachments ADD CONSTRAINT improvement_attachments_storage_path_check CHECK ((storage_path ~~ 'requests/%'::text));
ALTER TABLE public.improvement_attachments ADD CONSTRAINT improvement_attachments_storage_path_key UNIQUE (storage_path);
ALTER TABLE public.improvement_history ADD CONSTRAINT improvement_history_event_type_check CHECK ((event_type = ANY (ARRAY['created'::text, 'field_changed'::text, 'status_changed'::text, 'completed'::text, 'cancelled'::text, 'reopened'::text, 'attachment_added'::text, 'attachment_removed'::text])));
ALTER TABLE public.improvement_history ADD CONSTRAINT improvement_history_pkey PRIMARY KEY (id);
ALTER TABLE public.improvement_requests ADD CONSTRAINT improvement_requests_category_check CHECK (((length(btrim(category)) >= 1) AND (length(btrim(category)) <= 60)));
ALTER TABLE public.improvement_requests ADD CONSTRAINT improvement_requests_code_key UNIQUE (code);
ALTER TABLE public.improvement_requests ADD CONSTRAINT improvement_requests_code_number_key UNIQUE (code_number);
ALTER TABLE public.improvement_requests ADD CONSTRAINT improvement_requests_description_check CHECK (((length(btrim(description)) >= 1) AND (length(btrim(description)) <= 20000)));
ALTER TABLE public.improvement_requests ADD CONSTRAINT improvement_requests_pkey PRIMARY KEY (id);
ALTER TABLE public.improvement_requests ADD CONSTRAINT improvement_requests_title_check CHECK (((length(btrim(title)) >= 1) AND (length(btrim(title)) <= 200)));
ALTER TABLE public.manual_bonuses ADD CONSTRAINT bonus_points_positive CHECK ((points > 0));
ALTER TABLE public.manual_bonuses ADD CONSTRAINT bonus_round_player_type_unique UNIQUE (round_id, player_id, bonus_type);
ALTER TABLE public.manual_bonuses ADD CONSTRAINT manual_bonuses_pkey PRIMARY KEY (id);
ALTER TABLE public.map_images ADD CONSTRAINT map_images_image_type_check CHECK ((image_type = ANY (ARRAY['dod'::text, 'ww2'::text, 'current'::text])));
ALTER TABLE public.map_images ADD CONSTRAINT map_images_pkey PRIMARY KEY (id);
ALTER TABLE public.map_round_conquerors ADD CONSTRAINT conqueror_round_player_unique UNIQUE (round_id, player_id);
ALTER TABLE public.map_round_conquerors ADD CONSTRAINT conqueror_sequence_positive CHECK ((sequence > 0));
ALTER TABLE public.map_round_conquerors ADD CONSTRAINT map_round_conquerors_pkey PRIMARY KEY (id);
ALTER TABLE public.map_session_player_stats ADD CONSTRAINT map_session_player_stats_pkey PRIMARY KEY (id);
ALTER TABLE public.map_session_player_stats ADD CONSTRAINT map_session_player_stats_unique UNIQUE (map_session_id, player_id, team);
ALTER TABLE public.map_session_team_stats ADD CONSTRAINT map_session_team_stats_pkey PRIMARY KEY (id);
ALTER TABLE public.map_session_team_stats ADD CONSTRAINT map_session_team_stats_unique UNIQUE (map_session_id, team);
ALTER TABLE public.map_sessions ADD CONSTRAINT map_sessions_pkey PRIMARY KEY (id);
ALTER TABLE public.map_sessions ADD CONSTRAINT map_sessions_sequence_unique UNIQUE (game_session_id, sequence_number);
ALTER TABLE public.maps ADD CONSTRAINT maps_code_key UNIQUE (code);
ALTER TABLE public.maps ADD CONSTRAINT maps_pkey PRIMARY KEY (id);
ALTER TABLE public.military_avatars ADD CONSTRAINT military_avatars_army_check CHECK ((army = ANY (ARRAY['Allies'::text, 'Axis'::text])));
ALTER TABLE public.military_avatars ADD CONSTRAINT military_avatars_combat_class_check CHECK ((combat_class = ANY (ARRAY['Rifleman'::text, 'Assault'::text, 'Support'::text, 'Sniper'::text, 'Machine Gunner'::text, 'Rocket'::text])));
ALTER TABLE public.military_avatars ADD CONSTRAINT military_avatars_pkey PRIMARY KEY (id);
ALTER TABLE public.player_avatars ADD CONSTRAINT player_avatars_category_check CHECK ((category = ANY (ARRAY['Militar'::text, 'Gamer'::text, 'Personagem'::text, 'Diversos'::text])));
ALTER TABLE public.player_avatars ADD CONSTRAINT player_avatars_pkey PRIMARY KEY (id);
ALTER TABLE public.players ADD CONSTRAINT players_dea_start_year_check CHECK (((dea_start_year IS NULL) OR ((dea_start_year >= 1999) AND (dea_start_year <= 2100))));
ALTER TABLE public.players ADD CONSTRAINT players_pkey PRIMARY KEY (id);
ALTER TABLE public.players ADD CONSTRAINT players_steam_id_key UNIQUE (steam_id);
ALTER TABLE public.round_events ADD CONSTRAINT round_events_pkey PRIMARY KEY (id);
ALTER TABLE public.round_player_participation ADD CONSTRAINT defeat_points_non_negative CHECK ((defeat_points >= 0));
ALTER TABLE public.round_player_participation ADD CONSTRAINT participation_round_player_unique UNIQUE (round_id, player_id);
ALTER TABLE public.round_player_participation ADD CONSTRAINT round_player_participation_pkey PRIMARY KEY (id);
ALTER TABLE public.round_player_participation ADD CONSTRAINT victory_points_non_negative CHECK ((victory_points >= 0));
ALTER TABLE public.round_player_stats ADD CONSTRAINT round_player_stats_pkey PRIMARY KEY (id);
ALTER TABLE public.round_player_stats ADD CONSTRAINT round_player_stats_unique UNIQUE (round_id, player_id);
ALTER TABLE public.round_team_stats ADD CONSTRAINT round_team_stats_pkey PRIMARY KEY (id);
ALTER TABLE public.round_team_stats ADD CONSTRAINT round_team_stats_unique UNIQUE (round_id, team);
ALTER TABLE public.rounds ADD CONSTRAINT allies_tickpoints_non_negative CHECK ((allies_tickpoints >= 0));
ALTER TABLE public.rounds ADD CONSTRAINT axis_tickpoints_non_negative CHECK ((axis_tickpoints >= 0));
ALTER TABLE public.rounds ADD CONSTRAINT round_number_positive CHECK ((round_number > 0));
ALTER TABLE public.rounds ADD CONSTRAINT rounds_number_unique UNIQUE (map_session_id, round_number);
ALTER TABLE public.rounds ADD CONSTRAINT rounds_pkey PRIMARY KEY (id);
ALTER TABLE public.source_files ADD CONSTRAINT source_files_pkey PRIMARY KEY (id);
ALTER TABLE public.unrecognized_events ADD CONSTRAINT unrecognized_events_pkey PRIMARY KEY (id);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);
ALTER TABLE public.weapons ADD CONSTRAINT weapons_army_check CHECK (((army IS NULL) OR (army = ANY (ARRAY['Allies'::text, 'Axis'::text, 'Ambos'::text]))));
ALTER TABLE public.weapons ADD CONSTRAINT weapons_category_check CHECK ((category = ANY (ARRAY['Arma de fogo'::text, 'Faca'::text, 'Pá'::text, 'Soco'::text, 'Granada'::text, 'Outros'::text])));
ALTER TABLE public.weapons ADD CONSTRAINT weapons_combat_class_check CHECK (((combat_class IS NULL) OR (combat_class = ANY (ARRAY['Rifleman'::text, 'Assault'::text, 'Support'::text, 'Sniper'::text, 'Machine Gunner'::text, 'Rocket'::text]))));
ALTER TABLE public.weapons ADD CONSTRAINT weapons_dod_name_key UNIQUE (dod_name);
ALTER TABLE public.weapons ADD CONSTRAINT weapons_pkey PRIMARY KEY (id);

-- ===== Chaves estrangeiras =====

ALTER TABLE public.daily_snapshot_diagnostics ADD CONSTRAINT daily_snapshot_diagnostics_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id);
ALTER TABLE public.dea_night_operations ADD CONSTRAINT dea_night_operations_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id);
ALTER TABLE public.game_session_closures ADD CONSTRAINT game_session_closures_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.game_session_player_stats ADD CONSTRAINT game_session_player_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.game_session_player_stats ADD CONSTRAINT game_session_player_stats_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE public.game_session_recaps ADD CONSTRAINT game_session_recaps_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.game_session_team_stats ADD CONSTRAINT game_session_team_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.improvement_attachments ADD CONSTRAINT improvement_attachments_request_id_fkey FOREIGN KEY (request_id) REFERENCES improvement_requests(id) ON DELETE RESTRICT;
ALTER TABLE public.improvement_history ADD CONSTRAINT improvement_history_attachment_id_fkey FOREIGN KEY (attachment_id) REFERENCES improvement_attachments(id) ON DELETE RESTRICT;
ALTER TABLE public.improvement_history ADD CONSTRAINT improvement_history_request_id_fkey FOREIGN KEY (request_id) REFERENCES improvement_requests(id) ON DELETE RESTRICT;
ALTER TABLE public.manual_bonuses ADD CONSTRAINT manual_bonuses_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT;
ALTER TABLE public.manual_bonuses ADD CONSTRAINT manual_bonuses_round_id_fkey FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE;
ALTER TABLE public.map_images ADD CONSTRAINT map_images_map_id_fkey FOREIGN KEY (map_id) REFERENCES maps(id) ON DELETE CASCADE;
ALTER TABLE public.map_round_conquerors ADD CONSTRAINT map_round_conquerors_event_id_fkey FOREIGN KEY (event_id) REFERENCES round_events(id) ON DELETE SET NULL;
ALTER TABLE public.map_round_conquerors ADD CONSTRAINT map_round_conquerors_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT;
ALTER TABLE public.map_round_conquerors ADD CONSTRAINT map_round_conquerors_round_id_fkey FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE;
ALTER TABLE public.map_session_player_stats ADD CONSTRAINT map_session_player_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.map_session_player_stats ADD CONSTRAINT map_session_player_stats_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES map_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.map_session_player_stats ADD CONSTRAINT map_session_player_stats_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE public.map_session_team_stats ADD CONSTRAINT map_session_team_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.map_session_team_stats ADD CONSTRAINT map_session_team_stats_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES map_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.map_sessions ADD CONSTRAINT map_sessions_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.map_sessions ADD CONSTRAINT map_sessions_map_id_fkey FOREIGN KEY (map_id) REFERENCES maps(id) ON DELETE RESTRICT;
ALTER TABLE public.players ADD CONSTRAINT players_avatar_id_fkey FOREIGN KEY (avatar_id) REFERENCES player_avatars(id) ON DELETE SET NULL;
ALTER TABLE public.players ADD CONSTRAINT players_military_avatar_id_fkey FOREIGN KEY (military_avatar_id) REFERENCES military_avatars(id) ON DELETE RESTRICT;
ALTER TABLE public.round_events ADD CONSTRAINT round_events_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL;
ALTER TABLE public.round_events ADD CONSTRAINT round_events_round_id_fkey FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE;
ALTER TABLE public.round_events ADD CONSTRAINT round_events_source_file_id_fkey FOREIGN KEY (source_file_id) REFERENCES source_files(id) ON DELETE SET NULL;
ALTER TABLE public.round_events ADD CONSTRAINT round_events_target_player_id_fkey FOREIGN KEY (target_player_id) REFERENCES players(id) ON DELETE SET NULL;
ALTER TABLE public.round_player_participation ADD CONSTRAINT round_player_participation_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE RESTRICT;
ALTER TABLE public.round_player_participation ADD CONSTRAINT round_player_participation_round_id_fkey FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE;
ALTER TABLE public.round_player_stats ADD CONSTRAINT round_player_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.round_player_stats ADD CONSTRAINT round_player_stats_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES map_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.round_player_stats ADD CONSTRAINT round_player_stats_player_id_fkey FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE;
ALTER TABLE public.round_player_stats ADD CONSTRAINT round_player_stats_round_id_fkey FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE;
ALTER TABLE public.round_team_stats ADD CONSTRAINT round_team_stats_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.round_team_stats ADD CONSTRAINT round_team_stats_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES map_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.round_team_stats ADD CONSTRAINT round_team_stats_round_id_fkey FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE;
ALTER TABLE public.rounds ADD CONSTRAINT rounds_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES map_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.rounds ADD CONSTRAINT rounds_winner_event_id_fkey FOREIGN KEY (winner_event_id) REFERENCES round_events(id) ON DELETE SET NULL;
ALTER TABLE public.source_files ADD CONSTRAINT source_files_game_session_id_fkey FOREIGN KEY (game_session_id) REFERENCES game_sessions(id) ON DELETE CASCADE;
ALTER TABLE public.source_files ADD CONSTRAINT source_files_map_session_id_fkey FOREIGN KEY (map_session_id) REFERENCES map_sessions(id) ON DELETE SET NULL;
ALTER TABLE public.unrecognized_events ADD CONSTRAINT unrecognized_events_source_file_id_fkey FOREIGN KEY (source_file_id) REFERENCES source_files(id) ON DELETE CASCADE;
ALTER TABLE public.user_roles ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- ===== Índices =====

CREATE UNIQUE INDEX dea_one_running_operation ON public.dea_night_operations USING btree (game_session_id) WHERE (status = 'running'::text);
CREATE INDEX idx_game_session_closures_status ON public.game_session_closures USING btree (status);
CREATE INDEX idx_game_session_recaps_session ON public.game_session_recaps USING btree (game_session_id);
CREATE INDEX idx_game_sessions_date ON public.game_sessions USING btree (game_date);
CREATE INDEX idx_gsps_player ON public.game_session_player_stats USING btree (player_id);
CREATE INDEX idx_gsps_score ON public.game_session_player_stats USING btree (game_session_id, score DESC);
CREATE INDEX idx_impr_att_request ON public.improvement_attachments USING btree (request_id);
CREATE INDEX idx_impr_hist_request ON public.improvement_history USING btree (request_id, created_at);
CREATE INDEX idx_impr_req_created ON public.improvement_requests USING btree (created_at DESC);
CREATE INDEX idx_impr_req_status ON public.improvement_requests USING btree (status);
CREATE INDEX idx_impr_req_updated ON public.improvement_requests USING btree (updated_at DESC);
CREATE INDEX idx_map_images_map ON public.map_images USING btree (map_id, sort_order);
CREATE INDEX idx_map_sessions_game_session ON public.map_sessions USING btree (game_session_id);
CREATE INDEX idx_map_sessions_map ON public.map_sessions USING btree (map_id);
CREATE INDEX idx_msps_game_session ON public.map_session_player_stats USING btree (game_session_id);
CREATE INDEX idx_msps_player ON public.map_session_player_stats USING btree (player_id);
CREATE INDEX idx_msps_score ON public.map_session_player_stats USING btree (map_session_id, score DESC);
CREATE INDEX idx_msts_game_session ON public.map_session_team_stats USING btree (game_session_id);
CREATE INDEX idx_participation_player ON public.round_player_participation USING btree (player_id);
CREATE INDEX idx_participation_player_result ON public.round_player_participation USING btree (player_id, result);
CREATE INDEX idx_participation_round ON public.round_player_participation USING btree (round_id);
CREATE UNIQUE INDEX idx_round_events_hash_unique ON public.round_events USING btree (source_file_id, event_hash) WHERE (event_hash IS NOT NULL);
CREATE INDEX idx_round_events_player ON public.round_events USING btree (player_id);
CREATE INDEX idx_round_events_player_type ON public.round_events USING btree (player_id, event_type);
CREATE INDEX idx_round_events_round ON public.round_events USING btree (round_id);
CREATE INDEX idx_round_events_round_type ON public.round_events USING btree (round_id, event_type);
CREATE INDEX idx_round_events_source_order ON public.round_events USING btree (source_file_id, source_line_number);
CREATE INDEX idx_round_events_time ON public.round_events USING btree (event_time);
CREATE INDEX idx_round_events_type ON public.round_events USING btree (event_type);
CREATE INDEX idx_rounds_map_session ON public.rounds USING btree (map_session_id);
CREATE INDEX idx_rps_game_session ON public.round_player_stats USING btree (game_session_id);
CREATE INDEX idx_rps_map_session ON public.round_player_stats USING btree (map_session_id);
CREATE INDEX idx_rps_player ON public.round_player_stats USING btree (player_id);
CREATE INDEX idx_rts_game_session ON public.round_team_stats USING btree (game_session_id);
CREATE INDEX idx_rts_map_session ON public.round_team_stats USING btree (map_session_id);
CREATE UNIQUE INDEX idx_source_files_hash_unique ON public.source_files USING btree (game_session_id, file_hash) WHERE (file_hash IS NOT NULL);
CREATE INDEX idx_source_files_map_session ON public.source_files USING btree (map_session_id);
CREATE INDEX idx_source_files_map_session_file_number ON public.source_files USING btree (map_session_id, file_number, created_at, id);
CREATE UNIQUE INDEX unrecognized_events_file_line_unique ON public.unrecognized_events USING btree (source_file_id, source_line_number);

-- ===== Funções =====

CREATE OR REPLACE FUNCTION public.dea_assert_night_mutable(p_session uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ DECLARE d date; BEGIN SELECT game_date INTO d FROM public.game_sessions WHERE id=p_session; IF d IS NULL THEN RAISE EXCEPTION 'Sessão inexistente'; END IF; PERFORM public.dea_lock_month(d); PERFORM 1 FROM public.game_sessions WHERE id=p_session FOR UPDATE; IF EXISTS(SELECT 1 FROM public.game_session_closures WHERE game_session_id=p_session AND status='closed') THEN RAISE EXCEPTION 'Noite fechada: reabra explicitamente antes de alterar seus dados'; END IF; END $function$
;
CREATE OR REPLACE FUNCTION public.dea_begin_night_operation(p_session uuid, p_actor uuid, p_operation text)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ DECLARE op uuid; BEGIN IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'Administrador obrigatório'; END IF; PERFORM public.dea_assert_night_mutable(p_session); IF EXISTS(SELECT 1 FROM public.dea_night_operations WHERE game_session_id=p_session AND status='running') THEN RAISE EXCEPTION 'Outra operação está em andamento'; END IF; UPDATE public.dea_night_operations SET status='superseded',updated_at=now() WHERE game_session_id=p_session AND status='failed' AND operation=p_operation; INSERT INTO public.dea_night_operations(game_session_id,actor_user_id,operation) VALUES(p_session,p_actor,p_operation) RETURNING id INTO op; INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,new_status) VALUES(p_session,p_actor,p_operation,'running'); RETURN op; END $function$
;
CREATE OR REPLACE FUNCTION public.dea_diagnostic_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ BEGIN NEW.updated_at:=now(); RETURN NEW; END $function$
;
CREATE OR REPLACE FUNCTION public.dea_finish_night_operation(p_operation uuid, p_succeeded boolean)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ DECLARE op public.dea_night_operations; BEGIN SELECT * INTO op FROM public.dea_night_operations WHERE id=p_operation FOR UPDATE; IF op.id IS NULL OR op.status<>'running' THEN RAISE EXCEPTION 'Operação inválida'; END IF; UPDATE public.dea_night_operations SET status=CASE WHEN p_succeeded THEN 'completed' ELSE 'failed' END,updated_at=now() WHERE id=p_operation; INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,old_status,new_status) VALUES(op.game_session_id,op.actor_user_id,op.operation,'running',CASE WHEN p_succeeded THEN 'completed' ELSE 'failed' END); END $function$
;
CREATE OR REPLACE FUNCTION public.dea_guard_daily_closure()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE d date; actor uuid; BEGIN IF TG_OP='DELETE' THEN RAISE EXCEPTION 'Histórico de fechamento não pode ser apagado'; END IF; SELECT game_date INTO d FROM public.game_sessions WHERE id=NEW.game_session_id; PERFORM public.dea_lock_month(d); PERFORM 1 FROM public.game_sessions WHERE id=NEW.game_session_id FOR UPDATE; IF TG_OP='UPDATE' AND (NEW.id IS DISTINCT FROM OLD.id OR NEW.game_session_id IS DISTINCT FROM OLD.game_session_id) THEN RAISE EXCEPTION 'Identidade do fechamento é imutável'; END IF; IF NEW.status='closed' THEN IF TG_OP='UPDATE' AND OLD.status='closed' THEN RAISE EXCEPTION 'Noite já fechada'; END IF; actor:=NEW.closed_by; IF EXISTS(SELECT 1 FROM public.dea_night_operations WHERE game_session_id=NEW.game_session_id AND status IN ('running','failed')) THEN RAISE EXCEPTION 'Operação pendente impede fechamento'; END IF; IF EXISTS(SELECT 1 FROM public.game_sessions WHERE id=NEW.game_session_id AND source_revision<>snapshot_source_revision) THEN RAISE EXCEPTION 'Consolidação desatualizada'; END IF; IF NOT EXISTS(SELECT 1 FROM public.game_session_player_stats WHERE game_session_id=NEW.game_session_id AND team='total') OR (SELECT count(*) FROM public.game_session_team_stats WHERE game_session_id=NEW.game_session_id)<>2 THEN RAISE EXCEPTION 'Consolidação incompleta'; END IF; IF EXISTS(SELECT 1 FROM public.game_session_player_stats WHERE game_session_id=NEW.game_session_id AND (stats_version<>NEW.stats_version OR (team='total' AND ranking_points IS NULL))) THEN RAISE EXCEPTION 'Ranking ou versão incompatível'; END IF; IF EXISTS(SELECT 1 FROM public.game_session_recaps WHERE game_session_id=NEW.game_session_id AND stats_version<>NEW.stats_version) THEN RAISE EXCEPTION 'Resenha desatualizada: gere a resenha novamente antes de fechar'; END IF; NEW.closed_at:=now(); ELSE IF TG_OP<>'UPDATE' THEN RAISE EXCEPTION 'Esta noite não está fechada'; END IF; IF OLD.status<>'closed' THEN RAISE EXCEPTION 'Esta noite não está fechada'; END IF; IF nullif(btrim(NEW.reopen_reason),'') IS NULL THEN RAISE EXCEPTION 'Justificativa obrigatória'; END IF; actor:=NEW.reopened_by; NEW.reopened_at:=now(); END IF; IF actor IS NULL OR NOT public.has_role(actor,'admin') THEN RAISE EXCEPTION 'Administrador obrigatório'; END IF; INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,old_status,new_status,reason) VALUES(NEW.game_session_id,actor,'closure_transition',CASE WHEN TG_OP='UPDATE' THEN OLD.status::text ELSE NULL END,NEW.status::text,CASE WHEN NEW.status='reopened' THEN NEW.reopen_reason ELSE NULL END); RETURN NEW; END $function$
;
CREATE OR REPLACE FUNCTION public.dea_guard_diagnostic_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP<>'INSERT' THEN PERFORM public.dea_assert_night_mutable(OLD.game_session_id); END IF;
  IF TG_OP<>'DELETE' THEN PERFORM public.dea_assert_night_mutable(NEW.game_session_id); END IF;
  IF TG_OP='UPDATE' AND NEW.game_session_id IS DISTINCT FROM OLD.game_session_id THEN RAISE EXCEPTION 'Identidade do diagnóstico imutável'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $function$
;
CREATE OR REPLACE FUNCTION public.dea_guard_night_write()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ DECLARE s uuid; old_s uuid; new_s uuid; BEGIN IF TG_OP<>'INSERT' THEN old_s:=public.dea_row_session(TG_TABLE_NAME,to_jsonb(OLD)); END IF; IF TG_OP<>'DELETE' THEN new_s:=public.dea_row_session(TG_TABLE_NAME,to_jsonb(NEW)); END IF; IF TG_TABLE_NAME='game_sessions' AND TG_OP='INSERT' THEN PERFORM public.dea_lock_month(NEW.game_date); RETURN NEW; END IF; FOR s IN SELECT DISTINCT x FROM unnest(ARRAY[old_s,new_s]) x WHERE x IS NOT NULL ORDER BY x LOOP PERFORM public.dea_assert_night_mutable(s); IF TG_TABLE_NAME NOT IN ('game_sessions','game_session_recaps','round_player_stats','round_team_stats','map_session_player_stats','map_session_team_stats','game_session_player_stats','game_session_team_stats') THEN UPDATE public.game_sessions SET source_revision=source_revision+1 WHERE id=s; END IF; END LOOP; IF TG_TABLE_NAME='game_sessions' AND TG_OP='UPDATE' THEN IF NEW.game_date IS DISTINCT FROM OLD.game_date THEN RAISE EXCEPTION 'Alteração de data histórica não permitida neste fluxo'; END IF; END IF; IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END $function$
;
CREATE OR REPLACE FUNCTION public.dea_lock_month(p_date date)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ BEGIN PERFORM pg_advisory_xact_lock(hashtextextended('dea-month:'||to_char(p_date,'YYYY-MM'),0)); END $function$
;
CREATE OR REPLACE FUNCTION public.dea_replace_daily_snapshots(p_sessions uuid[], p_payload jsonb, p_revisions jsonb, p_actor uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$ DECLARE s uuid; t text; k text; cols text; bad boolean; diagnostic_rows jsonb; BEGIN IF NOT public.has_role(p_actor,'admin') THEN RAISE EXCEPTION 'Administrador obrigatório'; END IF; IF p_sessions IS NULL OR cardinality(p_sessions)=0 OR array_position(p_sessions,NULL) IS NOT NULL OR cardinality(p_sessions)<>(SELECT count(DISTINCT x) FROM unnest(p_sessions) x) THEN RAISE EXCEPTION 'Escopo vazio'; END IF; IF jsonb_typeof(p_payload->'diagnostics') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Diagnósticos ausentes'; END IF; IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'diagnostics') d WHERE d->>'game_session_id' IS NULL OR NOT ((d->>'game_session_id')::uuid=ANY(p_sessions)) OR d->>'stats_version' IS DISTINCT FROM 'DEA-STATS-1.0') THEN RAISE EXCEPTION 'Escopo ou versão inválida nos diagnósticos'; END IF; FOR s IN SELECT x FROM unnest(p_sessions) x ORDER BY x LOOP PERFORM public.dea_assert_night_mutable(s); IF EXISTS(SELECT 1 FROM public.dea_night_operations WHERE game_session_id=s AND status IN ('running','failed')) THEN RAISE EXCEPTION 'Origem em operação ou com falha pendente'; END IF; IF (p_revisions->>s::text)::bigint IS DISTINCT FROM (SELECT source_revision FROM public.game_sessions WHERE id=s) THEN RAISE EXCEPTION 'Origem alterada durante o cálculo; gere novamente'; END IF; END LOOP; FOR t,k IN SELECT * FROM (VALUES('round_player_stats','roundPlayer'),('round_team_stats','roundTeam'),('map_session_player_stats','mapPlayer'),('map_session_team_stats','mapTeam'),('game_session_player_stats','gamePlayer'),('game_session_team_stats','gameTeam')) v LOOP IF jsonb_typeof(p_payload->k) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Conjunto ausente: %',k; END IF; SELECT EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->k) r WHERE (r->>'game_session_id') IS NULL OR NOT ((r->>'game_session_id')::uuid=ANY(p_sessions)) OR r->>'stats_version' IS DISTINCT FROM 'DEA-STATS-1.0') INTO bad; IF bad THEN RAISE EXCEPTION 'Escopo ou versão inválida em %',k; END IF; EXECUTE format('DELETE FROM public.%I WHERE game_session_id=ANY($1)',t) USING p_sessions; SELECT string_agg(quote_ident(attname),',' ORDER BY attnum) INTO cols FROM pg_attribute WHERE attrelid=('public.'||t)::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN ('id','calculated_at'); EXECUTE format('INSERT INTO public.%I (%s) SELECT %s FROM jsonb_populate_recordset(NULL::public.%I,$1)',t,cols,cols,t) USING p_payload->k; END LOOP; FOR s IN SELECT x FROM unnest(p_sessions) x LOOP
    diagnostic_rows:=public.dea_validate_daily_snapshots(s, p_payload->'diagnostics');
  INSERT INTO public.daily_snapshot_diagnostics(game_session_id,diagnostics,source_revision,stats_version)
    SELECT s,diagnostic_rows,source_revision,'DEA-STATS-1.0' FROM public.game_sessions WHERE id=s
    ON CONFLICT(game_session_id) DO UPDATE SET diagnostics=EXCLUDED.diagnostics,source_revision=EXCLUDED.source_revision,stats_version=EXCLUDED.stats_version,calculated_at=now();

    UPDATE public.game_sessions SET snapshot_source_revision=source_revision WHERE id=s;
    INSERT INTO public.dea_operation_history(game_session_id,actor_user_id,operation,source_revision)
      SELECT s,p_actor,'snapshots_replaced',source_revision FROM public.game_sessions WHERE id=s;
  END LOOP;
END $function$
;
CREATE OR REPLACE FUNCTION public.dea_row_session(p_table text, p_row jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$ DECLARE s uuid; BEGIN IF p_table='game_sessions' THEN RETURN (p_row->>'id')::uuid; END IF; IF p_row->>'game_session_id' IS NOT NULL THEN RETURN (p_row->>'game_session_id')::uuid; END IF; IF p_row->>'map_session_id' IS NOT NULL THEN SELECT game_session_id INTO s FROM public.map_sessions WHERE id=(p_row->>'map_session_id')::uuid; END IF; IF s IS NULL AND p_row->>'round_id' IS NOT NULL THEN SELECT m.game_session_id INTO s FROM public.rounds r JOIN public.map_sessions m ON m.id=r.map_session_id WHERE r.id=(p_row->>'round_id')::uuid; END IF; IF s IS NULL AND p_row->>'source_file_id' IS NOT NULL THEN SELECT game_session_id INTO s FROM public.source_files WHERE id=(p_row->>'source_file_id')::uuid; END IF; RETURN s; END $function$
;
CREATE OR REPLACE FUNCTION public.dea_validate_daily_snapshots(s uuid, supplied jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE t text; bad boolean; diagnostic_rows jsonb;
BEGIN
  -- Validate every relationship, including individually valid but cross-linked IDs.
  FOREACH t IN ARRAY ARRAY['round_player_stats','round_team_stats'] LOOP
    EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I st LEFT JOIN public.rounds r ON r.id=st.round_id LEFT JOIN public.map_sessions m ON m.id=r.map_session_id WHERE st.game_session_id=$1 AND (r.id IS NULL OR st.map_session_id IS DISTINCT FROM r.map_session_id OR st.game_session_id IS DISTINCT FROM m.game_session_id))',t) INTO bad USING s;
    IF bad THEN RAISE EXCEPTION 'Relacionamento de rodada inválido em %',t; END IF;
  END LOOP;
  FOREACH t IN ARRAY ARRAY['map_session_player_stats','map_session_team_stats'] LOOP
    EXECUTE format('SELECT EXISTS(SELECT 1 FROM public.%I st LEFT JOIN public.map_sessions m ON m.id=st.map_session_id WHERE st.game_session_id=$1 AND (m.id IS NULL OR st.game_session_id IS DISTINCT FROM m.game_session_id))',t) INTO bad USING s;
    IF bad THEN RAISE EXCEPTION 'Relacionamento de mapa inválido em %',t; END IF;
  END LOOP;
  -- Exact active participation coverage: empty rounds allowed; no invented players.
  IF EXISTS (
    WITH expected AS (
      SELECT p.round_id,p.player_id,
        CASE WHEN coalesce(p.team_at_win::text,p.team_at_end::text,p.team::text) IN ('allies','axis')
          THEN coalesce(p.team_at_win::text,p.team_at_end::text,p.team::text) END team
      FROM public.round_player_participation p JOIN public.rounds r ON r.id=p.round_id
      JOIN public.map_sessions m ON m.id=r.map_session_id
      WHERE m.game_session_id=s AND p.participated IS DISTINCT FROM false
    ), actual AS (SELECT round_id,player_id,team_at_end::text team FROM public.round_player_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual)
      UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Participação individual divergente da origem'; END IF;
  -- Statistical identity excludes spectator/unknown; individual rows remain in total scope.
  -- Team identity is the union of allies/axis final participation and reliable winner.
  IF EXISTS (
    WITH expected AS (
      SELECT round_id,team_at_end::text team FROM public.round_player_stats WHERE game_session_id=s AND team_at_end::text IN ('allies','axis')
      UNION SELECT r.id,r.winner_team::text FROM public.rounds r JOIN public.map_sessions m ON m.id=r.map_session_id
        WHERE m.game_session_id=s AND r.winner_team::text IN ('allies','axis')
    ), actual AS (SELECT round_id,team::text team FROM public.round_team_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual)
      UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Equipe ausente ou artificial na rodada'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.round_team_stats st JOIN public.rounds r ON r.id=st.round_id
    WHERE st.game_session_id=s AND (
      st.players IS DISTINCT FROM (SELECT count(*) FROM public.round_player_stats p WHERE p.round_id=st.round_id AND p.team_at_end=st.team)
      OR st.result::text IS DISTINCT FROM CASE WHEN r.winner_team::text IN ('allies','axis') THEN CASE WHEN r.winner_team::text=st.team::text THEN 'win' ELSE 'loss' END ELSE 'draw' END
      OR st.tick_score IS DISTINCT FROM coalesce(CASE WHEN st.team::text='allies' THEN r.allies_tickpoints ELSE r.axis_tickpoints END,0)
      OR (st.players=0 AND (r.winner_team::text IS DISTINCT FROM st.team::text OR st.result::text<>'win'))
    )
  ) THEN RAISE EXCEPTION 'Quantidade, resultado ou tick score da equipe incoerente'; END IF;
  IF EXISTS (
    WITH contributions AS (
      SELECT map_session_id,game_session_id,team,1::bigint rounds,
        (result::text='win')::int::bigint rounds_won,(result::text='loss')::int::bigint rounds_lost,(result::text='draw')::int::bigint rounds_draw,
        0::bigint kills,0::bigint deaths,0::bigint team_kills,0::bigint captures,0::bigint capblocks,0::bigint conquests,tick_score::bigint
      FROM public.round_team_stats WHERE game_session_id=s
      UNION ALL SELECT map_session_id,game_session_id,team_at_end,0,0,0,0,kills,deaths,team_kills,captures,capblocks,conquests,0
      FROM public.round_player_stats WHERE game_session_id=s AND team_at_end::text IN ('allies','axis')
    ), expected AS (SELECT map_session_id,game_session_id,team,sum(rounds) rounds,sum(rounds_won) rounds_won,sum(rounds_lost) rounds_lost,sum(rounds_draw) rounds_draw,sum(kills) kills,sum(deaths) deaths,sum(team_kills) team_kills,sum(captures) captures,sum(capblocks) capblocks,sum(conquests) conquests,sum(tick_score) tick_score FROM contributions GROUP BY map_session_id,game_session_id,team),
    actual AS (SELECT map_session_id,game_session_id,team,rounds,rounds_won,rounds_lost,rounds_draw,kills,deaths,team_kills,captures,capblocks,conquests,tick_score FROM public.map_session_team_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Equipes ou totais do mapa divergentes'; END IF;
  IF EXISTS (
    WITH expected AS (SELECT game_session_id,team,sum(rounds) rounds,sum(rounds_won) rounds_won,sum(rounds_lost) rounds_lost,sum(rounds_draw) rounds_draw,sum(kills) kills,sum(deaths) deaths,sum(team_kills) team_kills,sum(captures) captures,sum(capblocks) capblocks,sum(conquests) conquests,sum(tick_score) tick_score FROM public.map_session_team_stats WHERE game_session_id=s GROUP BY game_session_id,team),
    actual AS (SELECT game_session_id,team,rounds,rounds_won,rounds_lost,rounds_draw,kills,deaths,team_kills,captures,capblocks,conquests,tick_score FROM public.game_session_team_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Equipes ou totais da sessão divergentes'; END IF;
  IF EXISTS (
    WITH scoped AS (SELECT p.*,v.team FROM public.round_player_stats p CROSS JOIN LATERAL
      (SELECT 'total'::public.stats_team_scope team UNION ALL SELECT CASE p.team_at_end::text WHEN 'allies' THEN 'allies'::public.stats_team_scope WHEN 'axis' THEN 'axis'::public.stats_team_scope END WHERE p.team_at_end::text IN ('allies','axis')) v WHERE p.game_session_id=s),
    expected AS (SELECT map_session_id,player_id,team,count(DISTINCT round_id) rounds_played,count(*) FILTER(WHERE result::text='win') rounds_won,count(*) FILTER(WHERE result::text='loss') rounds_lost,count(*) FILTER(WHERE result::text='draw') rounds_draw,sum(victory) victory,sum(victory_bonus) victory_bonus,sum(kills) kills,sum(deaths) deaths,sum(team_kills) team_kills,sum(tick_score) tick_score,sum(captures) captures,sum(capblocks) capblocks,sum(conquests) conquests,sum(score) score,round(CASE WHEN sum(deaths)=0 THEN sum(kills)::numeric ELSE sum(kills)::numeric/sum(deaths) END,4) kd FROM scoped GROUP BY map_session_id,player_id,team),
    actual AS (SELECT map_session_id,player_id,team,rounds_played,rounds_won,rounds_lost,rounds_draw,victory,victory_bonus,kills,deaths,team_kills,tick_score,captures,capblocks,conquests,score,kd FROM public.map_session_player_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Agregação individual divergente: map_session_player_stats'; END IF;
  IF EXISTS (
    WITH scoped AS (SELECT p.*,v.team FROM public.round_player_stats p CROSS JOIN LATERAL
      (SELECT 'total'::public.stats_team_scope team UNION ALL SELECT CASE p.team_at_end::text WHEN 'allies' THEN 'allies'::public.stats_team_scope WHEN 'axis' THEN 'axis'::public.stats_team_scope END WHERE p.team_at_end::text IN ('allies','axis')) v WHERE p.game_session_id=s),
    expected AS (SELECT game_session_id,player_id,team,count(DISTINCT round_id) rounds_played,count(*) FILTER(WHERE result::text='win') rounds_won,count(*) FILTER(WHERE result::text='loss') rounds_lost,count(*) FILTER(WHERE result::text='draw') rounds_draw,count(DISTINCT map_session_id) maps_played,sum(victory) victory,sum(victory_bonus) victory_bonus,sum(kills) kills,sum(deaths) deaths,sum(team_kills) team_kills,sum(tick_score) tick_score,sum(captures) captures,sum(capblocks) capblocks,sum(conquests) conquests,sum(score) score,round(CASE WHEN sum(deaths)=0 THEN sum(kills)::numeric ELSE sum(kills)::numeric/sum(deaths) END,4) kd FROM scoped GROUP BY game_session_id,player_id,team),
    actual AS (SELECT game_session_id,player_id,team,rounds_played,rounds_won,rounds_lost,rounds_draw,maps_played,victory,victory_bonus,kills,deaths,team_kills,tick_score,captures,capblocks,conquests,score,kd FROM public.game_session_player_stats WHERE game_session_id=s)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Agregação individual divergente: game_session_player_stats'; END IF;
  IF EXISTS (SELECT 1 FROM public.round_player_stats p JOIN public.rounds r ON r.id=p.round_id
    WHERE p.game_session_id=s AND p.result::text IS DISTINCT FROM
      CASE WHEN p.team_at_end IS NULL OR p.team_at_end::text NOT IN ('allies','axis') OR r.winner_team::text NOT IN ('allies','axis') OR r.winner_team IS NULL THEN 'draw'
        WHEN p.team_at_end::text=r.winner_team::text THEN 'win' ELSE 'loss' END)
  THEN RAISE EXCEPTION 'Resultado individual divergente da rodada'; END IF;
  -- Diagnostics are recomputed inside the transaction, never trusted as official browser input.
  WITH rd AS (
    SELECT 'round'::text scope,r.id "scopeId",s game_session_id,m.id map_session_id,
      CASE WHEN NOT EXISTS(SELECT 1 FROM public.round_team_stats t WHERE t.round_id=r.id) THEN 'inconclusive'
        WHEN NOT EXISTS(SELECT 1 FROM public.round_player_stats p WHERE p.round_id=r.id)
          OR EXISTS(SELECT 1 FROM public.round_player_stats p WHERE p.round_id=r.id AND (p.team_at_end IS NULL OR p.team_at_end::text NOT IN ('allies','axis'))) THEN 'partial' ELSE 'complete' END status
    FROM public.rounds r JOIN public.map_sessions m ON m.id=r.map_session_id WHERE m.game_session_id=s
  ), md AS (
    SELECT 'map'::text scope,m.id "scopeId",s game_session_id,m.id map_session_id,
      CASE WHEN NOT EXISTS(SELECT 1 FROM public.map_session_team_stats t WHERE t.map_session_id=m.id) THEN 'inconclusive'
        WHEN EXISTS(SELECT 1 FROM rd WHERE rd.map_session_id=m.id AND rd.status<>'complete') THEN 'partial' ELSE 'complete' END status
    FROM public.map_sessions m WHERE m.game_session_id=s
  ), gd AS (
    SELECT 'game'::text scope,s "scopeId",s game_session_id,NULL::uuid map_session_id,
      CASE WHEN NOT EXISTS(SELECT 1 FROM public.game_session_team_stats t WHERE t.game_session_id=s) THEN 'inconclusive'
        WHEN EXISTS(SELECT 1 FROM md WHERE status<>'complete') THEN 'partial' ELSE 'complete' END status
  ), all_d AS (SELECT * FROM rd UNION ALL SELECT * FROM md UNION ALL SELECT * FROM gd)
  SELECT jsonb_agg(to_jsonb(d)||jsonb_build_object('stats_version','DEA-STATS-1.0','reason',
    CASE WHEN status='complete' THEN 'Equipes identificadas e consolidadas.'
      WHEN status='inconclusive' THEN 'Nenhuma equipe identificável.'
      ELSE 'Participação ou partes do escopo não apuradas integralmente.' END) ORDER BY scope,"scopeId") INTO diagnostic_rows FROM all_d d;
  IF EXISTS (
    WITH expected AS (SELECT d->>'scope' scope,d->>'scopeId' id,d->>'status' status,d->>'map_session_id' map FROM jsonb_array_elements(diagnostic_rows) d),
    actual AS (SELECT d->>'scope' scope,d->>'scopeId' id,d->>'status' status,d->>'map_session_id' map FROM jsonb_array_elements(supplied) d WHERE d->>'game_session_id'=s::text)
    SELECT 1 FROM ((SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) diff
  ) THEN RAISE EXCEPTION 'Diagnósticos divergentes da consolidação'; END IF;
  RETURN diagnostic_rows;
END $function$
;
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    from public.user_roles
    where user_id = _user_id
      and role = _role
  )
$function$
;
CREATE OR REPLACE FUNCTION public.improvement_attachments_before_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF OLD.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Anexo já removido'; END IF;
  IF NEW.id <> OLD.id OR NEW.request_id <> OLD.request_id OR NEW.storage_path <> OLD.storage_path
     OR NEW.file_name <> OLD.file_name OR NEW.mime_type <> OLD.mime_type OR NEW.file_size <> OLD.file_size
     OR NEW.uploaded_by <> OLD.uploaded_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Metadados de anexo são imutáveis';
  END IF;
  IF NEW.deleted_at IS NOT NULL THEN NEW.deleted_at := now(); END IF;
  RETURN NEW;
END; $function$
;
CREATE OR REPLACE FUNCTION public.improvement_attachments_log_history()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO improvement_history(request_id,attachment_id,event_type,new_value,actor_user_id)
    VALUES (NEW.request_id, NEW.id, 'attachment_added', NEW.file_name, NEW.uploaded_by);
  ELSIF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    INSERT INTO improvement_history(request_id,attachment_id,event_type,old_value,actor_user_id)
    VALUES (NEW.request_id, NEW.id, 'attachment_removed', NEW.file_name, NEW.deleted_by);
  END IF;
  RETURN NULL;
END; $function$
;
CREATE OR REPLACE FUNCTION public.improvement_block_delete()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN RAISE EXCEPTION 'Exclusão física não permitida em %', TG_TABLE_NAME; END; $function$
;
CREATE OR REPLACE FUNCTION public.improvement_history_append_only()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN RAISE EXCEPTION 'improvement_history é somente acréscimo'; END; $function$
;
CREATE OR REPLACE FUNCTION public.improvement_requests_before_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.status := 'em_discussao';
  NEW.updated_by := NEW.created_by;
  NEW.created_at := now(); NEW.updated_at := now();
  NEW.completed_at := NULL; NEW.cancelled_at := NULL; NEW.deleted_at := NULL;
  RETURN NEW;
END; $function$
;
CREATE OR REPLACE FUNCTION public.improvement_requests_before_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.id <> OLD.id OR NEW.code_number <> OLD.code_number THEN
    RAISE EXCEPTION 'Identificador e código são imutáveis';
  END IF;
  NEW.created_at := OLD.created_at;
  NEW.created_by := OLD.created_by;
  NEW.completed_at := OLD.completed_at;
  NEW.cancelled_at := OLD.cancelled_at;
  NEW.deleted_at := OLD.deleted_at;
  NEW.updated_at := now();
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NEW.status = 'concluido' THEN NEW.completed_at := now();
    ELSIF OLD.status = 'concluido' THEN NEW.completed_at := NULL; END IF;
    IF NEW.status = 'cancelado' THEN NEW.cancelled_at := now();
    ELSIF OLD.status = 'cancelado' THEN NEW.cancelled_at := NULL; END IF;
  END IF;
  RETURN NEW;
END; $function$
;
CREATE OR REPLACE FUNCTION public.improvement_requests_log_history()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE a uuid := NEW.updated_by;
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO improvement_history(request_id,event_type,new_value,actor_user_id)
    VALUES (NEW.id,'created',NEW.code,NEW.created_by);
    RETURN NULL;
  END IF;
  IF NEW.title IS DISTINCT FROM OLD.title THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','title',OLD.title,NEW.title,a); END IF;
  IF NEW.description IS DISTINCT FROM OLD.description THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','description',OLD.description,NEW.description,a); END IF;
  IF NEW.category IS DISTINCT FROM OLD.category THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','category',OLD.category,NEW.category,a); END IF;
  IF NEW.priority IS DISTINCT FROM OLD.priority THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','priority',OLD.priority::text,NEW.priority::text,a); END IF;
  IF NEW.responsible_user_id IS DISTINCT FROM OLD.responsible_user_id THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','responsible_user_id',OLD.responsible_user_id::text,NEW.responsible_user_id::text,a); END IF;
  IF NEW.due_date IS DISTINCT FROM OLD.due_date THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','due_date',OLD.due_date::text,NEW.due_date::text,a); END IF;
  IF NEW.acceptance_criteria IS DISTINCT FROM OLD.acceptance_criteria THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','acceptance_criteria',OLD.acceptance_criteria,NEW.acceptance_criteria,a); END IF;
  IF NEW.observations IS DISTINCT FROM OLD.observations THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','observations',OLD.observations,NEW.observations,a); END IF;
  IF NEW.implementation_summary IS DISTINCT FROM OLD.implementation_summary THEN INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id) VALUES (NEW.id,'field_changed','implementation_summary',OLD.implementation_summary,NEW.implementation_summary,a); END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO improvement_history(request_id,event_type,field_name,old_value,new_value,actor_user_id)
    VALUES (NEW.id,
      CASE WHEN NEW.status='concluido' THEN 'completed'
           WHEN NEW.status='cancelado' THEN 'cancelled'
           WHEN OLD.status IN ('concluido','cancelado') THEN 'reopened'
           ELSE 'status_changed' END,
      'status', OLD.status::text, NEW.status::text, a);
  END IF;
  RETURN NULL;
END; $function$
;
CREATE OR REPLACE FUNCTION public.is_game_session_closed(_game_session_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.game_session_closures
    WHERE game_session_id = _game_session_id AND status = 'closed'
  )
$function$
;
CREATE OR REPLACE FUNCTION public.update_cadastros_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $function$
;
CREATE OR REPLACE FUNCTION public.update_game_session_closures_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.update_game_session_recaps_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$
;

-- ===== Row Level Security =====

ALTER TABLE public.daily_snapshot_diagnostics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dea_night_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dea_operation_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_session_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_session_player_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_session_recaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_session_team_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.improvement_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.improvement_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.improvement_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manual_bonuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_round_conquerors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_session_player_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_session_team_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.map_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.maps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.military_avatars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_avatars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.round_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.round_player_participation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.round_player_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.round_team_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rounds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.source_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unrecognized_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weapons ENABLE ROW LEVEL SECURITY;

-- ===== Políticas (RLS) =====

CREATE POLICY "Admins read daily diagnostics" ON public.daily_snapshot_diagnostics AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins read night operations" ON public.dea_night_operations AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins read operation history" ON public.dea_operation_history AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can read session closures" ON public.game_session_closures AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public Read" ON public.game_session_player_stats AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public can read recaps of closed nights" ON public.game_session_recaps AS PERMISSIVE FOR SELECT TO public USING (is_game_session_closed(game_session_id));
CREATE POLICY "Public Read" ON public.game_session_team_stats AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins create sessions" ON public.game_sessions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins delete sessions" ON public.game_sessions AS PERMISSIVE FOR DELETE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins edit sessions" ON public.game_sessions AS PERMISSIVE FOR UPDATE TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins read sessions" ON public.game_sessions AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public Read" ON public.game_sessions AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM game_session_player_stats s
  WHERE ((s.game_session_id = game_sessions.id) AND (s.team = 'total'::stats_team_scope)))));
CREATE POLICY "Admins read improvement attachments" ON public.improvement_attachments AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins read improvement history" ON public.improvement_history AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins read improvement requests" ON public.improvement_requests AS PERMISSIVE FOR SELECT TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins manage" ON public.manual_bonuses AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public read map images" ON public.map_images AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage" ON public.map_round_conquerors AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public Read" ON public.map_session_player_stats AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public Read" ON public.map_session_team_stats AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage" ON public.map_sessions AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public Read" ON public.map_sessions AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM game_session_player_stats s
  WHERE ((s.game_session_id = map_sessions.game_session_id) AND (s.team = 'total'::stats_team_scope)))));
CREATE POLICY "Public read maps" ON public.maps AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read military avatars" ON public.military_avatars AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read avatars" ON public.player_avatars AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read players" ON public.players AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage" ON public.round_events AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public Read" ON public.round_events AS PERMISSIVE FOR SELECT TO anon, authenticated USING (((event_type = 'Kill'::text) AND (jsonb_typeof(metadata) = 'object'::text) AND ((metadata - 'weapon'::text) = '{}'::jsonb) AND ((metadata ->> 'weapon'::text) = ANY (ARRAY['punch'::text, 'spade'::text, 'shovel'::text, 'amerknife'::text, 'knife'::text, 'gerknife'::text])) AND (EXISTS ( SELECT 1
   FROM round_player_stats s
  WHERE (s.round_id = round_events.round_id)))));
CREATE POLICY "Admins manage" ON public.round_player_participation AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public Read" ON public.round_player_participation AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM round_player_stats s
  WHERE ((s.round_id = round_player_participation.round_id) AND (s.player_id = round_player_participation.player_id)))));
CREATE POLICY "Public Read" ON public.round_player_stats AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public Read" ON public.round_team_stats AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins manage" ON public.rounds AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public Read" ON public.rounds AS PERMISSIVE FOR SELECT TO anon, authenticated USING ((EXISTS ( SELECT 1
   FROM round_player_stats s
  WHERE (s.round_id = rounds.id))));
CREATE POLICY "Admins manage" ON public.source_files AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins manage" ON public.unrecognized_events AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Admins can manage all roles" ON public.user_roles AS PERMISSIVE FOR ALL TO authenticated USING (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users can read their own roles" ON public.user_roles AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Public read weapons" ON public.weapons AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);

-- ===== Gatilhos =====

CREATE TRIGGER dea_diagnostic_timestamp BEFORE UPDATE ON public.daily_snapshot_diagnostics FOR EACH ROW EXECUTE FUNCTION dea_diagnostic_updated_at();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.daily_snapshot_diagnostics FOR EACH ROW EXECUTE FUNCTION dea_guard_diagnostic_write();
CREATE TRIGGER dea_history_append_only BEFORE DELETE OR UPDATE ON public.dea_operation_history FOR EACH ROW EXECUTE FUNCTION improvement_history_append_only();
CREATE TRIGGER dea_validate_closure BEFORE INSERT OR DELETE OR UPDATE ON public.game_session_closures FOR EACH ROW EXECUTE FUNCTION dea_guard_daily_closure();
CREATE TRIGGER update_game_session_closures_updated_at BEFORE UPDATE ON public.game_session_closures FOR EACH ROW EXECUTE FUNCTION update_game_session_closures_updated_at();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.game_session_player_stats FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.game_session_recaps FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER update_game_session_recaps_updated_at BEFORE UPDATE ON public.game_session_recaps FOR EACH ROW EXECUTE FUNCTION update_game_session_recaps_updated_at();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.game_session_team_stats FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.game_sessions FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER trg_impr_att_before_update BEFORE UPDATE ON public.improvement_attachments FOR EACH ROW EXECUTE FUNCTION improvement_attachments_before_update();
CREATE TRIGGER trg_impr_att_history AFTER INSERT OR UPDATE ON public.improvement_attachments FOR EACH ROW EXECUTE FUNCTION improvement_attachments_log_history();
CREATE TRIGGER trg_impr_att_no_delete BEFORE DELETE ON public.improvement_attachments FOR EACH ROW EXECUTE FUNCTION improvement_block_delete();
CREATE TRIGGER trg_impr_hist_append_only BEFORE DELETE OR UPDATE ON public.improvement_history FOR EACH ROW EXECUTE FUNCTION improvement_history_append_only();
CREATE TRIGGER trg_impr_hist_no_truncate BEFORE TRUNCATE ON public.improvement_history FOR EACH STATEMENT EXECUTE FUNCTION improvement_history_append_only();
CREATE TRIGGER trg_impr_req_before_insert BEFORE INSERT ON public.improvement_requests FOR EACH ROW EXECUTE FUNCTION improvement_requests_before_insert();
CREATE TRIGGER trg_impr_req_before_update BEFORE UPDATE ON public.improvement_requests FOR EACH ROW EXECUTE FUNCTION improvement_requests_before_update();
CREATE TRIGGER trg_impr_req_history AFTER INSERT OR UPDATE ON public.improvement_requests FOR EACH ROW EXECUTE FUNCTION improvement_requests_log_history();
CREATE TRIGGER trg_impr_req_no_delete BEFORE DELETE ON public.improvement_requests FOR EACH ROW EXECUTE FUNCTION improvement_block_delete();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.manual_bonuses FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER trg_map_images_updated BEFORE UPDATE ON public.map_images FOR EACH ROW EXECUTE FUNCTION update_cadastros_updated_at();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.map_round_conquerors FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.map_session_player_stats FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.map_session_team_stats FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.map_sessions FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER trg_military_avatars_updated BEFORE UPDATE ON public.military_avatars FOR EACH ROW EXECUTE FUNCTION update_cadastros_updated_at();
CREATE TRIGGER trg_player_avatars_updated BEFORE UPDATE ON public.player_avatars FOR EACH ROW EXECUTE FUNCTION update_cadastros_updated_at();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.round_events FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.round_player_participation FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.round_player_stats FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.round_team_stats FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.rounds FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.source_files FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER dea_guard_write BEFORE INSERT OR DELETE OR UPDATE ON public.unrecognized_events FOR EACH ROW EXECUTE FUNCTION dea_guard_night_write();
CREATE TRIGGER trg_weapons_updated BEFORE UPDATE ON public.weapons FOR EACH ROW EXECUTE FUNCTION update_cadastros_updated_at();

-- ===== Buckets do Storage =====

INSERT INTO storage.buckets (id, name, public) VALUES ('dea-logs', 'dea-logs', false) ON CONFLICT (id) DO NOTHING;
INSERT INTO storage.buckets (id, name, public) VALUES ('improvement-attachments', 'improvement-attachments', false) ON CONFLICT (id) DO NOTHING;

-- ===== Permissões (tabelas, colunas e funções) =====
-- Iguais às de produção. O acesso real é decidido pelas políticas de RLS acima.

REVOKE ALL ON TABLE public.daily_snapshot_diagnostics FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.daily_snapshot_diagnostics TO authenticated;
GRANT INSERT, SELECT, UPDATE ON TABLE public.daily_snapshot_diagnostics TO service_role;
REVOKE ALL ON TABLE public.dea_night_operations FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE public.dea_night_operations TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.dea_night_operations TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.dea_night_operations TO service_role;
REVOKE ALL ON TABLE public.dea_operation_history FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE public.dea_operation_history TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.dea_operation_history TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.dea_operation_history TO service_role;
REVOKE ALL ON TABLE public.game_session_closures FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE public.game_session_closures TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.game_session_closures TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.game_session_closures TO service_role;
REVOKE ALL ON TABLE public.game_session_player_stats FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.game_session_player_stats TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.game_session_player_stats TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.game_session_player_stats TO service_role;
REVOKE ALL ON TABLE public.game_session_recaps FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.game_session_recaps TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.game_session_recaps TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.game_session_recaps TO service_role;
REVOKE ALL ON TABLE public.game_session_team_stats FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.game_session_team_stats TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.game_session_team_stats TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.game_session_team_stats TO service_role;
REVOKE ALL ON TABLE public.game_sessions FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE public.game_sessions TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.game_sessions TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.game_sessions TO service_role;
REVOKE ALL ON TABLE public.improvement_attachments FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE public.improvement_attachments TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.improvement_attachments TO authenticated;
GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.improvement_attachments TO service_role;
REVOKE ALL ON TABLE public.improvement_history FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE public.improvement_history TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.improvement_history TO authenticated;
GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.improvement_history TO service_role;
REVOKE ALL ON TABLE public.improvement_requests FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, TRIGGER, TRUNCATE ON TABLE public.improvement_requests TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.improvement_requests TO authenticated;
GRANT INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.improvement_requests TO service_role;
REVOKE ALL ON TABLE public.manual_bonuses FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.manual_bonuses TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.manual_bonuses TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.manual_bonuses TO service_role;
REVOKE ALL ON TABLE public.map_images FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.map_images TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.map_images TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_images TO service_role;
REVOKE ALL ON TABLE public.map_round_conquerors FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_round_conquerors TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_round_conquerors TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_round_conquerors TO service_role;
REVOKE ALL ON TABLE public.map_session_player_stats FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.map_session_player_stats TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.map_session_player_stats TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_session_player_stats TO service_role;
REVOKE ALL ON TABLE public.map_session_team_stats FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.map_session_team_stats TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.map_session_team_stats TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_session_team_stats TO service_role;
REVOKE ALL ON TABLE public.map_sessions FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_sessions TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_sessions TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.map_sessions TO service_role;
REVOKE ALL ON TABLE public.maps FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.maps TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.maps TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.maps TO service_role;
REVOKE ALL ON TABLE public.military_avatars FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.military_avatars TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.military_avatars TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.military_avatars TO service_role;
REVOKE ALL ON TABLE public.player_avatars FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.player_avatars TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.player_avatars TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.player_avatars TO service_role;
REVOKE ALL ON TABLE public.players FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.players TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.players TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.players TO service_role;
REVOKE ALL ON TABLE public.round_events FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.round_events TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.round_events TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.round_events TO service_role;
REVOKE ALL ON TABLE public.round_player_participation FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.round_player_participation TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.round_player_participation TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.round_player_participation TO service_role;
REVOKE ALL ON TABLE public.round_player_stats FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.round_player_stats TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.round_player_stats TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.round_player_stats TO service_role;
REVOKE ALL ON TABLE public.round_team_stats FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.round_team_stats TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.round_team_stats TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.round_team_stats TO service_role;
REVOKE ALL ON TABLE public.rounds FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.rounds TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, TRIGGER, TRUNCATE, UPDATE ON TABLE public.rounds TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.rounds TO service_role;
REVOKE ALL ON TABLE public.source_files FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.source_files TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.source_files TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.source_files TO service_role;
REVOKE ALL ON TABLE public.unrecognized_events FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.unrecognized_events TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.unrecognized_events TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.unrecognized_events TO service_role;
REVOKE ALL ON TABLE public.user_roles FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.user_roles TO anon;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.user_roles TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.user_roles TO service_role;
REVOKE ALL ON TABLE public.weapons FROM PUBLIC, anon, authenticated, service_role;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.weapons TO anon;
GRANT MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE ON TABLE public.weapons TO authenticated;
GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.weapons TO service_role;
GRANT SELECT (ended_at, game_date, id, started_at) ON TABLE public.game_sessions TO anon;
GRANT SELECT (ended_at, game_date, id, started_at) ON TABLE public.game_sessions TO authenticated;
GRANT SELECT (game_session_id, id, map_id, sequence_number) ON TABLE public.map_sessions TO anon;
GRANT SELECT (game_session_id, id, map_id, sequence_number) ON TABLE public.map_sessions TO authenticated;
GRANT SELECT (event_type, id, metadata, player_id, round_id, target_player_id) ON TABLE public.round_events TO anon;
GRANT SELECT (event_type, id, metadata, player_id, round_id, target_player_id) ON TABLE public.round_events TO authenticated;
GRANT SELECT (id, player_id, round_id, team_at_win) ON TABLE public.round_player_participation TO anon;
GRANT SELECT (id, player_id, round_id, team_at_win) ON TABLE public.round_player_participation TO authenticated;
GRANT SELECT (ended_at, id, map_session_id, round_number, started_at, status, winner_team) ON TABLE public.rounds TO anon;
GRANT SELECT (ended_at, id, map_session_id, round_number, started_at, status, winner_team) ON TABLE public.rounds TO authenticated;
REVOKE ALL ON FUNCTION public.dea_assert_night_mutable(p_session uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.dea_assert_night_mutable(p_session uuid) TO service_role;
REVOKE ALL ON FUNCTION public.dea_begin_night_operation(p_session uuid, p_actor uuid, p_operation text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.dea_begin_night_operation(p_session uuid, p_actor uuid, p_operation text) TO service_role;
REVOKE ALL ON FUNCTION public.dea_diagnostic_updated_at() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.dea_finish_night_operation(p_operation uuid, p_succeeded boolean) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.dea_finish_night_operation(p_operation uuid, p_succeeded boolean) TO service_role;
REVOKE ALL ON FUNCTION public.dea_guard_daily_closure() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.dea_guard_diagnostic_write() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.dea_guard_diagnostic_write() TO service_role;
REVOKE ALL ON FUNCTION public.dea_guard_night_write() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.dea_lock_month(p_date date) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.dea_lock_month(p_date date) TO service_role;
REVOKE ALL ON FUNCTION public.dea_replace_daily_snapshots(p_sessions uuid[], p_payload jsonb, p_revisions jsonb, p_actor uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.dea_replace_daily_snapshots(p_sessions uuid[], p_payload jsonb, p_revisions jsonb, p_actor uuid) TO service_role;
REVOKE ALL ON FUNCTION public.dea_row_session(p_table text, p_row jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.dea_row_session(p_table text, p_row jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.dea_validate_daily_snapshots(s uuid, supplied jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.dea_validate_daily_snapshots(s uuid, supplied jsonb) TO service_role;
REVOKE ALL ON FUNCTION public.has_role(_user_id uuid, _role app_role) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_role(_user_id uuid, _role app_role) TO anon;
GRANT EXECUTE ON FUNCTION public.has_role(_user_id uuid, _role app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(_user_id uuid, _role app_role) TO service_role;
REVOKE ALL ON FUNCTION public.improvement_attachments_before_update() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.improvement_attachments_log_history() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.improvement_block_delete() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.improvement_history_append_only() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.improvement_requests_before_insert() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.improvement_requests_before_update() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.improvement_requests_log_history() FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.is_game_session_closed(_game_session_id uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_game_session_closed(_game_session_id uuid) TO PUBLIC;
REVOKE ALL ON FUNCTION public.update_cadastros_updated_at() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_cadastros_updated_at() TO PUBLIC;
REVOKE ALL ON FUNCTION public.update_game_session_closures_updated_at() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_game_session_closures_updated_at() TO PUBLIC;
REVOKE ALL ON FUNCTION public.update_game_session_recaps_updated_at() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_game_session_recaps_updated_at() TO PUBLIC;
