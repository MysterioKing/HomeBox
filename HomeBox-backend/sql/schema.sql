-- HomeBox / SQLite. Run once on a new database.
PRAGMA foreign_keys = ON;
CREATE TABLE users (
 user_id INTEGER PRIMARY KEY,
 email TEXT NOT NULL COLLATE NOCASE UNIQUE,
 password_hash TEXT NOT NULL,
 display_name TEXT,
 created_at TEXT NOT NULL
);
CREATE TABLE apartments (
 apartment_id INTEGER PRIMARY KEY,
 user_id INTEGER NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE RESTRICT,
 name TEXT NOT NULL,
 address TEXT,
 created_at TEXT NOT NULL
);
CREATE TABLE rooms (
 room_id INTEGER PRIMARY KEY,
 apartment_id INTEGER NOT NULL REFERENCES apartments(apartment_id) ON DELETE RESTRICT,
 name TEXT NOT NULL,
 created_at TEXT NOT NULL,
 UNIQUE (apartment_id, name),
 UNIQUE (room_id, apartment_id)
);
CREATE TABLE categories (
 category_id INTEGER PRIMARY KEY,
 code TEXT NOT NULL UNIQUE,
 name TEXT NOT NULL UNIQUE
);
CREATE TABLE items (
 item_id INTEGER PRIMARY KEY,
 apartment_id INTEGER NOT NULL REFERENCES apartments(apartment_id) ON DELETE RESTRICT,
 category_id INTEGER NOT NULL REFERENCES categories(category_id) ON DELETE RESTRICT,
 room_id INTEGER,
 name TEXT NOT NULL,
 brand TEXT,
 model TEXT,
 serial_number TEXT,
 purchase_date TEXT,
 purchase_price_kopecks INTEGER CHECK (purchase_price_kopecks >= 0),
 warranty_end_date TEXT,
 notes TEXT,
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 FOREIGN KEY (room_id, apartment_id)
 REFERENCES rooms(room_id, apartment_id) ON DELETE RESTRICT,
 CHECK (purchase_date IS NULL OR warranty_end_date IS NULL
 OR warranty_end_date >= purchase_date)
);
CREATE TABLE documents (
 document_id INTEGER PRIMARY KEY,
 item_id INTEGER NOT NULL REFERENCES items(item_id) ON DELETE CASCADE,
 document_type TEXT NOT NULL CHECK (document_type IN
 ('receipt','warranty','manual','other')),
 file_name TEXT NOT NULL,
 storage_key TEXT NOT NULL UNIQUE,
 mime_type TEXT NOT NULL CHECK (mime_type IN
 ('application/pdf','image/jpeg','image/png')),
 size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
 created_at TEXT NOT NULL
);
CREATE INDEX idx_items_apartment_category ON items(apartment_id, category_id);
CREATE INDEX idx_items_apartment_room ON items(apartment_id, room_id);
CREATE INDEX idx_items_apartment_warranty ON items(apartment_id, warranty_end_date);
CREATE INDEX idx_documents_item ON documents(item_id);
