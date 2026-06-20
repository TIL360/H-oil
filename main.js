// POS main.js
process.env['ELECTRON_DISABLE_SECURITY_WARNINGS'] = 'true';

const { app, BrowserWindow, Menu, screen, globalShortcut, ipcMain, dialog, protocol, shell } = require('electron');
const path = require('path');
const fs = require('fs');
// 1. CONFIGURATION & PATHS
const EXPIRY_DATE = new Date(2026, 6, 16); // June 31, 2026
const userDataPath = app.getPath('userData');
const configPath = path.join(userDataPath, 'config.json'); // Hidden time-tracking file



// 2. IMPORT FROM DATABASE.JS
const { 
    db, 
    checkUser, 
    addUser, getWeightItems,saveScaleCheckout ,finalizeTokenSale,getDetailedPendingTokens,
    addProduct, deleteTokenGroup, updateAvailedLeaves,
    addPurchase, getAllUsers,addCustomer,getCustomers,
    getAllProducts, getLowSellingProducts,getTopSellingProducts, 
    getProductByBarcode,getSupplierReturnHistory,
    addCategory, getAllSalesWithItems,getAllPurchasesWithDetails,
    getBillDetails,
    getCategories,
    processCustomerReturn, 
    processSupplierReturn,
    getReturnHistory,
    getReturnHistoryBySale,
    changeUserPassword,
    processSale, 
    updateCategory, 
    getDashboardStats, 
    updateProduct, 
    getPurchases, 
    updatePurchase,
    getStaff, 
    insertStaff, 
    updateStaff, 
    deleteStaff, 
    initiateSalary, 
    getSalaries, 
    updateSalaryStatus
} = require('./database.js');

let win;
Menu.setApplicationMenu(null); 

// 3. CORE WINDOW LOGIC
function createWindow() {
    // --- DATE TAMPER & EXPIRY PROTECTION ---
    const today = new Date();
    let lastRunDate;

    // Load or create the last known date
    if (fs.existsSync(configPath)) {
        try {
            const config = JSON.parse(fs.readFileSync(configPath));
            lastRunDate = new Date(config.lastRun);
        } catch (e) {
            lastRunDate = today;
        }
    } else {
        lastRunDate = today;
    }

    // Check A: Clock Tampering (System time is earlier than the last recorded run)
    if (today < lastRunDate) {
        dialog.showErrorBox(
            "Time Tamper Detected", 
            "Your system clock is incorrect or has been set back. Please correct your time settings to continue."
        );
        app.quit();
        return;
    }

    // Check B: License Expiry
    if (today > EXPIRY_DATE) {
        dialog.showErrorBox(
            "System Lock", 
            "Your license has expired. Please contact the administrator.\nContact: 0322-5366745\nE-mail: itsmeaamer85@gmail.com"
        );
        app.quit();
        return;
    }

    // Update the "Last Run" date to today
    fs.writeFileSync(configPath, JSON.stringify({ lastRun: today.toISOString() }));

    // --- BROWSER WINDOW SETUP ---
    win = new BrowserWindow({
        width: 1100,
        height: 850,
        titleBarStyle: "default",
        backgroundColor: "#fdf0d5",
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'), 
            contextIsolation: true,
            nodeIntegration: false
        }
    });

    win.loadFile(path.join(__dirname, 'components', 'login.html'));
    win.on('closed', () => { win = null; });
}
//secondary monitor checks

// --- IPC HANDLERS ---

// License status
ipcMain.handle('get-license-status', () => {
    const today = new Date();
    const diffTime = EXPIRY_DATE - today;
    if (diffTime <= 0) return "Expired";
    const totalDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    const months = Math.floor(totalDays / 30);
    const days = totalDays % 30;
    return `${months} Months, ${days} Days Remaining`;
});

// Navigation & Multi-Window
function createSalesWindow(page, user) {
    const salesWin = new BrowserWindow({
        width: 1000,
        height: 800,
        backgroundColor: "#fdf0d5",
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        }
    });
    const filePath = path.join(__dirname, 'components', page);
    salesWin.loadURL(`file://${filePath}?user=${encodeURIComponent(user)}`);
}

//backup of db

function backupDatabaseDaily() {
    try {
        // 1. Define source database path matching your schema
        const sourceDbPath = path.join(__dirname, 'point_of_sale.db');
        
        // 2. Define the absolute destination path on D Drive
        const backupFolder = 'D:\\backups';
        
        // 3. Automatically create the backups folder if it does not exist
        if (!fs.existsSync(backupFolder)) {
            fs.mkdirSync(backupFolder, { recursive: true });
            console.log("📁 Created Backup Folder: " + backupFolder);
        }

        // 4. Generate the current date filename format (e.g., backup-2026-06-15.db)
        const today = new Date();
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        const backupFileName = `Backup-Hamza-Oil-of-${day}-${month}-${year}.db`;
        
        const destinationDbPath = path.join(backupFolder, backupFileName);

        // 5. Run the backup only if a backup for today hasn't been created yet
        if (!fs.existsSync(destinationDbPath)) {
            if (fs.existsSync(sourceDbPath)) {
                fs.copyFileSync(sourceDbPath, destinationDbPath);
                console.log(`💾 Daily backup created successfully: ${backupFileName}`);
            } else {
                console.error("❌ Backup failed: Source database file not found.");
            }
        } else {
            console.log("ℹ️ Backup skipped: Today's backup already exists.");
        }
    } catch (error) {
        console.error("❌ Crucial Backup Engine Error:", error);
    }
}

//backup ends

ipcMain.on('open-sales-window', (event, data) => {
    createSalesWindow(data.page, data.user);
});

ipcMain.on('change-page', (event, fileName) => {
    if (win) win.loadFile(path.join(__dirname, 'components', fileName));
});

// Auth
ipcMain.handle('login-attempt', async (event, credentials) => {
    try {
        const user = checkUser(credentials.username, credentials.password);
        return user ? { success: true, user } : { success: false, message: "Invalid credentials" };
    } catch (err) { return { success: false, message: "Database Error" }; }
});

ipcMain.handle('add-user', async (event, userData) => {
    try { addUser(userData); return { success: true }; } 
    catch (err) { return { success: false, error: err.message }; }
});
ipcMain.handle('update-user', async (event, userData) => {
  try {
    if (userData.password && userData.password.trim() !== "") {
      db.prepare(`UPDATE users SET username = ?, password = ?, usertype = ?, permissions = ? WHERE id = ?`)
        .run(userData.username, userData.password, userData.usertype, userData.permissions, userData.id);
    } else {
      db.prepare(`UPDATE users SET username = ?, usertype = ?, permissions = ? WHERE id = ?`)
        .run(userData.username, userData.usertype, userData.permissions, userData.id);
    }
    return { success: true };
  } catch (err) {
    console.error("Database Update User Error:", err);
    return { success: false, error: err.message };
  }
});


ipcMain.handle('add-customer', async (event, userData) => {
    try { addCustomer(userData); return { success: true }; } 
    catch (err) { return { success: false, error: err.message }; }
});

ipcMain.handle('get-all-users', async () => {
  try { 
    return db.prepare('SELECT id, username, usertype, permissions FROM users').all();
  } catch (err) { 
    console.error("CRITICAL ERROR inside IPC get-all-users:", err);
    return []; 
  }
});


ipcMain.handle('get-customers', async () => {
  try { 
    const customers = getCustomers();
    console.log("Database response logs - Customers fetched:", customers); // Watch your VS Code terminal for this!
    return customers; 
  } catch (err) { 
    console.error("CRITICAL ERROR inside IPC get-customers:", err); // Prints database errors
    return []; 
  }
});

//supplier history
ipcMain.handle('get-supplier-history', async () => {
  try { 
    const history = getSupplierReturnHistory();
    console.log("Database response logs - Users fetched:", history); // Watch your VS Code terminal for this!
    return history; 
  } catch (err) { 
    console.error("CRITICAL ERROR inside IPC supplier history:", err); // Prints database errors
    return []; 
  }
});


ipcMain.handle('delete-user', async (event, id) => {
    try {
        db.prepare('DELETE FROM users WHERE id = ?').run(id);
        return { success: true };
    } catch (err) { return { success: false, error: err.message }; }
});

ipcMain.on('logout-trigger', () => { 
    if (win) win.loadFile(path.join(__dirname, 'components', 'login.html')); 
});

// Inventory Management
ipcMain.handle('add-item', async (event, itemData) => {
    try {
        const info = addProduct(itemData);
        return { success: true, id: info.lastInsertRowid };
    } catch (err) { return { success: false, error: err.message }; }
});
ipcMain.handle('update-product', async (event, data) => {
    return updateProduct(data);
});

ipcMain.handle('update-purchase', async (event, data) => {
    return updatePurchase(data);
});



ipcMain.handle('get-products', async () => {
    try { return getAllProducts(); } catch (err) { return []; }
});

ipcMain.handle('get-all-inventory', async () => {
    try { return getAllProducts(); } catch (err) { return []; }
});

ipcMain.handle('get-inventory', async () => {
    const sql = `SELECT id, name, barcode, selling_price, quantity, min_stock_level, category FROM products`;
    return db.prepare(sql).all();
});

ipcMain.handle('get-product-by-barcode', (event, barcode) => {
    try { return getProductByBarcode(barcode); } catch (err) { return null; }
});

ipcMain.handle('search-products', async (event, query) => {
    try {
        const sql = "SELECT id, name, price, stock FROM products WHERE name LIKE ? AND unit = 'Pcs' AND status = 'Active' LIMIT 8";
        return db.prepare(sql).all(`%${query}%`);
    } catch (err) { return []; }
});

ipcMain.handle('update-price', async (event, { id, price }) => {
    try {
        db.prepare('UPDATE products SET price = ? WHERE id = ?').run(price, id);
        return { success: true };
    } catch (err) { return { success: false, error: err.message }; }
});

ipcMain.handle('get-low-stock-report', async () => {
    try {
        const sql = `SELECT name, stock, stock, min_stock_level FROM products WHERE stock < (min_stock_level / 2.0)`;
        return db.prepare(sql).all();
    } catch (err) { return []; }
});

// Sales & Categories
ipcMain.handle('process-sale', async (event, saleData) => {
    try { return processSale(saleData); } catch (err) { return { success: false, error: err.message }; }
});

ipcMain.handle('add-category', async (event, categoryName) => {
    try { return addCategory(categoryName); } catch (error) { return { success: false, error: error.message }; }
});

ipcMain.handle('update-category', async (event, { id, name }) => {
    try { return { success: true, result: updateCategory(id, name) }; } catch (e) { return { success: false, error: e.message }; }
});

ipcMain.handle('get-categories', async () => {
    try { return getCategories(); } catch (error) { return []; }
});

// Returns & Reports
ipcMain.handle('process-customer-return', async (event, returnData) => {
    try { processCustomerReturn(returnData); return { success: true }; } 
    catch (err) { return { success: false, error: err.message }; }
});

ipcMain.handle('get-dashboard-stats', async () => {
    return getDashboardStats(); 
});

ipcMain.handle('get-sales-report', async (event, { date, username }) => {
    try {
        const { getSalesReportWithDetails } = require('./database.js');
        return getSalesReportWithDetails(date, username);
    } catch (err) { return []; }
});

// Staff & Salary Management
ipcMain.handle('get-staff', async () => { return getStaff(); });

ipcMain.handle('add-staff', async (event, data) => { return insertStaff(data); });

ipcMain.handle('update-salary-status', async (event, { id, status, salary }) => {
    try {
        const stmt = db.prepare("UPDATE salary_tbl SET status = ?, salary = ? WHERE id = ?");
        const info = stmt.run(status, salary, id);
        return info.changes > 0;
    } catch (err) { return false; }
});
// main.js
ipcMain.handle('get-token-details', async () => { 
    // No 'id' passed here anymore
    return getDetailedPendingTokens(); 
});

ipcMain.handle('finalize-token-sale', async (event, tokenId) => {
    return finalizeTokenSale(tokenId);
});

// FIX: Map this to the correct database function 'deleteTokenGroup'
ipcMain.handle('delete-scale-entry', async (event, tokenId) => {
    try {
        return deleteTokenGroup(tokenId); 
    } catch (err) {
        return false;
    }
});

// ADD THIS NEW HANDLER FOR INDIVIDUAL ROWS
ipcMain.handle('delete-single-scale-item', async (event, id) => {
    try {
        const { deleteSingleScaleItem } = require('./database.js');
        return deleteSingleScaleItem(id);
    } catch (err) {
        return false;
    }
});

//purchaes
ipcMain.handle('save-purchase', async(event,data)=>{
    try{
        const result = addPurchase(data);
        return{success: true, result};
    } catch(error){
        console.error('Database error:', error);
        return{success: false, error: error.message};
    }
})


ipcMain.handle('get-purchases', async () => {
  try {
    // Executes pre-built database query script from database.js
    return getPurchases();
  } catch (err) {
    console.error("IPC get-purchases Error:", err);
    return [];
  }
});

//purchaes ends

//CR Return
ipcMain.handle('get-bill-details', async(event, saleid)=>{
    try{
       return getBillDetails(saleid); 

    }catch(error){
       console.error("IPC Handler error:", error);
        return { success: false, message: error.message };
    }
})

ipcMain.handle('get-return-history',async()=>{
    try{
        return getReturnHistory();
    }catch(error){
   console.error('Database error:', error);
        return{success: false, error: error.message};
        
    }
})
ipcMain.handle('get-return-history-by-sale',async(event,saleid)=>{
    try{

        return getReturnHistoryBySale (saleid);
    }catch(error){
   console.error('Database error:', error);
        return{success: false, error: error.message};
        
    }
})


//staff management handlers
ipcMain.handle('get-salaries', async (event, { month, year }) => {
  console.log(month, year);
    try {
    return getSalaries(month, year);
  } catch (err) {
    console.error("IPC get-salaries Error:", err);
    return [];
  }
});

// Handler to initiate salaries for all active staff members
ipcMain.handle('initiate-salary', async (event, month, year) => {
  try {
    return initiateSalary(month, year);
  } catch (err) {
    console.error("IPC initiate-salary Error:", err);
    return { success: false, error: err.message };
  }
});

// Handler to modify a worker's authorized annual/monthly limit allotment
ipcMain.handle('update-auth-leaves', async (event, data) => {
  try {
    // Structural update payload unpacking
    const { id, count } = data;
    
    // Updates the authorized allowance inside the master salary log sheet
    const stmt = db.prepare(`
      UPDATE salary_tbl 
      SET auth_leaves = ? 
      WHERE id = ? AND status = 'Unpaid'
    `);
    
    const info = stmt.run(count, id);
    return { success: info.changes > 0 };
  } catch (err) {
    console.error("IPC update-auth-leaves Error:", err);
    return { success: false, error: err.message };
  }
});

// Handler to log real-time taken vacation/sick days for current run cycles
ipcMain.handle('update-availed-leaves', async (event, data) => {
  try {
    // Destructures incoming payload object parameters passed down from UI view layer
    const { id, count } = data;
    
    // Executes pre-compiled transaction script linked directly onto raw dataset
    const result = updateAvailedLeaves(id, count);
    return { success: result.changes > 0 };
  } catch (err) {
    console.error("IPC update-availed-leaves Error:", err);
    return { success: false, error: err.message };
  }
});
//staff handlers ends here

//supplier code
ipcMain.handle('process-supplier-return', async (event, returnData) => {
  try {
    // Executes the pre-built database transaction from database.js
    // It reduces stock and inserts a negative entry into purchases
    const result = processSupplierReturn(returnData);
    
    // Return a success payload back to your HTML view
    return { success: true, result };
  } catch (err) {
    console.error("IPC process-supplier-return Error:", err);
    return { success: false, error: err.message };
  }
});


//supplier code ends
//ledger purose
// 2. Add these IPC handlers inside your existing "IPC HANDLERS" section in main.js
ipcMain.handle('get-all-purchases-detailed', async () => {
    try {
        return getAllPurchasesWithDetails();
    } catch (err) {
        console.error("IPC get-all-purchases-detailed Error:", err);
        return [];
    }
});

ipcMain.handle('get-all-sales-detailed', async () => {
    try {
        return getAllSalesWithItems();
    } catch (err) {
        console.error("IPC get-all-sales-detailed Error:", err);
        return [];
    }
});
//ledger ends
//low and high selling products
// --- FIX IN main.js ---
ipcMain.handle('get-product-analytics', async (event) => {
  try {
    // Call the variables directly as imported at the top of your main.js file
    const topSelling = getTopSellingProducts();
    const lowSelling = getLowSellingProducts();
    return {
      success: true,
      topSelling,
      lowSelling
    };
  } catch (error) {
    console.error("IPC get-product-analytics Error:", error);
    return { success: false, topSelling: [], lowSelling: [] };
  }
});

//low and high selling products code ends


// UI Fixes & Lifecycle
ipcMain.on('fix-focus', (event) => {
    const focusedWindow = BrowserWindow.fromWebContents(event.sender);
    if (focusedWindow) {
        focusedWindow.setIgnoreMouseEvents(false); 
        focusedWindow.blur();
        setTimeout(() => {
            if (!focusedWindow.isDestroyed()) {
                focusedWindow.focus();
                focusedWindow.webContents.focus();
            }
        }, 50);
    }
});



// --- LIFECYCLE ---
// app.whenReady().then(createWindow);
app.whenReady().then(() => {
    createWindow();       // Opens Login/Main window
    // createWeightWindow(); // Opens the Scale display window
    backupDatabaseDaily();
});
ipcMain.on('open-db-folder', () => {
    shell.openPath(app.getPath('userData'));
});
// DEBUG LOGS - WATCH YOUR VS CODE TERMINAL FOR THESE:


//print from digital scaler


app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });

app.on('will-quit', () => { 
    globalShortcut.unregisterAll(); 
    if (db) db.close(); 
});
