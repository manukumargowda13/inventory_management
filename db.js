const mysql = require('mysql2');
require('dotenv').config();

// Create a connection pool to MySQL
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'inventory_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// Use promises for cleaner async/await code
const db = pool.promise();

// Test the database connection on start
db.getConnection()
    .then(connection => {
        console.log('✅ MySQL Database connected successfully to:', process.env.DB_NAME);
        connection.release();
    })
    .catch(err => {
        console.error('❌ Database connection failed!');
        console.error('Error Details:', err.message);
        console.error('Please ensure MySQL is running (e.g. XAMPP, WAMP, or direct MySQL service) and that the database "inventory_db" has been created using inventory.sql.');
    });

module.exports = db;
