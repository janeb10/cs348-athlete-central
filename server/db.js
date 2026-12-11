import mysql from 'mysql2/promise';

// One shared connection pool for the whole app
export const pool = mysql.createPool({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'athlete_central',
  connectionLimit: 10,
  decimalNumbers: true, // return DECIMAL columns as JS numbers, not strings
  dateStrings: true,    // return DATE columns as 'YYYY-MM-DD' strings
});
