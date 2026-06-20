const Database = require('better-sqlite3');
const path = require('path');
const { app } = require('electron');
const fs = require('fs');

const userDataPath = app.getPath('userData');
//this line would create db insie appdata
const dbPath = path.join(userDataPath, 'hamza_oil.db');

// this would create db file inside the root area of the app
// const dbPath = path.join(__dirname, 'point_of_sale.db');


if (!fs.existsSync(userDataPath)) {
    fs.mkdirSync(userDataPath, { recursive: true });
}

const db = new Database(dbPath, { verbose: console.log });

const initializeDB = () => {
    try {
        db.exec(`CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT, 
  username TEXT UNIQUE, 
  password TEXT, 
  usertype TEXT CHECK(usertype IN ('Admin', 'User')) DEFAULT 'User',
  permissions TEXT DEFAULT '[]' -- Stores feature classes as a JSON string
)`);

// Inside database.js -> initializeDB function
db.exec(`CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT, 
    name TEXT NOT NULL, 
    barcode TEXT UNIQUE, 
    cost_price REAL DEFAULT 0.0, 
    price REAL NOT NULL, 
    stock INTEGER DEFAULT 0, 
    min_stock_level INTEGER DEFAULT 0, 
    category TEXT,
    unit TEXT DEFAULT 'Pcs', -- Added this column
    status TEXT DEFAULT 'Active',
    created_at DATETIME
)`);

//customer table
db.exec(`CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT, 
    name TEXT NOT NULL, 
    vno TEXT, 
    mobile TEXT,
    logdate DATETIME, 
    nextdate DATETIME,
    reading REAL default 0, 
    nextreading REAL default 0,
    description TEXT
)`);
// Add this to your initializeDB function in database.js
db.exec(`CREATE TABLE IF NOT EXISTS scale_checkouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_id TEXT NOT NULL,
    product_id INTEGER,
    qty REAL,
    unit TEXT,
    price REAL,
    status TEXT DEFAULT 'Add in Cart',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`);
        db.exec(`CREATE TABLE IF NOT EXISTS categories (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE NOT NULL)`);
        db.exec(`CREATE TABLE IF NOT EXISTS purchases (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER, quantity INTEGER, cost_price REAL DEFAULT 0.0, supplier TEXT, purchase_date DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(product_id) REFERENCES products(id))`);
        db.exec(`CREATE TABLE IF NOT EXISTS sales (
    id INTEGER PRIMARY KEY AUTOINCREMENT, 
    customer_name TEXT, 
    total REAL, 
    discount REAL DEFAULT 0.0, 
    cash_received REAL DEFAULT 0.0, 
    change_due REAL DEFAULT 0.0, 
    payment_method TEXT, -- <--- New Column
    sale_date DATETIME DEFAULT CURRENT_TIMESTAMP, 
    processed_by TEXT, 
    refund_amount REAL DEFAULT 0.0, 
    return_date DATETIME
)`);

        db.exec(`CREATE TABLE IF NOT EXISTS return_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sale_id INTEGER,
    product_id INTEGER,
    quantity_returned INTEGER,
    refund_amount REAL,
    return_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (sale_id) REFERENCES sales(id),
    FOREIGN KEY (product_id) REFERENCES products(id))`);
db.exec(`CREATE TABLE IF NOT EXISTS staff_tbl (
    id INTEGER PRIMARY KEY AUTOINCREMENT, 
    name TEXT, 
    cnic TEXT, 
    contact TEXT, 
    designation TEXT, 
    doj TEXT, 
    salary REAL, 
    auth_leaves REAL DEFAULT 0, 
    allowance REAL, 
    status TEXT DEFAULT 'Active'
)`);

// 2. Salary Table: Added auth_leaves (the limit) and availed_leaves (actual taken)
// Note: 'leaves' column is renamed/replaced by these for clarity
db.exec(`CREATE TABLE IF NOT EXISTS salary_tbl (
    id INTEGER PRIMARY KEY AUTOINCREMENT, 
    staff_id INTEGER, 
    name TEXT, 
    salary REAL, 
    allowance REAL, 
    auth_leaves REAL DEFAULT 0, 
    availed_leaves REAL DEFAULT 0, 
    salary_month TEXT, 
    salary_year TEXT, 
    status TEXT DEFAULT 'Unpaid', 
    UNIQUE(staff_id, salary_month, salary_year)
)`);
// Add this inside your initializeDB function
db.exec(`CREATE TABLE IF NOT EXISTS supplier_return_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER,
    quantity_returned INTEGER,
    cost_price REAL DEFAULT 0.0,
    supplier TEXT,
    return_date DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id)
)`);

        db.exec(`CREATE TABLE IF NOT EXISTS sale_items (id INTEGER PRIMARY KEY AUTOINCREMENT, sale_id INTEGER, product_id INTEGER, quantity INTEGER, price REAL, FOREIGN KEY(sale_id) REFERENCES sales(id))`);

      const userCount = db.prepare('SELECT count(*) as count FROM users').get();
if (userCount.count === 0) {
  db.prepare(`INSERT INTO users (username, password, usertype, permissions) 
              VALUES (?, ?, ?, ?)`).run('Admin', 'admin123', 'Admin', JSON.stringify(['all']));
}
    } catch (err) { console.error("DB Init Error:", err); }
};
initializeDB();

// --- FUNCTIONS ---
function checkUser(username, password) { return db.prepare('SELECT * FROM users WHERE username = ? AND password = ?').get(username, password); }
function addUser(userData) { 
  return db.prepare(`INSERT INTO users (username, password, usertype, permissions) 
                    VALUES (?, ?, ?, ?)`).run(
                      userData.username, 
                      userData.password, 
                      userData.usertype,
                      userData.permissions // Expecting stringified JSON array
                    ); 
}
function addCustomer(userData) { 
    return db.prepare('INSERT INTO customers (name, vno, mobile, logdate, nextdate, reading, nextreading, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    userData.name,
    userData.vno,
    userData.mobile,
    userData.date,
    userData.nextdate,
    userData.reading,
    userData.nextreading,
    userData.description
    ); }

function getAllUsers() { return db.prepare('SELECT id, username, usertype FROM users').all(); }
function getCustomers() { return db.prepare('SELECT * FROM customers').all(); }

function addProduct(item) {
    try {
        // 🔥 Generate an exact local timestamp matching your system's clock
        const currentExactTime = new Date().toLocaleString();

        // Include the 'created_at' column in your insert statement
        return db.prepare(`
            INSERT INTO products (name, barcode, cost_price, price, stock, min_stock_level, category, unit, created_at) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            item.name, 
            item.barcode, 
            item.cost_price, 
            item.price, 
            item.stock, 
            item.min_stock_level, 
            item.category, 
            item.unit,
            currentExactTime // Saves local time (e.g., "6/10/2026, 10:54:00 AM")
        );
    } catch (error) {
        console.error("Database Add Product Error:", error);
        throw error;
    }
}


function getAllProducts() { 
  return db.prepare(`SELECT * FROM products WHERE unit = 'Pcs' ORDER BY id DESC`).all(); 
}
function getProductByBarcode(barcode) { return db.prepare("SELECT * FROM products WHERE barcode = ? AND unit = 'Pcs' AND status LIKE 'Active%'").get(barcode); }
function addCategory(name) { try { db.prepare('INSERT INTO categories (name) VALUES (?)').run(name); return { success: true }; } catch (e) { return { success: false, error: e.message }; } }
function getCategories() { try { const rows = db.prepare('SELECT id, name FROM categories ORDER BY name ASC').all(); return { success: true, categories: rows }; } catch (e) { return { success: false, error: e.message }; } }

function addPurchase(data) {
    try {
        const transaction = db.transaction(() => {
            // 🔥 FIX: Generate an exact local timestamp matching your system's clock
            const currentExactTime = new Date().toLocaleString();

            // 1. Record the entry into the purchases table with the local time string
            db.prepare(`
                INSERT INTO purchases (product_id, quantity, cost_price, supplier, purchase_date) 
                VALUES (?, ?, ?, ?, ?)
            `).run(
                data.productId, 
                data.quantity, 
                data.costPrice, 
                data.supplier, 
                currentExactTime
            );

            // 2. Increase stock properties inside products inventory profile
            db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?')
              .run(data.quantity, data.productId);

            return { success: true };
        });

        return transaction();
    } catch (error) {
        console.error("Database Add Purchase Error:", error);
        return { success: false, message: error.message };
    }
}


function processSaleManual(saleData) {
    const { 
        customerName, total, discount, cashReceived, 
        changeDue, items, processedBy, paymentMethod 
    } = saleData;

    const transaction = db.transaction(() => {
        // 1. Insert into Sales Table
        const info = db.prepare(`
            INSERT INTO sales (
                customer_name, total, discount, cash_received, 
                change_due, payment_method, processed_by, sale_date
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
        `).run(customerName, total, discount, cashReceived, changeDue, paymentMethod, processedBy);

        const saleId = info.lastInsertRowid;

        // 2. Prepare statements for the loop
        const insertItem = db.prepare(`
            INSERT INTO sale_items (sale_id, product_id, quantity, price) 
            VALUES (?, ?, ?, ?)
        `);
        const updateStock = db.prepare(`
            UPDATE products SET stock = stock - ? WHERE id = ?
        `);

        // 3. Loop through items to record them and update inventory
        for (const item of items) {
            insertItem.run(saleId, item.id, item.qty, item.price);
            updateStock.run(item.qty, item.id);
        }

        return { success: true, saleId };
    });

    try {
        return transaction();
    } catch (err) {
        console.error("Sale Process Error:", err);
        return { success: false, error: err.message };
    }
}


function processSale(saleData) {
    const { 
        customerName, total, discount, cashReceived, 
        changeDue, items, processedBy, paymentMethod 
    } = saleData;

    const transaction = db.transaction(() => {
        // 1. Insert into Sales Table
        const info = db.prepare(`
            INSERT INTO sales (
                customer_name, total, discount, cash_received, 
                change_due, payment_method, processed_by, sale_date
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now', 'localtime'))
        `).run(customerName, total, discount, cashReceived, changeDue, paymentMethod, processedBy);

        const saleId = info.lastInsertRowid;

        // 2. Prepare statements for the loop
        const insertItem = db.prepare(`
            INSERT INTO sale_items (sale_id, product_id, quantity, price) 
            VALUES (?, ?, ?, ?)
        `);
        const updateStock = db.prepare(`
            UPDATE products SET stock = stock - ? WHERE id = ?
        `);

        // 3. Loop through items to record them and update inventory
        for (const item of items) {
            insertItem.run(saleId, item.id, item.qty, item.price);
            updateStock.run(item.qty, item.id);
        }

        return { success: true, saleId };
    });

    try {
        return transaction();
    } catch (err) {
        console.error("Sale Process Error:", err);
        return { success: false, error: err.message };
    }
}











function getSalesReportByUser(date, username) {
    return db.prepare('SELECT id, customer_name, total, sale_date FROM sales WHERE date(sale_date) = ? AND processed_by = ? ORDER BY sale_date DESC').all(date, username);
}

function getReorderList() {
    return db.prepare('SELECT name, stock, min_stock_level, category FROM products WHERE stock <= (min_stock_level * 0.5)').all();
}

// DASHBOARD STATS FUNCTION
// DASHBOARD STATS FUNCTION
function getDashboardStats() {
  try {
    // Today's Sales & Orders
    const revenue = db.prepare(`SELECT SUM(total) as total FROM sales WHERE date(sale_date) = date('now', 'localtime')`).get().total || 0;
    const orders = db.prepare(`SELECT COUNT(*) as count FROM sales WHERE date(sale_date) = date('now', 'localtime')`).get().count || 0;

    // Count active products
    const activeProducts = db.prepare(`SELECT COUNT(*) as count FROM products WHERE status = 'Active' AND unit = 'Pcs'`).get().count || 0;

    // Monthly Sales
    const monthlySales = db.prepare(`SELECT SUM(total) as total FROM sales WHERE strftime('%m', sale_date) = strftime('%m', 'now')`).get().total || 0;

    // Daily Profit
    const dailyProfit = db.prepare(`
      SELECT SUM((si.price - p.cost_price) * si.quantity) as profit
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.id
      JOIN products p ON si.product_id = p.id
      WHERE date(s.sale_date) = date('now', 'localtime')
    `).get().profit || 0;

    // Monthly Profit
    const monthlyProfit = db.prepare(`
      SELECT SUM((si.price - p.cost_price) * si.quantity) as profit
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.id
      JOIN products p ON si.product_id = p.id
      WHERE strftime('%m', s.sale_date) = strftime('%m', 'now')
    `).get().profit || 0;

    // 🌟 NEW METRIC: Total Valuation of All Items Held in Stock
    const stockValuation = db.prepare(`
      SELECT SUM(stock * cost_price) as total_value 
      FROM products 
      WHERE stock > 0
    `).get().total_value || 0;

    return { 
      success: true, 
      revenue, 
      orders, 
      activeProducts, 
      monthlySales, 
      dailyProfit, 
      monthlyProfit,
      stockValuation // 🌟 Added to payload
    };
  } catch (error) {
    console.error("Dashboard Stats Error:", error);
    return { success: false, error: error.message };
  }
}

function updateProduct(data) {
    try {
        const stmt = db.prepare(`
            UPDATE products 
            SET name = ?, 
                category = ?, 
                cost_price = ?, 
                price = ?, 
                stock = ?, 
                min_stock_level = ?, 
                status = ? -- Added this
            WHERE id = ?
        `);

        const info = stmt.run(
            data.name, 
            data.category, 
            data.cost_price, 
            data.price, 
            data.stock, 
            data.min_stock_level, 
            data.status, // Added this
            data.id
        );
        return { success: info.changes > 0 };
    } catch (err) {
        console.error("Update Error:", err);
        return { success: false, error: err.message };
    }
}



//low stcok function
function getLowStockReport() {
    try {
        // This query finds items at 50% or less of their minimum stock level
        const sql = `
            SELECT id, name, stock, min_stock_level as target, 
            (min_stock_level - stock) as order_qty 
            FROM products 
            WHERE unit = 'Pcs' AND stock <= (min_stock_level * 0.5)
        `;
        return db.prepare(sql).all();
    } catch (err) {
        console.error("Database Error:", err);
        return [];
    }
}
//low stock code ends
//return
// --- RETURN FUNCTIONS ---

// 1. Customer Return: Customer -> You (Inventory Increases)
/**
 * Processes a customer return, updates inventory, 
 * updates the bill totals, and logs the history.
 */
function processCustomerReturn(returnData) {
    const { saleItemId, saleId, returnQty } = returnData;

    try {
        const transaction = db.transaction(() => {
            // 1. Get current item details from the sale
            const item = db.prepare('SELECT product_id, price, quantity FROM sale_items WHERE id = ?').get(saleItemId);
            
            if (!item) {
                throw new Error("Item not found on this bill.");
            }
            
            if (item.quantity < returnQty) {
                throw new Error("Return quantity exceeds purchase quantity.");
            }

            const refundValue = item.price * returnQty;
            
            // 🔥 FIX: Generate a consistent local date-time string matching your sales format
            const currentExactTime = new Date().toLocaleString(); 

            // 2. Log into Return History Table (Added return_date column to store the accurate time string)
            db.prepare(`
                INSERT INTO return_history (sale_id, product_id, quantity_returned, refund_amount, return_date)
                VALUES (?, ?, ?, ?, ?)
            `).run(saleId, item.product_id, returnQty, refundValue, currentExactTime);

            // 3. Update sale_items: Reduce the quantity purchased
            db.prepare('UPDATE sale_items SET quantity = quantity - ? WHERE id = ?')
              .run(returnQty, saleItemId);

            // 4. Update Sales table: Reduce total and track refund (Replaced CURRENT_TIMESTAMP with our exact local string)
            db.prepare(`
                UPDATE sales 
                SET total = total - ?,  
                    refund_amount = IFNULL(refund_amount, 0) + ?, 
                    return_date = ? 
                WHERE id = ?
            `).run(refundValue, refundValue, currentExactTime, saleId);

            // 5. Update Products Stock: Increase inventory
            db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?')
              .run(returnQty, item.product_id);

            // 6. Cleanup: Remove item from bill if quantity reaches 0
            db.prepare('DELETE FROM sale_items WHERE id = ? AND quantity <= 0')
              .run(saleItemId);

            return { success: true };
        });

        return transaction();
    } catch (error) {
        console.error("Database Return Error:", error);
        return { success: false, message: error.message };
    }
}


/**
 * Fetches all return records to display in the History UI
 */
function getReturnHistory() {
    try {
        return db.prepare(`
            SELECT 
                rh.id, 
                rh.sale_id, 
                p.name AS product_name, 
                rh.quantity_returned, 
                rh.refund_amount, 
                rh.return_date 
            FROM return_history rh
            JOIN products p ON rh.product_id = p.id
            ORDER BY rh.return_date DESC
        `).all();
    } catch (error) {
        console.error("Error fetching return history:", error);
        return [];
    }
}






// 2. Supplier Return: You -> Supplier (Inventory Decreases)
function processSupplierReturn(returnData) {
    try {
        const transaction = db.transaction(() => {
            // 🔥 Generate a consistent local date-time string matching your sales/purchase logs
            const currentExactTime = new Date().toLocaleString();

            // 0. FETCH product cost_price directly from DB to prevent frontend variable naming mismatches
            const product = db.prepare('SELECT cost_price FROM products WHERE id = ?').get(returnData.productId);
            if (!product) {
                throw new Error("Product not found in database.");
            }
            
            // Use the parameter value if present, otherwise fall back safely to database record
            const finalCostPrice = returnData.costPrice !== undefined ? returnData.costPrice : product.cost_price;

            // 1. Decrease stock because items are leaving your shop
            db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?')
              .run(returnData.quantity, returnData.productId);

            // 2. Record transaction in the purchases table with the correct time stamp
            db.prepare(`
                INSERT INTO purchases (product_id, quantity, cost_price, supplier, purchase_date) 
                VALUES (?, ?, ?, ?, ?)
            `).run(
                returnData.productId, 
                -returnData.quantity, 
                finalCostPrice, 
                returnData.supplier, 
                currentExactTime
            );

            // 3. Log the entry into Supplier Return History table with the correct time stamp
            db.prepare(`
                INSERT INTO supplier_return_history (product_id, quantity_returned, cost_price, supplier, return_date) 
                VALUES (?, ?, ?, ?, ?)
            `).run(
                returnData.productId, 
                returnData.quantity, 
                finalCostPrice, 
                returnData.supplier, 
                currentExactTime
            );

            return { success: true };
        });

        return transaction();
    } catch (error) {
        console.error("Database Supplier Return Error:", error);
        return { success: false, message: error.message };
    }
}



function getSupplierReturnHistory() {
    try {
        return db.prepare(`
            SELECT 
                srh.id,
                p.name AS product_name,
                p.barcode,
                srh.quantity_returned,
                srh.cost_price,
                srh.supplier,
                srh.return_date
            FROM supplier_return_history srh
            JOIN products p ON srh.product_id = p.id
            ORDER BY srh.return_date DESC
        `).all();
    } catch (error) {
        console.error("Error fetching supplier return history:", error);
        return [];
    }
}


// Add this to database.js
function getBillDetails(billId) {
    try {
        const bill = db.prepare("SELECT id, total, discount, cash_received, change_due, customer_name, refund_amount, return_date FROM sales WHERE id = ?").get(billId);
        if (!bill) return { success: false, message: "Bill not found" };

        const items = db.prepare(`
            SELECT 
                si.id AS sale_item_id,  -- FIX 1: You MUST select the ID here
                p.name, 
                p.barcode, 
                si.quantity, 
                si.price 
            FROM sale_items si
            JOIN products p ON si.product_id = p.id
            WHERE si.sale_id = ?        -- FIX 2: This must be sale_id
        `).all(billId);

        return { success: true, bill, items };
    } catch (err) {
        return { success: false, message: err.message };
    }
}


//return item detail

// database.js
function getReturnHistoryBySale(saleId) {
    // Note: use 'quantity_returned' as per your schema
    return db.prepare(`
        SELECT p.name, rh.quantity_returned, rh.refund_amount, rh.return_date 
        FROM return_history rh
        JOIN products p ON rh.product_id = p.id
        WHERE rh.sale_id = ?
    `).all(saleId);
}

// REMEMBER: Add getReturnHistoryBySale to your module.exports at the bottom!



//change password
// database.js
function changeUserPassword(currentPass, newPass) {
    try {
        // 1. Check if the current password is correct (Assuming user ID 1 for single-user system)
        const user = db.prepare("SELECT password FROM users WHERE id = 1").get();
        
        if (user.password !== currentPass) {
            return { success: false, message: "Current password incorrect." };
        }
        
        // 2. Update to new password
        db.prepare("UPDATE users SET password = ? WHERE id = 1").run(newPass);
        return { success: true };
    } catch (err) {
        return { success: false, message: err.message };
    }
}

// Don't forget to add changeUserPassword to module.exports!
function getSalesReportWithDetails(date, username) {
    const sql = `
        SELECT 
            s.id as sale_id, s.customer_name, s.sale_date, 
            s.total as grand_total, s.payment_method, -- Added payment_method
            si.product_id, p.name as product_name, si.quantity, si.price
        FROM sales s
        JOIN sale_items si ON s.id = si.sale_id
        JOIN products p ON si.product_id = p.id
        WHERE date(s.sale_date) = ? AND s.processed_by = ?
        ORDER BY s.sale_date DESC
    `;
    const rows = db.prepare(sql).all(date, username);
    
    const report = [];
    rows.forEach(row => {
        let sale = report.find(s => s.id === row.sale_id);
        if (!sale) {
            sale = {
                id: row.sale_id,
                customer: row.customer_name || 'Walking Customer',
                time: row.sale_date,
                total: row.grand_total,
                method: row.payment_method, // Capture payment method here
                items: []
            };
            report.push(sale);
        }
        sale.items.push({
            id: row.product_id,
            name: row.product_name,
            qty: row.quantity,
            price: row.price
        });
    });
    return report;
}


function updateCategory(id, newName) {
    return db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(newName, id);
}
// Don't forget to add getSaleDetails to your module.exports!
function getPurchases() {
    return db.prepare(`
        SELECT 
            p.*, 
            pr.name as product_name, 
            pr.barcode -- <--- Add this line
        FROM purchases p 
        JOIN products pr ON p.product_id = pr.id 
        ORDER BY p.purchase_date DESC
    `).all();
}


// Update specific purchase record
function updatePurchase(data) {
    try {
        // Updated SQL to only set quantity and cost_price for the specific record
        const stmt = db.prepare(`
            UPDATE purchases 
            SET quantity = ?, cost_price = ? 
            WHERE id = ?
        `);

        const info = stmt.run(
            data.quantity, 
            data.cost_price, 
            data.id
        );

        // info.changes will be 1 if the record was successfully found and updated
        return { success: info.changes > 0 };
    } catch (err) {
        console.error("Update Error:", err);
        return { success: false, error: err.message };
    }
}

//staff
const getStaff = () => db.prepare("SELECT * FROM staff_tbl ORDER BY id DESC").all();
const insertStaff = (data) => db.prepare(`INSERT INTO staff_tbl (name, cnic, contact, designation, doj, salary, allowance, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`).run(data.name, data.cnic, data.contact, data.designation, data.doj, data.salary, data.allowance, data.status);
const updateStaff = (id, data) => db.prepare(`UPDATE staff_tbl SET name=?, cnic=?, contact=?, designation=?, doj=?, salary=?, allowance=?, status=? WHERE id=?`).run(data.name, data.cnic, data.contact, data.designation, data.doj, data.salary, data.allowance, data.status, id);
const deleteStaff = (id) => db.prepare("DELETE FROM staff_tbl WHERE id = ?").run(id);

/**
 * Initiates salary records for all 'Active' staff members for a specific month/year.
 * It pulls the current Basic Salary, Allowance, and Authorized Leaves from staff_tbl.
 */
const initiateSalary = (month, year) => {
    try {
        // 1. Find staff members who are 'Active' but don't have a record for this month yet
        const missingStaff = db.prepare(`
            SELECT id, name, salary, allowance, auth_leaves 
            FROM staff_tbl 
            WHERE status = 'Active' 
            AND id NOT IN (
                SELECT staff_id FROM salary_tbl 
                WHERE salary_month = ? AND salary_year = ?
            )
        `).all(month, year);

        // 2. If everyone is already initiated, return early
        if (missingStaff.length === 0) {
            return { 
                success: false, 
                message: `Salary records for ${month} ${year} are already initiated for all active staff.` 
            };
        }

        // 3. Prepare the insert statement with the new auth_leaves column
        const insertStmt = db.prepare(`
            INSERT INTO salary_tbl (
                staff_id, 
                name, 
                salary, 
                allowance, 
                auth_leaves, 
                availed_leaves, 
                salary_month, 
                salary_year, 
                status
            ) VALUES (?, ?, ?, ?, ?, 0, ?, ?, 'Unpaid')
        `);

        // 4. Run as a transaction for safety (all or nothing)
        const transaction = db.transaction((staffList) => {
            for (const s of staffList) {
                insertStmt.run(
                    s.id,           // staff_id
                    s.name,         // name
                    s.salary,       // current basic salary
                    s.allowance,    // current allowance
                    s.auth_leaves,  // current authorized leave limit
                    month,          // salary_month
                    year            // salary_year
                );
            }
        });

        transaction(missingStaff);

        return { 
            success: true, 
            count: missingStaff.length 
        };

    } catch (err) {
        console.error("Initiate Salary Error:", err);
        return { success: false, error: err.message };
    }
};

/**
 * Updates the number of leaves actually taken by the staff member.
 * This can only be called from the frontend before the status is changed to 'Paid'.
 */
const updateAvailedLeaves = (id, count) => {
    return db.prepare(`
        UPDATE salary_tbl 
        SET availed_leaves = ? 
        WHERE id = ? AND status = 'Unpaid'
    `).run(count, id);
};
// database.js
// database.js - Updated to include original staff salary
const getSalaries = (month, year) => {
return db.prepare(`
    SELECT 
      s.*, 
      st.designation,
      st.salary as original_base 
    FROM salary_tbl s
    JOIN staff_tbl st ON s.staff_id = st.id
    WHERE s.salary_month = ? AND s.salary_year = ?
`).all(month, year);

};


const updateSalaryStatus = (id, status, paidSalary) => {
    // Added 'salary = ?' to the query
    return db.prepare("UPDATE salary_tbl SET status = ?, salary = ? WHERE id = ?")
             .run(status, paidSalary, id);
};
function getWeightItems() {
    return db.prepare("SELECT id, name, price FROM products WHERE unit = 'Kg' AND status = 'Active'").all();
}

// Add this to your initializeDB function in database.js
db.exec(`CREATE TABLE IF NOT EXISTS scale_checkouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    token_id TEXT NOT NULL,
    product_id INTEGER,
    qty REAL,
    unit TEXT,
    price REAL,
    status TEXT DEFAULT 'Add in Cart',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)`);

// Function to save the items
// B. The function that actually writes to the DB
function saveScaleCheckout(items, tokenId) {
    const insert = db.prepare(`INSERT INTO scale_checkouts (token_id, product_id, qty, unit, price) VALUES (?, ?, ?, ?, ?)`);
    const transaction = db.transaction((cartItems) => {
        for (const item of cartItems) {
            insert.run(tokenId, item.id, item.weight, 'Kg', item.price);
        }
    });
    transaction(items);
}

// Fetch pending items for a token
// database.js
// database.js
function getDetailedPendingTokens() {
    return db.prepare(`
        SELECT 
            sc.id,
            sc.token_id, 
            sc.qty, 
            sc.price, 
            sc.created_at,
            p.name AS product_name 
        FROM scale_checkouts sc
        JOIN products p ON sc.product_id = p.id
        WHERE sc.status = 'Add in Cart'
        ORDER BY sc.created_at DESC
    `).all();
}

// CRITICAL: Ensure you add getDetailedPendingTokens to module.exports


function finalizeTokenSale(payload) {
    // 1. Get the data from the object sent by Checkout.html
    const { tokenId, user } = payload; 

    // 2. Fetch all items in this token
    const items = db.prepare("SELECT * FROM scale_checkouts WHERE token_id = ?").all(tokenId);
    if (items.length === 0) return { success: false };

    const total = items.reduce((sum, item) => sum + (item.qty * item.price), 0);

    const transaction = db.transaction(() => {
        // 3. FIX: Ensure 2 '?' match 2 variables (total and user)
        const saleInfo = db.prepare(`
            INSERT INTO sales (customer_name, total, payment_method, processed_by, sale_date)
            VALUES ('General Customer', ?, 'Cash', ?, datetime('now', 'localtime'))
        `).run(total, user); // <--- Variable 1: total, Variable 2: user

        const saleId = saleInfo.lastInsertRowid;

        // 4. Update inventory and move items to sale_items
        const insertItem = db.prepare(`INSERT INTO sale_items (sale_id, product_id, quantity, price) VALUES (?, ?, ?, ?)`);
        const updateStock = db.prepare(`UPDATE products SET stock = stock - ? WHERE id = ?`);

        for (const item of items) {
            insertItem.run(saleId, item.product_id, item.qty, item.price);
            updateStock.run(item.qty, item.product_id);
        }

        // 5. Mark token as paid
        db.prepare("UPDATE scale_checkouts SET status = 'Paid' WHERE token_id = ?").run(tokenId);

        return { success: true };
    });

    try {
        return transaction();
    } catch (err) {
        console.error("Finalize Sale Error:", err);
        return { success: false, error: err.message };
    }
}


// Delete all items in a token
function deleteTokenGroup(tokenId) {
    return db.prepare("DELETE FROM scale_checkouts WHERE token_id = ?").run(tokenId).changes > 0;
}

function deleteSingleScaleItem(id) {
    return db.prepare("DELETE FROM scale_checkouts WHERE id = ?").run(id).changes > 0;
}
//ledger purpose
function getAllPurchasesWithDetails() {
    return db.prepare(`
        SELECT 
            p.id,
            p.product_id,
            p.quantity,
            p.cost_price,
            p.supplier,
            p.purchase_date,
            pr.name as product_name,
            pr.barcode
        FROM purchases p 
        JOIN products pr ON p.product_id = pr.id 
        ORDER BY p.purchase_date ASC
    `).all();
}

function getAllSalesWithItems() {
const sql = `
SELECT 
s.id as sale_id, 
s.customer_name, 
s.sale_date, 
s.refund_amount, 
s.total as grand_total, 
si.product_id, 
p.name as product_name, 
si.quantity, 
si.price
FROM sales s
JOIN sale_items si ON s.id = si.sale_id
JOIN products p ON si.product_id = p.id
ORDER BY s.sale_date ASC
`;
const rows = db.prepare(sql).all();

const report = [];
rows.forEach(row => {
let sale = report.find(s => s.id === row.sale_id);
if (!sale) {
sale = {
id: row.sale_id,
customer: row.customer_name || 'Walking Customer',
time: row.sale_date,
// FIX: Map the refund value so it is sent to your HTML script file!
refund_amount: row.refund_amount || 0,
total: row.grand_total,
items: []
};
report.push(sale);
}
sale.items.push({
id: row.product_id,
name: row.product_name,
qty: row.quantity,
price: row.price
});
});
return report;
}


//high and low seeling products
function getTopSellingProducts() {
  try {
    // Highly resilient query: returns items even if status or categories are unique
    return db.prepare(`
      SELECT p.barcode, p.name, p.price, SUM(si.quantity) as total_sold
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      GROUP BY si.product_id
      ORDER BY total_sold DESC
      LIMIT 15
    `).all();
  } catch (error) {
    console.error("CRITICAL DATABASE ERROR (Top Selling):", error);
    return [];
  }
}

function getLowSellingProducts() {
  try {
    return db.prepare(`
      SELECT p.barcode, p.name, p.price, SUM(si.quantity) as total_sold
      FROM sale_items si
      JOIN products p ON si.product_id = p.id
      GROUP BY si.product_id
      ORDER BY total_sold ASC
      LIMIT 15
    `).all();
  } catch (error) {
    console.error("CRITICAL DATABASE ERROR (Low Selling):", error);
    return [];
  }
}

// CRITICAL: ALL FUNCTIONS MUST BE EXPORTED HERE
module.exports = { 
    db,
    getAllUsers, getWeightItems,saveScaleCheckout,getDetailedPendingTokens,finalizeTokenSale,
    checkUser,deleteTokenGroup, deleteSingleScaleItem,updateAvailedLeaves,
    addUser, getLowSellingProducts,getTopSellingProducts,
    addProduct, getCustomers,getAllSalesWithItems,getAllPurchasesWithDetails,
    addPurchase, getSupplierReturnHistory,
    getAllProducts, 
    processSaleManual, 
    processSale,
    getProductByBarcode, 
    addCategory, 
    getCategories,
    getReorderList,
    getSalesReportByUser,
    getDashboardStats, // <--- ADD THIS LINE HERE
    getLowStockReport,
    processSupplierReturn,
    processCustomerReturn,
    getBillDetails, getReturnHistory, getReturnHistoryBySale, changeUserPassword,
    getSalesReportWithDetails, updateCategory, updateProduct, getPurchases, updatePurchase,
    getStaff, insertStaff, 
    updateStaff, deleteStaff, initiateSalary, getSalaries, updateSalaryStatus, addCustomer
};  