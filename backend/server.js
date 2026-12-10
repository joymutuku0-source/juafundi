require('dotenv').config();
const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());

const JWT_SECRET = process.env.JWT_SECRET || 'juafundi_secret_2026';

const db = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'juafundi_db'
});

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ error: 'Please log in first.' });

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ error: 'Session expired. Log in again.' });
        req.user = user;
        next();
    });
};

app.get('/', (req, res) => {
    res.send('JuaFundi API is running!');
});

// 1. REGISTER (Supports Service Rate for Fundis)
app.post('/api/auth/register', async (req, res) => {
    try {
        const { full_name, email, phone, password, role, estate, category, bio, inspection_fee, service_rate } = req.body;
        const hashedPassword = await bcrypt.hash(password, 10);

        const [result] = await db.query(
            'INSERT INTO users (full_name, email, phone, password_hash, role, estate) VALUES (?, ?, ?, ?, ?, ?)',
            [full_name, email, phone, hashedPassword, role || 'CLIENT', estate]
        );

        if (role === 'FUNDI') {
            await db.query(
                'INSERT INTO fundi_profiles (user_id, category, bio, inspection_fee, service_rate) VALUES (?, ?, ?, ?, ?)',
                [
                    result.insertId,
                    category || 'Plumbing',
                    bio || 'Skilled local fundi',
                    inspection_fee || 500,
                    service_rate || 'KES 1,500 / job'
                ]
            );
        }
        res.status(201).json({ message: 'Registration successful! You can now log in.' });
    } catch (err) {
        res.status(400).json({ error: err.code === 'ER_DUP_ENTRY' ? 'Email already registered.' : err.message });
    }
});

// 2. LOGIN
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const [rows] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        if (rows.length === 0) return res.status(400).json({ error: 'Account not found.' });

        const user = rows[0];
        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) return res.status(400).json({ error: 'Incorrect password.' });

        const token = jwt.sign({ id: user.id, role: user.role, name: user.full_name }, JWT_SECRET, { expiresIn: '24h' });
        res.json({
            token,
            user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role, estate: user.estate }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 3. GET FUNDIS (Includes service_rate)
app.get('/api/fundis', async (req, res) => {
    try {
        const { estate, category } = req.query;
        let sql = `
            SELECT f.id, f.user_id, u.full_name, u.phone, u.estate, f.category, f.bio, f.inspection_fee, f.service_rate, f.is_verified, f.is_available
            FROM fundi_profiles f
            JOIN users u ON f.user_id = u.id
            WHERE 1=1
        `;
        const params = [];
        if (estate) { sql += ' AND u.estate = ?'; params.push(estate); }
        if (category) { sql += ' AND f.category = ?'; params.push(category); }

        const [fundis] = await db.query(sql, params);
        res.json(fundis);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 4. CREATE BOOKING
app.post('/api/bookings', authenticateToken, async (req, res) => {
    try {
        const { fundi_id, issue_description, amount } = req.body;
        const mpesaCode = 'SBL' + Math.random().toString(36).substring(2, 9).toUpperCase();

        await db.query(
            'INSERT INTO bookings (client_id, fundi_id, issue_description, amount, mpesa_code) VALUES (?, ?, ?, ?, ?)',
            [req.user.id, fundi_id, issue_description, amount, mpesaCode]
        );
        res.status(201).json({ message: 'M-Pesa payment received & booking confirmed!', mpesa_code: mpesaCode });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 5. GET BOOKINGS
app.get('/api/bookings', authenticateToken, async (req, res) => {
    try {
        let sql = `
            SELECT b.*, c.full_name AS client_name, c.phone AS client_phone, c.estate AS client_estate,
                   fu.full_name AS fundi_name, fp.category
            FROM bookings b
            JOIN users c ON b.client_id = c.id
            JOIN fundi_profiles fp ON b.fundi_id = fp.id
            JOIN users fu ON fp.user_id = fu.id
        `;
        const params = [];
        if (req.user.role === 'CLIENT') {
            sql += ' WHERE b.client_id = ?';
            params.push(req.user.id);
        } else if (req.user.role === 'FUNDI') {
            sql += ' WHERE fp.user_id = ?';
            params.push(req.user.id);
        }
        sql += ' ORDER BY b.created_at DESC';

        const [bookings] = await db.query(sql, params);
        res.json(bookings);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 6. ADMIN: VERIFY FUNDI
app.patch('/api/admin/verify/:id', authenticateToken, async (req, res) => {
    if (req.user.role !== 'ADMIN') return res.status(403).json({ error: 'Admins only.' });
    try {
        await db.query('UPDATE fundi_profiles SET is_verified = TRUE WHERE id = ?', [req.params.id]);
        res.json({ message: 'Fundi verified!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 7. FUNDI: TOGGLE AVAILABILITY
app.patch('/api/fundis/availability', authenticateToken, async (req, res) => {
    if (req.user.role !== 'FUNDI') return res.status(403).json({ error: 'Fundis only.' });
    try {
        await db.query('UPDATE fundi_profiles SET is_available = NOT is_available WHERE user_id = ?', [req.user.id]);
        res.json({ message: 'Availability updated!' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 8. SMART FUNDI DIAGNOSTIC ENGINE
app.post('/api/ai/ask-fundi', (req, res) => {
    const { category, question } = req.body;
    if (!question) return res.status(400).json({ error: 'Please enter a question.' });

    const q = question.toLowerCase();
    let advice = '';

    if (category === 'Plumbing') {
        if (q.includes('drip') || q.includes('tap') || q.includes('leak')) {
            advice = `1. DIY Check: Yes, a dripping tap is usually a worn rubber washer. Shut off the main gate valve under the sink, unscrew the tap head, and replace the washer.\n2. Hardware Shopping List: Rubber tap washers (KES 50), PTFE thread seal tape (KES 80), adjustable spanner (KES 450).\n3. Next Step: If the pipe joint inside the wall is leaking, book a verified JuaFundi plumber immediately.`;
        } else if (q.includes('block') || q.includes('drain') || q.includes('clog')) {
            advice = `1. DIY Check: Pour a kettle of boiling water mixed with baking soda and vinegar down the drain, then use a rubber plunger.\n2. Hardware Shopping List: Heavy-duty rubber plunger (KES 350), drain cleaner granules (KES 250), PVC trap washer (KES 100).\n3. Next Step: If wastewater backs up into the floor trap, book a JuaFundi plumber to snake the main line.`;
        } else {
            advice = `1. DIY Check: Check that your rooftop tank valve is fully open and inspect visible PPR joints for moisture. Do NOT force rusted pipes.\n2. Hardware Shopping List: 1/2-inch PPR elbow/socket (KES 120), PTFE thread tape (KES 80), PVC solvent cement (KES 250).\n3. Next Step: Book a verified JuaFundi plumber for pressure testing and permanent sealing.`;
        }
    } else if (category === 'Electrical') {
        advice = `1. DIY Check: SAFETY FIRST — Never touch exposed live wires. Check your main consumer unit (trip switch) and confirm your KPLC token meter has units.\n2. Hardware Shopping List: 13A MK twin socket or switch (KES 350–500), insulation tape (KES 100), phase tester screwdriver (KES 150).\n3. Next Step: Electrical faults carry fire/shock risks—book a verified JuaFundi electrician right away.`;
    } else if (category === 'Painting') {
        advice = `1. DIY Check: Small scuff marks can be wiped with damp soapy water, and hairline cracks can be scraped clean before applying filler.\n2. Hardware Shopping List: 4L Crown/Duracoat Silk Vinyl paint (KES 2,200), sandpaper P120 (KES 60), masking tape (KES 150), 4-inch brush/roller (KES 400).\n3. Next Step: For damp walls, peeling ceilings, or full rooms, book a verified JuaFundi painter.`;
    } else if (category === 'Welding') {
        advice = `1. DIY Check: Lubricate stiff gate hinges or padlocks with penetrating oil (WD-40). Structural cracks or broken hinges require arc welding.\n2. Hardware Shopping List: Heavy-duty gate hinges (KES 600), anti-rust red oxide primer (KES 450), welding rods (KES 300).\n3. Next Step: Book a verified JuaFundi welder for on-site reinforcement.`;
    } else {
        advice = `1. DIY Check: Tighten loose cabinet screws with a Phillips screwdriver or apply wood glue to small splinters.\n2. Hardware Shopping List: Hydraulic cabinet hinges (KES 250/pair), wood glue (KES 200), 2-inch wood screws (KES 100).\n3. Next Step: For misaligned doors, locks, or custom wardrobes, book a verified JuaFundi carpenter.`;
    }

    res.json({ advice });
});

const PORT = 5000;
app.listen(PORT, () => console.log('JuaFundi Backend running on http://localhost:5000'));
