# RUZAIKA TEACH — Tuition Management System

**RUZAIKA TEACH** is a modern, responsive, and feature-rich tuition management system built to simplify student management, fee tracking, and class communications for teachers and tutoring centers.

## Architecture

This application is designed as a modular, client-side Single Page Application (SPA):
* **`index.html`**: Semantic structures for authentication landing views, Teacher Admin Dashboard, and Student Portal.
* **`style.css`**: Core design system built with vanilla CSS. Includes support for custom CSS properties, fluid typography, dark mode aesthetics, and glassmorphism.
* **`app.js`**: State engine and SPA router. Manages localStorage CRUD data, handles pagination/filtering/sorting, generates mock reports/receipts, and outputs dynamic SVG charts.
* **`supabase.js`**: Integrates Cloud Database Capabilities (Supabase) dynamically.

## Key Features

1. **Dashboard Overview**: Metrics widgets showing total students, monthly revenue, pending arrears, and active notices.
2. **Student CRUD Management**: Record additions, deletions, updates, filtering by grade/status, search by name, and paginated tables.
3. **Fee Ledger & Arrears Tracker**: Add transactions, compute total arrears per student in real-time, generate invoice receipts.
4. **Notice Board & Announcements**: Publish alerts for all or specific classes. Displays real-time status indicators.
5. **Student Portal Access**: Dedicated view for students to log in and inspect outstanding arrears, download payment histories, and read notices.
6. **Supabase Integration settings**: A user interface configuration pane to link cloud databases directly without rebuilds.

## Deploying

Because the app is built on standard vanilla HTML/CSS/JS, it has zero build steps:
* **Vercel / Netlify**: Simply upload this directory.
* **GitHub Pages**: Push this directory to a repository and enable pages.

## Database Integration (Supabase Setup)

If you connect a Supabase account using the settings panel, ensure your database has these tables:
1. **`students`**: `id` (uuid), `name` (text), `password` (text), `email` (text), `phone` (text), `grade` (text), `joined_date` (date), `monthly_fee` (numeric), `arrears` (numeric), `status` (text).
2. **`payments`**: `id` (uuid), `student_id` (uuid), `amount` (numeric), `month` (text), `date` (date), `method` (text).
3. **`announcements`**: `id` (uuid), `title` (text), `content` (text), `target_grade` (text), `date` (date).
