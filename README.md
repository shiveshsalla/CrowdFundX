# CrowdFundX – Community Crowdfunding Platform with Tiered Rewards

## Overview

CrowdFundX is a web-based crowdfunding platform that connects project creators with contributors in a secure and transparent environment. It allows creators to launch campaigns, contributors to support projects financially, and administrators to manage approvals, transactions, and fund withdrawals.

The platform includes a tier-based reward system that recognizes contributors according to their donation levels.

## Features

### 1. Admin Module
- Review and approve or reject submitted campaigns.
- Manage creator withdrawal requests.
- Manage reward tiers.
- Monitor financial transactions and platform activities.
- Process creator payouts.

### 2. Creator Module
- Create and submit crowdfunding campaigns.
- Track campaign approval status.
- View donations received.
- Manage payment credentials.
- Request withdrawals.
- View creator transaction history.

### 3. Contributor Module
- Browse available crowdfunding campaigns.
- View campaign details.
- Make contributions.
- Track donation history.
- View earned rewards.
- Download certificates of appreciation.

### 4. Reward Management
- Tier-based contributor recognition.
- Reward allocation based on contribution levels.
- Digital certificates of appreciation.

### 5. Transaction Management
- Contributor transaction tracking.
- Admin transaction records.
- Creator payout records.
- Withdrawal approval and payment tracking.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js, Express.js |
| Database | PostgreSQL |
| Email Notifications | Nodemailer |
| Version Control | Git and GitHub |

## Project Structure

```text
CrowdFundX/
│
├── Backend/
│   ├── server.js
│   └── generate_certificate.py
│
├── Frontend/
│   ├── Images/
│   ├── admin_dashboard.html
│   ├── contributor.html
│   ├── creator_dashboard.html
│   ├── index.html
│   ├── login.html
│   ├── signup.html
│   ├── style.css
│   └── other HTML pages
│
├── Database/
│   └── sql.sql
│
├── Docs/
│   ├── Architecture.png
│   ├── UML.jpeg
│   └── Report.pdf
│
├── .gitignore
└── README.md
```

## Database

CrowdFundX uses PostgreSQL to manage users, projects, contributions, rewards, withdrawals, notifications, and transaction records.

The database schema and SQL definitions are available in:

`Database/sql.sql`

## Getting Started

### Prerequisites

- Node.js
- PostgreSQL
- A web browser
- Git

### Installation

1. Clone the repository:

```bash
git clone https://github.com/shiveshsalla/CrowdFundX.git
```

2. Navigate to the project directory:

```bash
cd CrowdFundX
```

3. Configure PostgreSQL using the SQL file provided in the `Database` folder.

4. Configure the database connection and other required environment variables in the backend.

5. Install the backend dependencies according to the project's dependency configuration.

6. Start the backend server using the appropriate command for the project.

7. Open the frontend entry page (`Frontend/index.html`) in a browser and ensure the backend server is running.

## Project Documentation

The `Docs` folder contains the project report, UML diagram, and system architecture diagram.

## Conclusion

CrowdFundX provides an integrated crowdfunding solution with campaign management, contribution tracking, reward distribution, and transparent financial workflows. By combining web technologies with relational database management, the platform offers a structured environment for creators, contributors, and administrators.
