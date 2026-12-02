export interface AddShopExpensePayload {
  category: string;
  amount: number;
  paymentMethod?: string;
  description?: string;
  referenceNo?: string;
  expenseDate?: string;
}