export function up(pgm) {
  pgm.sql(`
    CREATE TABLE public.users (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      login text NOT NULL UNIQUE CHECK (login ~ '[^[:space:]]')
    );
    CREATE TABLE public.projects (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      name text NOT NULL CHECK (name ~ '[^[:space:]]')
    );
    CREATE TABLE public.memberships (
      project_id integer REFERENCES public.projects,
      user_id integer REFERENCES public.users,
      role text NOT NULL CHECK (role IN ('viewer','developer','qa','reviewer')),
      PRIMARY KEY (project_id,user_id),
      UNIQUE (project_id,user_id,role)
    );
    CREATE INDEX memberships_by_user ON public.memberships(user_id,project_id);

    CREATE TABLE public.check_templates (
      project_id integer REFERENCES public.projects,
      check_key text CHECK (check_key ~ '[^[:space:]]'),
      mandatory boolean NOT NULL,
      PRIMARY KEY (project_id,check_key)
    );
    CREATE TABLE public.candidates (
      id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      project_id integer NOT NULL REFERENCES public.projects,
      build text NOT NULL CHECK (build ~ '[^[:space:]]'),
      title text NOT NULL CHECK (title ~ '[^[:space:]]'),
      created_by integer NOT NULL,
      creator_role text GENERATED ALWAYS AS ('qa'::text) STORED,
      created_at timestamptz NOT NULL DEFAULT now(),
      evidence_revision integer NOT NULL DEFAULT 0 CHECK (evidence_revision >= 0),
      decision_version integer NOT NULL DEFAULT 0 CHECK (decision_version >= 0),
      UNIQUE (project_id,build),
      UNIQUE (project_id,id),
      UNIQUE (project_id,id,evidence_revision),
      FOREIGN KEY (project_id,created_by,creator_role)
        REFERENCES public.memberships(project_id,user_id,role)
    );
    CREATE INDEX candidates_recent ON public.candidates(project_id,created_at DESC,id DESC);

    CREATE TABLE public.candidate_checks (
      project_id integer,
      candidate_id integer,
      check_key text CHECK (check_key ~ '[^[:space:]]'),
      mandatory boolean NOT NULL,
      result text NOT NULL DEFAULT 'pending' CHECK (result IN ('pending','passed','failed')),
      PRIMARY KEY (project_id,candidate_id,check_key),
      FOREIGN KEY (project_id,candidate_id) REFERENCES public.candidates(project_id,id)
    );
  `);
}

export function down(pgm) {
  pgm.sql(`
    LOCK TABLE public.users, public.projects IN ACCESS EXCLUSIVE MODE;
    DO $guard$
    BEGIN
      IF EXISTS (SELECT FROM public.users) OR EXISTS (SELECT FROM public.projects) THEN
        RAISE EXCEPTION 'Refusing to drop populated project schema';
      END IF;
    END;
    $guard$;
    DROP TABLE public.candidate_checks, public.candidates, public.check_templates,
               public.memberships, public.projects, public.users;
  `);
}
