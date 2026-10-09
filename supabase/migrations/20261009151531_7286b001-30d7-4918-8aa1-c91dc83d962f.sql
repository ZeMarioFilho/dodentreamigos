CREATE TYPE public.improvement_status AS ENUM ('em_discussao','nao_iniciado','em_andamento','suspenso','concluido','cancelado');
CREATE TYPE public.improvement_priority AS ENUM ('critica','alta','media','baixa');

CREATE TABLE public.improvement_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code_number integer GENERATED ALWAYS AS IDENTITY (START WITH 21 MINVALUE 21 NO CYCLE) UNIQUE,
  code text GENERATED ALWAYS AS ('DEA-' || lpad(code_number::text, 3, '0')) STORED UNIQUE,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 200),
  description text NOT NULL CHECK (length(btrim(description)) BETWEEN 1 AND 20000),
  category text NOT NULL CHECK (length(btrim(category)) BETWEEN 1 AND 60),
  priority public.improvement_priority NOT NULL,
  status public.improvement_status NOT NULL DEFAULT 'em_discussao',
  responsible_user_id uuid,
  due_date date,
  acceptance_criteria text,
  observations text,
  implementation_summary text,
  created_by uuid NOT NULL,
  updated_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  cancelled_at timestamptz,
  deleted_at timestamptz
);
CREATE INDEX idx_impr_req_status  ON public.improvement_requests(status);
CREATE INDEX idx_impr_req_created ON public.improvement_requests(created_at DESC);
CREATE INDEX idx_impr_req_updated ON public.improvement_requests(updated_at DESC);

CREATE TABLE public.improvement_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.improvement_requests(id) ON DELETE RESTRICT,
  file_name text NOT NULL CHECK (length(file_name) BETWEEN 1 AND 255),
  storage_path text NOT NULL UNIQUE CHECK (storage_path LIKE 'requests/%'),
  mime_type text NOT NULL,
  file_size bigint NOT NULL CHECK (file_size > 0 AND file_size <= 10485760),
  uploaded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  deleted_by uuid,
  CHECK ((deleted_at IS NULL) = (deleted_by IS NULL)),
  CHECK (storage_path LIKE 'requests/' || request_id::text || '/%')
);
CREATE INDEX idx_impr_att_request ON public.improvement_attachments(request_id);

CREATE TABLE public.improvement_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.improvement_requests(id) ON DELETE RESTRICT,
  attachment_id uuid REFERENCES public.improvement_attachments(id) ON DELETE RESTRICT,
  event_type text NOT NULL CHECK (event_type IN
    ('created','field_changed','status_changed','completed','cancelled','reopened','attachment_added','attachment_removed')),
  field_name text,
  old_value text,
  new_value text,
  description text,
  actor_user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_impr_hist_request ON public.improvement_history(request_id, created_at);

GRANT SELECT ON public.improvement_requests, public.improvement_attachments, public.improvement_history TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.improvement_requests, public.improvement_attachments TO service_role;
GRANT SELECT, INSERT ON public.improvement_history TO service_role;

ALTER TABLE public.improvement_requests    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.improvement_attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.improvement_history     ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins read improvement requests" ON public.improvement_requests
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins read improvement attachments" ON public.improvement_attachments
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins read improvement history" ON public.improvement_history
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.improvement_requests_before_insert()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.status := 'em_discussao';
  NEW.updated_by := NEW.created_by;
  NEW.created_at := now(); NEW.updated_at := now();
  NEW.completed_at := NULL; NEW.cancelled_at := NULL; NEW.deleted_at := NULL;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_impr_req_before_insert BEFORE INSERT ON public.improvement_requests
  FOR EACH ROW EXECUTE FUNCTION public.improvement_requests_before_insert();

CREATE OR REPLACE FUNCTION public.improvement_requests_before_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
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
END; $$;
CREATE TRIGGER trg_impr_req_before_update BEFORE UPDATE ON public.improvement_requests
  FOR EACH ROW EXECUTE FUNCTION public.improvement_requests_before_update();

CREATE OR REPLACE FUNCTION public.improvement_block_delete()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'Exclusão física não permitida em %', TG_TABLE_NAME; END; $$;
CREATE TRIGGER trg_impr_req_no_delete BEFORE DELETE ON public.improvement_requests
  FOR EACH ROW EXECUTE FUNCTION public.improvement_block_delete();
CREATE TRIGGER trg_impr_att_no_delete BEFORE DELETE ON public.improvement_attachments
  FOR EACH ROW EXECUTE FUNCTION public.improvement_block_delete();

CREATE OR REPLACE FUNCTION public.improvement_history_append_only()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'improvement_history é somente acréscimo'; END; $$;
CREATE TRIGGER trg_impr_hist_append_only BEFORE UPDATE OR DELETE ON public.improvement_history
  FOR EACH ROW EXECUTE FUNCTION public.improvement_history_append_only();
CREATE TRIGGER trg_impr_hist_no_truncate BEFORE TRUNCATE ON public.improvement_history
  FOR EACH STATEMENT EXECUTE FUNCTION public.improvement_history_append_only();

CREATE OR REPLACE FUNCTION public.improvement_requests_log_history()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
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
END; $$;
CREATE TRIGGER trg_impr_req_history AFTER INSERT OR UPDATE ON public.improvement_requests
  FOR EACH ROW EXECUTE FUNCTION public.improvement_requests_log_history();

CREATE OR REPLACE FUNCTION public.improvement_attachments_before_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Anexo já removido'; END IF;
  IF NEW.id <> OLD.id OR NEW.request_id <> OLD.request_id OR NEW.storage_path <> OLD.storage_path
     OR NEW.file_name <> OLD.file_name OR NEW.mime_type <> OLD.mime_type OR NEW.file_size <> OLD.file_size
     OR NEW.uploaded_by <> OLD.uploaded_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'Metadados de anexo são imutáveis';
  END IF;
  IF NEW.deleted_at IS NOT NULL THEN NEW.deleted_at := now(); END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_impr_att_before_update BEFORE UPDATE ON public.improvement_attachments
  FOR EACH ROW EXECUTE FUNCTION public.improvement_attachments_before_update();

CREATE OR REPLACE FUNCTION public.improvement_attachments_log_history()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO improvement_history(request_id,attachment_id,event_type,new_value,actor_user_id)
    VALUES (NEW.request_id, NEW.id, 'attachment_added', NEW.file_name, NEW.uploaded_by);
  ELSIF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    INSERT INTO improvement_history(request_id,attachment_id,event_type,old_value,actor_user_id)
    VALUES (NEW.request_id, NEW.id, 'attachment_removed', NEW.file_name, NEW.deleted_by);
  END IF;
  RETURN NULL;
END; $$;
CREATE TRIGGER trg_impr_att_history AFTER INSERT OR UPDATE ON public.improvement_attachments
  FOR EACH ROW EXECUTE FUNCTION public.improvement_attachments_log_history();

REVOKE EXECUTE ON FUNCTION
  public.improvement_requests_before_insert(), public.improvement_requests_before_update(),
  public.improvement_block_delete(), public.improvement_history_append_only(),
  public.improvement_requests_log_history(), public.improvement_attachments_before_update(),
  public.improvement_attachments_log_history()
FROM PUBLIC, anon, authenticated;