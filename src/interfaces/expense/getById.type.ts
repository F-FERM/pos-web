export interface ListShopExpenseByIdResponse {
  success: boolean;
  message: string;
  data: Data;
  statusCode: number;
}

interface Data {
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