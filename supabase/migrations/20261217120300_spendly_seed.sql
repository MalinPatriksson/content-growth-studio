begin;

insert into public.workspaces (id, name, slug)
values ('31a188dc-4da3-4f4e-9dcf-bca0832e3b24', 'R&M Group', 'rm-group')
on conflict (id) do nothing;

insert into public.brands (id, workspace_id, name, slug, description, facts, voice_guidelines, visual_guidelines)
values (
  '884e1a58-f8a9-4bf8-ac0f-1e287a2e8dd8',
  '31a188dc-4da3-4f4e-9dcf-bca0832e3b24',
  'Spendly',
  'spendly',
  'Spendly is the first brand in Content & Growth Studio.',
  '{"verification_required":true,"allowed_claims":[]}'::jsonb,
  '{"language":"sv-SE","tone":["natural","personal","direct","discussion-provoking"],"avoid":["generic AI phrasing","traditional ad copy","invented experiences","unverified facts"]}'::jsonb,
  '{"video_format":"1080x1920","default_duration_seconds":[5,10],"default_overlay":"static"}'::jsonb
)
on conflict (id) do nothing;

insert into public.creator_profiles (id, workspace_id, name, preferences)
values
  ('1f8d30c8-b146-419a-97ec-b800c460c35d', '31a188dc-4da3-4f4e-9dcf-bca0832e3b24', 'Malin', '{"status":"starter_profile"}'::jsonb),
  ('8a66d370-a1fd-4660-9449-e58408b530db', '31a188dc-4da3-4f4e-9dcf-bca0832e3b24', 'Robert', '{"status":"starter_profile"}'::jsonb)
on conflict (id) do nothing;

insert into public.creative_rules (workspace_id, brand_id, rule_type, instruction, source)
values
  ('31a188dc-4da3-4f4e-9dcf-bca0832e3b24', '884e1a58-f8a9-4bf8-ac0f-1e287a2e8dd8', 'permanent', 'Write natural Swedish spoken language and avoid generic AI phrasing.', 'manual'),
  ('31a188dc-4da3-4f4e-9dcf-bca0832e3b24', '884e1a58-f8a9-4bf8-ac0f-1e287a2e8dd8', 'permanent', 'Never invent personal experiences, prices, statistics, outcomes, or product features.', 'manual'),
  ('31a188dc-4da3-4f4e-9dcf-bca0832e3b24', '884e1a58-f8a9-4bf8-ac0f-1e287a2e8dd8', 'permanent', 'Use a human-recorded voiceover or no voiceover. Never use an AI voice.', 'manual');

insert into public.budget_settings (workspace_id, test_budget_cents, monthly_budget_cents, safety_margin, stop_rules)
values ('31a188dc-4da3-4f4e-9dcf-bca0832e3b24', 0, 0, 0.25, '{"requires_explicit_approval":true}'::jsonb)
on conflict (workspace_id) do nothing;

commit;
