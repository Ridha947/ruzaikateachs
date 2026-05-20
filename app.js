/**
 * RUZAIKA TEACH — Application State Engine and UI Logic
 */

// Application state variables
let currentTeacherTab = 'overview';
let currentStudent = null; // Stored user profile if logged in as student
let studentsData = [];
let paymentsData = [];
let announcementsData = [];

// Pagination state
let studentPage = 1;
const studentPageSize = 5;

// Load App on DOM Content Loaded
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

// Initialize database data and configs
async function initApp() {
    // Populate DB settings in form from localStorage
    const config = db.getDbConfig();
    if (config) {
        document.getElementById('settings-supabase-url').value = config.url || '';
        document.getElementById('settings-supabase-key').value = config.key || '';
        updateSupabaseStatus(true, 'Supabase credentials loaded. Connecting...');
    }

    // Set up secret triggers to access Teacher Admin panel (contextmenu/dblclick for Desktop, double tap/hold for Mobile)
    setupSecretAdminTriggers();

    // Populate Admin credentials settings form
    try {
        const creds = await db.getAdminCredentials();
        if (creds) {
            document.getElementById('settings-admin-username').value = creds.username || 'admin';
            document.getElementById('settings-admin-password').value = creds.password || 'admin123';
        }
    } catch (e) {
        console.error('Error loading admin credentials:', e);
    }

    // Default: Go inside student portal login by default
    toggleLoginForm('student');

    try {
        // Attempt load
        await refreshAllData();
        updateSupabaseStatus(db.isSupabaseEnabled(), db.isSupabaseEnabled() ? 'Cloud database online & synced.' : 'Offline (Local storage mode active)');
    } catch (err) {
        console.error('Initial data fetch failed:', err);
        showToast('Database error. Running offline mode.', 'error');
        updateSupabaseStatus(false, 'Database connection error. Running offline.');
    }
}

// Database helper functions to pull all tables
async function refreshAllData() {
    studentsData = await db.getStudents();
    paymentsData = await db.getPayments();
    announcementsData = await db.getAnnouncements();

    // Redraw dashboards if visible
    if (document.getElementById('teacher-workspace').style.display === 'flex' || 
        document.getElementById('teacher-workspace').style.display === 'block') {
        renderTeacherDashboard();
    }
    if (document.getElementById('student-workspace').style.display === 'flex' || 
        document.getElementById('student-workspace').style.display === 'block') {
        renderStudentDashboard();
    }
}

// Update Supabase Settings Status bar
function updateSupabaseStatus(connected, message) {
    const indicator = document.getElementById('supabase-status-indicator');
    const text = document.getElementById('supabase-status-text');
    if (!indicator || !text) return;

    if (db.isSupabaseEnabled()) {
        indicator.style.backgroundColor = 'var(--success)';
        text.innerText = message || 'Connected to Supabase Cloud';
    } else {
        indicator.style.backgroundColor = 'var(--text-muted)';
        text.innerText = message || 'Disconnected (Local storage mode)';
    }
}

// --- PORTAL ROUTING / AUTHENTICATION NAVIGATION ---

function showPortalSelector() {
    document.getElementById('portal-selector').style.display = 'grid';
    document.getElementById('teacher-login').style.display = 'none';
    document.getElementById('student-login').style.display = 'none';
}

function toggleLoginForm(portal) {
    document.getElementById('portal-selector').style.display = 'none';
    if (portal === 'teacher') {
        document.getElementById('teacher-login').style.display = 'block';
    } else {
        document.getElementById('student-login').style.display = 'block';
    }
}

// Teacher sign-in submit
async function handleTeacherLogin(e) {
    e.preventDefault();
    const user = document.getElementById('teacher-username').value.trim();
    const pass = document.getElementById('teacher-password').value.trim();

    const creds = await db.getAdminCredentials();

    if (user === creds.username && pass === creds.password) {
        showToast('Login successful. Welcome admin!', 'success');
        document.getElementById('auth-portal').style.display = 'none';
        document.getElementById('teacher-workspace').style.display = 'block';
        await refreshAllData();
        renderTeacherDashboard();
    } else {
        showToast('Invalid administrative credentials.', 'error');
    }
}

// Student portal sign-in submit
async function handleStudentLogin(e) {
    e.preventDefault();
    const inputName = document.getElementById('student-login-name').value.trim();
    const inputPassword = document.getElementById('student-login-password').value.trim();

    const students = await db.getStudents();
    const match = students.find(s => s.name.toLowerCase() === inputName.toLowerCase() && s.password === inputPassword);

    if (match) {
        currentStudent = match;
        showToast(`Portal access granted for ${match.name}`, 'success');
        document.getElementById('auth-portal').style.display = 'none';
        document.getElementById('student-workspace').style.display = 'block';
        await refreshAllData();
        renderStudentDashboard();
    } else {
        showToast('Student Name or password did not match records.', 'error');
    }
}

function handleLogout() {
    currentStudent = null;
    document.getElementById('teacher-workspace').style.display = 'none';
    document.getElementById('student-workspace').style.display = 'none';
    document.getElementById('auth-portal').style.display = 'flex';
    toggleLoginForm('student');
    showToast('Logged out successfully.', 'info');
}

// Setup secret admin routing gestures for desktop and mobile devices
function setupSecretAdminTriggers() {
    const triggerLogin = document.getElementById('secret-admin-trigger-login');
    const triggerWorkspace = document.getElementById('secret-admin-trigger-workspace');
    const triggers = [triggerLogin, triggerWorkspace];

    triggers.forEach(trigger => {
        if (!trigger) return;

        trigger.style.cursor = 'pointer';
        trigger.style.userSelect = 'none';

        // 1. Right Click (Desktop context menu)
        trigger.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            goToAdminPortal();
        });

        // 2. Double Click (Desktop dblclick)
        trigger.addEventListener('dblclick', (e) => {
            goToAdminPortal();
        });

        // 3. Mobile/Phone Gestures: Hold (Long Press) & Double Tap
        let lastTapTime = 0;
        let touchStartTimer = null;

        trigger.addEventListener('touchstart', (e) => {
            // Setup a hold duration timer (800ms)
            touchStartTimer = setTimeout(() => {
                goToAdminPortal();
            }, 800);
        }, { passive: true });

        trigger.addEventListener('touchend', (e) => {
            // Cancel hold action timer if released early
            if (touchStartTimer) {
                clearTimeout(touchStartTimer);
            }

            // Detect fast double-tap sequence (within 300ms)
            const now = new Date().getTime();
            const timeSinceLastTap = now - lastTapTime;
            if (timeSinceLastTap < 300 && timeSinceLastTap > 0) {
                goToAdminPortal();
            }
            lastTapTime = now;
        }, { passive: true });

        trigger.addEventListener('touchmove', (e) => {
            // Cancel hold if user scrolls/moves finger
            if (touchStartTimer) {
                clearTimeout(touchStartTimer);
            }
        }, { passive: true });
    });
}

function goToAdminPortal() {
    // Reset student context session
    currentStudent = null;
    
    // Hide Workspaces
    document.getElementById('student-workspace').style.display = 'none';
    document.getElementById('teacher-workspace').style.display = 'none';
    
    // Show Auth wrapper
    document.getElementById('auth-portal').style.display = 'flex';
    
    // Switch login panel display to Teacher/Admin mode
    toggleLoginForm('teacher');
    
    showToast('Redirected to Admin portal.', 'info');
}

// Tabs rendering navigator
function switchTab(portal, tab, linkElement) {
    // 1. Deactivate all active links in current sidebar
    const sidebar = linkElement.closest('.sidebar');
    const links = sidebar.querySelectorAll('.sidebar-link');
    links.forEach(l => l.classList.remove('active'));

    // Activate clicked link
    linkElement.classList.add('active');

    // 2. Hide all tab panes
    const mainContent = sidebar.nextElementSibling;
    const tabPanes = mainContent.querySelectorAll('.tab-pane');
    tabPanes.forEach(pane => pane.classList.remove('active'));

    // 3. Show specific tab pane
    const targetPane = document.getElementById(`tab-${tab}`);
    if (targetPane) {
        targetPane.classList.add('active');
    }

    // Refresh charts or sub-lists if needed
    if (tab === 'overview') {
        renderTeacherDashboard();
    } else if (tab === 'students') {
        renderStudentsList();
    } else if (tab === 'fees') {
        renderFeesLedger();
    } else if (tab === 'announcements') {
        renderAnnouncementsAdminList();
    }

    // Close mobile sidebar if open
    const sidebarMenu = document.querySelector('.sidebar');
    if (sidebarMenu) {
        sidebarMenu.classList.remove('open');
    }
}

function toggleMobileSidebar() {
    const sidebars = document.querySelectorAll('.sidebar');
    sidebars.forEach(sidebar => {
        if (sidebar.style.display !== 'none') {
            sidebar.classList.toggle('open');
        }
    });
}


// --- TEACHER OVERVIEW DASHBOARD ---

function renderTeacherDashboard() {
    // 1. Calculate and update stats
    const totalStudents = studentsData.length;
    document.getElementById('stat-total-students').innerText = totalStudents;

    // Monthly revenue: Sum of monthly fee values for ACTIVE students
    const monthlyRev = studentsData
        .filter(s => s.status === 'Active')
        .reduce((sum, s) => sum + parseFloat(s.monthly_fee || 0), 0);
    document.getElementById('stat-total-revenue').innerText = `LKR ${monthlyRev.toFixed(2)}`;

    // Total arrears
    const arrearsTotal = studentsData.reduce((sum, s) => sum + parseFloat(s.arrears || 0), 0);
    document.getElementById('stat-total-arrears').innerText = `LKR ${arrearsTotal.toFixed(2)}`;

    // Announcements count
    document.getElementById('stat-total-notices').innerText = announcementsData.length;

    // 2. Render SVG chart
    renderSVGChart();

    // 3. Render latest announcements
    const container = document.getElementById('dashboard-announcements');
    container.innerHTML = '';
    if (announcementsData.length === 0) {
        container.innerHTML = '<div style="color: var(--text-secondary); text-align: center; padding: 1.5rem;">No active tuition notices.</div>';
        return;
    }

    // Take top 3 announcements
    announcementsData.slice(0, 3).forEach(ann => {
        const div = document.createElement('div');
        div.className = 'announcement-card glass-panel';
        div.innerHTML = `
            <div class="announcement-header">
                <h4>${escapeHTML(ann.title)}</h4>
                <span class="notice-badge">${escapeHTML(ann.target_grade)}</span>
            </div>
            <div class="announcement-meta">
                <span>Date Published: ${escapeHTML(ann.date)}</span>
            </div>
            <div class="announcement-content" style="margin-top: 0.75rem;">
                ${escapeHTML(ann.content)}
            </div>
        `;
        container.appendChild(div);
    });
}

// Generate premium custom SVG Bar Chart
function renderSVGChart() {
    const container = document.getElementById('dashboard-chart-container');
    if (!container) return;

    // Take the 5 most recent payments
    const recentPayments = [...paymentsData].slice(0, 5).reverse();

    if (recentPayments.length === 0) {
        container.innerHTML = '<div style="color: var(--text-secondary); font-size: 0.9rem;">No payments registered yet to display chart data.</div>';
        return;
    }

    const maxVal = Math.max(...recentPayments.map(p => parseFloat(p.amount) || 50), 100);
    const height = 220;
    const width = 500;
    const padding = 40;
    
    let chartHTML = `<svg width="100%" height="100%" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg" style="overflow: visible;">`;
    
    // Add glowing gradient filters
    chartHTML += `
        <defs>
            <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--primary)" stop-opacity="1" />
                <stop offset="100%" stop-color="var(--secondary)" stop-opacity="0.8" />
            </linearGradient>
            <linearGradient id="glowFilter" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.4" />
                <stop offset="100%" stop-color="transparent" stop-opacity="0" />
            </linearGradient>
        </defs>
    `;

    // Horizontal grid lines
    const gridLines = 4;
    for (let i = 0; i <= gridLines; i++) {
        const y = padding + (i * (height - 2 * padding) / gridLines);
        const labelVal = maxVal - (i * maxVal / gridLines);
        chartHTML += `
            <line x1="${padding}" y1="${y}" x2="${width - padding}" y2="${y}" stroke="var(--glass-border)" stroke-width="1" stroke-dasharray="4" />
            <text x="${padding - 10}" y="${y + 4}" fill="var(--text-secondary)" font-size="10" text-anchor="end">LKR ${Math.round(labelVal)}</text>
        `;
    }

    // Draw the bars
    const barSpacing = (width - 2 * padding) / recentPayments.length;
    recentPayments.forEach((pay, index) => {
        // Resolve student name
        const student = studentsData.find(s => s.id === pay.student_id);
        const studentName = student ? student.name.split(' ')[0] : 'Student';

        const amount = parseFloat(pay.amount);
        const barHeight = (amount / maxVal) * (height - 2 * padding);
        const x = padding + (index * barSpacing) + (barSpacing / 4);
        const y = height - padding - barHeight;
        const barWidth = barSpacing / 2;

        chartHTML += `
            <!-- Bar -->
            <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" fill="url(#barGrad)" style="transition: all 0.5s ease;" />
            <!-- Hover Label Value -->
            <text x="${x + barWidth/2}" y="${y - 8}" fill="var(--text-white)" font-size="11" font-weight="bold" text-anchor="middle">LKR ${amount}</text>
            <!-- X Axis Label -->
            <text x="${x + barWidth/2}" y="${height - padding + 18}" fill="var(--text-secondary)" font-size="10" text-anchor="middle">${escapeHTML(studentName)}</text>
            <text x="${x + barWidth/2}" y="${height - padding + 30}" fill="var(--text-muted)" font-size="8" text-anchor="middle">${escapeHTML(pay.month.split(' ')[0])}</text>
        `;
    });

    chartHTML += `</svg>`;
    container.innerHTML = chartHTML;
}


// --- STUDENTS CRUD MANAGEMENT TAB ---

function renderStudentsList() {
    const tableBody = document.getElementById('students-table-body');
    if (!tableBody) return;

    // Get search/filter states
    const searchVal = document.getElementById('student-search-input').value.toLowerCase();
    const gradeVal = document.getElementById('filter-grade').value;
    const statusVal = document.getElementById('filter-status').value;

    // Apply filtering
    let filteredList = studentsData.filter(s => {
        const matchesSearch = s.name.toLowerCase().includes(searchVal) || s.email.toLowerCase().includes(searchVal);
        const matchesGrade = gradeVal === '' || s.grade === gradeVal;
        const matchesStatus = statusVal === '' || s.status === statusVal;
        return matchesSearch && matchesGrade && matchesStatus;
    });

    // Pagination calculations
    const totalItems = filteredList.length;
    const totalPages = Math.ceil(totalItems / studentPageSize) || 1;

    // Bounds checking
    if (studentPage > totalPages) studentPage = totalPages;
    if (studentPage < 1) studentPage = 1;

    const startIndex = (studentPage - 1) * studentPageSize;
    const endIndex = Math.min(startIndex + studentPageSize, totalItems);

    // Update pagination labels
    document.getElementById('students-pagination-info').innerText = `Showing ${totalItems === 0 ? 0 : startIndex + 1}-${endIndex} of ${totalItems} students`;
    
    // Enable/disable page buttons
    document.getElementById('btn-prev-page').disabled = studentPage === 1;
    document.getElementById('btn-next-page').disabled = studentPage === totalPages;

    tableBody.innerHTML = '';
    
    if (totalItems === 0) {
        tableBody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-secondary); padding: 2rem;">No matching student records found.</td></tr>`;
        return;
    }

    // Render slice
    const paginatedSlice = filteredList.slice(startIndex, endIndex);
    paginatedSlice.forEach(student => {
        const tr = document.createElement('tr');
        const badgeClass = student.status === 'Active' ? 'badge-active' : 'badge-inactive';
        
        tr.innerHTML = `
            <td><code style="color: var(--secondary); font-weight: 600;">${escapeHTML(student.id)}</code></td>
            <td><strong style="color: var(--text-white);">${escapeHTML(student.name)}</strong></td>
            <td>
                <div style="font-size: 0.85rem;">${escapeHTML(student.email)}</div>
                <div style="font-size: 0.75rem; color: var(--text-secondary);">${escapeHTML(student.phone)}</div>
            </td>
            <td><span class="badge" style="background: rgba(255, 255, 255, 0.05); color: var(--text-primary); border: 1px solid var(--glass-border);">${escapeHTML(student.grade)}</span></td>
            <td style="font-size: 0.85rem; color: var(--text-secondary);">${escapeHTML(student.joined_date)}</td>
            <td style="font-weight: 500;">LKR ${parseFloat(student.monthly_fee).toFixed(2)}</td>
            <td style="font-weight: 600; color: ${student.arrears > 0 ? 'var(--warning)' : 'var(--success)'};">
                LKR ${parseFloat(student.arrears).toFixed(2)}
            </td>
            <td><span class="badge ${badgeClass}">${escapeHTML(student.status)}</span></td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn pay" title="Record Payment" onclick="openPaymentModal('${student.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12" y2="6"></line><line x1="6" y1="12" x2="18" y2="12"></line></svg>
                    </button>
                    <button class="action-btn edit" title="Edit Student Info" onclick="openEditStudentModal('${student.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
                    </button>
                    <button class="action-btn delete" title="Delete Student" onclick="handleDeleteStudent('${student.id}', '${escapeHTML(student.name)}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                    </button>
                </div>
            </td>
        `;
        tableBody.appendChild(tr);
    });
}

function handleStudentSearch() {
    studentPage = 1;
    renderStudentsList();
}

function changeStudentPage(direction) {
    studentPage += direction;
    renderStudentsList();
}

// Student form submission (Handles both Create and Update)
async function handleStudentSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('edit-student-id').value;
    const name = document.getElementById('form-student-name').value.trim();
    const password = document.getElementById('form-student-password').value.trim();
    const email = document.getElementById('form-student-email').value.trim();
    const phone = document.getElementById('form-student-phone').value.trim();
    const grade = document.getElementById('form-student-grade').value;
    const status = document.getElementById('form-student-status').value;
    const fee = parseFloat(document.getElementById('form-student-fee').value) || 0;
    const arrears = parseFloat(document.getElementById('form-student-arrears').value) || 0;

    const studentPayload = { name, password, email, phone, grade, status, monthly_fee: fee, arrears };

    try {
        if (id) {
            // Update mode
            await db.updateStudent(id, studentPayload);
            showToast('Student record updated successfully.', 'success');
        } else {
            // Create mode
            await db.addStudent(studentPayload);
            showToast('New student registered successfully.', 'success');
        }
        closeStudentModal();
        await refreshAllData();
        renderStudentsList();
    } catch (err) {
        showToast('Error saving student record.', 'error');
        console.error(err);
    }
}

// Open modal for new student creation
function openAddStudentModal() {
    document.getElementById('student-modal-title').innerText = 'Register New Student';
    document.getElementById('edit-student-id').value = '';
    document.getElementById('student-modal-form').reset();
    document.getElementById('form-arrears-label').innerText = 'Starting Arrears (LKR)';
    document.getElementById('form-student-arrears').disabled = false;
    document.getElementById('student-modal').style.display = 'flex';
}

// Open modal for student profile editing
function openEditStudentModal(id) {
    const student = studentsData.find(s => s.id === id);
    if (!student) return;

    document.getElementById('student-modal-title').innerText = 'Edit Student Details';
    document.getElementById('edit-student-id').value = student.id;
    document.getElementById('form-student-name').value = student.name;
    document.getElementById('form-student-password').value = student.password || '';
    document.getElementById('form-student-email').value = student.email;
    document.getElementById('form-student-phone').value = student.phone;
    document.getElementById('form-student-grade').value = student.grade;
    document.getElementById('form-student-status').value = student.status;
    document.getElementById('form-student-fee').value = student.monthly_fee;
    
    // Start arrears shouldn't be edited directly here to preserve invoice state, but we show current values
    document.getElementById('form-student-arrears').value = student.arrears;
    document.getElementById('form-arrears-label').innerText = 'Current Arrears (LKR) *Update via Fee Tracker*';
    document.getElementById('form-student-arrears').disabled = true;

    document.getElementById('student-modal').style.display = 'flex';
}

function closeStudentModal() {
    document.getElementById('student-modal').style.display = 'none';
}

async function handleDeleteStudent(id, name) {
    if (confirm(`Are you absolutely sure you want to delete all records for student "${name}"? This action also removes payment histories.`)) {
        try {
            await db.deleteStudent(id);
            showToast('Student deleted successfully.', 'info');
            await refreshAllData();
            renderStudentsList();
        } catch (err) {
            showToast('Failed to delete student.', 'error');
            console.error(err);
        }
    }
}


// --- FEE TRACKER & TRANSACTIONS ---

function renderFeesLedger() {
    // 1. Calculate collections stats
    const totalCollected = paymentsData.reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    document.getElementById('fee-stat-collected').innerText = `LKR ${totalCollected.toFixed(2)}`;

    const totalArrears = studentsData.reduce((sum, s) => sum + parseFloat(s.arrears || 0), 0);
    document.getElementById('fee-stat-arrears').innerText = `LKR ${totalArrears.toFixed(2)}`;

    // 2. Render payment logs
    const tableBody = document.getElementById('payments-table-body');
    if (!tableBody) return;

    tableBody.innerHTML = '';
    if (paymentsData.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-secondary); padding: 2rem;">No payment transactions logged.</td></tr>`;
        return;
    }

    paymentsData.forEach(pay => {
        // Resolve student details
        const student = studentsData.find(s => s.id === pay.student_id);
        const name = student ? student.name : 'Unknown Student';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><code style="color: var(--secondary);">${escapeHTML(pay.id)}</code></td>
            <td><code style="color: var(--primary);">${escapeHTML(pay.student_id)}</code></td>
            <td><strong style="color: var(--text-white);">${escapeHTML(name)}</strong></td>
            <td>${escapeHTML(pay.month)}</td>
            <td style="font-weight: 600; color: var(--success);">LKR ${parseFloat(pay.amount).toFixed(2)}</td>
            <td style="font-size: 0.85rem; color: var(--text-secondary);">${escapeHTML(pay.date)}</td>
            <td><span class="badge badge-paid">${escapeHTML(pay.method)}</span></td>
            <td>
                <button class="action-btn" title="View/Print Receipt" onclick="openReceiptModal('${pay.id}')">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>
                </button>
            </td>
        `;
        tableBody.appendChild(tr);
    });
}

// Open Payment recording popup
function openPaymentModal(studentId = '') {
    const studentSelect = document.getElementById('form-payment-student-id');
    if (!studentSelect) return;

    // Reset Form
    document.getElementById('payment-modal-form').reset();
    
    // Set payment date to current local date
    document.getElementById('form-payment-date').value = new Date().toISOString().split('T')[0];

    // Populate student select list options
    studentSelect.innerHTML = '<option value="">-- Choose Student --</option>';
    studentsData.forEach(s => {
        if (s.status === 'Active') {
            studentSelect.innerHTML += `<option value="${s.id}">${escapeHTML(s.name)} (${s.id})</option>`;
        }
    });

    if (studentId) {
        studentSelect.value = studentId;
        updatePaymentFieldsFromStudent(studentId);
    } else {
        document.getElementById('payment-student-meta').innerText = 'Please select a student above to review their monthly rate and current outstanding balance.';
    }

    document.getElementById('payment-modal').style.display = 'flex';
}

function closePaymentModal() {
    document.getElementById('payment-modal').style.display = 'none';
}

// Auto populate arrears helper field when a student is selected in logging payment
function updatePaymentFieldsFromStudent(studentId) {
    const metaContainer = document.getElementById('payment-student-meta');
    const amountInput = document.getElementById('form-payment-amount');
    if (!metaContainer || !studentId) return;

    const student = studentsData.find(s => s.id === studentId);
    if (student) {
        metaContainer.innerHTML = `
            <strong>Monthly Fee:</strong> LKR ${parseFloat(student.monthly_fee).toFixed(2)} | 
            <strong style="color: var(--warning);">Outstanding Arrears:</strong> LKR ${parseFloat(student.arrears).toFixed(2)}
        `;
        // Default amount to their current monthly fee or arrears
        amountInput.value = student.arrears > 0 ? student.arrears : student.monthly_fee;
    }
}

// Log payment submit handler
async function handlePaymentSubmit(e) {
    e.preventDefault();
    const studentId = document.getElementById('form-payment-student-id').value;
    const amount = parseFloat(document.getElementById('form-payment-amount').value) || 0;
    const month = document.getElementById('form-payment-month').value;
    const date = document.getElementById('form-payment-date').value;
    const method = document.getElementById('form-payment-method').value;

    if (!studentId) {
        showToast('Please select a student.', 'error');
        return;
    }

    const payload = {
        student_id: studentId,
        amount,
        month,
        date,
        method
    };

    try {
        const result = await db.addPayment(payload);
        showToast(`Transaction logged. Paid LKR ${amount.toFixed(2)}`, 'success');
        closePaymentModal();
        await refreshAllData();
        renderFeesLedger();
        
        // Open receipt instantly for review
        openReceiptModal(result.id);
    } catch (err) {
        showToast('Error recording payment transaction.', 'error');
        console.error(err);
    }
}

// Receipt Modal details renderer
function openReceiptModal(paymentId) {
    const payment = paymentsData.find(p => p.id === paymentId);
    if (!payment) return;

    const student = studentsData.find(s => s.id === payment.student_id);
    const studentName = student ? student.name : 'Unknown';
    const email = student ? student.email : 'N/A';

    const container = document.getElementById('receipt-preview-content');
    container.innerHTML = `
        <div class="receipt-box">
            <div class="receipt-header">
                <div class="receipt-title">RUZAIKA TEACH</div>
                <div>Premium Educational Services</div>
                <div style="font-size: 0.75rem; color: var(--text-secondary); margin-top: 0.25rem;">Invoice No: ${escapeHTML(payment.id)}</div>
            </div>
            
            <div class="receipt-row">
                <span>Date:</span>
                <span>${escapeHTML(payment.date)}</span>
            </div>
            <div class="receipt-row">
                <span>Client Name:</span>
                <span>${escapeHTML(studentName)}</span>
            </div>
            <div class="receipt-row">
                <span>Student ID:</span>
                <span>${escapeHTML(payment.student_id)}</span>
            </div>
            <div class="receipt-row" style="margin-bottom: 1rem;">
                <span>Email:</span>
                <span>${escapeHTML(email)}</span>
            </div>

            <div style="border-bottom: 1px dashed var(--glass-border); margin: 0.75rem 0;"></div>

            <div class="receipt-row">
                <strong>Description</strong>
                <strong>Amount</strong>
            </div>
            <div class="receipt-row">
                <span>Tuition Fees (${escapeHTML(payment.month)})</span>
                <span>LKR ${parseFloat(payment.amount).toFixed(2)}</span>
            </div>
            <div class="receipt-row">
                <span>Payment Channel:</span>
                <span>${escapeHTML(payment.method)}</span>
            </div>

            <div class="receipt-total">
                <span>TOTAL PAID</span>
                <span>LKR ${parseFloat(payment.amount).toFixed(2)}</span>
            </div>

            <div class="receipt-footer">
                <div>Thank you for choosing Ruzaika Teach!</div>
                <div style="font-size: 0.7rem; margin-top: 0.5rem;">This is a system generated e-invoice.</div>
            </div>
        </div>
    `;

    document.getElementById('receipt-modal').style.display = 'flex';
}

function closeReceiptModal() {
    document.getElementById('receipt-modal').style.display = 'none';
}


// --- ANNOUNCEMENTS BOARD TAB ---

function renderAnnouncementsAdminList() {
    const container = document.getElementById('announcements-admin-list');
    if (!container) return;

    container.innerHTML = '';
    if (announcementsData.length === 0) {
        container.innerHTML = '<div style="color: var(--text-secondary); text-align: center; padding: 2rem;">No notices published.</div>';
        return;
    }

    announcementsData.forEach(ann => {
        const card = document.createElement('div');
        card.className = 'announcement-card glass-panel';
        card.innerHTML = `
            <div class="announcement-header">
                <h4>${escapeHTML(ann.title)}</h4>
                <div style="display: flex; gap: 0.5rem; align-items: center;">
                    <span class="notice-badge">${escapeHTML(ann.target_grade)}</span>
                    <button class="action-btn delete" style="width: 26px; height: 26px;" onclick="handleDeleteAnnouncement('${ann.id}')" title="Delete notice">
                        &times;
                    </button>
                </div>
            </div>
            <div class="announcement-meta">
                <span>Published: ${escapeHTML(ann.date)}</span>
            </div>
            <div class="announcement-content" style="margin-top: 0.75rem;">
                ${escapeHTML(ann.content)}
            </div>
        `;
        container.appendChild(card);
    });
}

// Publish announcements notice board
async function handleCreateAnnouncement(e) {
    e.preventDefault();
    const title = document.getElementById('ann-title').value.trim();
    const target_grade = document.getElementById('ann-target').value;
    const content = document.getElementById('ann-content').value.trim();

    const payload = { title, target_grade, content };

    try {
        await db.addAnnouncement(payload);
        showToast('tuition bulletin board announcement published.', 'success');
        document.getElementById('announcement-form').reset();
        await refreshAllData();
        renderAnnouncementsAdminList();
    } catch (err) {
        showToast('Error publishing notice.', 'error');
        console.error(err);
    }
}

async function handleDeleteAnnouncement(id) {
    if (confirm('Delete this announcement permanently?')) {
        try {
            await db.deleteAnnouncement(id);
            showToast('Announcement removed.', 'info');
            await refreshAllData();
            renderAnnouncementsAdminList();
        } catch (err) {
            showToast('Error deleting announcement.', 'error');
            console.error(err);
        }
    }
}


// --- DATABASE SYNC SETTINGS PANEL ---

async function saveDatabaseConfig() {
    const url = document.getElementById('settings-supabase-url').value.trim();
    const key = document.getElementById('settings-supabase-key').value.trim();

    if (!url || !key) {
        showToast('Both URL and API Key are required to initialize Supabase.', 'warning');
        return;
    }

    try {
        updateSupabaseStatus(true, 'Initializing Connection Client...');
        db.setDbConfig(url, key);
        
        // Wait briefly for library client
        setTimeout(async () => {
            if (db.isSupabaseEnabled()) {
                await refreshAllData();
                showToast('Connected and synced to Supabase database Cloud.', 'success');
                updateSupabaseStatus(true, 'Cloud database online & synced.');
            } else {
                showToast('Failed to initialize. Checking library assets.', 'error');
                updateSupabaseStatus(false, 'Failed to connect. Using local storage fallback.');
            }
        }, 1000);
    } catch (err) {
        updateSupabaseStatus(false, 'Failed connection.');
        showToast('Could not initialize Supabase connection.', 'error');
        console.error(err);
    }
}

async function clearDatabaseConfig() {
    db.setDbConfig('', ''); // Removes values from config
    updateSupabaseStatus(false, 'Disconnected (Local storage mode active)');
    showToast('Switched to local storage operations.', 'info');
    await refreshAllData();
}

async function saveAdminCredentials() {
    const user = document.getElementById('settings-admin-username').value.trim();
    const pass = document.getElementById('settings-admin-password').value.trim();

    if (!user || !pass) {
        showToast('Username and password cannot be empty.', 'error');
        return;
    }

    try {
        await db.updateAdminCredentials(user, pass);
        showToast('Administrative credentials updated successfully.', 'success');
    } catch (e) {
        console.error(e);
        showToast('Error updating admin credentials.', 'error');
    }
}


// --- SECURE STUDENT PORTAL VIEW ENGINE ---

function renderStudentDashboard() {
    if (!currentStudent) return;

    // Refresh profile details object matching DB updates
    const student = studentsData.find(s => s.id === currentStudent.id) || currentStudent;

    // Avatar
    document.getElementById('student-avatar-letter').innerText = student.name.charAt(0).toUpperCase();
    document.getElementById('student-portal-name').innerText = escapeHTML(student.name);
    document.getElementById('student-portal-grade').innerText = escapeHTML(student.grade);
    document.getElementById('student-portal-welcome').innerText = `Welcome back, ${escapeHTML(student.name)}!`;

    // 1. Stats Calculation
    document.getElementById('student-stat-arrears').innerText = `LKR ${parseFloat(student.arrears).toFixed(2)}`;
    document.getElementById('student-stat-fee').innerText = `LKR ${parseFloat(student.monthly_fee).toFixed(2)}`;

    // Payments filtering
    const myPayments = paymentsData.filter(p => p.student_id === student.id);
    document.getElementById('student-stat-payments-count').innerText = myPayments.length;

    // 2. Payments Table Render
    const tableBody = document.getElementById('student-payments-body');
    tableBody.innerHTML = '';
    if (myPayments.length === 0) {
        tableBody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-secondary); padding: 1.5rem;">No payment transactions recorded for your account.</td></tr>`;
    } else {
        myPayments.forEach(pay => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td><strong>${escapeHTML(pay.month)}</strong></td>
                <td style="color: var(--success); font-weight: bold;">LKR ${parseFloat(pay.amount).toFixed(2)}</td>
                <td style="font-size: 0.85rem; color: var(--text-secondary);">${escapeHTML(pay.date)}</td>
                <td>
                    <button class="action-btn" title="View Invoice Receipt" onclick="openReceiptModal('${pay.id}')">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>
                    </button>
                </td>
            `;
            tableBody.appendChild(tr);
        });
    }

    // 3. Render Announcements targeting this student's grade or ALL grades
    const announcementContainer = document.getElementById('student-announcements');
    announcementContainer.innerHTML = '';
    const filteredAnnouncements = announcementsData.filter(ann => 
        ann.target_grade === 'All Grades' || ann.target_grade === student.grade
    );

    if (filteredAnnouncements.length === 0) {
        announcementContainer.innerHTML = '<div style="color: var(--text-secondary); text-align: center; padding: 1.5rem;">No announcements or updates published at this time.</div>';
    } else {
        filteredAnnouncements.forEach(ann => {
            const div = document.createElement('div');
            div.className = 'announcement-card glass-panel';
            div.innerHTML = `
                <div class="announcement-header">
                    <h4>${escapeHTML(ann.title)}</h4>
                    <span class="notice-badge">${escapeHTML(ann.target_grade)}</span>
                </div>
                <div class="announcement-meta">
                    <span>Published: ${escapeHTML(ann.date)}</span>
                </div>
                <div class="announcement-content" style="margin-top: 0.5rem;">
                    ${escapeHTML(ann.content)}
                </div>
            `;
            announcementContainer.appendChild(div);
        });
    }

    // 4. Render Profile Details table
    const profileContainer = document.getElementById('student-profile-details');
    profileContainer.innerHTML = `
        <div>
            <div style="color: var(--text-secondary); margin-bottom: 0.25rem;">STUDENT ID</div>
            <code style="color: var(--secondary); font-size: 1rem; font-weight: bold;">${escapeHTML(student.id)}</code>
        </div>
        <div>
            <div style="color: var(--text-secondary); margin-bottom: 0.25rem;">REGISTERED EMAIL</div>
            <strong style="color: var(--text-white);">${escapeHTML(student.email)}</strong>
        </div>
        <div>
            <div style="color: var(--text-secondary); margin-bottom: 0.25rem;">CONTACT PHONE</div>
            <strong style="color: var(--text-white);">${escapeHTML(student.phone)}</strong>
        </div>
        <div>
            <div style="color: var(--text-secondary); margin-bottom: 0.25rem;">REGISTRATION DATE</div>
            <strong style="color: var(--text-white);">${escapeHTML(student.joined_date)}</strong>
        </div>
        <div>
            <div style="color: var(--text-secondary); margin-bottom: 0.25rem;">PORTAL STATUS</div>
            <span class="badge ${student.status === 'Active' ? 'badge-active' : 'badge-inactive'}">${escapeHTML(student.status)}</span>
        </div>
    `;
}


// --- SYSTEM WIDE UTILITIES ---

// Beautiful toast alert display logic
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    // Choose icon base
    let icon = '';
    if (type === 'success') {
        icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
    } else if (type === 'error') {
        icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;
    } else {
        icon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
    }

    toast.innerHTML = `
        ${icon}
        <span>${escapeHTML(message)}</span>
    `;

    container.appendChild(toast);

    // Fade out and remove
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(10px)';
        toast.style.transition = 'all 0.4s ease';
        setTimeout(() => toast.remove(), 400);
    }, 3500);
}

// Export students to CSV download format (Simulated client side file output)
function exportDataCSV() {
    if (studentsData.length === 0) {
        showToast('No student records found to export.', 'warning');
        return;
    }
    
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Student ID,Name,Email,Phone,Grade,Joined Date,Monthly Fee,Arrears,Status\n';

    studentsData.forEach(s => {
        csvContent += `"${s.id}","${s.name}","${s.email}","${s.phone}","${s.grade}","${s.joined_date}",${s.monthly_fee},${s.arrears},"${s.status}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ruzaika_teach_students_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Student CSV report exported.', 'success');
}

// Export payments ledger to CSV download format
function exportPaymentsCSV() {
    if (paymentsData.length === 0) {
        showToast('No payment logs to export.', 'warning');
        return;
    }

    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Receipt ID,Student ID,Student Name,Payment Month,Amount Paid,Payment Date,Payment Method\n';

    paymentsData.forEach(p => {
        const student = studentsData.find(s => s.id === p.student_id);
        const name = student ? student.name : 'Unknown Student';
        csvContent += `"${p.id}","${p.student_id}","${name}","${p.month}",${p.amount},"${p.date}","${p.method}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `ruzaika_teach_payments_ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Payment ledger CSV exported.', 'success');
}

// Simple HTML escaping helper for inputs
function escapeHTML(str) {
    if (typeof str !== 'string') return str;
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}
