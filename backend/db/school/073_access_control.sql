-- 073 - Role and access control: Care and Inbox join the permission matrix.
-- Admin edits every cell in Settings -> Users; nav reads 'sees' per request.
-- Role/designation/department edits reuse existing staff columns (063/066).

INSERT INTO perm_matrix (module_key, role, owns, sees, landing) VALUES
  ('care',  'admin',       true,  true, false),
  ('care',  'principal',   true,  true, false),
  ('care',  'teacher',     false, true, false),
  ('care',  'dorm_parent', false, true, false),
  ('inbox', 'admin',       true,  true, false),
  ('inbox', 'principal',   true,  true, false),
  ('inbox', 'teacher',     false, true, false),
  ('inbox', 'bursar',      false, true, false),
  ('inbox', 'counter',     false, true, false)
ON CONFLICT (module_key, role) DO NOTHING;
