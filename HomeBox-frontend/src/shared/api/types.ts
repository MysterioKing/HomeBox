export interface User { user_id: number; email: string; display_name: string | null }
export interface Apartment { apartment_id: number; name: string; address: string | null }
export interface Room { room_id: number; name: string }
export interface Category { category_id: number; name: string; code: string }
export type WarrantyStatus = 'not_set' | 'active' | 'expiring' | 'expired';
export interface Item {
  item_id: number; name: string; category_id: number; room_id: number | null;
  brand: string | null; model: string | null; serial_number: string | null;
  purchase_date: string | null; warranty_end_date: string | null;
  purchase_price_kopecks: number | null; notes: string | null;
  warranty_status: WarrantyStatus; document_count: number; created_at: string;
}
export type DocumentType = 'receipt' | 'warranty' | 'manual' | 'other';
export interface DocumentRecord {
  document_id: number; item_id: number; file_name: string; document_type: DocumentType;
  size_bytes: number; mime_type: string; created_at: string;
}
export interface List<T> { items: T[]; total: number; limit: number; offset: number }
export interface Dashboard {
  items_count: number; documents_count: number; expiring_warranties_count: number;
  as_of_date: string; recent_items: Item[];
}
