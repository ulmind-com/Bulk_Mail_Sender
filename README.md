# ULMIND — Automated Bulk Email Engine with Direct File Attachments

> **Production-ready, end-to-end fullstack platform for automated bulk email distribution, festive flyer templates, multi-language translation reader, and direct file attachments.**  
> **Backend:** Python (FastAPI, Motor, PyMongo, Resend, Uvicorn)  
> **Frontend:** React 18, Vite, Tailwind CSS, Lucide Icons  
> **Database:** MongoDB Atlas  
> **Email Engine:** Resend API & SMTP

---

## 🌟 Key Features

1. **Direct File Upload & Attachments**:
   - Upload any deliverables (PDF, ZIP, DOCX, XLSX, Images, etc.) directly from your computer via drag & drop.
   - Files are attached directly to every recipient's email via Resend's native attachments API.
   - The email also displays a formatted **"Project Deliverables & Attached Files"** card with filename, file size, and paperclip badges.

2. **Client Email Management (Directory)**:
   - Add single client email addresses with Name, Company, Tags, and Status.
   - **Bulk Import**: Paste multi-line emails, comma-separated lists, `Name <email@domain.com>`, or CSV rows.
   - Filter by tags (e.g., `VIP`, `Clients`, `Deliverables`) or search instantly.
   - Multi-select & batch delete.
   - One-click CSV export of your entire client directory.

3. **Production Bulk Mail Dispatcher**:
   - Send to all active clients or filter by tags.
   - Background task queue with intelligent rate-limiting (300ms throttle to prevent email provider rate-limiting).
   - Real-time progress bar (0% to 100%, Sent Count, Failed Count).
   - Personalized email tags support (`{{name}}`, `{{email}}`).

4. **Visual Email Preview & Diagnostic Tester**:
   - Live Desktop / Mobile responsive email preview before launching a broadcast.
   - Send single test emails with attachments to your personal inbox.

5. **Campaign Audit Logs & Analytics**:
   - Detailed delivery reports with Resend Message IDs and timestamps.
   - Per-recipient status tracking (`sent` / `failed`) with exact error details.

6. **Interactive Settings & MongoDB Atlas Dashboard**:
   - Live MongoDB Atlas connection status badge.
   - Resend API Key management directly from UI or `.env` file (keys are securely masked).
   - Default sender name and from-address customization.

---

## 🚀 Quick Start Guide

### 1. Run Everything with One Click
Double-click:
```bat
start_all.bat
```
This automatically launches both the FastAPI backend (on port 8000) and the React frontend (on port 5173).

### 2. Live Links
- **Frontend App:** [http://localhost:5173](http://localhost:5173)
- **API Swagger Docs:** [http://localhost:8000/docs](http://localhost:8000/docs)

### 3. Deploy Frontend to Cloudflare Pages (Terminal)
```bash
cd frontend
npm run cf:login
npm run cf:deploy
```
