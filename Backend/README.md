# CrowdFundX Backend

## Requirements
- Node.js and npm
- PostgreSQL
- Python 3
- A PostgreSQL database named `crowdfundx` populated with the project's schema

## Setup

1. Open a terminal in this `Backend` folder.
2. Install Node dependencies:

   ```powershell
   npm install
   ```

3. Create your local environment file by copying `.env.example` to `.env`:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Edit `.env` and enter your own PostgreSQL password and email settings. Do not commit `.env`.
5. Install Python dependencies:

   ```powershell
   python -m pip install -r requirements.txt
   ```

6. Start PostgreSQL and ensure the database/schema are ready.
7. Start the API:

   ```powershell
   npm start
   ```

The backend listens on port `5000` by default. Visit `http://localhost:5000/` to check the API/database connection.

## Environment variables
See `.env.example` for the required variable names. Use a newly generated Gmail App Password if Gmail SMTP is enabled. Never use your normal Gmail account password.
