import { CustomError } from "@/src/interfaces/error/customError.type";
import { AddShopExpensePayload } from "@/src/interfaces/expense/create.type";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { EditShopExpenseApi } from "../api/update";
import { ExpenseFormData } from "@/src/components/shop-expense/AddShopExpenseDialogue";

export const useEditShopExpense = ({
  form,
  onOpenChange,
}: {
  form: UseFormReturn<ExpenseFormData>;
  onOpenChange: (open: boolean) => void;
}) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { id: string; value: AddShopExpensePayload }) => {
      return await EditShopExpenseApi(data.id, data.value);
    },

    onSuccess: (_data, variables) => {
      toast.success("Shop expense updated successfully");
      queryClient.invalidateQueries({ queryKey: ["expenseList"] });
      queryClient.invalidateQueries({
        queryKey: ["expenseById", variables.id],
      });
    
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
