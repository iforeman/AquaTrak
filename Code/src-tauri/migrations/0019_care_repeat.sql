-- 0019: care repeat rules. repeat_kind NULL or 'days' keeps the old every-interval_days rule.
-- weekdays: '0123456' digits (0 = Sunday); month_day 1-31; year_date 'MM-DD'.
ALTER TABLE care_tasks ADD COLUMN repeat_kind TEXT;
ALTER TABLE care_tasks ADD COLUMN weekdays TEXT;
ALTER TABLE care_tasks ADD COLUMN month_day INTEGER;
ALTER TABLE care_tasks ADD COLUMN year_date TEXT;
ALTER TABLE care_tasks ADD COLUMN end_date TEXT;
ALTER TABLE care_tasks ADD COLUMN log_kind TEXT;
