require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");
const nodemailer = require("nodemailer");
const multer = require("multer");

const app = express();
app.use(cors());
app.use(express.json());

const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

// =================== DB CONNECTION ===================
const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT || 5432),
});

// =================== Nodemailer CONFIG ===================
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASSWORD,
  },
});

// =================== FILE UPLOAD CONFIG ===================
// Use memory storage (store files in buffer, not disk)
const storage = multer.memoryStorage();
const upload = multer({ storage });

// =================== ROUTES ===================

// Test route
app.get("/", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.send("CrowdFundX Backend Running! DB Time: " + result.rows[0].now);
  } catch (err) {
    res.status(500).send(err.message);
  }
});


// =================== ADMIN PROJECT APPROVAL ===================

// Admin - approve campaign
app.put("/projects/:id/approve", async (req, res) => {
  try {
    const { id } = req.params;

    // Update project status
    await pool.query("UPDATE projects SET status='approved' WHERE project_id=$1", [id]);

    // Fetch creator email + project title
    const result = await pool.query(
      `SELECT u.email, u.name, p.title 
       FROM projects p 
       JOIN users u ON p.user_id = u.user_id 
       WHERE p.project_id = $1`,
      [id]
    );

    if (result.rows.length > 0) {
      const { email, name, title } = result.rows[0];

      // Insert notification
      await pool.query(
        `INSERT INTO notifications (user_id, project_id, message) 
         VALUES ((SELECT user_id FROM projects WHERE project_id=$1), $1, $2)`,
        [id, `Your project '${title}' has been approved by admin.`]
      );

      // Send email
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "🎉 Project Approved and Live on CrowdFundX ✅",
        text: `Hello ${name},

Great news! Your project "${title}" has been reviewed and approved by our admin team. It is now live on CrowdFundX Platform and visible to all contributors.

We’re excited to see your idea make an impact. Share your project with your network to gain more support and reach your goal faster.

Best wishes,
The CrowdFundX Team`,
      });
    }

    res.json({ message: "Campaign approved and creator notified!" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Admin - reject campaign
app.put("/projects/:id/reject", async (req, res) => {
  try {
    const { id } = req.params;

    // Update project status
    await pool.query("UPDATE projects SET status='rejected' WHERE project_id=$1", [id]);

    // Fetch creator email + project title
    const result = await pool.query(
      `SELECT u.email, u.name, p.title 
       FROM projects p 
       JOIN users u ON p.user_id = u.user_id 
       WHERE p.project_id = $1`,
      [id]
    );

    if (result.rows.length > 0) {
      const { email, name, title } = result.rows[0];

      // Insert notification
      await pool.query(
        `INSERT INTO notifications (user_id, project_id, message) 
         VALUES ((SELECT user_id FROM projects WHERE project_id=$1), $1, $2)`,
        [id, `Your project '${title}' has been rejected. Please resubmit.`]
      );

      // Send email
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: email,
        subject: "❌ Project Rejected by CrowdFundX Team",
        text: `Hello ${name},

Thank you for submitting your project "${title}". After review, our admin team was unable to approve it at this stage.

Please review your project details, make the necessary improvements, and resubmit for approval. Kindly ensure that you include a valid ID proof along with your resubmission, as it is required for the verification process.

We encourage you to refine your idea and try again — we’re here to support you in the process.

Best regards,
The CrowdFundX Team`,
      });
    }

    res.json({ message: "Campaign rejected and creator notified!" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// ------------------ USERS ------------------
app.post("/users", async (req, res) => {
  const { name, email, password, role } = req.body;
  try {
    const result = await pool.query(
      "INSERT INTO users (name, email, password, role) VALUES ($1, $2, $3, $4) RETURNING *",
      [name, email, password, role]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.get("/users", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM users");
    res.json(result.rows);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// ------------------ PROJECTS ------------------

// Creator submits project with ID proof → status = pending
app.post("/projects", upload.single("id_proof"), async (req, res) => {
  const { 
    user_id, 
    creator_name, 
    title, 
    description,
    problem_statement, 
    solution_idea, 
    budget_breakdown, 
    contact_email, 
    social_links, 
    goal_amount 
  } = req.body;

  const idProofBuffer = req.file ? req.file.buffer : null;
  const mimeType = req.file ? req.file.mimetype : null;

  try {
    const result = await pool.query(
      `INSERT INTO projects 
      (user_id, creator_name, title, description, problem_statement, solution_idea, budget_breakdown, contact_email, social_links, goal_amount, id_proof, id_proof_type, status) 
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'pending') 
      RETURNING *`,
      [user_id, creator_name, title, description, problem_statement, solution_idea, budget_breakdown, contact_email, social_links, goal_amount, idProofBuffer, mimeType]
    );

    res.json({ message: "Campaign submitted for admin approval", project: result.rows[0] });
  } catch (err) {
    console.error("Error inserting project:", err);
    res.status(500).send(err.message);
  }
});


// Get only approved campaigns (public)
app.get("/projects", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM projects WHERE status = 'approved'");
    res.json(result.rows);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Admin - get all pending campaigns
app.get("/projects/pending", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM projects WHERE status = 'pending'");
    res.json(result.rows);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Admin - approve campaign
app.put("/projects/:id/approve", async (req, res) => {
  try {
    await pool.query("UPDATE projects SET status='approved' WHERE project_id=$1", [req.params.id]);
    res.json({ message: "Campaign approved!" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Admin - reject campaign
app.put("/projects/:id/reject", async (req, res) => {
  try {
    await pool.query("UPDATE projects SET status='rejected' WHERE project_id=$1", [req.params.id]);
    res.json({ message: "Campaign rejected!" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Admin - fetch ID proof file
app.get("/projects/:id/idproof", async (req, res) => {
  try {
    const result = await pool.query("SELECT id_proof, id_proof_type FROM projects WHERE project_id=$1", [req.params.id]);

    if (result.rows.length === 0 || !result.rows[0].id_proof) {
      return res.status(404).send("No ID proof found");
    }

    res.setHeader("Content-Type", result.rows[0].id_proof_type || "application/octet-stream");
    res.send(result.rows[0].id_proof);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Delete campaign
app.delete("/projects/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM projects WHERE project_id = $1", [req.params.id]);
    res.json({ message: "Campaign deleted" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// ------------------ CONTRIBUTIONS ------------------
const { execFile } = require("child_process");

app.post("/contributions", async (req, res) => {
  const { project_id, user_id, amount } = req.body;

  try {
    // Fetch project goal + current raised
    const projectResult = await pool.query(
      `SELECT p.*, COALESCE(SUM(c.amount),0) as current_raised
       FROM projects p
       LEFT JOIN contributions c ON p.project_id = c.project_id
       WHERE p.project_id=$1
       GROUP BY p.project_id`,
      [project_id]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).send({ error: "Project not found" });
    }

    const project = projectResult.rows[0];
    const goalAmount = parseFloat(project.goal_amount);
    const currentRaised = parseFloat(project.current_raised);
    const remainingAllowed = goalAmount - currentRaised;

    // Check: Cannot exceed goal
    if (remainingAllowed <= 0) {
      return res.status(400).send({ error: "This project has already reached its goal!" });
    }

    if (parseFloat(amount) > remainingAllowed) {
      return res.status(400).send({
        error: `You can only donate up to ₹${remainingAllowed}. Goal: ₹${goalAmount}, Already Raised: ₹${currentRaised}`
      });
    }

    // Insert contribution
    const result = await pool.query(
      "INSERT INTO contributions (project_id, user_id, amount) VALUES ($1, $2, $3) RETURNING *",
      [project_id, user_id, amount]
    );
    const contribution = result.rows[0];

    // Calculate percentage donation
    const donationPercent = (amount / goalAmount) * 100;

    // Find applicable reward
    const rewardResult = await pool.query(
      "SELECT * FROM rewards_master WHERE $1 BETWEEN min_percentage AND max_percentage LIMIT 1",
      [donationPercent]
    );

    let rewardAssigned = null;
    if (rewardResult.rows.length > 0) {
      const reward = rewardResult.rows[0];

      // Save claimed reward
      const claimedRes = await pool.query(
        "INSERT INTO rewards_claimed (contribution_id, reward_id) VALUES ($1,$2) RETURNING *",
        [contribution.contribution_id, reward.reward_id]
      );

      const claimedReward = claimedRes.rows[0];
      rewardAssigned = reward.reward_description;

      // Send immediate success response
      res.json({
        message: "Contribution successful",
        contribution,
        reward: rewardAssigned
      });

      // Handle async actions (email + certificate) after response
      if (reward.reward_description.toLowerCase().includes("personalized appreciation email")) {
        (async () => {
          try {
            const userResult = await pool.query("SELECT * FROM users WHERE user_id=$1", [user_id]);
            const contributor = userResult.rows[0];

            const mailOptions = {
              from: process.env.EMAIL_USER,
              to: contributor.email,
              subject: `Thank You for Supporting ${project.title}`,
              text: `
Dear ${contributor.name},

We are truly grateful for your generous support towards our project "${project.title}".
Your contribution of ₹${amount} brings us one step closer to reaching our goal of ₹${goalAmount}.

Your belief in our mission means a lot to us. With supporters like you, we are confident that we can make this project a success and create a real impact.

As a valued supporter, please know that your contribution is recognized and deeply appreciated. Together, we are building something meaningful.

Thank you once again for standing with us on this journey.

Warm regards,  
The ${project.title} Team
              `
            };

            await transporter.sendMail(mailOptions);
            console.log("Appreciation email sent to", contributor.email);
          } catch (emailErr) {
            console.error("Failed to send email:", emailErr.message);
          }
        })();
      }

      if (reward.reward_description.toLowerCase().includes("certificate")) {
        (async () => {
          try {
            const userResult = await pool.query("SELECT * FROM users WHERE user_id=$1", [user_id]);
            const contributor = userResult.rows[0];

            execFile(process.env.PYTHON_PATH || "python", [
              path.join(__dirname, "generate_certificate.py"),
              claimedReward.claim_id,
              contributor.name,
              project.title,
              amount,
              goalAmount
            ], (error, stdout, stderr) => {
              if (error) {
                console.error(" Python error:", error.message);
              }
              if (stderr) console.error("Python stderr:", stderr);
              console.log("Certificate generated via Python for", contributor.name);
            });
          } catch (certErr) {
            console.error("Failed to generate certificate:", certErr.message);
          }
        })();
      }
           // Check if project goal is now reached
      (async () => {
        try {
          const raisedRes = await pool.query(
            "SELECT COALESCE(SUM(amount),0) AS raised FROM contributions WHERE project_id=$1",
            [project_id]
          );
          const raised = parseFloat(raisedRes.rows[0].raised);

          if (raised >= parseFloat(goalAmount)) {
            // Fetch creator email
            const creatorResult = await pool.query(
              "SELECT email, name FROM users WHERE user_id=$1",
              [project.user_id]
            );
            const creator = creatorResult.rows[0];

            const goalMail = {
              from: process.env.EMAIL_USER,
              to: creator.email,
              subject: "🎉 Congratulations! Your Project Has Reached Its Funding Goal 🎉",
              text: `
Dear ${creator.name},

We are thrilled to inform you that your project "${project.title}" has successfully reached its funding goal of ₹${goalAmount} on CrowdFundX! 🎉

This achievement is a reflection of your vision and the strong support from contributors who truly believe in your idea. Your dedication and efforts have inspired a community to stand with you.

On behalf of the entire CrowdFundX team, we congratulate you on this success and look forward to seeing your project come to life.

Warm regards,
The CrowdFundX Team
              `
            };

            await transporter.sendMail(goalMail);
            console.log("Goal reached email sent to project creator:", creator.email);
          }
        } catch (goalErr) {
          console.error("Failed to check/send goal reached email:", goalErr.message);
        }
      })();

      return;
    }

    // If no reward
    res.json({
      message: "Contribution successful",
      contribution,
      reward: "No reward assigned"
    });

  } catch (err) {
    console.error("Error in contribution:", err);
    res.status(500).send({ error: err.message });
  }
});

// ------------------ Download Certificate ------------------
app.get("/rewards/:claimId/certificate", async (req, res) => {
  try {
    const { claimId } = req.params;
    const result = await pool.query(
      "SELECT certificate_pdf, certificate_name FROM rewards_claimed WHERE claim_id=$1",
      [claimId]
    );

    if (result.rows.length === 0 || !result.rows[0].certificate_pdf) {
      return res.status(404).send("No certificate found");
    }

    res.setHeader("Content-Disposition", `attachment; filename=${result.rows[0].certificate_name}`);
    res.setHeader("Content-Type", "application/pdf");
    res.send(result.rows[0].certificate_pdf);
  } catch (err) {
    console.error("Error fetching certificate:", err);
    res.status(500).send("Error fetching certificate");
  }
});

app.get("/users/:id/rewards", async (req, res) => {
  const userId = req.params.id;

  try {
    const result = await pool.query(`
      SELECT 
        rc.claim_id,
        p.title AS project_title,
        c.amount AS contribution_amount,
        rm.tier AS reward_tier,
        rm.reward_description,
        rc.certificate_name
      FROM contributions c
      JOIN projects p ON c.project_id = p.project_id
      LEFT JOIN rewards_claimed rc ON c.contribution_id = rc.contribution_id
      LEFT JOIN rewards_master rm ON rc.reward_id = rm.reward_id
      WHERE c.user_id = $1
      ORDER BY c.contribution_date DESC
    `, [userId]);

    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching user rewards:", err);
    res.status(500).send("Failed to fetch rewards");
  }
});



// ------------------ SUPPORTER SPOTLIGHT (Tier 3) ------------------
app.get("/projects/:id/supporters", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.name, c.amount, r.reward_description
       FROM rewards_claimed rc
       JOIN contributions c ON rc.contribution_id = c.contribution_id
       JOIN users u ON c.user_id = u.user_id
       JOIN rewards_master r ON rc.reward_id = r.reward_id
       WHERE c.project_id = $1
       AND LOWER(r.reward_description) LIKE '%recognition on project page%'`,
      [req.params.id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching supporters:", err.message);
    res.status(500).send(err.message);
  }
});

// ------------------ Contributor Rewards ------------------
app.get("/users/:id/rewards", async (req, res) => {
  const userId = req.params.id;

  try {
    const result = await pool.query(`
      SELECT 
        p.title AS project_title,
        c.amount AS contribution_amount,
        rm.tier AS reward_tier,
        rm.reward_description
      FROM contributions c
      JOIN projects p ON c.project_id = p.project_id
      LEFT JOIN rewards_claimed rc ON c.contribution_id = rc.contribution_id
      LEFT JOIN rewards_master rm ON rc.reward_id = rm.reward_id
      WHERE c.user_id = $1
      ORDER BY c.contribution_date DESC
    `, [userId]);

    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching user rewards:", err);
    res.status(500).send("Failed to fetch rewards");
  }
});


// ------------------ REWARDS MASTER (Admin-defined) ------------------

// Add a new reward tier
app.post("/rewards_master", async (req, res) => {
  const { tier, min_percentage, max_percentage, reward_description } = req.body;
  try {
    const result = await pool.query(
      "INSERT INTO rewards_master (tier, min_percentage, max_percentage, reward_description) VALUES ($1,$2,$3,$4) RETURNING *",
      [tier, min_percentage, max_percentage, reward_description]
    );
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Get all reward tiers
app.get("/rewards_master", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM rewards_master ORDER BY min_percentage ASC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Delete a reward tier
app.delete("/rewards_master/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM rewards_master WHERE reward_id=$1", [req.params.id]);
    res.json({ message: "Reward deleted" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});


// ------------------ USERS DELETE ------------------
app.delete("/users/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM users WHERE user_id = $1", [req.params.id]);
    res.json({ message: "User deleted" });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Get project by ID
app.get("/projects/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM projects WHERE project_id = $1",
      [req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Project not found" });
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Get current raised amount for a project
app.get("/projects/:id/raised", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT COALESCE(SUM(amount),0) as raised FROM contributions WHERE project_id=$1",
      [req.params.id]
    );
    res.json({ raised: result.rows[0].raised });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// ------------------ PAYMENTS ------------------
app.post("/payments", async (req, res) => {
  const { user_id, project_id, amount, action } = req.body;  
  // action = "success" (Pay Now) OR "failed" (Cancel)

  try {
    // 1️ Contributor side (Debit Transaction)
    const contribTx = await pool.query(
      `INSERT INTO contributor_transactions 
       (user_id, project_id, amount, debit_amount, status, transaction_date) 
       VALUES ($1,$2,$3,$3,$4,NOW()) RETURNING *`,
      [user_id, project_id, amount, action]
    );

    // 2️ If payment is success → also credit Admin
    if (action === "success") {
      await pool.query(
        `INSERT INTO admin_transactions 
         (contributor_transaction_id, amount, status, transaction_type, transaction_date) 
         VALUES ($1,$2,'success','credit',NOW())`,
        [contribTx.rows[0].transaction_id, amount]
      );
    }

    res.json({
      message: action === "success" 
        ? "Payment recorded successfully"
        : "Payment failed / cancelled",
      transaction: contribTx.rows[0]
    });

  } catch (err) {
    console.error("Payment error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ------------------ Contributor Transaction History ------------------
app.get("/contributor/:user_id/transactions", async (req, res) => {
  const { user_id } = req.params;

  try {
    const result = await pool.query(
      `SELECT ct.transaction_id, ct.amount, ct.status, ct.transaction_date,
              p.title AS project_title, p.creator_name
       FROM contributor_transactions ct
       JOIN projects p ON ct.project_id = p.project_id
       WHERE ct.user_id = $1
       ORDER BY ct.transaction_date DESC`,
      [user_id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching contributor transactions:", err);
    res.status(500).json({ error: err.message });
  }
});

// ------------------ CREATOR PROJECTS ------------------
app.get("/creator/:id/projects", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      "SELECT project_id, title, description, goal_amount, status FROM projects WHERE user_id=$1 ORDER BY project_id DESC",
      [id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching creator projects:", err);
    res.status(500).json({ error: "Failed to fetch projects" });
  }
});
// ------------------ CREATOR DONATIONS ------------------
app.get("/creator/:id/donations", async (req, res) => {
  const creatorId = req.params.id;
  const { project } = req.query; // project title filter

  try {
    let query = `
      SELECT u.name AS contributor_name, p.title AS project_title, c.amount, c.contribution_date, r.reward_description
      FROM contributions c
      JOIN users u ON c.user_id = u.user_id
      JOIN projects p ON c.project_id = p.project_id
      LEFT JOIN rewards_claimed rc ON c.contribution_id = rc.contribution_id
      LEFT JOIN rewards_master r ON rc.reward_id = r.reward_id
      WHERE p.user_id = $1
    `;
    const params = [creatorId];

    if (project) {
      query += " AND p.title = $2";
      params.push(project);
    }

    query += " ORDER BY c.contribution_date DESC";

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching donations:", err);
    res.status(500).json({ error: err.message });
  }
});

// ------------------ CREATOR PROJECT TITLES ------------------
app.get("/creator/:id/projects", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT DISTINCT title FROM projects WHERE user_id=$1 ORDER BY title ASC",
      [req.params.id]
    );
    res.json(result.rows.map(r => r.title));
  } catch (err) {
    console.error("Error fetching project titles:", err);
    res.status(500).json({ error: "Failed to fetch project titles" });
  }
});

// ------------------ CREATOR CREDENTIALS ------------------

// Save credentials
app.post("/creator/credentials", async (req, res) => {
  const { user_id, account_holder_name, bank_name, ifsc_code, account_number } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO creator_credentials 
      (user_id, account_holder_name, bank_name, ifsc_code, account_number) 
      VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [user_id, account_holder_name, bank_name, ifsc_code, account_number]
    );

    res.json({ message: "Credentials saved successfully", credentials: result.rows[0] });
  } catch (err) {
    console.error("Error saving credentials:", err);
    res.status(500).json({ error: err.message });
  }
});

// Fetch credentials (for displaying later if needed)
// NEW - return all credentials
app.get("/creator/:id/credentials", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      "SELECT * FROM creator_credentials WHERE user_id=$1 ORDER BY is_default DESC, credential_id ASC",
      [id]
    );
    res.json(result.rows); // <-- return array
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch credentials" });
  }
});


// ------------------ CREATOR CREDENTIALS ------------------

// Update credentials
app.put("/creator/credentials/:id", async (req, res) => {
  const { account_holder_name, bank_name, ifsc_code, account_number } = req.body;
  try {
    const result = await pool.query(
      `UPDATE creator_credentials 
       SET account_holder_name=$1, bank_name=$2, ifsc_code=$3, account_number=$4 
       WHERE credential_id=$5 RETURNING *`,
      [account_holder_name, bank_name, ifsc_code, account_number, req.params.id]
    );
    res.json({ message: "Credentials updated successfully", credentials: result.rows[0] });
  } catch (err) {
    console.error("Error updating credentials:", err);
    res.status(500).json({ error: err.message });
  }
});

// Delete credentials
app.delete("/creator/credentials/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM creator_credentials WHERE credential_id=$1", [req.params.id]);
    res.json({ message: "Credentials deleted successfully" });
  } catch (err) {
    console.error("Error deleting credentials:", err);
    res.status(500).json({ error: err.message });
  }
});

// ------------------ WITHDRAWAL REQUESTS ------------------

// ---------------- CREATE NEW WITHDRAWAL REQUEST ----------------
app.post("/withdrawals", async (req, res) => {
  try {
    const { project_id, amount_request } = req.body;

    // 🔎 First check: Does the project’s creator have a default credential?
    const creatorRes = await pool.query(
      `SELECT user_id FROM projects WHERE project_id = $1`,
      [project_id]
    );
    if (creatorRes.rowCount === 0) {
      return res.status(400).json({ error: "Invalid project." });
    }
    const creatorId = creatorRes.rows[0].user_id;

    const credsRes = await pool.query(
      `SELECT * FROM creator_credentials WHERE user_id = $1 AND is_default = TRUE`,
      [creatorId]
    );
    if (credsRes.rowCount === 0) {
      return res.status(400).json({
        error: "Please submit your payment credentials first before requesting withdrawal."
      });
    }

    // 1️ Get total donations for this project
    const donationsResult = await pool.query(
      `SELECT COALESCE(SUM(amount),0) AS total_donations 
       FROM contributions 
       WHERE project_id = $1`,
      [project_id]
    );
    const totalDonations = parseFloat(donationsResult.rows[0].total_donations);

    // 2️ Get already approved withdrawals
    const withdrawalsResult = await pool.query(
      `SELECT COALESCE(SUM(amount_request),0) AS total_withdrawn 
       FROM withdrawal_requests 
       WHERE project_id = $1 AND status = 'approved'`,
      [project_id]
    );
    const totalWithdrawn = parseFloat(withdrawalsResult.rows[0].total_withdrawn);

    // 3️ Calculate available balance
    const availableBalance = totalDonations - totalWithdrawn;

    if (amount_request > availableBalance) {
      return res.status(400).json({ error: `You can only withdraw up to ₹${availableBalance}` });
    }

    // 4️ Insert new withdrawal request (status = pending)
    await pool.query(
      `INSERT INTO withdrawal_requests (project_id, amount_request, status, request_date) 
       VALUES ($1, $2, 'pending', NOW())`,
      [project_id, amount_request]
    );

    res.json({ message: "Withdrawal request submitted successfully!" });

  } catch (err) {
    console.error("Error submitting withdrawal:", err);
    res.status(500).json({ error: "Server error while submitting withdrawal" });
  }
});



// ---------------- GET AVAILABLE BALANCE FOR A PROJECT ----------------
app.get("/creator/:project_id/balance", async (req, res) => {
  const { project_id } = req.params;

  try {
    // total donations
    const donationsResult = await pool.query(
      `SELECT COALESCE(SUM(amount),0) AS total_donations 
       FROM contributions WHERE project_id = $1`,
      [project_id]
    );

    // total withdrawals (approved + pending)
    const withdrawalsResult = await pool.query(
      `SELECT COALESCE(SUM(amount_request),0) AS total_withdrawn 
       FROM withdrawal_requests 
       WHERE project_id = $1 AND status IN ('approved','pending')`,
      [project_id]
    );

    const availableBalance =
      parseFloat(donationsResult.rows[0].total_donations) -
      parseFloat(withdrawalsResult.rows[0].total_withdrawn);

    res.json({ balance: availableBalance });
  } catch (err) {
    console.error("Error fetching balance:", err);
    res.status(500).json({ error: "Server error while fetching balance" });
  }
});


// Get all withdrawal requests for a creator’s projects
app.get("/creator/:user_id/withdrawals", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT wr.*, p.title AS project_title
       FROM withdrawal_requests wr
       JOIN projects p ON wr.project_id = p.project_id
       WHERE p.creator_id = $1
       ORDER BY wr.request_date DESC`,
      [req.params.user_id]
    );

    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching withdrawal requests:", err);
    res.status(500).json({ error: err.message });
  }
});

// ------------------ WITHDRAWALS ------------------

// Get all pending withdrawal requests (Admin Dashboard)
app.get("/withdrawals/pending", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT w.request_id, w.amount_request, w.status, w.request_date,
             p.title AS project_title, u.name AS creator_name, cc.bank_name, cc.account_number
      FROM withdrawal_requests w
      JOIN projects p ON w.project_id = p.project_id
      JOIN users u ON p.user_id = u.user_id
      LEFT JOIN creator_credentials cc ON cc.user_id = u.user_id AND cc.is_default = true
      WHERE w.status = 'pending'
      ORDER BY w.request_date DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching withdrawals:", err);
    res.status(500).json({ error: err.message });
  }
});

// Approve withdrawal
app.put("/withdrawals/:id/approve", async (req, res) => {
  const requestId = req.params.id;

  try {
    // Update status first
    const updateRes = await pool.query(
      "UPDATE withdrawal_requests SET status='approved' WHERE request_id=$1 RETURNING *",
      [requestId]
    );
    if (updateRes.rows.length === 0)
      return res.status(404).json({ error: "Request not found" });

    const request = updateRes.rows[0];

    // Send immediate response (frontend will get popup fast)
    res.json({ message: "Withdrawal approved ✅" });

    // Continue email process in background
    (async () => {
      try {
        const infoRes = await pool.query(
          `
          SELECT u.name, u.email, p.title, cc.bank_name, cc.account_number
          FROM withdrawal_requests w
          JOIN projects p ON w.project_id = p.project_id
          JOIN users u ON p.user_id = u.user_id
          LEFT JOIN creator_credentials cc ON cc.user_id = u.user_id
          WHERE w.request_id=$1
        `,
          [requestId]
        );

        const { name, email, title, bank_name, account_number } =
          infoRes.rows[0];

        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: email,
          subject: "Your Withdrawal Request Has Been Approved ✅",
          text: `
Dear ${name},

We are pleased to inform you that your withdrawal request of ₹${request.amount_request} 
for your project "${title}" has been approved by the CrowdfundX team.

Your funds are now being processed and will be transferred to your registered account 
(${bank_name} - ****${account_number.slice(-4)}) within 2-3 business days.

Please keep an eye on your account and feel free to contact us if you have any concerns.

Warm regards,  
The CrowdfundX Team
          `,
        };

        await transporter.sendMail(mailOptions);
        console.log("Approval email sent to", email);
      } catch (err) {
        console.error("Failed to send approval email:", err.message);
      }
    })();
  } catch (err) {
    console.error("Approve withdrawal error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Reject withdrawal
app.put("/withdrawals/:id/reject", async (req, res) => {
  const requestId = req.params.id;

  try {
    // Update status
    const updateRes = await pool.query(
      "UPDATE withdrawal_requests SET status='rejected' WHERE request_id=$1 RETURNING *",
      [requestId]
    );
    if (updateRes.rows.length === 0)
      return res.status(404).json({ error: "Request not found" });

    const request = updateRes.rows[0];

    // Immediate response
    res.json({ message: "Withdrawal rejected ❌" });

    // Async email
    (async () => {
      try {
        const infoRes = await pool.query(
          `
          SELECT u.name, u.email, p.title
          FROM withdrawal_requests w
          JOIN projects p ON w.project_id = p.project_id
          JOIN users u ON p.user_id = u.user_id
          WHERE w.request_id=$1
        `,
          [requestId]
        );

        const { name, email, title } = infoRes.rows[0];

        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: email,
          subject: "Your Withdrawal Request Has Been Rejected ❌",
          text: `
Dear ${name},

We regret to inform you that your withdrawal request of ₹${request.amount_request} 
for your project "${title}" has been rejected.

Reason: This may be due to missing/incorrect payment credentials, 
or because the requested withdrawal exceeds the raised donations.

Please review and resubmit your request after corrections. 
If you need assistance, our support team is ready to help you.

Warm regards,  
The CrowdfundX Team
          `,
        };

        await transporter.sendMail(mailOptions);
        console.log("Rejection email sent to", email);
      } catch (err) {
        console.error("Failed to send rejection email:", err.message);
      }
    })();
  } catch (err) {
    console.error("Reject withdrawal error:", err);
    res.status(500).json({ error: err.message });
  }
});

// ------------------ ADMIN FINANCIAL OVERVIEW ------------------

// Get all creators, their credentials, and total donations per project
app.get("/admin/financials", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT u.name AS creator_name,
             cc.bank_name,
             cc.account_number,
             cc.ifsc_code,
             cc.account_holder_name,
             p.project_id,
             p.title AS project_title,
             COALESCE(SUM(c.amount), 0) AS total_donations
      FROM users u
      JOIN projects p ON u.user_id = p.user_id
      LEFT JOIN creator_credentials cc 
             ON u.user_id = cc.user_id 
             AND cc.is_default = true  
      LEFT JOIN contributions c ON p.project_id = c.project_id
      WHERE p.status = 'approved'
      GROUP BY u.name, cc.bank_name, cc.account_number, cc.ifsc_code, cc.account_holder_name, p.project_id, p.title
      ORDER BY u.name, p.title 
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching financials:", err);
    res.status(500).json({ error: err.message });
  }
});

// ------------------ WITHDRAWAL PAYMENT ------------------
app.post("/withdrawals/:id/pay", async (req, res) => {
  const requestId = req.params.id;

  try {
    // Fetch withdrawal + project + creator info
    const infoRes = await pool.query(`
      SELECT w.request_id, w.amount_request, p.project_id, u.user_id, u.name, u.email, 
             pc.bank_name, pc.account_number, pc.ifsc_code, pc.account_holder_name
      FROM withdrawal_requests w
      JOIN projects p ON w.project_id = p.project_id
      JOIN users u ON p.user_id = u.user_id
      LEFT JOIN creator_credentials pc ON pc.user_id = u.user_id
      WHERE w.request_id=$1 AND w.status='approved'
    `, [requestId]);

    if (infoRes.rows.length === 0) {
      return res.status(404).json({ error: "Approved withdrawal request not found" });
    }

    const { request_id, amount_request, project_id, user_id, name, email, bank_name, account_number, ifsc_code, account_holder_name } = infoRes.rows[0];

    // Insert into Creator Transactions (Credit) FIRST
const creatorTx = await pool.query(
  `INSERT INTO creator_transactions 
   (request_id, user_id, project_id, amount, transaction_type, status, transaction_date) 
   VALUES ($1,$2,$3,$4,'credit','success',NOW()) RETURNING *`,
  [request_id, user_id, project_id, amount_request]
);

// Insert into Admin Transactions (Debit) with creator_transaction_id
const adminTx = await pool.query(
  `INSERT INTO admin_transactions 
   (creator_transaction_id, amount, status, transaction_type, transaction_date) 
   VALUES ($1,$2,'success','debit',NOW()) RETURNING *`,
  [creatorTx.rows[0].transaction_id, amount_request]
);


    // Send Email Notification
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: email,
      subject: "✅ Withdrawal Payment Processed",
      text: `
Dear ${name},

Your withdrawal payment of ₹${amount_request} for project ID ${project_id} 
has been successfully processed and credited to your registered account 
(${bank_name} - ****${account_number.slice(-4)}).

Transaction ID: ${creatorTx.rows[0].transaction_id}

Thank you for using CrowdFundX!

Warm regards,  
The CrowdFundX Team
      `
    };
    transporter.sendMail(mailOptions).catch(err => console.error("❌ Email error:", err.message));

    res.json({
      message: "Withdrawal payment processed successfully",
      admin_transaction: adminTx.rows[0],
      creator_transaction: creatorTx.rows[0]
    });

  } catch (err) {
    console.error("Withdrawal Payment Error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Get all approved withdrawal requests awaiting payment
app.get("/withdrawals/approved", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT w.request_id, w.amount_request, w.status, w.request_date,
             p.title AS project_title, u.name AS creator_name, 
             pc.bank_name, pc.account_number, pc.ifsc_code, pc.account_holder_name
      FROM withdrawal_requests w
      JOIN projects p ON w.project_id = p.project_id
      JOIN users u ON p.user_id = u.user_id
      LEFT JOIN creator_credentials pc ON pc.user_id = u.user_id AND pc.is_default = true
      WHERE w.status = 'approved'
      AND NOT EXISTS (
        SELECT 1 FROM creator_transactions ct WHERE ct.request_id = w.request_id
      )
      ORDER BY w.request_date DESC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching approved withdrawals:", err);
    res.status(500).json({ error: err.message });
  }
});

// Get creator's transaction history
app.get("/creator/:id/transactions", async (req, res) => {
  const creatorId = req.params.id;
  try {
    const result = await pool.query(`
      SELECT ct.transaction_id, ct.amount, ct.transaction_date, ct.status, 
             w.request_id, p.title AS project_title
      FROM creator_transactions ct
      JOIN withdrawal_requests w ON ct.request_id = w.request_id
      JOIN projects p ON w.project_id = p.project_id
      WHERE p.user_id = $1
      ORDER BY ct.transaction_date DESC
    `, [creatorId]);
    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching creator transactions:", err);
    res.status(500).json({ error: err.message });
  }
});

app.get("/admin/transactions", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        at.transaction_id,
        at.amount,
        at.status,
        at.transaction_type,
        at.transaction_date,

        -- Contributor transaction details (credits)
        u1.name AS contributor_name,
        p1.title AS contributor_project,

        -- Creator transaction details (debits)
        u2.name AS creator_name,
        p2.title AS creator_project

      FROM admin_transactions at
      LEFT JOIN contributor_transactions c ON at.contributor_transaction_id = c.transaction_id
      LEFT JOIN projects p1 ON c.project_id = p1.project_id
      LEFT JOIN users u1 ON c.user_id = u1.user_id

      LEFT JOIN creator_transactions ct ON at.creator_transaction_id = ct.transaction_id
      LEFT JOIN projects p2 ON ct.project_id = p2.project_id
      LEFT JOIN users u2 ON ct.user_id = u2.user_id

      ORDER BY at.transaction_date DESC
    `);

    res.json(result.rows);
  } catch (err) {
    console.error("Error fetching admin transactions:", err);
    res.status(500).json({ error: err.message });
  }
});

// Set default credential
app.put("/creator/credentials/:id/default", async (req, res) => {
  const { id } = req.params;
  try {
    // find user_id for this credential
    const credRes = await pool.query("SELECT user_id FROM creator_credentials WHERE credential_id=$1", [id]);
    if (credRes.rows.length === 0) return res.status(404).json({ error: "Credential not found" });
    const userId = credRes.rows[0].user_id;

    // reset all to false
    await pool.query("UPDATE creator_credentials SET is_default=false WHERE user_id=$1", [userId]);

    // set this one to default
    await pool.query("UPDATE creator_credentials SET is_default=true WHERE credential_id=$1", [id]);

    res.json({ message: "Default credential set successfully" });
  } catch (err) {
    console.error("Error setting default:", err);
    res.status(500).json({ error: "Failed to set default" });
  }
});



// =================== START SERVER ===================
const PORT = Number(process.env.PORT || 5000);
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
