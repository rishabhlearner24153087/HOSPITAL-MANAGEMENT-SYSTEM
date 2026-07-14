const pool = require('../config/db');

const getPatientDashboard = async (req, res) => {
    try {
        const userId = req.user.id;
        
        const [patientRows] = await pool.query('SELECT patient_id as id, name, age, gender, contact_no FROM patients WHERE patient_id = ?', [userId]);
        const patient = patientRows[0];
        if (!patient) return res.status(404).json({ message: 'Patient not found' });

        const [appointments] = await pool.query(`
            SELECT a.appointment_id as id, a.appointment_date, a.disease_type, a.status, a.booked_at, d.name as doctor_name, s.specialization_name as specialization 
            FROM appointments a 
            JOIN doctors d ON a.doctor_id = d.doctor_id 
            LEFT JOIN specializations s ON d.spec_id = s.spec_id
            WHERE a.patient_id = ?
            ORDER BY a.appointment_date DESC
        `, [userId]);

        const [billing] = await pool.query(`
            SELECT b.bill_id, b.amount, a.appointment_date, d.name as doctor_name
            FROM billing b
            JOIN appointments a ON b.appointment_id = a.appointment_id
            JOIN doctors d ON a.doctor_id = d.doctor_id
            WHERE a.patient_id = ?
        `, [userId]);

        const [prescriptions] = await pool.query(`
            SELECT p.prescription_id, p.medicines, p.dosage, p.duration, d.name as doctor_name 
            FROM prescriptions p 
            JOIN doctors d ON p.doctor_id = d.doctor_id 
            WHERE p.patient_id = ?
        `, [userId]);

        res.json({
            patient,
            appointments,
            billing,
            prescriptions
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const getDoctorDashboard = async (req, res) => {
    try {
        const userId = req.user.id;
        
        const [doctorRows] = await pool.query(`
            SELECT d.doctor_id as id, d.name, s.specialization_name as specialization
            FROM doctors d 
            LEFT JOIN specializations s ON d.spec_id = s.spec_id
            WHERE d.doctor_id = ?
        `, [userId]);
        const doctor = doctorRows[0];
        if (!doctor) return res.status(404).json({ message: 'Doctor not found' });

        const [appointments] = await pool.query(`
            SELECT a.appointment_id as id, a.appointment_date, a.disease_type, a.status, p.name as patient_name, p.age 
            FROM appointments a 
            JOIN patients p ON a.patient_id = p.patient_id 
            WHERE a.doctor_id = ?
            ORDER BY a.appointment_date DESC
        `, [userId]);

        const [earningsRows] = await pool.query(`
            SELECT SUM(b.amount) as total_earnings
            FROM billing b
            JOIN appointments a ON b.appointment_id = a.appointment_id
            WHERE a.doctor_id = ?
        `, [userId]);

        res.json({
            doctor: { ...doctor, earnings: earningsRows[0].total_earnings || 0 },
            appointments
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const getNurseDashboard = async (req, res) => {
    try {
        const userId = req.user.id;
        
        const [nurseRows] = await pool.query('SELECT nurse_id as id, name, department, license_id FROM nurses WHERE nurse_id = ?', [userId]);
        const nurse = nurseRows[0];
        if (!nurse) return res.status(404).json({ message: 'Nurse not found' });

        // Retrieve active appointments scheduled for the doctors in this nurse's general area/hospital today
        const [activePatients] = await pool.query(`
            SELECT a.appointment_id as id, p.name as patient_name, a.disease_type, a.status, d.name as doctor_name
            FROM appointments a
            JOIN patients p ON a.patient_id = p.patient_id
            JOIN doctors d ON a.doctor_id = d.doctor_id
            WHERE a.status = 'Scheduled'
            ORDER BY a.appointment_date DESC LIMIT 10
        `);

        res.json({
            nurse,
            activePatients
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

const getAdminDashboard = async (req, res) => {
    try {
        const [patients] = await pool.query('SELECT COUNT(*) as count FROM patients');
        const [doctors] = await pool.query('SELECT COUNT(*) as count FROM doctors');
        const [nurses] = await pool.query('SELECT COUNT(*) as count FROM nurses');
        
        const [totalPayments] = await pool.query("SELECT SUM(amount) as total FROM billing");
        
        const [recentAppointments] = await pool.query(`
            SELECT a.appointment_id as id, a.appointment_date, p.name as patient_name, d.name as doctor_name, a.status 
            FROM appointments a 
            JOIN patients p ON a.patient_id = p.patient_id
            JOIN doctors d ON a.doctor_id = d.doctor_id
            ORDER BY a.appointment_date DESC LIMIT 10
        `);

        res.json({
            users: [
                { role: 'patients', count: patients[0].count },
                { role: 'doctors', count: doctors[0].count },
                { role: 'nurses', count: nurses[0].count }
            ],
            totalEarnings: totalPayments[0].total || 0,
            recentAppointments
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server error' });
    }
};

module.exports = { getPatientDashboard, getDoctorDashboard, getNurseDashboard, getAdminDashboard };
