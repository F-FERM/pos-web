
import { AddShopExpensePayload } from "@/src/interfaces/expense/create.type";
import axiosInstance from "@/src/service/axios";
import { AxiosError } from "axios";

export const AddShopExpenseApi = async (payload: AddShopExpensePayload) => {
  try {
    const response = await axiosInstance.post(`/expense`, payload);
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError) {
      throw error.response?.data || error;
    }
    throw error;
  }
};
