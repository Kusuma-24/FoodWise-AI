
CREATE TABLE IF NOT EXISTS organizations (
    organization_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    type ENUM('PROCESSING_UNIT', 'NGO') NOT NULL,
    location VARCHAR(255),
    contact_person VARCHAR(100),
    email VARCHAR(150) UNIQUE,
    phone VARCHAR(20),
    status ENUM('PENDING', 'VERIFIED', 'SUSPENDED', 'REJECTED') DEFAULT 'PENDING',
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    organization_id INT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('KITCHEN', 'NGO', 'ADMIN') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id)
        REFERENCES organizations(organization_id)
        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS inventory (
    inventory_id INT AUTO_INCREMENT PRIMARY KEY,
    organization_id INT NOT NULL,
    item_name VARCHAR(150) NOT NULL,
    category VARCHAR(100),
    produced_qty DECIMAL(10,2) NOT NULL,
    expected_demand DECIMAL(10,2),
    predicted_surplus DECIMAL(10,2),
    actual_surplus DECIMAL(10,2),
    unit VARCHAR(30) NOT NULL,
    prep_time DATETIME,
    expiry_time DATETIME,
    storage VARCHAR(100),
    quality_status VARCHAR(50),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id)
        REFERENCES organizations(organization_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS listings (
    listing_id INT AUTO_INCREMENT PRIMARY KEY,
    inventory_id INT NOT NULL,
    total_qty DECIMAL(10,2) NOT NULL,
    available_qty DECIMAL(10,2) NOT NULL,
    unit VARCHAR(30) NOT NULL,
    expiry_time DATETIME,
    storage_requirement VARCHAR(100),
    pickup_location VARCHAR(255),
    pickup_window VARCHAR(100),
    status ENUM('ACTIVE', 'COMPLETED', 'EXPIRED') DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (inventory_id)
        REFERENCES inventory(inventory_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS food_requests (
    request_id INT AUTO_INCREMENT PRIMARY KEY,
    listing_id INT NOT NULL,
    charity_org_id INT NOT NULL,
    quantity_requested DECIMAL(10,2) NOT NULL,
    pickup_time DATETIME,
    status ENUM('PENDING', 'APPROVED', 'REJECTED', 'COLLECTED')
        DEFAULT 'PENDING',
    pickup_code VARCHAR(20),
    confirmed_by_unit BOOLEAN DEFAULT FALSE,
    confirmed_by_charity BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (listing_id)
        REFERENCES listings(listing_id),
    FOREIGN KEY (charity_org_id)
        REFERENCES organizations(organization_id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
    notification_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS activity_logs (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NULL,
    action VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)
        REFERENCES users(user_id)
        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS prediction_records (
    prediction_id INT AUTO_INCREMENT PRIMARY KEY,
    organization_id INT NOT NULL,
    inventory_id INT NULL,
    predicted_demand DECIMAL(10,2),
    predicted_surplus DECIMAL(10,2),
    model_name VARCHAR(100),
    prediction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id)
        REFERENCES organizations(organization_id),
    FOREIGN KEY (inventory_id)
        REFERENCES inventory(inventory_id)
        ON DELETE SET NULL
) ENGINE=InnoDB;
