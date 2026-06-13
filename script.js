// ==========================================
// BHARAT KIRANA SMART INVENTORY - SCRIPT.JS
// ==========================================

const API_URL = 'http://localhost:5000/api';

// Wait until DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    initApp();
});

// Check which page we are on and initialize appropriate flows
function initApp() {
    // 1. Toast Container initial check
    if (!document.getElementById('toastContainer')) {
        const tc = document.createElement('div');
        tc.id = 'toastContainer';
        tc.className = 'toast-container';
        document.body.appendChild(tc);
    }

    // 2. Page Router
    const path = window.location.pathname;
    const page = path.substring(path.lastIndexOf('/') + 1);

    if (page === 'index.html' || page === '') {
        // --- LOGIN PAGE FLOW ---
        // If already logged in, redirect to dashboard
        if (localStorage.getItem('currentUser')) {
            window.location.href = 'dashboard.html';
            return;
        }
        setupLoginPage();
    } else {
        // --- AUTHENTICATED PAGES FLOW ---
        // Check if user is logged in
        const user = checkAuth();
        if (!user) return; // will redirect to login

        // Setup Sidebar User Information
        setupSidebar(user);

        // Date and time display
        updateDateTime();
        setInterval(updateDateTime, 1000);

        // Page specific initializers
        if (page === 'dashboard.html') {
            initDashboardPage();
        } else if (page === 'products.html') {
            initProductsPage(user);
        }
    }
    
    // Cleanup on page unload
    window.addEventListener('beforeunload', () => {
        if (dashboardRefreshInterval) clearInterval(dashboardRefreshInterval);
    });
}

// ==========================================
// 1. AUTHENTICATION & SESSION MANAGEMENT
// ==========================================
function checkAuth() {
    try {
        const userStr = localStorage.getItem('currentUser');
        if (!userStr) {
            window.location.href = 'index.html';
            return null;
        }
        const user = JSON.parse(userStr);
        
        // Validate user object has required fields
        if (!user.username || !user.role) {
            throw new Error('Invalid user data');
        }
        
        return user;
    } catch (e) {
        console.error('Auth check error:', e);
        localStorage.removeItem('currentUser');
        sessionStorage.clear();
        window.location.href = 'index.html';
        return null;
    }
}

function setupSidebar(user) {
    try {
        const nameDisplay = document.getElementById('userNameDisplay');
        const roleDisplay = document.getElementById('userRoleDisplay');
        const avatar = document.getElementById('userAvatar');
        const logoutBtn = document.getElementById('logoutBtn');

        if (nameDisplay && user.username) nameDisplay.innerText = user.username.toUpperCase();
        if (roleDisplay && user.role) roleDisplay.innerText = user.role;
        if (avatar && user.username) avatar.innerText = user.username.charAt(0).toUpperCase();

        if (logoutBtn) {
            logoutBtn.addEventListener('click', logout);
        }

        // Mobile Responsive Sidebar Toggle
        const menuToggle = document.getElementById('menuToggle');
        const sidebar = document.getElementById('sidebar');
        if (menuToggle && sidebar) {
            menuToggle.addEventListener('click', () => {
                sidebar.classList.toggle('show');
            });
            
            // Close sidebar if clicked outside on mobile
            document.addEventListener('click', (e) => {
                if (window.innerWidth <= 992 && 
                    !sidebar.contains(e.target) && 
                    !menuToggle.contains(e.target) && 
                    sidebar.classList.contains('show')) {
                    sidebar.classList.remove('show');
                }
            });
        }
        
        // Show menu toggle on mobile
        if (window.innerWidth <= 992 && menuToggle) {
            menuToggle.style.display = 'block';
        }
        
        window.addEventListener('resize', () => {
            if (window.innerWidth > 992 && menuToggle && sidebar) {
                menuToggle.style.display = 'none';
                sidebar.classList.remove('show');
            } else if (window.innerWidth <= 992 && menuToggle) {
                menuToggle.style.display = 'block';
            }
        });
    } catch (e) {
        console.error('Sidebar setup error:', e);
    }
}

function logout(event) {
    if (event) event.preventDefault();
    
    // Show logout notification
    showToast('Logging out securely...', 'success');
    
    // Clear all storage immediately
    try {
        localStorage.clear();
        sessionStorage.clear();
        
        // Additional safety: clear all session data
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
            keysToRemove.push(localStorage.key(i));
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
        
        // Clear current user from memory
        if (window.currentUser) delete window.currentUser;
        
        console.log('✅ Session cleared successfully');
    } catch (e) {
        console.error('Error clearing session:', e);
    }
    
    // Redirect to login after a brief delay
    setTimeout(() => {
        window.location.href = 'index.html';
        window.location.reload();
    }, 600);
}

function updateDateTime() {
    const dateSpan = document.getElementById('currentDate');
    const timeSpan = document.getElementById('currentTime');
    const now = new Date();
    
    // Format: "25 May 2026"
    const dateOptions = { day: 'numeric', month: 'long', year: 'numeric' };
    const dateStr = now.toLocaleDateString('en-IN', dateOptions);
    
    // Format: "10:45 AM"
    const timeOptions = { hour: 'numeric', minute: '2-digit', hour12: true };
    const timeStr = now.toLocaleTimeString('en-IN', timeOptions);

    if (dateSpan) dateSpan.innerText = dateStr;
    if (timeSpan) timeSpan.innerText = timeStr;
}

// ==========================================
// 2. LOGIN PAGE CONTROLLER
// ==========================================
function setupLoginPage() {
    try {
        const loginForm = document.getElementById('loginForm');
        const loginBtn = document.getElementById('loginBtn');
        const btnText = document.getElementById('btnText');

        if (!loginForm) {
            console.error('Login form not found in DOM');
            return;
        }

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const usernameInput = document.getElementById('username');
            const passwordInput = document.getElementById('password');
            
            if (!usernameInput || !passwordInput) {
                showToast('Form inputs not found', 'error');
                return;
            }

            const username = usernameInput.value.trim();
            const password = passwordInput.value;

            if (!username || !password) {
                showToast('Please fill in all fields', 'error');
                return;
            }

            // Show loading state
            if (loginBtn) {
                loginBtn.disabled = true;
                loginBtn.style.opacity = '0.7';
            }
            if (btnText) btnText.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Authenticating...';

            try {
                const response = await fetch(`${API_URL}/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });

                const data = await response.json();

                if (response.ok && data.success && data.user) {
                    showToast(`Welcome back, ${data.user.username}!`, 'success');
                    localStorage.setItem('currentUser', JSON.stringify(data.user));
                    
                    setTimeout(() => {
                        window.location.href = 'dashboard.html';
                    }, 1200);
                } else {
                    showToast(data.message || 'Invalid username or password', 'error');
                    if (loginBtn) {
                        loginBtn.disabled = false;
                        loginBtn.style.opacity = '1';
                    }
                    if (btnText) btnText.innerText = 'Secure Log In';
                }
            } catch (error) {
                console.error('Login error:', error);
                showToast('Failed to connect to backend server. Make sure node server is running on http://localhost:5000', 'error');
                if (loginBtn) {
                    loginBtn.disabled = false;
                    loginBtn.style.opacity = '1';
                }
                if (btnText) btnText.innerText = 'Secure Log In';
            }
        });
    } catch (e) {
        console.error('Login page setup error:', e);
        showToast('Error initializing login page', 'error');
    }
}

// ==========================================
// 3. DASHBOARD PAGE CONTROLLER
// ==========================================
let dashboardRefreshInterval = null;

async function initDashboardPage() {
    const welcomeGreeting = document.getElementById('welcomeGreeting');
    const user = checkAuth();
    if (welcomeGreeting && user) {
        welcomeGreeting.innerText = `Namaste, ${user.username.charAt(0).toUpperCase() + user.username.slice(1)}!`;
    }

    // Load dashboard stats initially
    await loadDashboardStats();
    
    // Load AI insights
    await loadInventoryAI();

    // Auto-refresh dashboard every 30 seconds
    if (dashboardRefreshInterval) clearInterval(dashboardRefreshInterval);
    dashboardRefreshInterval = setInterval(async () => {
        console.log('🔄 Auto-refreshing dashboard data...');
        await loadDashboardStats();
    }, 30000); // 30 seconds
}

async function loadDashboardStats() {
    try {
        // Fetch dashboard statistics
        const res = await fetch(`${API_URL}/dashboard/stats`);
        if (!res.ok) throw new Error('Failed to load statistics');
        const stats = await res.json();

        // Populate cards
        const totalProductsEl = document.getElementById('statTotalProducts');
        const lowStockEl = document.getElementById('statLowStock');
        const categoriesEl = document.getElementById('statCategories');
        const totalSalesEl = document.getElementById('statTotalSales');
        const totalValueEl = document.getElementById('statTotalValue');

        if (totalProductsEl) totalProductsEl.innerText = stats.totalProducts;
        if (lowStockEl) lowStockEl.innerText = stats.lowStock;
        if (categoriesEl) categoriesEl.innerText = stats.totalCategories;
        if (totalSalesEl) totalSalesEl.innerText = `₹${parseFloat(stats.totalSales).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
        if (totalValueEl) totalValueEl.innerText = `₹${parseFloat(stats.inventoryValue).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

        // Highlight low stock card red if any low stock exists
        const lowStockCard = document.querySelector('.card-low-stock');
        if (stats.lowStock > 0 && lowStockCard) {
            lowStockCard.style.boxShadow = '0 10px 15px -3px rgba(239, 68, 68, 0.15)';
            lowStockCard.style.borderColor = 'rgba(239, 68, 68, 0.3)';
        }

        // Fetch low stock items and recent transactions
        await loadLowStockAlerts();
        await loadRecentTransactions();

    } catch (err) {
        console.error('Stats load error:', err);
        showToast('Could not load statistics from database', 'error');
    }
}

async function loadInventoryAI() {
    try {
        const res = await fetch(`${API_URL}/run-inventory-ai`);
        if (!res.ok) throw new Error('AI analysis failed');
        
        const aiData = await res.json();
        
        if (aiData.success) {
            console.log('✅ Inventory AI Analysis:', aiData.data);
            // You can display AI insights here if needed
        } else {
            console.warn('⚠️ AI Analysis returned:', aiData.message);
        }
    } catch (err) {
        console.error('AI Integration error:', err);
        // Silently fail - AI is optional feature
    }
}

async function loadLowStockAlerts() {
    const tableBody = document.getElementById('lowStockTableBody');
    if (!tableBody) {
        console.warn('Low stock table body not found');
        return;
    }

    try {
        const res = await fetch(`${API_URL}/products`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const products = await res.json();

        if (!Array.isArray(products)) {
            throw new Error('Invalid products data format');
        }

        // Filter products where quantity is less than 5
        const lowStockProducts = products.filter(p => p && p.quantity !== undefined && p.quantity < 5);

        if (lowStockProducts.length === 0) {
            tableBody.innerHTML = `
                <tr class="empty-row">
                    <td colspan="7" style="color: var(--success-color); font-weight: 600;">
                        <i class="fa-solid fa-circle-check" style="font-size: 1.5rem; margin-bottom: 8px; display: block;"></i>
                        All stock is healthy! No low stock items.
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        lowStockProducts.forEach(prod => {
            try {
                const quantity = parseInt(prod.quantity) || 0;
                const price = parseFloat(prod.price) || 0;
                html += `
                    <tr>
                        <td><strong>${prod.name || 'N/A'}</strong></td>
                        <td><span class="prod-id">${prod.product_id || 'N/A'}</span></td>
                        <td>${prod.category_name || 'Uncategorized'}</td>
                        <td style="color: var(--danger-color); font-weight: 700;">${quantity}</td>
                        <td>₹${price.toFixed(2)}</td>
                        <td>${prod.supplier_name || 'N/A'}</td>
                        <td><span class="badge badge-lowstock">LOW STOCK</span></td>
                    </tr>
                `;
            } catch (itemError) {
                console.error('Error rendering low stock item:', itemError);
            }
        });
        tableBody.innerHTML = html;

    } catch (err) {
        console.error('Low stock fetch error:', err);
        tableBody.innerHTML = `
            <tr class="empty-row">
                <td colspan="7" style="color: var(--danger-color);">
                    <i class="fa-solid fa-circle-exclamation"></i> Error loading low stock products.
                </td>
            </tr>
        `;
    }
}

async function loadRecentTransactions() {
    const recentBody = document.getElementById('recentTransactionsBody');
    if (!recentBody) {
        console.warn('Recent transactions table body not found');
        return;
    }

    recentBody.innerHTML = `
        <tr class="loading-row">
            <td colspan="5">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>Loading recent inventory activity...</p>
            </td>
        </tr>
    `;

    try {
        const res = await fetch(`${API_URL}/products`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const products = await res.json();

        if (!Array.isArray(products) || products.length === 0) {
            recentBody.innerHTML = `
                <tr class="empty-row">
                    <td colspan="5">
                        <i class="fa-solid fa-box-open"></i>
                        No recent inventory activity available.
                    </td>
                </tr>
            `;
            return;
        }

        const recentProducts = products.slice(-5).reverse();
        const rows = recentProducts.map(prod => {
            try {
                const quantity = parseInt(prod.quantity) || 0;
                const status = quantity < 5 ? 'Low Stock' : 'In Stock';
                const updatedAt = prod.updated_at ? new Date(prod.updated_at) : new Date();
                const timeStamp = updatedAt.toLocaleString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                    hour12: true
                });
                return `
                    <tr>
                        <td><strong>${prod.name || 'N/A'}</strong></td>
                        <td><span class="prod-id">${prod.product_id || 'N/A'}</span></td>
                        <td>${quantity}</td>
                        <td><span class="badge ${quantity < 5 ? 'badge-lowstock' : 'badge-instock'}">${status}</span></td>
                        <td>${timeStamp}</td>
                    </tr>
                `;
            } catch (itemError) {
                console.error('Error rendering transaction item:', itemError);
                return '';
            }
        }).join('');

        recentBody.innerHTML = rows || '<tr class="empty-row"><td colspan="5">No data to display</td></tr>';
    } catch (err) {
        console.error('Recent transactions error:', err);
        recentBody.innerHTML = `
            <tr class="empty-row">
                <td colspan="5" style="color: var(--danger-color);">
                    <i class="fa-solid fa-circle-exclamation"></i> Could not load recent transactions.
                </td>
            </tr>
        `;
    }
}

// ==========================================
// 4. PRODUCTS MANAGEMENT CONTROLLER
// ==========================================
let categoriesCached = []; // to hold list of categories for dropdown populating

async function initProductsPage(user) {
    // If role is Staff, they are in View-Only mode. Inform them.
    const isStaff = user.role === 'Staff';
    if (isStaff) {
        const addBtn = document.getElementById('openAddModalBtn');
        if (addBtn) {
            addBtn.innerHTML = '<i class="fa-solid fa-eye"></i> View Mode';
            addBtn.style.background = 'var(--text-muted)';
            addBtn.style.cursor = 'not-allowed';
            addBtn.title = 'Staff role does not have adding permissions';
            addBtn.disabled = true;
        }
    }

    // Load categories first (for add/edit dialog), then load products table
    await fetchCategories();
    await loadProductsTable(isStaff);

    // Event Listener for modal opening
    const openAddBtn = document.getElementById('openAddModalBtn');
    const modal = document.getElementById('productModal');
    const closeBtn = document.getElementById('closeModalBtn');
    const cancelBtn = document.getElementById('cancelModalBtn');
    const productForm = document.getElementById('productForm');

    if (openAddBtn && !isStaff) {
        openAddBtn.addEventListener('click', () => {
            openModalForAdd();
        });
    }

    if (closeBtn) {
        closeBtn.addEventListener('click', closeModal);
    }
    if (cancelBtn) {
        cancelBtn.addEventListener('click', closeModal);
    }

    // Handle Form Submission
    if (productForm) {
        productForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            await saveProductForm();
        });
    }

    // Hook up real-time search
    const searchInput = document.getElementById('searchInput');
    if (searchInput) {
        let debounceTimer;
        searchInput.addEventListener('input', (e) => {
            clearTimeout(debounceTimer);
            const query = e.target.value.trim();
            debounceTimer = setTimeout(() => {
                searchProducts(query, isStaff);
            }, 300); // 300ms debounce
        });
    }
}

// Fetch categories from DB and populate product dialog dropdown
async function fetchCategories() {
    const dropdown = document.getElementById('prodCategory');
    if (!dropdown) return;

    try {
        const res = await fetch(`${API_URL}/categories`);
        if (!res.ok) throw new Error();
        categoriesCached = await res.json();

        let options = '<option value="" disabled selected>Select Category</option>';
        categoriesCached.forEach(cat => {
            options += `<option value="${cat.id}">${cat.name}</option>`;
        });
        dropdown.innerHTML = options;
    } catch (err) {
        console.error('Error fetching categories:', err);
        showToast('Error loading categories from database', 'error');
    }
}

// Load products and render inside table
async function loadProductsTable(isStaff, customProductsList = null) {
    const tableBody = document.getElementById('productsTableBody');
    if (!tableBody) {
        console.error('Products table body not found');
        return;
    }

    tableBody.innerHTML = `
        <tr class="loading-row">
            <td colspan="8">
                <i class="fa-solid fa-spinner fa-spin"></i>
                <p>Loading database records...</p>
            </td>
        </tr>
    `;

    try {
        let products = customProductsList;
        if (!products) {
            const res = await fetch(`${API_URL}/products`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            products = await res.json();
        }

        if (!Array.isArray(products)) {
            throw new Error('Invalid products data format');
        }

        if (products.length === 0) {
            tableBody.innerHTML = `
                <tr class="empty-row">
                    <td colspan="8">
                        <i class="fa-solid fa-magnifying-glass-minus" style="font-size: 1.5rem; margin-bottom: 8px; display: block;"></i>
                        No products found in the database.
                    </td>
                </tr>
            `;
            return;
        }

        let html = '';
        products.forEach(prod => {
            try {
                const quantity = parseInt(prod.quantity) || 0;
                const price = parseFloat(prod.price) || 0;
                const isLowStock = quantity < 5;
                
                // SMART LOW STOCK BADGE
                const statusBadge = isLowStock 
                    ? `<span class="badge badge-lowstock"><i class="fa-solid fa-triangle-exclamation"></i> Low Stock (${quantity})</span>`
                    : `<span class="badge badge-instock"><i class="fa-solid fa-circle-check"></i> In Stock (${quantity})</span>`;

                // Action Buttons (Restricted for Staff)
                let actionsHtml = '';
                if (isStaff) {
                    actionsHtml = `<span style="color: var(--text-muted); font-size: 0.8rem; font-style: italic;">View-Only</span>`;
                } else {
                    actionsHtml = `
                        <div class="actions-cell">
                            <button class="btn-icon btn-edit" title="Edit Product" onclick="handleEditClick('${prod.product_id}')">
                                <i class="fa-regular fa-pen-to-square"></i>
                            </button>
                            <button class="btn-icon btn-delete" title="Delete Product" onclick="handleDeleteClick('${prod.product_id}')">
                                <i class="fa-regular fa-trash-can"></i>
                            </button>
                        </div>
                    `;
                }

                html += `
                    <tr id="row-${prod.product_id}">
                        <td><strong>${prod.name || 'N/A'}</strong></td>
                        <td><span class="prod-id">${prod.product_id || 'N/A'}</span></td>
                        <td>${prod.category_name || 'Uncategorized'}</td>
                        <td>${quantity}</td>
                        <td>₹${price.toFixed(2)}</td>
                        <td>${prod.supplier_name || 'N/A'}</td>
                        <td>${statusBadge}</td>
                        <td>${actionsHtml}</td>
                    </tr>
                `;
            } catch (itemError) {
                console.error('Error rendering product item:', itemError, prod);
            }
        });
        
        tableBody.innerHTML = html || '<tr class="empty-row"><td colspan="8">No products to display</td></tr>';

    } catch (err) {
        console.error('Error listing products:', err);
        tableBody.innerHTML = `
            <tr class="empty-row">
                <td colspan="8" style="color: var(--danger-color);">
                    <i class="fa-solid fa-triangle-exclamation"></i> Failed to retrieve products from server.
                </td>
            </tr>
        `;
    }
}

// Search and filter endpoint
async function searchProducts(query, isStaff) {
    try {
        if (!query || query.trim() === '') {
            return await loadProductsTable(isStaff);
        }

        const res = await fetch(`${API_URL}/products/search?query=${encodeURIComponent(query)}`);
        if (!res.ok) throw new Error();
        const products = await res.json();
        loadProductsTable(isStaff, products);
    } catch (err) {
        console.error('Search error:', err);
        showToast('Error searching inventory', 'error');
    }
}

// Open Modal Dialog in "ADD PRODUCT" mode
function openModalForAdd() {
    const modal = document.getElementById('productModal');
    const form = document.getElementById('productForm');
    const title = document.getElementById('modalTitle');
    const action = document.getElementById('formAction');
    const idInput = document.getElementById('prodId');

    form.reset();
    action.value = 'ADD';
    title.innerText = 'Add New Product';
    
    // Enable ID field so they can enter a new one
    idInput.disabled = false;
    idInput.readOnly = false;
    idInput.style.backgroundColor = '#f8fafc';
    
    modal.classList.add('show');
}

// Open Modal Dialog in "EDIT PRODUCT" mode
window.handleEditClick = async function(productId) {
    const modal = document.getElementById('productModal');
    const title = document.getElementById('modalTitle');
    const action = document.getElementById('formAction');
    const idInput = document.getElementById('prodId');
    const nameInput = document.getElementById('prodName');
    const catSelect = document.getElementById('prodCategory');
    const supplierInput = document.getElementById('prodSupplier');
    const qtyInput = document.getElementById('prodQty');
    const priceInput = document.getElementById('prodPrice');

    try {
        // Fetch products to find the specific item
        const res = await fetch(`${API_URL}/products`);
        if (!res.ok) throw new Error();
        const products = await res.json();
        const item = products.find(p => p.product_id === productId);

        if (!item) {
            showToast('Product data not found', 'error');
            return;
        }

        // Populate fields
        action.value = 'EDIT';
        title.innerText = `Edit Product: ${item.product_id}`;
        
        idInput.value = item.product_id;
        idInput.disabled = true; // DO NOT allow editing primary product ID
        idInput.style.backgroundColor = '#e2e8f0'; // grey out

        nameInput.value = item.name;
        catSelect.value = item.category_id || '';
        supplierInput.value = item.supplier_name;
        qtyInput.value = item.quantity;
        priceInput.value = item.price;

        modal.classList.add('show');

    } catch (err) {
        console.error('Edit trigger error:', err);
        showToast('Error opening edit panel', 'error');
    }
};

// Close modal helper
function closeModal() {
    const modal = document.getElementById('productModal');
    if (modal) {
        modal.classList.remove('show');
    }
}

// SAVE FORM FLOW (ADD OR EDIT)
async function saveProductForm() {
    try {
        const authUser = checkAuth();
        if (!authUser) {
            showToast('Session expired. Please login again.', 'error');
            return;
        }

        const isStaff = authUser.role === 'Staff';
        if (isStaff) {
            showToast('Permission denied. Staff accounts are view-only.', 'error');
            closeModal();
            return;
        }

        const formActionEl = document.getElementById('formAction');
        const prodIdEl = document.getElementById('prodId');
        const prodNameEl = document.getElementById('prodName');
        const prodCatEl = document.getElementById('prodCategory');
        const prodSupplierEl = document.getElementById('prodSupplier');
        const prodQtyEl = document.getElementById('prodQty');
        const prodPriceEl = document.getElementById('prodPrice');

        if (!formActionEl || !prodIdEl || !prodNameEl || !prodCatEl || !prodSupplierEl || !prodQtyEl || !prodPriceEl) {
            showToast('Form elements not properly initialized', 'error');
            return;
        }

        const action = formActionEl.value;
        const productId = prodIdEl.value.trim();
        const name = prodNameEl.value.trim();
        const category_id = prodCatEl.value;
        const supplier_name = prodSupplierEl.value.trim();
        const quantityVal = prodQtyEl.value.trim();
        const priceVal = prodPriceEl.value.trim();

        // ==========================================
        // FRONTEND ROBUST VALIDATION
        // ==========================================
        if (!name || !category_id || !supplier_name || !quantityVal || !priceVal) {
            showToast('All fields marked * are required!', 'error');
            return;
        }

        if (action === 'ADD' && !productId) {
            showToast('Product ID is required!', 'error');
            return;
        }

        const quantity = parseInt(quantityVal);
        const price = parseFloat(priceVal);

        if (isNaN(quantity)) {
            showToast('Quantity must be a valid number!', 'error');
            return;
        }

        if (isNaN(price)) {
            showToast('Price must be a valid number!', 'error');
            return;
        }

        // Check negative quantities
        if (quantity < 0) {
            showToast('Quantity cannot be negative!', 'error');
            return;
        }

        // Check negative prices
        if (price < 0) {
            showToast('Price cannot be negative!', 'error');
            return;
        }

        const payload = {
            product_id: productId,
            name,
            category_id: parseInt(category_id),
            quantity,
            price,
            supplier_name
        };

        let response;
        let data;

        if (action === 'ADD') {
            // CALL ADD API
            response = await fetch(`${API_URL}/products`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        } else {
            // CALL UPDATE API
            response = await fetch(`${API_URL}/products/${productId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
        }

        data = await response.json();

        if (response.ok && (data.success || response.status === 201)) {
            showToast(data.message || 'Product saved successfully!', 'success');
            closeModal();
            // Refresh table
            await loadProductsTable(isStaff);
        } else {
            // Shows custom error from backend (like duplicate IDs, negative value warnings, etc.)
            showToast(data.message || 'Error occurred while saving product', 'error');
        }

    } catch (err) {
        console.error('Error saving product:', err);
        showToast('Connection to backend failed. Try again.', 'error');
    }
}

// DELETE PRODUCT FLOW
window.handleDeleteClick = async function(productId) {
    const isStaff = checkAuth().role === 'Staff';
    if (isStaff) {
        showToast('Permission denied. Staff accounts are view-only.', 'error');
        return;
    }

    const confirmDelete = confirm(`⚠️ Are you sure you want to permanently delete Product "${productId}" from inventory?`);
    if (!confirmDelete) return;

    try {
        const response = await fetch(`${API_URL}/products/${productId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showToast('Product successfully deleted!', 'success');
            
            // Remove the row dynamically from the DOM with a nice fadeout animation
            const row = document.getElementById(`row-${productId}`);
            if (row) {
                row.style.transition = 'all 0.5s';
                row.style.opacity = '0';
                row.style.transform = 'scale(0.9)';
                setTimeout(() => {
                    row.remove();
                    // Just in case check if table is empty now
                    const tableBody = document.getElementById('productsTableBody');
                    if (tableBody && tableBody.children.length === 0) {
                        loadProductsTable(isStaff);
                    }
                }, 500);
            } else {
                await loadProductsTable(isStaff);
            }
        } else {
            showToast(data.message || 'Could not delete product.', 'error');
        }
    } catch (err) {
        console.error('Error deleting product:', err);
        showToast('Failed to connect to backend', 'error');
    }
};

// ==========================================
// 5. TOAST NOTIFICATION ENGINE
// ==========================================
function showToast(message, type = 'success') {
    try {
        const container = document.getElementById('toastContainer');
        if (!container) {
            console.warn('Toast container not found, creating one');
            const newContainer = document.createElement('div');
            newContainer.id = 'toastContainer';
            newContainer.className = 'toast-container';
            document.body.appendChild(newContainer);
            return showToast(message, type); // Retry
        }

        // Create Toast Box
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        
        // Choose icons
        const icon = type === 'success' 
            ? '<i class="fa-solid fa-circle-check" style="color: var(--success-color);"></i>' 
            : '<i class="fa-solid fa-triangle-exclamation" style="color: var(--danger-color);"></i>';

        toast.innerHTML = `
            ${icon}
            <div class="toast-message">${message || 'Notification'}</div>
        `;

        container.appendChild(toast);

        // Slide in
        setTimeout(() => {
            toast.classList.add('show');
        }, 10);

        // Dismiss toast after 3.5 seconds
        const dismissTimer = setTimeout(() => {
            toast.classList.remove('show');
            const removeTimer = setTimeout(() => {
                if (toast && toast.parentNode) {
                    toast.remove();
                }
            }, 400);
            return () => clearTimeout(removeTimer);
        }, 3500);

        return () => clearTimeout(dismissTimer);
    } catch (e) {
        console.error('Toast error:', e);
    }
}
