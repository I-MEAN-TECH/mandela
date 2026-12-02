-- Consolidate school money work under one role-aware Finances section.
-- Preserve the order and all non-finance destinations in each role array.
UPDATE school_settings ss
SET nav_json = COALESCE((
  SELECT jsonb_object_agg(e.key,
    CASE
      WHEN e.key IN ('admin', 'principal', 'bursar', 'counter')
       AND jsonb_typeof(e.value) = 'array'
      THEN (
        SELECT COALESCE(jsonb_agg(to_jsonb(x.tab) ORDER BY x.ordinality), '[]'::jsonb)
        FROM (
          SELECT CASE WHEN t.value IN ('Money', 'Spend', 'Collect', 'Reconcile', 'Levies', 'Reports')
                      THEN 'Finances' ELSE t.value END AS tab,
                 t.ordinality,
                 t.value IN ('Money', 'Spend', 'Collect', 'Reconcile', 'Levies', 'Reports') AS finance_tab,
                 row_number() OVER (
                   PARTITION BY t.value IN ('Money', 'Spend', 'Collect', 'Reconcile', 'Levies', 'Reports')
                   ORDER BY t.ordinality
                 ) AS finance_rank
          FROM jsonb_array_elements_text(e.value) WITH ORDINALITY AS t(value, ordinality)
        ) x
        WHERE NOT (x.finance_tab AND x.finance_rank > 1)
      )
      ELSE e.value
    END
  )
  FROM jsonb_each(ss.nav_json) AS e(key, value)
), ss.nav_json)
WHERE ss.id = 'default'
  AND jsonb_typeof(ss.nav_json) = 'object';

UPDATE school_settings ss
SET modules_json = COALESCE((
  SELECT jsonb_agg(
    CASE WHEN m.value->>'title' = 'Money'
         THEN jsonb_set(m.value, '{title}', '"Finances"'::jsonb)
         ELSE m.value END
    ORDER BY m.ordinality
  )
  FROM jsonb_array_elements(ss.modules_json) WITH ORDINALITY AS m(value, ordinality)
), ss.modules_json)
WHERE ss.id = 'default'
  AND jsonb_typeof(ss.modules_json) = 'array';
