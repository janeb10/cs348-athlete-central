# Athlete Central (CS348 Project)

A web app for a rowing coach to record erg test results and report on squad performance.
Built for CS348 at Purdue by Jane Billa. The general idea is inspired by my CS307 team project
(Athlete Central), but this schema and all of the code were written from scratch for CS348.

## Stack

- **Front end:** React + Vite (`src/`)
- **Back end:** Node.js + Express (`server/`)
- **Database:** MySQL, raw SQL through the `mysql2` library (no ORM) (`db/schema.sql`)

## Running locally

```bash
brew install mysql && brew services start mysql
mysql -u root < db/schema.sql        # create tables, indexes, sample data

npm install                          # front end
cd server && npm install && cd ..    # back end

cd server && npm run dev             # terminal 1: API on http://localhost:3001
npm run dev                          # terminal 2: app on http://localhost:5173
```

## Database design

| Table          | Primary key      | Foreign keys                                                      | Purpose                                       |
| -------------- | ---------------- | ----------------------------------------------------------------- | --------------------------------------------- |
| `squads`       | `squad_id`       | —                                                                 | Varsity, Second Varsity, Novice               |
| `athletes`     | `athlete_id`     | `squad_id` → squads (RESTRICT)                                    | Rowers, with side, weight (kg), health status |
| `events`       | `event_id`       | —                                                                 | Erg test pieces and their distance in meters  |
| `performances` | `performance_id` | `athlete_id` → athletes (CASCADE), `event_id` → events (RESTRICT) | One erg result each                           |

CHECK constraints keep times positive, distances positive, and weights between 40 and 150 kg.

## Features

- **Requirement 1:** insert, update, and delete erg results (`performances`).
- **Requirement 2:** a report filtered by squad, event, type, and date range, ranked by
  watts per kg, with a summary (count, best split, average split, average W/kg).
- Every dropdown (athletes, events, squads) is built from the database.

## SQL injection protection

1. **Prepared statements.** Every query uses `?` placeholders with `pool.execute()`, so
   MySQL receives the SQL and the values separately and never runs user input as SQL.
2. **Input validation.** `parsePerformance()` and `parseReportFilters()` in
   `server/index.js` reject bad input with a 400 before any query runs (IDs must be
   positive integers, dates must be YYYY-MM-DD, type must be training or competition).
3. The report's WHERE clause is built dynamically, but only from fixed SQL strings I wrote;
   user values only ever go into the parameter array.

## Indexes

MySQL already indexes every primary key, UNIQUE column, and foreign key. I added:

| Index                               | Query it supports                           | Where it's used                                                                                                                     |
| ----------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `performances(event_id, perf_date)` | `WHERE p.event_id = ? AND p.perf_date >= ?` | Report: event + date range filter. Also serves the `fk_perf_event` foreign key, so MySQL dropped its automatic index on `event_id`. |
| `performances(perf_date)`           | `ORDER BY p.perf_date DESC`                 | Results table; report filtered only by date                                                                                         |
| `athletes(last_name, first_name)`   | `ORDER BY a.last_name, a.first_name`        | Athlete dropdown                                                                                                                    |
| `events(distance_m)`                | `ORDER BY distance_m`                       | Event dropdown                                                                                                                      |

`EXPLAIN` confirms the report uses `idx_perf_event_date` with an index range scan.

## Transactions and isolation levels

The report runs two queries: the ranked rows, then the summary. Both run on one connection
in one read-only transaction:

```sql
SET TRANSACTION ISOLATION LEVEL REPEATABLE READ;
START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY;
-- rows query, then summary query
COMMIT;
```

- **REPEATABLE READ** with a consistent snapshot means both queries read the same version
  of the data, so the summary always matches the rows even if a coach saves an edit
  between them.
- **READ COMMITTED** would give each query its own snapshot, so the two could disagree.
- **SERIALIZABLE** would add locks that block coaches' edits while a report runs, with no
  benefit for a read-only report.
- Inserts, updates, and deletes are single statements, so with autocommit each one is its
  own atomic transaction, and InnoDB's row locks keep two coaches from corrupting the
  same row. A known limitation: if two coaches edit the same result at once, the last save
  wins. A version column checked in the UPDATE's WHERE clause would fix that.

## AI Usage

**Tools used:** Claude.ai

**What it assisted with:**

- Generating simple React components
- Verifying some of the forumals required for rowing calculations
- Debugging setup problems
- Helped debug my setup for the API routes for the dropdowns, insert/update/delete, and the input validation and error handling
  -Formatting the README

**How I verified and modified the output:**

- Built the project in small steps and tested each one before moving on: the schema with
  row counts, every API route with `curl`, then the UI by hand.
- Checked the report numbers against direct SQL queries, and confirmed the before/after
  behavior by editing a result and watching the ranking change.
- Confirmed the indexes with `information_schema.STATISTICS` and `EXPLAIN`.
- Tested SQL injection directly: an injected filter value is rejected, and an injected
  notes value is stored as plain text with the table left intact.
- Checked the transaction and index behavior against the MySQL Reference Manual and the
  mysql2 documentation (links below).
- Changed things to fit what I wanted: narrowed the scope to rowing only, replaced the
  sample athletes' names, and changed the code comment style.

**Documentation used to verify:**

- MySQL: [Transaction isolation levels](https://dev.mysql.com/doc/refman/8.4/en/innodb-transaction-isolation-levels.html),
  [CREATE INDEX](https://dev.mysql.com/doc/refman/8.4/en/create-index.html),
  [EXPLAIN](https://dev.mysql.com/doc/refman/8.4/en/explain.html)
- mysql2: [Prepared statements](https://sidorares.github.io/node-mysql2/docs/documentation/prepared-statements)
- MySQL: [Consistent nonlocking reads](https://dev.mysql.com/doc/refman/8.4/en/innodb-consistent-read.html)
