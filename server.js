const express = require('express');
const cors = require('cors');
require('dotenv').config();
const db = require('./db');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Logger middleware for easy debugging for students
app.use((req, res, next) => {
    console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
    next();
});

// ==========================================
// 1. LOGIN API
// ==========================================
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    try {
        const [users] = await db.query('SELECT * FROM users WHERE username = ? AND password = ?', [username, password]);

        if (users.length > 0) {
            const user = users[0];
            return res.json({
                success: true,
                message: 'Login successful',
                user: {
                    id: user.id,
                    username: user.username,
                    role: user.role
                }
            });
        } else {
            return res.status(401).json({ success: false, message: 'Invalid username or password' });
        }
    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ success: false, message: 'Internal Server Error' });
    }
});

// ==========================================
// 2. CATEGORIES API (For dropdown and stats)
// ==========================================
app.get('/api/categories', async (req, res) => {
    try {
        const [categories] = await db.query('SELECT * FROM categories ORDER BY name ASC');
        res.json(categories);
    } catch (error) {
        console.error('Error fetching categories:', error);
        res.status(500).json({ message: 'Error fetching categories' });
    }
});

// ==========================================
// 3. DASHBOARD STATS API
// ==========================================
app.get('/api/dashboard/stats', async (req, res) => {
    try {
        // Total Products
        const [[{ totalProducts }]] = await db.query('SELECT COUNT(*) as totalProducts FROM products');
        
        // Low Stock Products (Quantity < 5)
        const [[{ lowStock }]] = await db.query('SELECT COUNT(*) as lowStock FROM products WHERE quantity < 5');
        
        // Total Categories
        const [[{ totalCategories }]] = await db.query('SELECT COUNT(*) as totalCategories FROM categories');

        // Total Sales (current stock value used as dynamic sales reference)
        const [[{ totalSales }]] = await db.query('SELECT COALESCE(SUM(quantity * price), 0) as totalSales FROM products');
        
        // Total Inventory Value (SUM of quantity * price)
        const [[{ totalValue }]] = await db.query('SELECT COALESCE(SUM(quantity * price), 0) as totalValue FROM products');

        res.json({
            totalProducts,
            lowStock,
            totalCategories,
            totalSales: parseFloat(totalSales).toFixed(2),
            inventoryValue: parseFloat(totalValue).toFixed(2)
        });
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({ message: 'Error loading dashboard statistics' });
    }
});

// ==========================================
// 4. FETCH ALL PRODUCTS API (With Category Name)
// ==========================================
app.get('/api/products', async (req, res) => {
    try {
        const query = `
            SELECT p.*, c.name as category_name 
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            ORDER BY p.product_id ASC
        `;
        const [products] = await db.query(query);
        res.json(products);
    } catch (error) {
        console.error('Error fetching products:', error);
        res.status(500).json({ message: 'Error fetching products' });
    }
});

// ==========================================
// 5. SEARCH & FILTER PRODUCTS API
// ==========================================
app.get('/api/products/search', async (req, res) => {
    let { query } = req.query;
    if (!query) {
        query = '';
    }

    try {
        const sqlQuery = `
            SELECT p.*, c.name as category_name 
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE p.product_id LIKE ? 
               OR p.name LIKE ? 
               OR c.name LIKE ?
               OR p.supplier_name LIKE ?
            ORDER BY p.product_id ASC
        `;
        const searchPattern = `%${query}%`;
        const [products] = await db.query(sqlQuery, [searchPattern, searchPattern, searchPattern, searchPattern]);
        res.json(products);
    } catch (error) {
        console.error('Search error:', error);
        res.status(500).json({ message: 'Error searching products' });
    }
});

// ==========================================
// 6. ADD PRODUCT API (With robust validation)
// ==========================================
app.post('/api/products', async (req, res) => {
    const { product_id, name, category_id, quantity, price, supplier_name } = req.body;

    // 1. Required Fields Validation
    if (!product_id || !name || !category_id || quantity === undefined || price === undefined || !supplier_name) {
        return res.status(400).json({ message: 'All fields are required. Please fill in all fields.' });
    }

    // 2. Numeric and Sign Validation
    const qty = parseInt(quantity);
    const prc = parseFloat(price);

    if (isNaN(qty) || qty < 0) {
        return res.status(400).json({ message: 'Quantity cannot be negative and must be a valid number.' });
    }

    if (isNaN(prc) || prc < 0) {
        return res.status(400).json({ message: 'Price cannot be negative and must be a valid number.' });
    }

    try {
        // 3. Duplicate Product ID check
        const [existing] = await db.query('SELECT * FROM products WHERE product_id = ?', [product_id]);
        if (existing.length > 0) {
            return res.status(400).json({ message: `Duplicate Product ID not allowed. A product with ID "${product_id}" already exists.` });
        }

        // 4. Check if category exists
        const [categoryExists] = await db.query('SELECT * FROM categories WHERE id = ?', [category_id]);
        if (categoryExists.length === 0) {
            return res.status(400).json({ message: 'Invalid category selected.' });
        }

        // Insert new product with timestamp support
        const insertQuery = `
            INSERT INTO products (product_id, name, category_id, quantity, price, supplier_name, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW())
        `;
        await db.query(insertQuery, [product_id, name, category_id, qty, prc, supplier_name]);

        res.status(201).json({ success: true, message: 'Product added successfully!' });
    } catch (error) {
        console.error('Error adding product:', error);
        res.status(500).json({ message: 'Error adding product to database. Details: ' + error.message });
    }
});

// ==========================================
// 7. UPDATE PRODUCT API (With robust validation)
// ==========================================
app.put('/api/products/:id', async (req, res) => {
    const productId = req.params.id;
    const { name, category_id, quantity, price, supplier_name } = req.body;

    // 1. Required Fields Validation
    if (!name || !category_id || quantity === undefined || price === undefined || !supplier_name) {
        return res.status(400).json({ message: 'All fields are required.' });
    }

    // 2. Numeric and Sign Validation
    const qty = parseInt(quantity);
    const prc = parseFloat(price);

    if (isNaN(qty) || qty < 0) {
        return res.status(400).json({ message: 'Quantity cannot be negative.' });
    }

    if (isNaN(prc) || prc < 0) {
        return res.status(400).json({ message: 'Price cannot be negative.' });
    }

    try {
        // Check if product exists
        const [existing] = await db.query('SELECT * FROM products WHERE product_id = ?', [productId]);
        if (existing.length === 0) {
            return res.status(404).json({ message: 'Product not found.' });
        }

        // Check if category exists
        const [categoryExists] = await db.query('SELECT * FROM categories WHERE id = ?', [category_id]);
        if (categoryExists.length === 0) {
            return res.status(400).json({ message: 'Invalid category selected.' });
        }

        // Update product and refresh updated_at timestamp
        const updateQuery = `
            UPDATE products 
            SET name = ?, category_id = ?, quantity = ?, price = ?, supplier_name = ?, updated_at = NOW()
            WHERE product_id = ?
        `;
        await db.query(updateQuery, [name, category_id, qty, prc, supplier_name, productId]);

        res.json({ success: true, message: 'Product updated successfully!' });
    } catch (error) {
        console.error('Error updating product:', error);
        res.status(500).json({ message: 'Error updating product in database. Details: ' + error.message });
    }
});

// ==========================================
// 8. DELETE PRODUCT API
// ==========================================
app.delete('/api/products/:id', async (req, res) => {
    const productId = req.params.id;

    try {
        // Check if product exists
        const [existing] = await db.query('SELECT * FROM products WHERE product_id = ?', [productId]);
        if (existing.length === 0) {
            return res.status(404).json({ message: 'Product not found.' });
        }

        // Delete product
        await db.query('DELETE FROM products WHERE product_id = ?', [productId]);
        res.json({ success: true, message: 'Product deleted successfully!' });
    } catch (error) {
        console.error('Error deleting product:', error);
        res.status(500).json({ message: 'Error deleting product from database.' });
    }
});

// ==========================================
// 9. PYTHON INVENTORY AI INTEGRATION
// ==========================================
app.get('/api/run-inventory-ai', (req, res) => {
    console.log('🤖 Inventory AI Analysis requested...');
    
    try {
        // Execute Python script using child_process
        const pythonCmd = [process.env.PYTHON, process.env.PYTHON3, 'python', 'py'].find(Boolean);
        const pythonProcess = spawn(pythonCmd, [path.join(__dirname, 'inventory_ai.py')], { env: process.env });
        
        let pythonOutput = '';
        let pythonError = '';
        
        // Collect output from Python script
        pythonProcess.stdout.on('data', (data) => {
            pythonOutput += data.toString();
        });
        
        // Collect errors from Python script
        pythonProcess.stderr.on('data', (data) => {
            pythonError += data.toString();
        });
        
        // Handle process completion
        pythonProcess.on('close', (code) => {
            if (code === 0 && pythonOutput) {
                try {
                    const analysis = JSON.parse(pythonOutput.trim());
                    console.log('✅ Python AI analysis completed successfully');
                    return res.json({
                        success: true,
                        message: 'Inventory AI analysis completed',
                        data: analysis
                    });
                } catch (parseError) {
                    console.error('Failed to parse Python output:', parseError);
                    return res.status(500).json({
                        success: false,
                        message: 'Failed to parse AI analysis results'
                    });
                }
            } else {
                console.error('Python AI execution failed:', pythonError || 'Unknown error');
                return res.status(500).json({
                    success: false,
                    message: 'Inventory AI analysis failed. Ensure Python is installed and mysql-connector-python is available.'
                });
            }
        });
        
    } catch (error) {
        console.error('Error executing Python AI:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to execute inventory AI module',
            error: error.message
        });
    }
});

// ==========================================
// 10. HEALTH CHECK API
// ==========================================
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        message: 'Backend server is running successfully',
        timestamp: new Date().toISOString()
    });
});

// Fallback error handler
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Something went wrong on the server!' });
});

// Start backend server
app.listen(PORT, () => {
    console.log(`🚀 Server is running on port ${PORT}`);
    console.log(`📡 Local APIs available at http://localhost:${PORT}/api`);
});
