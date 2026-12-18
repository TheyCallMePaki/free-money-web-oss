INSERT INTO "Mission" (
  "id",
  "slug",
  "title",
  "description",
  "type",
  "triggerType",
  "rewardPoints",
  "targetValue",
  "status",
  "createdAt",
  "updatedAt"
) VALUES
  ('mission_daily_play_3_games', 'daily-play-3-games', 'Play 3 games', 'Start three game sessions.', 'DAILY', 'PLAY_GAME', 5, 3, 'ACTIVE', now(), now()),
  ('mission_daily_play_7_games', 'daily-play-7-games', 'Play 7 games', 'Start seven game sessions.', 'DAILY', 'PLAY_GAME', 10, 7, 'ACTIVE', now(), now()),
  ('mission_daily_diamond_grid_10_diamonds', 'daily-diamond-grid-10-diamonds', 'Find 10 diamonds in Diamond Grid', 'Find ten diamonds across Diamond Grid runs.', 'DAILY', 'DIAMOND_GRID_DIAMONDS_FOUND', 8, 10, 'ACTIVE', now(), now()),
  ('mission_daily_diamond_grid_secure_once', 'daily-diamond-grid-secure-once', 'Secure Reward once in Diamond Grid', 'Use End Run to secure a Diamond Grid reward once.', 'DAILY', 'DIAMOND_GRID_SECURE_REWARD', 5, 1, 'ACTIVE', now(), now()),
  ('mission_daily_rocket_climb_altitude_500', 'daily-rocket-climb-altitude-500', 'Reach 500 altitude in Rocket Climb', 'Reach 500 altitude in Rocket Climb.', 'DAILY', 'ROCKET_CLIMB_ALTITUDE_500', 5, 1, 'ACTIVE', now(), now()),
  ('mission_daily_reaction_rush_3_plays', 'daily-reaction-rush-3-plays', 'Play Reaction Rush 3 times', 'Start Reaction Rush three times.', 'DAILY', 'REACTION_RUSH_PLAY', 5, 3, 'ACTIVE', now(), now()),
  ('mission_daily_reaction_rush_accuracy_80', 'daily-reaction-rush-accuracy-80', 'Score 80%+ accuracy in Reaction Rush', 'Finish Reaction Rush with at least 80% accuracy.', 'DAILY', 'REACTION_RUSH_ACCURACY_80', 5, 1, 'ACTIVE', now(), now()),
  ('mission_daily_answer_10_quiz_questions', 'daily-answer-10-quiz-questions', 'Answer 10 quiz questions', 'Answer ten quiz questions across Quiz Battle runs.', 'DAILY', 'QUIZ_QUESTIONS_ANSWERED', 5, 10, 'ACTIVE', now(), now()),
  ('mission_daily_play_one_puzzle_game', 'daily-play-one-puzzle-game', 'Play one puzzle game', 'Play one puzzle game today.', 'DAILY', 'PUZZLE_GAME_PLAY', 3, 1, 'ACTIVE', now(), now()),
  ('mission_weekly_play_30_games', 'weekly-play-30-games', 'Play 30 games', 'Start thirty game sessions this week.', 'WEEKLY', 'PLAY_GAME', 50, 30, 'ACTIVE', now(), now()),
  ('mission_weekly_complete_20_daily_missions', 'weekly-complete-20-daily-missions', 'Complete 20 daily missions', 'Complete twenty daily missions this week.', 'WEEKLY', 'COMPLETE_DAILY_MISSION', 100, 20, 'ACTIVE', now(), now()),
  ('mission_weekly_reach_level_5', 'weekly-reach-level-5', 'Reach Level 5', 'Reach Level 5 through XP progression.', 'WEEKLY', 'REACH_LEVEL', 75, 5, 'ACTIVE', now(), now()),
  ('mission_weekly_rocket_climb_high_altitude_10', 'weekly-rocket-climb-high-altitude-10', 'Reach high altitude in Rocket Climb 10 times', 'Reach 500 altitude in Rocket Climb ten times this week.', 'WEEKLY', 'ROCKET_CLIMB_ALTITUDE_500', 50, 10, 'ACTIVE', now(), now()),
  ('mission_weekly_secure_diamond_grid_10', 'weekly-secure-diamond-grid-10', 'Secure Diamond Grid reward 10 times', 'Secure Diamond Grid rewards ten times this week.', 'WEEKLY', 'DIAMOND_GRID_SECURE_REWARD', 50, 10, 'ACTIVE', now(), now()),
  ('mission_weekly_invite_3_active_friends', 'weekly-invite-3-active-friends', 'Invite 3 verified active friends', 'Invite three friends who verify and play three games.', 'WEEKLY', 'ACTIVE_REFERRAL', 15, 3, 'ACTIVE', now(), now())
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "description" = EXCLUDED."description",
  "type" = EXCLUDED."type",
  "triggerType" = EXCLUDED."triggerType",
  "rewardPoints" = EXCLUDED."rewardPoints",
  "targetValue" = EXCLUDED."targetValue",
  "status" = EXCLUDED."status",
  "updatedAt" = now();

UPDATE "Mission"
SET "status" = 'ARCHIVED', "updatedAt" = now()
WHERE "slug" IN (
  'daily-login-today',
  'daily-complete-2-games',
  'daily-rocket-climb-500',
  'daily-diamond-grid-3-solves',
  'weekly-enter-daily-campaign-3-times'
);
