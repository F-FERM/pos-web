
import { AddShopExpensePayload } from "@/src/interfaces/expense/create.type";
import axiosInstance from "@/src/service/axios";
import { AxiosError } from "axios";

export const EditShopExpenseApi = async (
  id: string,
  payload: AddShopExpensePayload
) => {
  try {
    const response = await axiosInstance.patch(`/expense/${id}`, payload);
    return response.data;
  } catch (error) {
    if (error instanceof AxiosError) {
      throw error.response?.data || error;
    }
    throw error;
  }
};
