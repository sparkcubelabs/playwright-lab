export function up(pgm) {
  pgm.sql(`
 CREATE TABLE public.board_credentials (
   user_id integer PRIMARY KEY REFERENCES public.users,
   salt bytea NOT NULL CHECK(octet_length(salt)=16),
   verifier bytea NOT NULL CHECK(octet_length(verifier)=64)
 );
 CREATE TABLE public.board_sessions (
   digest bytea PRIMARY KEY CHECK(octet_length(digest)=32),
   user_id integer NOT NULL REFERENCES public.board_credentials ON DELETE CASCADE,
   csrf text NOT NULL CHECK(length(csrf)=64),
   created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
   last_seen timestamptz NOT NULL DEFAULT clock_timestamp()
 );
 CREATE INDEX board_sessions_expiry ON public.board_sessions(last_seen);
 CREATE INDEX board_sessions_user ON public.board_sessions(user_id);
 GRANT SELECT ON public.users,public.projects,public.memberships,public.check_templates,public.board_credentials TO lab_app;
 GRANT SELECT,INSERT,DELETE ON public.board_sessions TO lab_app;
 GRANT UPDATE(last_seen) ON public.board_sessions TO lab_app;
 GRANT SELECT,INSERT,UPDATE ON public.candidates,public.candidate_checks,public.defects,public.approvals TO lab_app;
 GRANT SELECT,INSERT ON public.audit_events TO lab_app;
 GRANT USAGE ON SEQUENCE public.candidates_id_seq,public.defects_id_seq,public.approvals_id_seq,public.audit_events_id_seq TO lab_app;
 `);
}
export function down(pgm) {
  pgm.sql(`DO $$ BEGIN
 IF EXISTS(SELECT FROM public.board_credentials) THEN RAISE EXCEPTION 'Remove credentials through reviewed recovery first'; END IF;
 END $$;
 DROP TABLE public.board_sessions;
 DROP TABLE public.board_credentials;
 REVOKE SELECT ON public.users,public.projects,public.memberships,public.check_templates FROM lab_app;
 REVOKE SELECT,INSERT,UPDATE ON public.candidates,public.candidate_checks,public.defects,public.approvals FROM lab_app;
 REVOKE SELECT,INSERT ON public.audit_events FROM lab_app;
 REVOKE USAGE ON SEQUENCE public.candidates_id_seq,public.defects_id_seq,public.approvals_id_seq,public.audit_events_id_seq FROM lab_app;
 `);
}
