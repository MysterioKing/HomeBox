// Модели данных. Реальные таблицы и ограничения описаны в sql/schema.sql.
// ORM не нужна: SQL виден рядом с операцией, поэтому его проще объяснить.
export interface User {
  user_id: number;
  email: string;
  password_hash: string;
  display_name: string | null;
  created_at: string;
}
export type PublicUser = Omit<User, 'password_hash'>;
export interface Apartment {
  apartment_id: number;
  user_id: number;
  name: string;
  address: string | null;
  created_at: string;
}
export interface Room {
  room_id: number;
  apartment_id: number;
  name: string;
  created_at: string;
}
export interface Category { category_id: number; code: string; name: string }
export interface Item {
  item_id: number;
  apartment_id: number;
  category_id: number;
  room_id: number | null;
  name: string;
  brand: string | null;
  model: string | null;
  serial_number: string | null;
  purchase_date: string | null;
  purchase_price_kopecks: number | null;
  warranty_end_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}
export type DocumentType = 'receipt' | 'warranty' | 'manual' | 'other';
export interface Document {
  document_id: number;
  item_id: number;
  document_type: DocumentType;
  file_name: string;
  storage_key: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
}
export type PublicDocument = Omit<Document, 'storage_key'>;
