"use client";

import { ListCategoryApi } from "@/src/api/category/api/getAll";
import { ListShopExpenseByIdApi } from "@/src/api/expense/api/getById";
import { useAddShopExpense } from "@/src/api/expense/hooks/create.hook";
import { useEditShopExpense } from "@/src/api/expense/hooks/update.hook";
import { Button } from "@/src/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/src/components/ui/dialog";
import { Form } from "@/src/components/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import FormCombobox from "../common/form/FormCombobox";
import FormInput from "../common/form/FormInput";
import { withCode } from "../product-inventory/AddProductInventoryDialogue";
import { LoadingButton } from "../ui/loading-button";


const LOOKUP_PAGE = 1;
const LOOKUP_LIMIT = 100;



const todayStr = () => {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

// Only `category` and `amount` are required
const formSchema = z.object({
  category: z.string().min(1, "Category is required"),
  amount: z
    .union([z.number().min(0, "Cannot be negative"), z.literal("")])
    .refine((v): boolean => v !== "", "Amount is required"),
  paymentMethod: z.string().optional(),
  description: z.string().max(200, "Description must be at most 200 characters").optional(),
  referenceNo: z.string().optional(),
  expenseDate: z.string().optional(),
});

export type ExpenseFormData = z.infer<typeof formSchema>;

const makeEmpty = (): ExpenseFormData => ({
  category: "",
  amount: 0,
  paymentMethod: "",
  description: "",
  referenceNo: "",
  expenseDate: todayStr(),
});

interface AddExpenseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isEdit?: boolean;
  expenseId?: string;
}

export function AddExpenseDialog({
  open,
  onOpenChange,
  isEdit = false,
  expenseId,
}: AddExpenseDialogProps) {
  const [categorySearch, setCategorySearch] = useState("");

  const form = useForm<ExpenseFormData>({
    resolver: zodResolver(formSchema),
    defaultValues: makeEmpty(),
  });

  const { data: expenseData } = useQuery({
    queryKey: ["expenseById", expenseId],
    queryFn: () => ListShopExpenseByIdApi(String(expenseId)),
    enabled: open && isEdit && !!expenseId,
  });

  const { data: categoryData } = useQuery({
    queryKey: ["categoryList", categorySearch],
    queryFn: () =>
      ListCategoryApi({
        page: LOOKUP_PAGE,
        limit: LOOKUP_LIMIT,
        search: categorySearch,
      }),
    enabled: open,
  });

 
const categoryOptions = (categoryData?.data || []).map((d) => ({
    value: d._id,
    label: withCode(d) ?? d.name,
  }));

  const { mutate: AddExpense, isPending } = useAddShopExpense({ form, onOpenChange });
  const { mutate: EditExpense, isPending: EditPending } = useEditShopExpense({
    form,
    onOpenChange,
  });

  const category = form.watch("category");
  const paymentMethod = form.watch("paymentMethod");

  const handleSubmit = (data: ExpenseFormData) => {
    const payload = {
      category: data.category,
      amount: Number(data.amount || 0),
      paymentMethod: data.paymentMethod || "",
      description: (data.description ?? "").trim(),
      referenceNo: (data.referenceNo ?? "").trim(),
      expenseDate: data.expenseDate || undefined,
    };

    if (isEdit) {
      EditExpense({ id: String(expenseId), value: payload });
    } else {
      AddExpense(payload);
    }
  };

  function onclose(value: boolean) {
    onOpenChange(value);
    setCategorySearch("");
    form.reset(makeEmpty());
  }



  // Edit mode: fill the form once getById returns
  useEffect(() => {
    if (open && isEdit && expenseData?.data) {
      const e = expenseData.data;
      form.reset({
        category: e.category,
        amount: e.amount ?? 0,
        paymentMethod: e.paymentMethod ?? "",
        description: e.description ?? "",
        referenceNo: e.referenceNo ?? "",
        expenseDate: e.expenseDate?.slice(0, 10) ?? todayStr(),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, isEdit, expenseData]);

    // labels for saved values in edit mode (the selected item may not be in the search results)
// const selectedCategory = expenseData?.data?.category;
//   const categoryLabel =
//     isEdit && selectedCategory
//       ? `${selectedCategory.code} - ${selectedCategory.name}`
//       : undefined;

  return (
    <Dialog open={open} onOpenChange={onclose}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-[540px] gap-0 overflow-y-auto rounded-[20px] border-0 bg-[#EFEFEF] p-4 font-poppins sm:p-6"
      >
        <DialogHeader className="border-b border-[#D5D5D5] pb-3 text-left">
          <DialogTitle className="text-[14px] font-semibold text-black sm:text-[16px]">
            {isEdit ? "Edit Shop Expense" : "Record Shop Expense"}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(handleSubmit)}
            className="mt-4 flex flex-col gap-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormCombobox
                label="Category"
                name="category"
                placeholder="Select category"
                options={categoryOptions}
                value={category}
                onChange={(val) =>
                  form.setValue("category", val as string, { shouldValidate: true })
                }
                setSearch={setCategorySearch}
                // valueLabel={}
                required
              />
              <FormInput
                type="number"
                label="Amount"
                name="amount"
                placeholder="0"
                min={0}
                value={form.watch("amount")}
                required
              />
            </div>

            <FormInput
              type="text"
              label="Expense title / Description"
              name="description"
              placeholder="eg. Shop rent for October"
              value={form.watch("description")}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

              
            <FormInput
              type="text"
              label="Payment Method"
              name="paymentMethod"
              placeholder="Select payment method"
              value={form.watch("paymentMethod")}
            />

              <FormInput
                type="date"
                label="Expense Date"
                name="expenseDate"
                placeholder="Select date"
                value={form.watch("expenseDate")}
              />
            </div>

            <FormInput
              type="text"
              label="Notes / Voucher Reference"
              name="referenceNo"
              placeholder="eg. Voucher no. 1024"
              value={form.watch("referenceNo")}
            />

            <DialogFooter className="mt-2">
              <div className="flex w-full flex-col-reverse gap-3 sm:w-auto sm:flex-row sm:justify-end sm:gap-2">
                <Button type="button" variant="cancel" onClick={() => onclose(false)}>
                  Cancel
                </Button>
                <LoadingButton
                  type="submit"
                  variant="save"
                  loading={isEdit ? EditPending : isPending}
                >
                  {isEdit ? "Update Expense" : "Save Expense"}
                </LoadingButton>
              </div>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}