const pool = require("./db");

const createTables = async () => {
    try {
        await pool.query(`
            CREATE TABLE IF NOT EXISTS parties (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                party_code VARCHAR(30) UNIQUE,
                party_name VARCHAR(150) NOT NULL,
                contact_person VARCHAR(150),
                mobile VARCHAR(30),
                email VARCHAR(150),
                address TEXT,
                city VARCHAR(100),
                country VARCHAR(100),
                opening_balance DECIMAL(15,2) DEFAULT 0.00,
                opening_balance_type ENUM('Debit','Credit')
                    DEFAULT 'Debit',
                status ENUM('Active','Inactive')
                    DEFAULT 'Active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,

                INDEX idx_party_name (party_name),
                INDEX idx_party_mobile (mobile),
                INDEX idx_party_status (status)
            )
        `);

        console.log("✅ Parties Table Created Successfully");

    } catch (error) {
        console.error("❌ Party Table Creation Error:", error);
        throw error;
    }
};

module.exports = createTables;