const pool = require('../config/db');
const bcrypt = require('bcryptjs');

const bookAppointment = async (req, res) => {
    try {
        const patient_id = req.user.id;
        const { doctor_id, appointment_date, disease_type } = req.body;

        const [result] = await pool.query(
            'INSERT INTO appointments (patient_id, doctor_id, appointment_date, disease_type) VALUES (?, ?, ?, ?)',
            [patient_id, doctor_id, appointment_date, disease_type]
        );

        res.status(201).json({ message: 'Appointment booked successfully', appointment_id: result.insertId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error while booking appointment' });
    }
};

const updateAppointment = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, disease_type } = req.body;

        await pool.query(
            'UPDATE appointments SET status = COALESCE(?, status), disease_type = COALESCE(?, disease_type) WHERE appointment_id = ?',
            [status, disease_type, id]
        );

        res.json({ message: 'Appointment updated successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error while updating appointment' });
    }
}

const addPrescription = async (req, res) => {
    try {
        const doctor_id = req.user.id;
        const { patient_id, medicines, dosage, duration } = req.body;

        const [result] = await pool.query(
            'INSERT INTO prescriptions (patient_id, doctor_id, medicines, dosage, duration) VALUES (?, ?, ?, ?, ?)',
            [patient_id, doctor_id, medicines, dosage, duration]
        );

        res.status(201).json({ message: 'Prescription added successfully', prescription_id: result.insertId });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error while adding prescription' });
    }
};

const addDoctor = async (req, res) => {
    try {
        const { name, email, password, salary, spec_id } = req.body;
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await pool.query(
            'INSERT INTO doctors (name, email, password, salary, spec_id) VALUES (?, ?, ?, ?, ?)',
            [name, email, hashedPassword, salary, spec_id]
        );
        res.status(201).json({ message: 'Doctor registered successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error while adding doctor' });
    }
};

const addNurse = async (req, res) => {
    try {
        const { name, email, password, license_id, department } = req.body;
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        await pool.query(
            'INSERT INTO nurses (name, email, password, license_id, department) VALUES (?, ?, ?, ?, ?)',
            [name, email, hashedPassword, license_id, department]
        );
        res.status(201).json({ message: 'Nurse registered successfully' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error while adding nurse' });
    }
};

const getDoctors = async (req, res) => {
    try {
        const [doctors] = await pool.query(`
            SELECT d.doctor_id as id, d.name, s.specialization_name as specialization 
            FROM doctors d
            LEFT JOIN specializations s ON d.spec_id = s.spec_id
        `);
        res.json(doctors);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error while fetching doctors' });
    }
};

const getPatients = async (req, res) => {
    try {
        const [patients] = await pool.query('SELECT patient_id as id, name FROM patients');
        res.json(patients);
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error while fetching patients' });
    }
};

const addPatient = async (req, res) => {
    try {
        const { name, age, contact_no, gender, email, password } = req.body;
        let hashedPassword = null;
        if (password) {
            const salt = await bcrypt.genSalt(10);
            hashedPassword = await bcrypt.hash(password, salt);
        }

        const [result] = await pool.query(
            'INSERT INTO patients (name, age, contact_no, gender, email, password) VALUES (?, ?, ?, ?, ?, ?)',
            [name, age || null, contact_no, gender || null, email || null, hashedPassword]
        );
        res.status(201).json({ message: 'Patient added successfully', patient_id: result.insertId });
    } catch (err) {
        console.error(err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'Duplicate entry — email or contact already exists.' });
        }
        res.status(500).json({ message: 'Server error while adding patient' });
    }
};

const updatePatient = async (req, res) => {
    try {
        const { id } = req.params;
        let { name, age, contact_no, gender, bill_amount } = req.body;

        // Convert empty strings to null so COALESCE keeps the existing value
        name = name || null;
        age = age || null;
        contact_no = contact_no || null;
        gender = gender || null;
        bill_amount = (bill_amount !== '' && bill_amount !== undefined) ? bill_amount : null;

        await pool.query(
            `UPDATE patients SET 
                name = COALESCE(?, name), 
                age = COALESCE(?, age), 
                contact_no = COALESCE(?, contact_no), 
                gender = COALESCE(?, gender),
                bill_amount = COALESCE(?, bill_amount)
            WHERE patient_id = ?`,
            [name, age, contact_no, gender, bill_amount, id]
        );
        res.json({ message: 'Patient updated successfully' });
    } catch (err) {
        console.error(err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'Duplicate entry — contact number already exists.' });
        }
        if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
            return res.status(400).json({ message: 'Invalid gender value. Must be M, F, or Other.' });
        }
        res.status(500).json({ message: 'Server error while updating patient' });
    }
};

const updateDoctor = async (req, res) => {
    try {
        const { id } = req.params;
        let { name, salary, spec_id, email, password } = req.body;

        name = name || null;
        salary = salary || null;
        spec_id = spec_id || null;
        email = email || null;

        // If password provided, hash it; otherwise keep existing
        if (password) {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            await pool.query(
                `UPDATE doctors SET 
                    name = COALESCE(?, name), salary = COALESCE(?, salary), 
                    spec_id = COALESCE(?, spec_id), email = COALESCE(?, email), 
                    password = ? WHERE doctor_id = ?`,
                [name, salary, spec_id, email, hashedPassword, id]
            );
        } else {
            await pool.query(
                `UPDATE doctors SET 
                    name = COALESCE(?, name), salary = COALESCE(?, salary), 
                    spec_id = COALESCE(?, spec_id), email = COALESCE(?, email) 
                WHERE doctor_id = ?`,
                [name, salary, spec_id, email, id]
            );
        }
        res.json({ message: 'Doctor updated successfully' });
    } catch (err) {
        console.error(err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'Duplicate entry — email already exists.' });
        }
        res.status(500).json({ message: 'Server error while updating doctor' });
    }
};

const updateNurse = async (req, res) => {
    try {
        const { id } = req.params;
        let { name, license_id, department, email, password } = req.body;

        name = name || null;
        license_id = license_id || null;
        department = department || null;
        email = email || null;

        if (password) {
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(password, salt);
            await pool.query(
                `UPDATE nurses SET 
                    name = COALESCE(?, name), license_id = COALESCE(?, license_id), 
                    department = COALESCE(?, department), email = COALESCE(?, email), 
                    password = ? WHERE nurse_id = ?`,
                [name, license_id, department, email, hashedPassword, id]
            );
        } else {
            await pool.query(
                `UPDATE nurses SET 
                    name = COALESCE(?, name), license_id = COALESCE(?, license_id), 
                    department = COALESCE(?, department), email = COALESCE(?, email) 
                WHERE nurse_id = ?`,
                [name, license_id, department, email, id]
            );
        }
        res.json({ message: 'Nurse updated successfully' });
    } catch (err) {
        console.error(err);
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ message: 'Duplicate entry — email or license ID already exists.' });
        }
        res.status(500).json({ message: 'Server error while updating nurse' });
    }
};

module.exports = { bookAppointment, updateAppointment, addPrescription, addDoctor, addNurse, getDoctors, getPatients, addPatient, updatePatient, updateDoctor, updateNurse };
