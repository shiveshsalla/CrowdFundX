
CREATE TYPE user_role AS ENUM ('admin', 'creator', 'contributor');

CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    role user_role NOT NULL
);

CREATE TYPE project_status AS ENUM ('pending', 'approved', 'rejected');


CREATE TABLE projects (
    project_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    creator_name VARCHAR(100) NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    problem_statement TEXT NOT NULL,
    solution_idea TEXT NOT NULL,
    budget_breakdown TEXT NOT NULL,
    contact_email VARCHAR(150) NOT NULL,
    social_links TEXT NOT NULL,
    goal_amount NUMERIC(10,2) NOT NULL,
    status project_status NOT NULL DEFAULT 'pending',
    id_proof BYTEA,
    id_proof_type VARCHAR(50)
);

CREATE TABLE contributions (
    contribution_id SERIAL PRIMARY KEY,
    project_id INT REFERENCES projects(project_id),
    user_id INT REFERENCES users(user_id),
    amount DECIMAL(10,2) NOT NULL,
    contribution_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE rewards_master (
    reward_id SERIAL PRIMARY KEY,
    tier VARCHAR(50) NOT NULL, -- e.g., Tier 1, Tier 2
    min_percentage NUMERIC(5,2) NOT NULL, -- e.g., 0 (for 0%)
    max_percentage NUMERIC(5,2) NOT NULL, -- e.g., 25 (for 25%)
    reward_description TEXT NOT NULL -- e.g., "Thank you message"
);

CREATE TABLE rewards_claimed (
    claim_id SERIAL PRIMARY KEY,
    contribution_id INT REFERENCES contributions(contribution_id) ON DELETE CASCADE,
    reward_id INT REFERENCES rewards_master(reward_id),
    claimed_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE rewards_claimed ADD COLUMN certificate_pdf BYTEA;
ALTER TABLE rewards_claimed ADD COLUMN certificate_name VARCHAR(255);


CREATE TABLE notifications (
    notification_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    project_id INT REFERENCES projects(project_id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_read BOOLEAN DEFAULT FALSE
);

-- Contributor Transactions (Debit Side)
CREATE TABLE contributor_transactions (
    transaction_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    project_id INT REFERENCES projects(project_id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL,
    debit_amount NUMERIC(10,2) NOT NULL,
    status VARCHAR(20) CHECK (status IN ('pending','success','failed')) DEFAULT 'pending',
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Admin Transactions (Credit/Debit Side)
CREATE TABLE admin_transactions (
    transaction_id SERIAL PRIMARY KEY,
    contributor_transaction_id INT REFERENCES contributor_transactions(transaction_id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL,
    status VARCHAR(20) CHECK (status IN ('success','failed')) DEFAULT 'success',
    transaction_type VARCHAR(10) CHECK (transaction_type IN ('debit','credit')) NOT NULL,
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE admin_transactions
ADD COLUMN creator_transaction_id INT REFERENCES creator_transactions(transaction_id) ON DELETE CASCADE;

CREATE TABLE creator_transactions (
    transaction_id SERIAL PRIMARY KEY,
    request_id INT REFERENCES withdrawal_requests(request_id) ON DELETE CASCADE,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    project_id INT REFERENCES projects(project_id) ON DELETE CASCADE,
    amount NUMERIC(10,2) NOT NULL,
    transaction_type VARCHAR(10) CHECK (transaction_type IN ('debit','credit')) NOT NULL,
    status VARCHAR(20) CHECK (status IN ('pending','success','failed')) DEFAULT 'success',
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE creator_credentials (
    credential_id SERIAL PRIMARY KEY,
    user_id INT REFERENCES users(user_id) ON DELETE CASCADE,
    account_holder_name VARCHAR(100) NOT NULL,
    bank_name VARCHAR(100) NOT NULL,
    ifsc_code VARCHAR(20) NOT NULL,
    account_number VARCHAR(30) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE creator_credentials
ADD COLUMN is_default BOOLEAN DEFAULT FALSE;


CREATE TABLE withdrawal_requests (
    request_id SERIAL PRIMARY KEY,
    project_id INT NOT NULL REFERENCES projects(project_id) ON DELETE CASCADE,
    amount_request NUMERIC(10,2) NOT NULL CHECK (amount_request > 0),
    status VARCHAR(20) CHECK (status IN ('pending','approved','rejected')) DEFAULT 'pending',
    request_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);


ALTER TABLE admin_transactions
  DROP CONSTRAINT admin_transactions_status_check,
  ADD CONSTRAINT admin_transactions_status_check
  CHECK (status IN ('success', 'failed', 'pending'));

ALTER TABLE admin_transactions ADD COLUMN request_id INT REFERENCES withdrawal_requests(request_id) ON DELETE CASCADE;



