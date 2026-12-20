export function up(pgm) {
  pgm.sql(`
    CREATE TABLE public.defects (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      project_id integer NOT NULL,
      candidate_id integer NOT NULL,
      title text NOT NULL CHECK (title ~ '[^[:space:]]'),
      severity text NOT NULL CHECK (severity ~ '[^[:space:]]'),
      blocking boolean NOT NULL,
      state text NOT NULL DEFAULT 'open' CHECK (state IN ('open','inProgress','readyForQa','verified')),
      claimant integer,
      claimant_role text GENERATED ALWAYS AS ('developer'::text) STORED,
      fix text CHECK (fix ~ '[^[:space:]]'),
      CHECK ((state = 'open') = (claimant IS NULL)),
      CHECK (state NOT IN ('readyForQa','verified') OR fix IS NOT NULL),
      FOREIGN KEY (project_id,candidate_id) REFERENCES public.candidates(project_id,id),
      FOREIGN KEY (project_id,claimant,claimant_role)
        REFERENCES public.memberships(project_id,user_id,role)
    );
    CREATE INDEX defects_by_candidate ON public.defects(project_id,candidate_id,id);
    CREATE INDEX outstanding_blockers ON public.defects(project_id,candidate_id)
      WHERE blocking AND state <> 'verified';

    CREATE TABLE public.approvals (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      project_id integer NOT NULL,
      candidate_id integer NOT NULL,
      revision integer NOT NULL CHECK (revision >= 0),
      approved_by integer NOT NULL,
      approved_at timestamptz NOT NULL DEFAULT now(),
      reviewer_role text GENERATED ALWAYS AS ('reviewer'::text) STORED,
      closed_at timestamptz,
      closure text CHECK (closure IN ('revoked','invalidated')),
      revoked_by integer,
      reason text,
      active_revision integer GENERATED ALWAYS AS
        (CASE WHEN closed_at IS NULL THEN revision END) STORED,
      CHECK ((closed_at IS NULL) = (closure IS NULL)),
      CHECK (closed_at IS NULL OR closed_at >= approved_at),
      CHECK (CASE WHEN closure = 'revoked'
        THEN revoked_by IS NOT NULL AND reason IS NOT NULL AND reason ~ '[^[:space:]]'
        ELSE revoked_by IS NULL AND reason IS NULL END),
      FOREIGN KEY (project_id,candidate_id) REFERENCES public.candidates(project_id,id),
      FOREIGN KEY (project_id,candidate_id,active_revision)
        REFERENCES public.candidates(project_id,id,evidence_revision),
      FOREIGN KEY (project_id,approved_by,reviewer_role)
        REFERENCES public.memberships(project_id,user_id,role),
      FOREIGN KEY (project_id,revoked_by,reviewer_role)
        REFERENCES public.memberships(project_id,user_id,role)
    );
    CREATE UNIQUE INDEX one_active_approval ON public.approvals(project_id,candidate_id)
      WHERE closed_at IS NULL;
    CREATE INDEX approval_history ON public.approvals(project_id,candidate_id,approved_at,id);

    CREATE TABLE public.audit_events (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      project_id integer NOT NULL,
      candidate_id integer NOT NULL,
      actor_id integer NOT NULL,
      revision integer NOT NULL CHECK (revision >= 0),
      decision_version integer NOT NULL CHECK (decision_version >= 0),
      action text NOT NULL CHECK (action ~ '[^[:space:]]'),
      occurred_at timestamptz NOT NULL DEFAULT now(),
      FOREIGN KEY (project_id,candidate_id) REFERENCES public.candidates(project_id,id),
      FOREIGN KEY (project_id,actor_id) REFERENCES public.memberships(project_id,user_id)
    );
    CREATE INDEX audit_chronology ON public.audit_events(project_id,candidate_id,occurred_at,id);
    CREATE FUNCTION public.reject_audit_change() RETURNS trigger LANGUAGE plpgsql AS $guard$
    BEGIN
      RAISE EXCEPTION 'Audit history is append-only' USING ERRCODE = '55000';
    END;
    $guard$;
    CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE OR TRUNCATE ON public.audit_events
      FOR EACH STATEMENT EXECUTE FUNCTION public.reject_audit_change();
  `);
}

export function down(pgm) {
  pgm.sql(`
    LOCK TABLE public.defects, public.approvals, public.audit_events IN ACCESS EXCLUSIVE MODE;
    DO $guard$
    BEGIN
      IF EXISTS (SELECT FROM public.defects) OR EXISTS (SELECT FROM public.approvals)
         OR EXISTS (SELECT FROM public.audit_events) THEN
        RAISE EXCEPTION 'Refusing to drop populated evidence schema';
      END IF;
    END;
    $guard$;
    DROP TABLE public.audit_events, public.approvals, public.defects;
    DROP FUNCTION public.reject_audit_change();
  `);
}
