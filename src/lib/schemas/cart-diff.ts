export interface CartDiffItem {
  product_id: string;
  product_name: string;
  product_price: number;
  snapshot_price: number;
  current_price: number;
  snapshot_quantity: number;
  current_quantity: number;
  status: "added" | "removed" | "increased" | "decreased" | "unchanged";
  price_changed: boolean;
}

export interface CartDiffResponse {
  order_id: string;
  summary: {
    added: number;
    removed: number;
    increased: number;
    decreased: number;
    unchanged: number;
    price_changed: number;
  };
  items: CartDiffItem[];
}
