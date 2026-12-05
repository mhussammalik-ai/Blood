require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'development-only-change-this-secret';
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

app.use(cors());
app.use(express.json({ limit: '14mb' }));

function normalizePhone(phone) {
  const normalized = String(phone || '').replace(/\D/g, '');
  if (normalized.startsWith('0092')) return `0${normalized.slice(4)}`;
  if (normalized.startsWith('92')) return `0${normalized.slice(2)}`;
  return normalized;
}

function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: 'Login required.' });
  try {
    req.donor = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ message: 'Session expired. Please log in again.' });
  }
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'ONEBAG API' });
});

app.post('/api/infer/blood-bag', async (req, res) => {
  const image = String(req.body.image || '').trim();

  if (!/^data:image\/(png|jpeg|webp);base64,/.test(image)) {
    return res.status(400).json({ message: 'Upload a PNG, JPG, or WebP image.' });
  }

  try {
    const response = await fetch(
      `${process.env.INFERENCE_SERVICE_URL || 'http://localhost:8000'}/infer/blood-bag`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image }),
        signal: AbortSignal.timeout(60000),
      }
    );
    const result = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ message: result.detail || result.message || 'Roboflow inference failed.' });
    }
    res.json(result);
  } catch {
    res.status(502).json({
      message: 'Could not reach the Python inference service. Start it on port 8000.',
    });
  }
});

app.post('/api/donors/register', (req, res) => {
  const name = String(req.body.name || '').trim();
  const phone = normalizePhone(req.body.phone);
  const bloodGroup = req.body.bloodGroup;
  const area = String(req.body.area || '').trim();
  const password = String(req.body.password || '');
  const consent = req.body.consent === true;

  if (name.length < 2) return res.status(400).json({ message: 'Enter your full name.' });
  if (!/^03\d{9}$/.test(phone)) return res.status(400).json({ message: 'Enter a valid Pakistan mobile number.' });
  if (!BLOOD_GROUPS.includes(bloodGroup)) return res.status(400).json({ message: 'Select a valid blood group.' });
  if (!area) return res.status(400).json({ message: 'Select or enter your Karachi area.' });
  if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });
  if (!consent) return res.status(400).json({ message: 'Consent is required before listing your donor profile.' });

  db.get('SELECT id FROM donors WHERE phone = ?', [phone], (findError, existing) => {
    if (findError) return res.status(500).json({ message: 'Database error.' });
    if (existing) return res.status(409).json({ message: 'A donor account already exists with this phone number.' });

    const passwordHash = bcrypt.hashSync(password, 10);
    const now = new Date().toISOString();
    db.run(
      `INSERT INTO donors (name, phone, password_hash, blood_group, area, is_available, is_listed, updated_at)
       VALUES (?, ?, ?, ?, ?, 1, 1, ?)`,
      [name, phone, passwordHash, bloodGroup, area, now],
      function (insertError) {
        if (insertError) return res.status(500).json({ message: 'Could not create account.' });
        const donor = {
          id: this.lastID,
          name,
          phone,
          bloodGroup,
          area,
          isAvailable: true,
          isListed: true,
          updatedAt: now,
        };
        const token = jwt.sign({ id: donor.id, name, phone }, JWT_SECRET, { expiresIn: '7d' });
        res.status(201).json({ token, donor });
      }
    );
  });
});

app.post('/api/donors/login', (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const password = String(req.body.password || '');

  db.get('SELECT * FROM donors WHERE phone = ?', [phone], (error, row) => {
    if (error) return res.status(500).json({ message: 'Database error.' });
    if (!row || !bcrypt.compareSync(password, row.password_hash)) {
      return res.status(401).json({ message: 'Invalid phone number or password.' });
    }
    const donor = {
      id: row.id,
      name: row.name,
      phone: row.phone,
      bloodGroup: row.blood_group,
      area: row.area,
      isAvailable: Boolean(row.is_available),
      isListed: Boolean(row.is_listed),
      updatedAt: row.updated_at,
    };
    const token = jwt.sign({ id: row.id, name: row.name, phone: row.phone }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, donor });
  });
});

app.get('/api/donors/me', auth, (req, res) => {
  db.get('SELECT * FROM donors WHERE id = ?', [req.donor.id], (error, row) => {
    if (error) return res.status(500).json({ message: 'Database error.' });
    if (!row) return res.status(404).json({ message: 'Donor not found.' });
    res.json({
      id: row.id,
      name: row.name,
      phone: row.phone,
      bloodGroup: row.blood_group,
      area: row.area,
      isAvailable: Boolean(row.is_available),
      isListed: Boolean(row.is_listed),
      updatedAt: row.updated_at,
    });
  });
});

app.patch('/api/donors/me/availability', auth, (req, res) => {
  if (typeof req.body.isAvailable !== 'boolean') {
    return res.status(400).json({ message: 'isAvailable must be true or false.' });
  }
  const now = new Date().toISOString();
  db.run(
    'UPDATE donors SET is_available = ?, updated_at = ? WHERE id = ?',
    [req.body.isAvailable ? 1 : 0, now, req.donor.id],
    function (error) {
      if (error) return res.status(500).json({ message: 'Could not update availability.' });
      if (this.changes === 0) return res.status(404).json({ message: 'Donor not found.' });
      res.json({ isAvailable: req.body.isAvailable, updatedAt: now });
    }
  );
});

app.patch('/api/donors/me/profile', auth, (req, res) => {
  const area = String(req.body.area || '').trim();
  const isListed = req.body.isListed;
  if (!area) return res.status(400).json({ message: 'Enter your Karachi area.' });
  if (typeof isListed !== 'boolean') {
    return res.status(400).json({ message: 'isListed must be true or false.' });
  }

  const now = new Date().toISOString();
  db.run(
    'UPDATE donors SET area = ?, is_listed = ?, updated_at = ? WHERE id = ?',
    [area, isListed ? 1 : 0, now, req.donor.id],
    function (error) {
      if (error) return res.status(500).json({ message: 'Could not save your profile.' });
      if (this.changes === 0) return res.status(404).json({ message: 'Donor not found.' });
      res.json({ area, isListed, updatedAt: now });
    }
  );
});

app.get('/api/donors', (req, res) => {
  const bloodGroup = req.query.bloodGroup;
  const area = String(req.query.area || '').trim();
  const availableOnly = req.query.available !== 'false';
  if (!BLOOD_GROUPS.includes(bloodGroup)) {
    return res.status(400).json({ message: 'Select a valid blood group.' });
  }

  db.all(
    `SELECT id, name, phone, blood_group, area, is_available, updated_at
     FROM donors
     WHERE blood_group = ? AND is_listed = 1 AND (? = 0 OR is_available = 1)
     ORDER BY updated_at DESC`,
    [bloodGroup, availableOnly ? 1 : 0],
    (error, rows) => {
      if (error) return res.status(500).json({ message: 'Database error.' });
      const donors = rows.map((row) => ({
        id: row.id,
        name: row.name,
        phone: row.phone,
        bloodGroup: row.blood_group,
        area: row.area,
        isAvailable: Boolean(row.is_available),
        isListed: Boolean(row.is_listed),
        updatedAt: row.updated_at,
      }));
      const normalizedArea = area.toLowerCase();
      const sorted = [...donors].sort((a, b) => {
        const aLocal = normalizedArea && a.area.toLowerCase() === normalizedArea;
        const bLocal = normalizedArea && b.area.toLowerCase() === normalizedArea;
        if (aLocal !== bLocal) return aLocal ? -1 : 1;
        if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1;
        return new Date(b.updatedAt) - new Date(a.updatedAt);
      });
      res.json({ count: sorted.length, donors: sorted });
    }
  );
});

app.post('/api/donors/:id/report', (req, res) => {
  const donorId = Number(req.params.id);
  const reason = String(req.body.reason || '').trim().slice(0, 200);
  if (!Number.isInteger(donorId) || donorId < 1) {
    return res.status(400).json({ message: 'Invalid donor profile.' });
  }
  if (reason.length < 3) {
    return res.status(400).json({ message: 'Please describe the issue in at least 3 characters.' });
  }
  db.run(
    'INSERT INTO reports (donor_id, reason, created_at) VALUES (?, ?, ?)',
    [donorId, reason, new Date().toISOString()],
    function (error) {
      if (error) return res.status(500).json({ message: 'Could not submit report.' });
      res.status(201).json({ message: 'Report submitted. Thank you.', reportId: this.lastID });
    }
  );
});

app.post('/api/requests', (req, res) => {
  const contactName = String(req.body.contactName || '').trim();
  const contactPhone = normalizePhone(req.body.contactPhone);
  const bloodGroup = req.body.bloodGroup;
  const hospitalName = String(req.body.hospitalName || '').trim();
  const area = String(req.body.area || '').trim();
  const unitsRequired = Number(req.body.unitsRequired);
  const urgency = String(req.body.urgency || '').trim();
  const additionalInfo = String(req.body.additionalInfo || '').trim();

  if (!/^03\d{9}$/.test(contactPhone)) {
    return res.status(400).json({
      message: 'Enter a Pakistan mobile in 03XXXXXXXXX or +92 3XX XXXXXXX format.',
    });
  }
  if (contactName.length < 2) return res.status(400).json({ message: 'Enter the contact person’s name.' });
  if (!BLOOD_GROUPS.includes(bloodGroup)) return res.status(400).json({ message: 'Select a valid blood group.' });
  if (!hospitalName || !area) return res.status(400).json({ message: 'Hospital name and area are required.' });
  if (!Number.isInteger(unitsRequired) || unitsRequired < 1 || unitsRequired > 20) {
    return res.status(400).json({ message: 'Units required must be between 1 and 20.' });
  }
  if (!['Critical', 'Urgent', 'Normal'].includes(urgency)) {
    return res.status(400).json({ message: 'Select an urgency level.' });
  }

  const now = new Date().toISOString();
  db.run(
    `INSERT INTO blood_requests
     (contact_name, contact_phone, blood_group, hospital_name, area, units_required, urgency, additional_info, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [contactName, contactPhone, bloodGroup, hospitalName, area, unitsRequired, urgency, additionalInfo, now],
    function (error) {
      if (error) return res.status(500).json({ message: 'Could not create request.' });
      res.status(201).json({
        id: this.lastID,
        confirmationCode: `OB-${String(this.lastID).padStart(5, '0')}`,
        createdAt: now,
      });
    }
  );
});

app.listen(PORT, () => {
  console.log(`ONEBAG API listening on http://localhost:${PORT}`);
});
