
const pool = require("./db");

const createTables = async () => {
    try {

        // =====================================
        // PARTIES TABLE (EXISTING)
        // =====================================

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
                opening_balance_type ENUM('Debit','Credit') DEFAULT 'Debit',
                status ENUM('Active','Inactive') DEFAULT 'Active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,

                INDEX idxpartyname (party_name),
                INDEX idxpartymobile (mobile),
                INDEX idxpartystatus (status)
            )
        `);


        // =====================================
        // DELIVERY CHALLANS TABLE
        // =====================================

        await pool.query(`
            CREATE TABLE IF NOT EXISTS deliverychallans (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                challanno VARCHAR(50) NOT NULL UNIQUE,
                challandate DATE NOT NULL,
                partyid BIGINT NOT NULL,
                amount DECIMAL(15,2) DEFAULT 0.00,
                remarks TEXT,
                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,

                INDEX idxchallanparty (partyid),
                INDEX idxchallandate (challandate),

                CONSTRAINT fkdeliverychallanparty
                    FOREIGN KEY (partyid)
                    REFERENCES parties(id)
                    ON DELETE RESTRICT
            )
        `);


        // =====================================
        // CHALLAN ATTACHMENTS TABLE
        // =====================================

        await pool.query(`
            CREATE TABLE IF NOT EXISTS challanattachments (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                challanid BIGINT NOT NULL,
                filename VARCHAR(255) NOT NULL,
                filepath VARCHAR(500) NOT NULL,
                filetype VARCHAR(100),
                filesize BIGINT,
                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                INDEX idxattachmentchallan (challanid),

                CONSTRAINT fkchallanattachment
                    FOREIGN KEY (challanid)
                    REFERENCES deliverychallans(id)
                    ON DELETE CASCADE
            )
        `);

                // =====================================
        // RECEIPTS TABLE
        // =====================================

        await pool.query(`
            CREATE TABLE IF NOT EXISTS receipts (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,
                receiptno VARCHAR(50) NOT NULL UNIQUE,
                receiptdate DATE NOT NULL,
                partyid BIGINT NOT NULL,
                amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
                paymentmode ENUM('Cash','Bank','Other') NOT NULL DEFAULT 'Cash',
                transactionreference VARCHAR(100),
                remarks TEXT,
                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updatedat TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,

                INDEX idxreceiptparty (partyid),
                INDEX idxreceiptdate (receiptdate),

                CONSTRAINT fkreceiptparty
                    FOREIGN KEY (partyid)
                    REFERENCES parties(id)
                    ON DELETE RESTRICT
            )
        `);

                // =====================================
        // BACKUP HISTORY TABLE
        // =====================================

        await pool.query(`
            CREATE TABLE IF NOT EXISTS backuphistory (
                id BIGINT AUTO_INCREMENT PRIMARY KEY,

                backupdate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                backuptype ENUM('Manual','Automatic')
                    DEFAULT 'Manual',

                databasefile VARCHAR(255),

                attachmentsfile VARCHAR(255),

                databasesize VARCHAR(30),

                attachmentssize VARCHAR(30),

                status ENUM('Success','Failed')
                    DEFAULT 'Success',

                message TEXT,

                createdat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

                INDEX idxbackupdate (backupdate),
                INDEX idxbackupstatus (status)
            )
        `);
        
        console.log("All Database Tables Created Successfully");

    } catch (error) {
        console.error("Database Table Creation Error:", error);
        throw error;
    }
};

module.exports = createTables;
