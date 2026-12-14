-- Default data: one family, one child (no personal details), point rules.
-- The father PIN is never seeded; it is set from the setup screen or INITIAL_FATHER_PIN.
INSERT INTO `families` (`id`) VALUES ('family-1');
--> statement-breakpoint
INSERT INTO `children` (`id`, `family_id`, `name`, `character_json`, `tree_json`, `spent_points`)
VALUES ('child-1', 'family-1', '',
  '{"name":"","hat":null,"glasses":null,"dress":null,"shoes":null}',
  '{"star":null,"hanging":[],"tinsel":[null,null,null],"garland":[null,null,null]}',
  0);
--> statement-breakpoint
INSERT INTO `activity_types` (`id`, `family_id`, `key`, `name`, `kind`, `emoji`, `points`, `sort`) VALUES
  ('at-english', 'family-1', 'english', 'English', 'flat', '📚', 2, 1),
  ('at-climbing', 'family-1', 'climbing', 'Climbing', 'routes', '🧗', NULL, 2);
--> statement-breakpoint
INSERT INTO `route_types` (`id`, `family_id`, `activity_type_id`, `name`, `points`, `per_routes`, `sort`) VALUES
  ('rt-squirrel', 'family-1', 'at-climbing', 'Squirrel', 1, 3, 1),
  ('rt-frog', 'family-1', 'at-climbing', 'Frog', 1, 1, 2),
  ('rt-4a', 'family-1', 'at-climbing', '4a', 1, 1, 3),
  ('rt-4b', 'family-1', 'at-climbing', '4b', 2, 1, 4);
