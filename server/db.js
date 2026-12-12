import mysql from 'mysql2/promise';

// One shared connection pool for the whole app.
// Locally these fall back to root with no password; on the server they come from env vars.
export const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'athlete_central',
  connectionLimit: 10,
  decimalNumbers: true, // return DECIMAL columns as JS numbers, not strings
  dateStrings: true,    // return DATE columns as 'YYYY-MM-DD' strings
});
