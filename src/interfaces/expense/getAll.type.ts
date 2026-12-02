export interface ListShopExpenseResponse {
  success: boolean;
  message: string;
  data: Expense[];
  pagination: Pagination;
  statusCode: number;
}

interface Pagination {
  totalCount: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface Expense {
  _id: string;
  isDeleted: boolean;
  isSynced: boolean;
  syncedAt: null;
  syncVersion: number;
  lastSyncedAt: null;
  createdBy: CreatedBy;
  category: string;
  amount: number;
  paymentMethod: string;
  description: string;
  referenceNo: string;
  expenseDate: string;
  companyId: string;
  createdAt: string;
  updatedAt: string;
  __v: number;
}

interface CreatedBy {
  _id: string;
  username: string;
  name: string;
}