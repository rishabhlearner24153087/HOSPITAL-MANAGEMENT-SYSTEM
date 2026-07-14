const pool = require('../config/db');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const login = async (req, res) => {
    const { email, password } = req.body;

    try {
        // Handle Hardcoded Admin
        if (email === 'admin@hospital.com' && password === 'password123') {
            const token = jwt.sign({ id: 0, role: 'admin', name: 'Admin System' }, process.env.JWT_SECRET, { expiresIn: '1d' });
            return res.json({ token, user: { id: 0, role: 'admin', name: 'Admin System' } });
        }

        // Check Patients
        let [rows] = await pool.query('SELECT patient_id as id, name, email, password, "patient" as role FROM patients WHERE email = ?', [email]);
        
        // Check Doctors
        if (rows.length === 0) {
            [rows] = await pool.query('SELECT doctor_id as id, name, email, password, "doctor" as role FROM doctors WHERE email = ?', [email]);
        }

        // Check Nurses
        if (rows.length === 0) {
            [rows] = await pool.query('SELECT nurse_id as id, name, email, password, "nurse" as role FROM nurses WHERE email = ?', [email]);
        }

        const user = rows[0];

        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const payload = {
            id: user.id,
            role: user.role,
            name: user.name
        };

        const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1d' });

        res.json({ token, user: payload });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { login };
