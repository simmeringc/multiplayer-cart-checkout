export interface ReorderResponse {
  added: { product_id: string; product_name: string; quantity: number }[];
  skipped: { product_id: string; product_name: string; reason: string }[];
}
