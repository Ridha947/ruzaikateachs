/**
 * Supabase & LocalStorage Database Adapter for RUZAIKA TEACH
 * 
 * Provides a unified Repository API. If Supabase credentials are saved in localStorage,
 * it attempts to communicate with Supabase, otherwise defaults to a robust LocalStorage setup.
 */

const DB_CONFIG_KEY = 'ruzaika_teach_db_config';
const LOCAL_STUDENTS_KEY = 'ruzaika_teach_students';
const LOCAL_PAYMENTS_KEY = 'ruzaika_teach_payments';
const LOCAL_ANNOUNCEMENTS_KEY = 'ruzaika_teach_announcements';

// Default Mock Data for LocalStorage
const DEFAULT_STUDENTS = [
    { id: 'st-001', name: 'Alif Naufal', email: 'alif@example.com', phone: '012-3456789', grade: 'Grade 10', joined_date: '2026-01-10', monthly_fee: 15000, arrears: 15000, status: 'Active', password: 'student123' },
    { id: 'st-002', name: 'Sarah Amanda', email: 'sarah@example.com', phone: '017-9876543', grade: 'OL', joined_date: '2026-02-15', monthly_fee: 18000, arrears: 0, status: 'Active', password: 'student123' },
    { id: 'st-003', name: 'Chong Wei Han', email: 'weihan@example.com', phone: '019-2233445', grade: 'Grade 10', joined_date: '2026-03-01', monthly_fee: 15000, arrears: 30000, status: 'Active', password: 'student123' },
    { id: 'st-004', name: 'Priya Dharshini', email: 'priya@example.com', phone: '011-5566778', grade: 'AL', joined_date: '2026-01-05', monthly_fee: 20000, arrears: 0, status: 'Active', password: 'student123' },
    { id: 'st-005', name: 'Muhamad Haris', email: 'haris@example.com', phone: '013-4455667', grade: 'Grade 1', joined_date: '2026-04-12', monthly_fee: 12000, arrears: 12000, status: 'Inactive', password: 'student123' }
];

const DEFAULT_PAYMENTS = [
    { id: 'pay-001', student_id: 'st-001', amount: 15000, month: 'January 2026', date: '2026-01-20', method: 'Online Transfer' },
    { id: 'pay-002', student_id: 'st-002', amount: 18000, month: 'February 2026', date: '2026-02-28', method: 'Cash' },
    { id: 'pay-003', student_id: 'st-004', amount: 20000, month: 'January 2026', date: '2026-01-15', method: 'Card' },
    { id: 'pay-004', student_id: 'st-002', amount: 18000, month: 'March 2026', date: '2026-03-25', method: 'Online Transfer' },
    { id: 'pay-005', student_id: 'st-004', amount: 20000, month: 'February 2026', date: '2026-02-18', method: 'Cash' }
];

const DEFAULT_ANNOUNCEMENTS = [
    { id: 'ann-001', title: 'Upcoming Revision Class', content: 'Special revision class for AL students scheduled this Saturday at 10 AM. Attendance is highly encouraged.', target_grade: 'AL', date: '2026-05-18' },
    { id: 'ann-002', title: 'Monthly Tuition Test', content: 'Our standard monthly assessment will start next week during regular class slots. Please revise chapters 4 & 5.', target_grade: 'All Grades', date: '2026-05-19' },
    { id: 'ann-003', title: 'Public Holiday Notice', content: 'Classes will be suspended on May 25th in observance of Wesak Day. Replacement classes will be arranged.', target_grade: 'All Grades', date: '2026-05-20' }
];

class DatabaseAdapter {
    constructor() {
        this.client = null;
        this.initSupabase();
    }

    // Initialize Supabase if keys are provided
    initSupabase() {
        const config = this.getDbConfig();
        if (config && config.url && config.key) {
            try {
                if (window.supabase) {
                    this.client = window.supabase.createClient(config.url, config.key);
                    console.log('Supabase connection successfully initialized.');
                } else {
                    console.warn('Supabase JS library not loaded. Falling back to local storage.');
                }
            } catch (e) {
                console.error('Error initializing Supabase client:', e);
            }
        } else {
            console.log('No Supabase credentials found. Running in Local Storage Mode.');
        }
    }

    // Database configuration helpers
    getDbConfig() {
        const config = localStorage.getItem(DB_CONFIG_KEY);
        return config ? JSON.parse(config) : null;
    }

    setDbConfig(url, key) {
        if (!url || !key) {
            localStorage.removeItem(DB_CONFIG_KEY);
            this.client = null;
            return;
        }
        localStorage.setItem(DB_CONFIG_KEY, JSON.stringify({ url, key }));
        this.initSupabase();
    }

    isSupabaseEnabled() {
        return this.client !== null;
    }

    // --- STUDENT CRUD OPERATIONS ---
    async getStudents() {
        if (this.isSupabaseEnabled()) {
            try {
                const { data, error } = await this.client
                    .from('students')
                    .select('*')
                    .order('name', { ascending: true });
                if (error) throw error;
                return data;
            } catch (e) {
                console.error('Supabase getStudents error, falling back:', e);
            }
        }
        
        // LocalStorage fallback
        let students = localStorage.getItem(LOCAL_STUDENTS_KEY);
        if (!students) {
            students = DEFAULT_STUDENTS;
            localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(students));
        } else {
            students = JSON.parse(students);
        }
        return students;
    }

    async addStudent(student) {
        if (this.isSupabaseEnabled()) {
            try {
                const { data, error } = await this.client
                    .from('students')
                    .insert([student])
                    .select();
                if (error) throw error;
                return data[0];
            } catch (e) {
                console.error('Supabase addStudent error, falling back:', e);
            }
        }

        // LocalStorage fallback
        const students = await this.getStudents();
        const newStudent = {
            id: 'st-' + Date.now().toString().slice(-4),
            ...student,
            arrears: parseFloat(student.arrears) || 0,
            monthly_fee: parseFloat(student.monthly_fee) || 0
        };
        students.push(newStudent);
        localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(students));
        return newStudent;
    }

    async updateStudent(id, updatedData) {
        if (this.isSupabaseEnabled()) {
            try {
                const { data, error } = await this.client
                    .from('students')
                    .update(updatedData)
                    .eq('id', id)
                    .select();
                if (error) throw error;
                return data[0];
            } catch (e) {
                console.error('Supabase updateStudent error, falling back:', e);
            }
        }

        // LocalStorage fallback
        const students = await this.getStudents();
        const index = students.findIndex(s => s.id === id);
        if (index !== -1) {
            students[index] = { 
                ...students[index], 
                ...updatedData,
                arrears: parseFloat(updatedData.arrears !== undefined ? updatedData.arrears : students[index].arrears) || 0,
                monthly_fee: parseFloat(updatedData.monthly_fee !== undefined ? updatedData.monthly_fee : students[index].monthly_fee) || 0
            };
            localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(students));
            return students[index];
        }
        throw new Error('Student not found');
    }

    async deleteStudent(id) {
        if (this.isSupabaseEnabled()) {
            try {
                const { error } = await this.client
                    .from('students')
                    .delete()
                    .eq('id', id);
                if (error) throw error;
                return true;
            } catch (e) {
                console.error('Supabase deleteStudent error, falling back:', e);
            }
        }

        // LocalStorage fallback
        let students = await this.getStudents();
        students = students.filter(s => s.id !== id);
        localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(students));
        
        // Also remove their payment history locally for cleanliness
        let payments = await this.getPayments();
        payments = payments.filter(p => p.student_id !== id);
        localStorage.setItem(LOCAL_PAYMENTS_KEY, JSON.stringify(payments));
        
        return true;
    }

    // --- FEE PAYMENTS OPERATIONS ---
    async getPayments() {
        if (this.isSupabaseEnabled()) {
            try {
                const { data, error } = await this.client
                    .from('payments')
                    .select('*')
                    .order('date', { ascending: false });
                if (error) throw error;
                return data;
            } catch (e) {
                console.error('Supabase getPayments error, falling back:', e);
            }
        }

        // LocalStorage fallback
        let payments = localStorage.getItem(LOCAL_PAYMENTS_KEY);
        if (!payments) {
            payments = DEFAULT_PAYMENTS;
            localStorage.setItem(LOCAL_PAYMENTS_KEY, JSON.stringify(payments));
        } else {
            payments = JSON.parse(payments);
        }
        return payments;
    }

    async addPayment(payment) {
        if (this.isSupabaseEnabled()) {
            try {
                // Record the payment
                const { data: paymentData, error: payError } = await this.client
                    .from('payments')
                    .insert([payment])
                    .select();
                if (payError) throw payError;

                // Adjust student arrears
                const { data: studentData } = await this.client
                    .from('students')
                    .select('arrears')
                    .eq('id', payment.student_id)
                    .single();

                if (studentData) {
                    const newArrears = Math.max(0, (parseFloat(studentData.arrears) || 0) - parseFloat(payment.amount));
                    await this.client
                        .from('students')
                        .update({ arrears: newArrears })
                        .eq('id', payment.student_id);
                }

                return paymentData[0];
            } catch (e) {
                console.error('Supabase addPayment error, falling back:', e);
            }
        }

        // LocalStorage fallback
        const payments = await this.getPayments();
        const newPayment = {
            id: 'pay-' + Date.now().toString().slice(-4),
            ...payment,
            amount: parseFloat(payment.amount) || 0
        };
        payments.push(newPayment);
        localStorage.setItem(LOCAL_PAYMENTS_KEY, JSON.stringify(payments));

        // Deduct from student arrears
        const students = await this.getStudents();
        const studentIndex = students.findIndex(s => s.id === payment.student_id);
        if (studentIndex !== -1) {
            students[studentIndex].arrears = Math.max(0, students[studentIndex].arrears - newPayment.amount);
            localStorage.setItem(LOCAL_STUDENTS_KEY, JSON.stringify(students));
        }

        return newPayment;
    }

    // --- ANNOUNCEMENT OPERATIONS ---
    async getAnnouncements() {
        if (this.isSupabaseEnabled()) {
            try {
                const { data, error } = await this.client
                    .from('announcements')
                    .select('*')
                    .order('date', { ascending: false });
                if (error) throw error;
                return data;
            } catch (e) {
                console.error('Supabase getAnnouncements error, falling back:', e);
            }
        }

        // LocalStorage fallback
        let announcements = localStorage.getItem(LOCAL_ANNOUNCEMENTS_KEY);
        if (!announcements) {
            announcements = DEFAULT_ANNOUNCEMENTS;
            localStorage.setItem(LOCAL_ANNOUNCEMENTS_KEY, JSON.stringify(announcements));
        } else {
            announcements = JSON.parse(announcements);
        }
        return announcements;
    }

    async addAnnouncement(announcement) {
        if (this.isSupabaseEnabled()) {
            try {
                const { data, error } = await this.client
                    .from('announcements')
                    .insert([announcement])
                    .select();
                if (error) throw error;
                return data[0];
            } catch (e) {
                console.error('Supabase addAnnouncement error, falling back:', e);
            }
        }

        // LocalStorage fallback
        const announcements = await this.getAnnouncements();
        const newAnnouncement = {
            id: 'ann-' + Date.now().toString().slice(-4),
            ...announcement,
            date: new Date().toISOString().split('T')[0]
        };
        announcements.unshift(newAnnouncement); // Newest first
        localStorage.setItem(LOCAL_ANNOUNCEMENTS_KEY, JSON.stringify(announcements));
        return newAnnouncement;
    }

    async deleteAnnouncement(id) {
        if (this.isSupabaseEnabled()) {
            try {
                const { error } = await this.client
                    .from('announcements')
                    .delete()
                    .eq('id', id);
                if (error) throw error;
                return true;
            } catch (e) {
                console.error('Supabase deleteAnnouncement error, falling back:', e);
            }
        }

        // LocalStorage fallback
        let announcements = await this.getAnnouncements();
        announcements = announcements.filter(a => a.id !== id);
        localStorage.setItem(LOCAL_ANNOUNCEMENTS_KEY, JSON.stringify(announcements));
        return true;
    }

    // --- ADMIN CREDENTIALS MANAGEMENT ---
    async getAdminCredentials() {
        if (this.isSupabaseEnabled()) {
            try {
                const { data, error } = await this.client
                    .from('admin_credentials')
                    .select('*')
                    .limit(1)
                    .maybeSingle();
                if (!error && data) {
                    return data;
                }
            } catch (e) {
                console.error('Supabase getAdminCredentials error, falling back:', e);
            }
        }

        let creds = localStorage.getItem('ruzaika_teach_admin_credentials');
        if (!creds) {
            creds = { username: 'admin', password: 'admin123' };
            localStorage.setItem('ruzaika_teach_admin_credentials', JSON.stringify(creds));
        } else {
            creds = JSON.parse(creds);
        }
        return creds;
    }

    async updateAdminCredentials(username, password) {
        if (this.isSupabaseEnabled()) {
            try {
                const { data } = await this.client
                    .from('admin_credentials')
                    .select('id')
                    .limit(1);
                
                if (data && data.length > 0) {
                    const { error } = await this.client
                        .from('admin_credentials')
                        .update({ username, password })
                        .eq('id', data[0].id);
                    if (error) throw error;
                } else {
                    const { error } = await this.client
                        .from('admin_credentials')
                        .insert([{ username, password }]);
                    if (error) throw error;
                }
            } catch (e) {
                console.error('Supabase updateAdminCredentials error, falling back:', e);
            }
        }

        const creds = { username, password };
        localStorage.setItem('ruzaika_teach_admin_credentials', JSON.stringify(creds));
        return creds;
    }
}

// Global DB instance
const db = new DatabaseAdapter();
window.db = db;
