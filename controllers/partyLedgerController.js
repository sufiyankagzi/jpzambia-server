
const pool = require("../config/db");

// =============================================
// GET ALL PARTY LEDGER SUMMARY
// GET /api/party-ledger
// =============================================

const getPartyLedgerList = async (req, res) => {
    try {
        const {
            search = "",
            status = "",
            page = 1,
            limit = 10
        } = req.query;

        const currentPage = Math.max(1, Number(page) || 1);

        const pageLimit = Math.min(
            100,
            Math.max(1, Number(limit) || 10)
        );

        const offset = (currentPage - 1) * pageLimit;

        let where = "WHERE 1=1";
        const params = [];

        // SEARCH FILTER
        if (search.trim()) {
            where += ` AND (
                p.party_code LIKE ?
                OR p.party_name LIKE ?
                OR p.contact_person LIKE ?
                OR p.mobile LIKE ?
                OR p.city LIKE ?
            )`;

            const value = `%${search.trim()}%`;

            params.push(
                value,
                value,
                value,
                value,
                value
            );
        }

        // STATUS FILTER
        if (status) {
            where += " AND p.status = ?";
            params.push(status);
        }

        // TOTAL RECORDS
        const [countResult] = await pool.execute(
            `SELECT COUNT(*) AS total
             FROM parties p
             ${where}`,
            params
        );

        // PARTY LEDGER SUMMARY
        const [parties] = await pool.query(
            `
            SELECT
                p.id,
                p.party_code,
                p.party_name,
                p.contact_person,
                p.mobile,
                p.email,
                p.city,
                p.status,
                p.opening_balance,
                p.opening_balance_type,

                COALESCE(dc.total_debit, 0) AS challan_amount,

                COALESCE(r.total_credit, 0) AS receipt_amount,

                COALESCE(dc.total_debit, 0) AS total_debit,
                (
                    CASE
                        WHEN LOWER(p.opening_balance_type) = 'credit'
                        THEN p.opening_balance
                        ELSE 0
                    END
                    +
                    COALESCE(r.total_credit, 0)
                ) AS total_credit,

                (
                    CASE
                        WHEN LOWER(p.opening_balance_type) = 'credit'
                        THEN -p.opening_balance
                        ELSE p.opening_balance
                    END
                    +
                    COALESCE(dc.total_debit, 0)
                    -
                    COALESCE(r.total_credit, 0)
                ) AS closing_balance

            FROM parties p

            LEFT JOIN (
                SELECT
                    partyid,
                    SUM(amount) AS total_debit
                FROM deliverychallans
                GROUP BY partyid
            ) dc ON dc.partyid = p.id

            LEFT JOIN (
                SELECT
                    partyid,
                    SUM(amount) AS total_credit
                FROM receipts
                GROUP BY partyid
            ) r ON r.partyid = p.id

            ${where}

            ORDER BY p.id DESC

            LIMIT ? OFFSET ?
            `,
            [...params, pageLimit, offset]
        );

        res.status(200).json({
            success: true,
            data: parties,
            pagination: {
                total: Number(countResult[0].total),
                page: currentPage,
                limit: pageLimit,
                totalPages: Math.ceil(
                    Number(countResult[0].total) / pageLimit
                )
            }
        });

    } catch (error) {
        console.error("Party Ledger List Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch party ledger"
        });
    }
};


// =============================================
// GET SINGLE PARTY LEDGER
// GET /api/party-ledger/:id
// =============================================

const getPartyLedgerById = async (req, res) => {
    try {
        const { id } = req.params;

        const { fromDate = "", toDate = "" } = req.query;

        // VALIDATE PARTY ID
        if (
            !Number.isFinite(Number(id)) ||
            Number(id) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid party ID"
            });
        }

        // VALIDATE DATES
        const isValidDate = (date) => {
            if (!date) return true;

            return (
                /^\d{4}-\d{2}-\d{2}$/.test(date) &&
                !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
                new Date(`${date}T00:00:00Z`)
                    .toISOString()
                    .slice(0, 10) === date
            );
        };

        if (!isValidDate(fromDate) || !isValidDate(toDate)) {
            return res.status(400).json({
                success: false,
                message: "Invalid date format. Use YYYY-MM-DD"
            });
        }

        if (fromDate && toDate && fromDate > toDate) {
            return res.status(400).json({
                success: false,
                message: "From date cannot be greater than To date"
            });
        }

        // GET PARTY DETAILS
        const [partyRows] = await pool.execute(
            `
            SELECT
                id,
                party_code,
                party_name,
                contact_person,
                mobile,
                email,
                address,
                city,
                country,
                opening_balance,
                opening_balance_type,
                status
            FROM parties
            WHERE id = ?
            `,
            [id]
        );

        if (partyRows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Party not found"
            });
        }

        const party = partyRows[0];

        const openingBalance = Number(
            party.opening_balance || 0
        );

        const openingType =
            String(party.opening_balance_type || "Debit").toLowerCase();

        const openingEffect =
            openingType === "credit"
                ? -openingBalance
                : openingBalance;

        // =====================================
        // CALCULATE BROUGHT FORWARD BALANCE
        // =====================================

        let previousChallanQuery = `
            SELECT COALESCE(SUM(amount), 0) AS total
            FROM deliverychallans
            WHERE partyid = ?
        `;

        let previousReceiptQuery = `
            SELECT COALESCE(SUM(amount), 0) AS total
            FROM receipts
            WHERE partyid = ?
        `;

        const previousChallanParams = [id];
        const previousReceiptParams = [id];

        if (fromDate) {
            previousChallanQuery += " AND challandate < ?";
            previousReceiptQuery += " AND receiptdate < ?";

            previousChallanParams.push(fromDate);
            previousReceiptParams.push(fromDate);
        }

        const [previousChallans] = await pool.execute(
            previousChallanQuery,
            previousChallanParams
        );

        const [previousReceipts] = await pool.execute(
            previousReceiptQuery,
            previousReceiptParams
        );

        const previousDebit = Number(
            previousChallans[0].total || 0
        );

        const previousCredit = Number(
            previousReceipts[0].total || 0
        );

        const broughtForward = fromDate
    ? openingEffect + previousDebit - previousCredit
    : openingEffect;

        // =====================================
        // GET LEDGER TRANSACTIONS
        // =====================================

        let challanQuery = `
            SELECT
                id,
                challandate AS transaction_date,
                'Delivery Challan' AS transaction_type,
                challanno AS voucher_no,
                remarks AS particulars,
                amount AS debit,
                0 AS credit
            FROM deliverychallans
            WHERE partyid = ?
        `;

        let receiptQuery = `
            SELECT
                id,
                receiptdate AS transaction_date,
                'Receipt' AS transaction_type,
                receiptno AS voucher_no,
                remarks AS particulars,
                0 AS debit,
                amount AS credit
            FROM receipts
            WHERE partyid = ?
        `;

        const challanParams = [id];
        const receiptParams = [id];

        if (fromDate) {
            challanQuery += " AND challandate >= ?";
            receiptQuery += " AND receiptdate >= ?";

            challanParams.push(fromDate);
            receiptParams.push(fromDate);
        }

        if (toDate) {
            challanQuery += " AND challandate <= ?";
            receiptQuery += " AND receiptdate <= ?";

            challanParams.push(toDate);
            receiptParams.push(toDate);
        }

        const transactionQuery = `
            ${challanQuery}

            UNION ALL

            ${receiptQuery}

            ORDER BY transaction_date ASC, id ASC
        `;

        const [transactions] = await pool.execute(
            transactionQuery,
            [...challanParams, ...receiptParams]
        );

        // =====================================
        // CALCULATE RUNNING BALANCE
        // =====================================

        let runningBalance = broughtForward;

        const ledgerTransactions = transactions.map((item) => {
            const debit = Number(item.debit || 0);
            const credit = Number(item.credit || 0);

            runningBalance += debit - credit;

            return {
                id: item.id,
                date: item.transaction_date,
                transaction_type: item.transaction_type,
                voucher_no: item.voucher_no,
                particulars: item.particulars,
                debit,
                credit,
                balance: Number(runningBalance.toFixed(2)),
                balance_type:
                    runningBalance < 0 ? "Credit" : "Debit"
            };
        });

        // =====================================
        // PERIOD TOTALS
        // =====================================

        const totalDebit = ledgerTransactions.reduce(
            (sum, item) => sum + item.debit,
            0
        );

        const totalCredit = ledgerTransactions.reduce(
            (sum, item) => sum + item.credit,
            0
        );

        const closingBalance =
            broughtForward + totalDebit - totalCredit;

        res.status(200).json({
            success: true,

            data: {
                party,

                summary: {
                    opening_balance: openingBalance,
                    opening_balance_type: party.opening_balance_type,

                    brought_forward: Number(
                        broughtForward.toFixed(2)
                    ),

                    brought_forward_type:
                        broughtForward < 0 ? "Credit" : "Debit",

                    debit: Number(totalDebit.toFixed(2)),
                    credit: Number(totalCredit.toFixed(2)),

                    closing_balance: Number(
                        closingBalance.toFixed(2)
                    ),

                    closing_balance_type:
                        closingBalance < 0 ? "Credit" : "Debit"
                },

                filters: {
                    fromDate,
                    toDate
                },

                transactions: ledgerTransactions
            }
        });

    } catch (error) {
        console.error("Party Ledger Detail Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch party ledger details"
        });
    }
};


// =============================================
// EXPORT CONTROLLERS
// =============================================

module.exports = {
    getPartyLedgerList,
    getPartyLedgerById
};
