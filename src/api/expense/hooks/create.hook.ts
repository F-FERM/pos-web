
import { CustomError } from "@/src/interfaces/error/customError.type";
import { AddShopExpensePayload } from "@/src/interfaces/expense/create.type";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { AddShopExpenseApi } from "../api/create";
import { ExpenseFormData } from "@/src/components/shop-expense/AddShopExpenseDialogue";


export const useAddShopExpense = ({
  form,
  onOpenChange,
}: {
  form: UseFormReturn<ExpenseFormData>;
  onOpenChange: (open: boolean) => void;
}) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (value: AddShopExpensePayload) => {
      return await AddShopExpenseApi(value);
    },

    onSuccess: (_data: { api_id: number }) => {
      toast.success("Shop expense created successfully");
      queryClient.invalidateQueries({ queryKey: ["expenseList"] });
      form.reset();
      onOpenChange(false);
    },
    onError: (error: unknown) => {
      const errorData = error as CustomError;
      const errorMessage =  errorData.message;
      toast.error(errorMessage);
    },
  });
};
