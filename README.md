# CampusPass 🎓

### Digital Campus Outpass Management System

CampusPass is a digital campus outpass management system designed to replace paper-based outpass workflows with a secure and streamlined process.

Students can apply for outpasses, mentors and HODs can review requests, and security personnel can verify approved passes using QR codes.

## Features

- Student authentication
- Digital outpass applications
- Mentor approval workflow
- HOD approval workflow
- QR-based outpass generation and verification
- Pass validity and expiry handling
- Role-based access control
- Student outpass history
- Admin dashboard
- Supabase-powered database

## Tech Stack

- React
- TypeScript
- Vite
- Tailwind CSS
- Supabase
- PostgreSQL
- QR Code Generation & Scanning

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/satyamrajput01/CampusPass.git
cd CampusPass
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root and add your Supabase credentials.

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
SUPABASE_URL=your_supabase_url
SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Add other required server-side environment variables as needed.

Never commit `.env.local` or private credentials to GitHub.

### 4. Start the development server

```bash
npm run dev
```

### 5. Build for production

```bash
npm run build
```

### 6. Run the production server

```bash
npm run start
```

## Live Demo

https://campuspass-nys5.onrender.com/

## Author

**Satyam Rajput**

B.Tech Student | Software Developer
