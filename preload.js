const { contextBridge, ipcRenderer } = require('electron');

// We expose everything under 'authAPI' to match your HTML calls
contextBridge.exposeInMainWorld('authAPI', {
    // --- Auth ---
    changePassword: (currentP, newP) => ipcRenderer.invoke('change-password', currentP, newP),

openDBFolder: () => ipcRenderer.send('open-db-folder'),
  searchProductsByName: (query) => ipcRenderer.invoke('search-products', query),
    attemptLogin: (credentials) => ipcRenderer.invoke('login-attempt', credentials),
     updateProductStockLevel: (id, newLevel) => ipcRenderer.invoke('update-product-stock-level', id, newLevel),
    logout: () => ipcRenderer.send('logout-trigger'), 
    addUser: (userData) => ipcRenderer.invoke('add-user', userData),
    updateUser: (userData) => ipcRenderer.invoke('update-user', userData),

    addCustomer: (userData) => ipcRenderer.invoke('add-customer', userData),
    getAllUsers: () => ipcRenderer.invoke('get-all-users'),
       getAllPurchasesDetailed: () => ipcRenderer.invoke('get-all-purchases-detailed'),
    getAllSalesDetailed: () => ipcRenderer.invoke('get-all-sales-detailed'),
    getCustomers: () => ipcRenderer.invoke('get-customers'),
    getSupHistory: () => ipcRenderer.invoke('get-supplier-history'),
    deleteUser: (id) => ipcRenderer.invoke('delete-user', id),
    updateProductPrice: (id, price) => ipcRenderer.invoke('update-price', { id, price }),
    getLowStockReport: () => ipcRenderer.invoke('get-low-stock-report'),
    updateProduct: (data) => ipcRenderer.invoke('update-product', data),
// Inside your authAPI section in preload.js:
onSerialData: (callback) => ipcRenderer.on('serial-data', (event, value) => callback(value)),
getWeightItems: () => ipcRenderer.invoke('get-weight-items'),
  printWeightToken: (data) => ipcRenderer.invoke('print-weight-token', data),
  // Inside your authAPI block
getTokenDetails: () => ipcRenderer.invoke('get-token-details'),
finalizeTokenSale: (data) => ipcRenderer.invoke('finalize-token-sale', data),
// Add this inside your authAPI block in preload.js
deleteScaleEntry: (id) => ipcRenderer.invoke('delete-scale-entry', id),
deleteSingleScaleItem: (id) => ipcRenderer.invoke('delete-single-scale-item', id), // <-- ADD THIS LINE
getProductAnalytics: () => ipcRenderer.invoke('get-product-analytics'),

     
updateCategory: (id, name) => ipcRenderer.invoke('update-category', { id, name }),
    
    processSaleManual: (saleData) => ipcRenderer.invoke('process-sale-manual', saleData),

    getBillDetails: (saleId) => ipcRenderer.invoke('get-bill-details', saleId),    
 processCustomerReturn: (data) => ipcRenderer.invoke('process-customer-return', data),
    supplierReturn: (data) => ipcRenderer.invoke('process-supplier-return', data),
    // --- Inventory & Products ---
    addItem: (itemData) => ipcRenderer.invoke('add-item', itemData),
    getProducts: () => ipcRenderer.invoke('get-products'),
    getAllProducts: () => ipcRenderer.invoke('get-all-inventory'), 
    getProductByBarcode: (barcode) => ipcRenderer.invoke('get-product-by-barcode', barcode), 
    
    // --- Categories ---
    addCategory: (name) => ipcRenderer.invoke('add-category', name),
    getCategories: () => ipcRenderer.invoke('get-categories'),

    // --- Sales & Purchases ---
    savePurchase: (data) => ipcRenderer.invoke('save-purchase', data),
    getSalesReport: (filters) => ipcRenderer.invoke('get-sales-report', filters),
    processSale: (saleData) => ipcRenderer.invoke('process-sale', saleData),

    // --- Utils ---
    send: (channel, data) => ipcRenderer.send(channel, data),
    
    // ... your existing functions ...
    getReturnHistory: () => ipcRenderer.invoke('get-return-history'),
getReturnHistoryBySale: (saleId) => ipcRenderer.invoke('get-return-history-by-sale', saleId),

});



// Change 'authAPI' to 'api'
contextBridge.exposeInMainWorld('api', { 
     send: (channel, data) => {
        let validChannels = ['open-sales-window'];
        if (validChannels.includes(channel)) {
            ipcRenderer.send(channel, data);
        }
    },
     getLicenseStatus: () => ipcRenderer.invoke('get-license-status'),
    getDashboardStats: () => ipcRenderer.invoke('get-dashboard-stats'),
    getLowStockReport: () => ipcRenderer.invoke('get-low-stock-report'),
    generatePDFFromWindow: () => ipcRenderer.invoke('generate-pdf-from-window'),
    


    // ... keep your other functions here
    //staff
         // Staff Functions
    getStaff: () => ipcRenderer.invoke('get-staff'),
    addStaff: (data) => ipcRenderer.invoke('add-staff', data),
    updateStaff: (id, data) => ipcRenderer.invoke('update-staff', id, data),
    deleteStaff: (id) => ipcRenderer.invoke('delete-staff', id),
    initiateSalary: (month, year) => ipcRenderer.invoke('initiate-salary', month, year),
 getSalaries: (month, year) => ipcRenderer.invoke('get-salaries', { month, year }),
    updateSalaryStatus: (id, status, salary) => ipcRenderer.invoke('update-salary-status', { id, status, salary }),
//leaves

updateAvailedLeaves: (data) => ipcRenderer.invoke('update-availed-leaves', data),
updateAuthLeaves: (data) => ipcRenderer.invoke('update-auth-leaves', data),
});

// Also exposing as inventoryAPI for backwards compatibility with purchase.html
contextBridge.exposeInMainWorld('inventoryAPI', {
    getProducts: () => ipcRenderer.invoke('get-products'),
    savePurchase: (data) => ipcRenderer.invoke('save-purchase', data),
    getPurchases: () => ipcRenderer.invoke('get-purchases'),
    updatePurchase: (data) => ipcRenderer.invoke('update-purchase', data)
   });