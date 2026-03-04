export interface PendingCheckout {
  id: string;
  created_by: string;
  created_by_name: string;
  is_mine: boolean;
  expires_at: string;
  total_amount: number;
}

export type CheckoutStatusResponse =
  | { active: false }
  | { active: true; order: PendingCheckout };
