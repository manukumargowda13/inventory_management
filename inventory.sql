-- Create the database
CREATE DATABASE IF NOT EXISTS inventory_db;
USE inventory_db;

-- Table for Categories
CREATE TABLE IF NOT EXISTS categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

-- Table for Users (Admin and Staff)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(100) NOT NULL,
    role ENUM('Admin', 'Staff') NOT NULL
);

-- Table for Products
CREATE TABLE IF NOT EXISTS products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    product_id VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    category_id INT,
    quantity INT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    supplier_name VARCHAR(150) NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- Insert Default Categories
INSERT INTO categories (name) VALUES 
('Grains & Pulses'),
('Spices & Masalas'),
('Snacks & Beverages'),
('Dairy & Bakery'),
('Personal Care')
ON DUPLICATE KEY UPDATE name=name;

-- Insert Default Users
-- passwords are stored in simple plain text for student-level ease and database transparency
INSERT INTO users (username, password, role) VALUES
('admin', 'admin123', 'Admin'),
('staff', 'staff123', 'Staff')
ON DUPLICATE KEY UPDATE username=username;

-- Insert Sample Products
INSERT INTO products (product_id, name, category_id, quantity, price, supplier_name) VALUES
('KP001', 'Basmati Rice 5kg', 1, 15, 450.00, 'Rajesh Wholesalers'),
('KP002', 'Tata Salt 1kg', 2, 20, 28.00, 'Bharat Distributors'),
('KP003', 'Amul Butter 500g', 4, 3, 275.00, 'Amul Patna Depot'),
('KP004', 'Maggi Noodles 12-Pack', 3, 25, 168.00, 'Nestle Local Agency'),
('KP005', 'Aashirvaad Atta 10kg', 1, 4, 460.00, 'Rajesh Wholesalers')
ON DUPLICATE KEY UPDATE product_id=product_id;
