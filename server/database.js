const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const dbPath = process.env.DATABASE_PATH || path.join(__dirname, 'onebag.sqlite');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS donors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    phone TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    area TEXT NOT NULL,
    is_available INTEGER NOT NULL DEFAULT 1,
    is_listed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS blood_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    contact_name TEXT,
    contact_phone TEXT NOT NULL,
    blood_group TEXT NOT NULL,
    hospital_name TEXT NOT NULL,
    area TEXT NOT NULL,
    units_required INTEGER NOT NULL,
    urgency TEXT NOT NULL,
    additional_info TEXT,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TEXT NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    donor_id INTEGER NOT NULL,
    reason TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY(donor_id) REFERENCES donors(id)
  )`);

  db.all('PRAGMA table_info(donors)', (schemaError, columns) => {
    if (schemaError) {
      console.error('Could not inspect donor database schema:', schemaError.message);
      return;
    }

    const ensureSeedData = () => {
      db.get('SELECT COUNT(*) AS count FROM donors', (error, row) => {
        if (error) {
          console.error('Could not check donor seed data:', error.message);
          return;
        }
        if (process.env.NODE_ENV === 'production') return;
        if (row.count > 0) {
          db.run(
            `UPDATE donors SET is_listed = 1
             WHERE phone IN ('03001234567', '03111234567', '03211234567', '03331234567', '03451234567')`
          );
          return;
        }
        const bcrypt = require('bcryptjs');
        const seed = [
          ['Ayesha Khan', '03001234567', 'A+', 'Gulshan-e-Iqbal', 1],
          ['Hamza Ali', '03111234567', 'O+', 'Gulshan-e-Iqbal', 1],
          ['Sara Ahmed', '03211234567', 'O+', 'Johar', 1],
          ['Bilal Hassan', '03331234567', 'O+', 'North Nazimabad', 0],
          ['Zainab Malik', '03451234567', 'B+', 'Clifton', 1],
        ];
        seed.forEach(([name, phone, bloodGroup, area, available]) => {
          const hash = bcrypt.hashSync('demo1234', 10);
          db.run(
            `INSERT INTO donors
             (name, phone, password_hash, blood_group, area, is_available, is_listed, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
            [name, phone, hash, bloodGroup, area, available, new Date().toISOString()]
          );
        });
      });
    };

    if (columns.some((column) => column.name === 'is_listed')) {
      ensureSeedData();
    } else {
      db.run(
        'ALTER TABLE donors ADD COLUMN is_listed INTEGER NOT NULL DEFAULT 0',
        (migrationError) => {
          if (migrationError) {
            console.error('Could not add donor listing-consent field:', migrationError.message);
            return;
          }
          ensureSeedData();
        }
      );
    }
  });
});

module.exports = db;
