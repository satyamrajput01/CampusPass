# CampusPass 🎓

### Digital Campus Outpass & Exit Management System

CampusPass is a digital campus outpass and exit management system designed to replace paper-based outpass workflows with a secure and streamlined digital process.

Students can submit outpass requests, authorized staff can review and approve them, and approved passes can be verified using QR codes at the campus exit.

---

## 🚀 Features

- 🔐 Student authentication with university email validation
- 📝 Digital outpass application
- 👨‍🏫 Mentor approval workflow
- 🏫 HOD approval workflow
- 📱 QR-based digital pass generation
- 🔍 QR pass verification for security staff
- ⏱️ Pass validity and expiry handling
- 👤 Role-based access for different users
- 🗄️ Supabase-powered database
- 📊 Admin-oriented management workflow
- 📱 Responsive web interface

---

## 🔄 How It Works

```text
Student
   │
   ▼
Submit Outpass Request
   │
   ▼
Mentor Review
   │
   ▼
HOD Approval
   │
   ▼
Digital QR Pass Generated
   │
   ▼
Security Verification
   │
   ▼
Campus Exit
🛠️ Tech Stack
Frontend
React
TypeScript
Vite
Tailwind CSS
Backend & Database
Supabase
PostgreSQL
Supabase Authentication
Supabase Storage
Other Technologies
QR Code generation
QR Code scanning
Role-based access control
Responsive UI
🔐 Authentication

CampusPass uses university-specific authentication rules to ensure that only eligible users can access the system.

The application includes:

University email-domain validation
Roll-number validation
Role-based access
Protected application workflows

Demo/test data is used in this repository. No real student records are included.

📱 QR Pass Verification

Once an outpass request completes the required approval process, CampusPass generates a digital QR-based pass.

The QR pass can be scanned by authorized security personnel to verify the pass before allowing campus exit.

The system can validate information such as:

Pass validity
Expiry status
Student information
Approval status
Pass authenticity
🏗️ Project Structure
campuspass/
│
├── public/
├── src/
│   ├── components/
│   ├── pages/
│   ├── hooks/
│   ├── lib/
│   └── ...
│
├── supabase/
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
⚙️ Getting Started
1. Clone the repository
git clone https://github.com/satyamrajput01/campuspass.git
2. Navigate to the project
cd campuspass
3. Install dependencies
npm install
4. Configure environment variables

Create a .env file in the project root.

Example:

VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

Never commit your .env file or private credentials to GitHub.

5. Start the development server
npm run dev

The application will be available at the local development URL shown in your terminal.

🎯 Project Goal

The goal of CampusPass is to make the campus exit process:

Faster
More organized
Easier to track
Less dependent on paper
More convenient for students
Easier for staff and security personnel to verify
🔮 Future Improvements

Potential improvements include:

Push notifications for approval updates
Email notifications
Advanced admin analytics
Improved QR security
Pass history and audit logs
Mobile application
Automated expiry handling
Additional security verification methods
👨‍💻 Author

Satyam Rajput

B.Tech Student | Software Developer
