-- Athlete Central
DROP DATABASE IF EXISTS athlete_central;
CREATE DATABASE athlete_central;
USE athlete_central;

CREATE TABLE squads (
  squad_id  INT AUTO_INCREMENT PRIMARY KEY,
  name      VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE athletes (
  athlete_id     INT AUTO_INCREMENT PRIMARY KEY,
  first_name     VARCHAR(50)  NOT NULL,
  last_name      VARCHAR(50)  NOT NULL,
  squad_id       INT          NOT NULL,
  side           ENUM('port','starboard','both') NOT NULL,
  weight_kg      DECIMAL(5,1) NOT NULL,
  health_status  ENUM('active','injured','unavailable') NOT NULL DEFAULT 'active',
  CONSTRAINT fk_athlete_squad FOREIGN KEY (squad_id)
    REFERENCES squads(squad_id) ON DELETE RESTRICT,
  CONSTRAINT chk_weight CHECK (weight_kg BETWEEN 40 AND 150)
);

CREATE TABLE events (
  event_id    INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(50) NOT NULL UNIQUE,
  distance_m  INT         NOT NULL,
  CONSTRAINT chk_distance CHECK (distance_m > 0)
);

CREATE TABLE performances (
  performance_id  INT AUTO_INCREMENT PRIMARY KEY,
  athlete_id      INT          NOT NULL,
  event_id        INT          NOT NULL,
  perf_date       DATE         NOT NULL,
  time_seconds    DECIMAL(8,1) NOT NULL,
  perf_type       ENUM('training','competition') NOT NULL,
  notes           VARCHAR(255),
  CONSTRAINT fk_perf_athlete FOREIGN KEY (athlete_id)
    REFERENCES athletes(athlete_id) ON DELETE CASCADE,
  CONSTRAINT fk_perf_event FOREIGN KEY (event_id)
    REFERENCES events(event_id) ON DELETE RESTRICT,
  CONSTRAINT chk_time CHECK (time_seconds > 0)
);

INSERT INTO squads (name) VALUES
  ('Varsity'),
  ('Second Varsity'),
  ('Novice');

INSERT INTO events (name, distance_m) VALUES
  ('500m Erg', 500),
  ('2k Erg',   2000),
  ('5k Erg',   5000),
  ('6k Erg',   6000);

INSERT INTO athletes (first_name, last_name, squad_id, side, weight_kg, health_status) VALUES
  ('Nick',     'Miller',    1, 'starboard', 88.0, 'active'),
  ('Winston',  'Schmidt',   1, 'port',      85.5, 'active'),
  ('Jessica',     'Day',       1, 'starboard', 70.0, 'active'),
  ('Winston',  'Bishop',    1, 'port',      79.0, 'active'),
  ('Cecelia',     'Parekh',    2, 'port',      66.0, 'active'),
  ('Aly',     'Nielson',    2, 'both',      82.0, 'injured'),
  ('Cam',      'Tucker',    2, 'starboard', 80.5, 'active'),
  ('Gloria',   'Pritchett', 3, 'port',      64.0, 'unavailable'),
  ('Claire',   'Dunphy',    3, 'starboard', 62.5, 'active'),
  ('Mitchell', 'Pritchett', 3, 'both',      71.0, 'active');

INSERT INTO performances (athlete_id, event_id, perf_date, time_seconds, perf_type) VALUES
  (1, 2, '2026-09-20',  382.4, 'training'),
  (1, 2, '2026-10-18',  377.9, 'competition'),
  (1, 4, '2026-10-31', 1215.0, 'training'),
  (1, 1, '2026-11-05',   88.6, 'training'),
  (2, 2, '2026-09-20',  390.7, 'training'),
  (2, 2, '2026-10-18',  386.2, 'competition'),
  (2, 4, '2026-10-31', 1240.3, 'training'),
  (3, 2, '2026-09-20',  438.6, 'training'),
  (3, 2, '2026-10-18',  431.2, 'competition'),
  (3, 4, '2026-10-31', 1398.5, 'training'),
  (3, 1, '2026-11-05',  102.4, 'training'),
  (4, 2, '2026-09-20',  441.0, 'training'),
  (4, 2, '2026-10-18',  434.8, 'competition'),
  (4, 3, '2026-11-01', 1165.2, 'training'),
  (5, 2, '2026-09-20',  401.5, 'training'),
  (5, 2, '2026-10-18',  396.9, 'competition'),
  (5, 3, '2026-11-01', 1048.7, 'training'),
  (6, 2, '2026-09-20',  452.3, 'training'),
  (6, 4, '2026-10-31', 1432.0, 'training'),
  (7, 2, '2026-09-20',  405.8, 'training'),
  (7, 1, '2026-11-05',   92.3, 'training'),
  (8, 2, '2026-09-27',  478.9, 'training'),
  (8, 2, '2026-10-25',  466.4, 'competition'),
  (9, 2, '2026-09-27',  485.2, 'training'),
  (9, 3, '2026-11-01', 1260.4, 'training'),
  (10, 2, '2026-09-27', 470.1, 'training'),
  (10, 2, '2026-10-25', 459.7, 'competition');

-- ---------- Indexes ----------

-- Report: filter by event + date range (also serves the fk_perf_event foreign key)
CREATE INDEX idx_perf_event_date ON performances (event_id, perf_date);

-- Results table: ORDER BY perf_date DESC; report: date-range filter with no event picked
CREATE INDEX idx_perf_date ON performances (perf_date);

-- Athlete dropdown: ORDER BY last_name, first_name
CREATE INDEX idx_athlete_name ON athletes (last_name, first_name);

-- Event dropdown: ORDER BY distance_m
CREATE INDEX idx_event_distance ON events (distance_m);
