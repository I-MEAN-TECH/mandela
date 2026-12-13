-- ============================================================================
-- MANDELA — SCHOOL DB MIGRATION 062: FAMILY LINK FOR A LEARNER ON THE ROLL
--   The walk-in admission desk (041 app_admit_learner) issues the one-time
--   family link code and queues the welcome WhatsApp in one call. Enrolment
--   through the Learners wizard creates the learner, guardians and health
--   notes first, so it needs the same office moment for a learner that is
--   already on the roll.
--   1) app_issue_family_link — definer call: mint or reuse the guardian's
--      link code, queue the welcome message and audit it.
--   Leaders only; the API enforces the staff session and the function
--   re-checks the actor role. Safe to re-run.
-- ============================================================================

CREATE OR REPLACE FUNCTION app_issue_family_link(
  p_actor uuid,
  p_learner uuid,
  p_guardian uuid,
  p_app_origin text
)
RETURNS TABLE (ok boolean, link_code text, guardian_id uuid,
               guardian_name text, guardian_phone text,
               admission_no text, error text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_actor_role text;
  v_guardian uuid;
  v_code text;
  v_school text;
  v_welcome_body text;
  v_adm text;
  v_first text;
  v_last text;
BEGIN
  SELECT role::text INTO v_actor_role FROM staff WHERE id = p_actor AND active;
  IF v_actor_role NOT IN ('admin', 'principal') THEN
    RETURN QUERY SELECT false, NULL::text, NULL::uuid, NULL::text, NULL::text,
                        NULL::text, 'Only the admin or principal admit learners'::text;
    RETURN;
  END IF;

  SELECT learner.admission_no, learner.first_name, learner.last_name
    INTO v_adm, v_first, v_last
    FROM learner WHERE learner.id = p_learner;
  IF v_adm IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, NULL::uuid, NULL::text, NULL::text,
                        NULL::text, 'Learner not found on the roll'::text;
    RETURN;
  END IF;

  -- Chosen guardian first, else the learner's primary guardian.
  IF p_guardian IS NOT NULL THEN
    SELECT g.id INTO v_guardian FROM guardian g
     WHERE g.id = p_guardian AND g.active;
  END IF;
  IF v_guardian IS NULL THEN
    SELECT g.id INTO v_guardian
      FROM learner_guardian lg JOIN guardian g ON g.id = lg.guardian_id
     WHERE lg.learner_id = p_learner AND g.active
     ORDER BY lg.is_primary DESC
     LIMIT 1;
  END IF;
  IF v_guardian IS NULL THEN
    RETURN QUERY SELECT false, NULL::text, NULL::uuid, NULL::text, NULL::text,
                        v_adm, 'No guardian is linked to this learner yet'::text;
    RETURN;
  END IF;

  -- One-time link code: mint if the guardian has none (reused per guardian,
  -- stays valid until used). OUT-parameter names collide with columns inside
  -- plpgsql — ALWAYS qualify with the table name (040).
  IF (SELECT guardian.link_code FROM guardian WHERE guardian.id = v_guardian) IS NULL THEN
    LOOP
      v_code := app_generate_link_code();
      BEGIN
        UPDATE guardian SET link_code = v_code, link_code_issued_at = now()
        WHERE guardian.id = v_guardian AND guardian.link_code IS NULL;
        EXIT WHEN FOUND;
        -- lost the race on this code: loop for another
      EXCEPTION WHEN unique_violation THEN
        NULL;
      END;
    END LOOP;
  ELSE
    SELECT guardian.link_code INTO v_code FROM guardian WHERE guardian.id = v_guardian;
  END IF;

  -- Welcome WhatsApp — queued; the talk worker sends it (message.kind 'welcome').
  SELECT name INTO v_school FROM school_settings WHERE id = 'default';
  v_welcome_body := 'Karibu to ' || COALESCE(v_school, 'school') || ' — ' ||
                    v_first || ' ' || v_last || ' is on the roll. ' ||
                    'Open ' || COALESCE(p_app_origin, '') || '/login on your phone to see fees, homework and updates (Add to Home Screen to install). ' ||
                    'Your family link code: ' || v_code;

  INSERT INTO message (guardian_id, learner_id, channel, kind, state, body, dedupe_key)
  VALUES (v_guardian, p_learner, 'whatsapp', 'welcome', 'queued', v_welcome_body,
          'welcome:' || v_guardian || ':' || p_learner)
  ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;

  INSERT INTO audit_log (actor_id, actor_kind, action, entity, entity_id, after)
  VALUES (p_actor, 'staff', 'learner.family_link', 'learner', p_learner::text,
          jsonb_build_object('admission_no', v_adm, 'guardian_id', v_guardian,
                             'link_code_issued', (SELECT guardian.link_code IS NOT NULL FROM guardian WHERE guardian.id = v_guardian),
                             'welcome_queued', true));

  RETURN QUERY SELECT true, v_code, v_guardian,
                      (SELECT g.full_name FROM guardian g WHERE g.id = v_guardian),
                      (SELECT g.phone FROM guardian g WHERE g.id = v_guardian),
                      v_adm, NULL::text;
END;
$$;
