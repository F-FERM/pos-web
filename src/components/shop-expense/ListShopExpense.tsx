"use client";

import PageHeader from "@/src/components/common/PageHeader";
import { Button } from "@/src/components/ui/button";
import { Skeleton } from "@/src/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableEmpty,
  TableHead,
  TableHeader,
  TableRow,
} from "@/src/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/src/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useMemo, useState } from "react";
import expenseIcon from "../../../public/icons/shop-expense.png";
import todayExpensesIcon from "../../../public/icons/shop2.png";
import totalExpensesIcon from "../../../public/icons/customer-2.png";
import expenseEntriesIcon from "../../../public/icons/shop1.png";
import { ConfirmationDialog } from "../common/ConfirmationDialogue";
import { PaginationComponent } from "../common/PaginationComponent";
import ErrorHandling from "../Error/ErrorHandling";
import { AddExpenseDialog } from "./AddShopExpenseDialogue";
import AddExpense from "./AddShopExpense";
import { ListCategoryApi } from "@/src/api/category/api/getAll";
import { Expense } from "@/src/interfaces/expense/getAll.type";
import { ListShopExpenseApi } from "@/src/api/expense/api/getAll";
import { useDeleteShopExpense } from "@/src/api/expense/hooks/delete.hook";
import ExpenseTableSkeleton from "./ShopExpenseSkeletonLoading";

const CURRENCY = "₹";
const LOOKUP_PAGE = 1;
const LOOKUP_LIMIT = 100;

const todayStr = () => {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC", 
  });

const formatAmount = (n: number) => `${CURRENCY} ${(n ?? 0).toLocaleString("en-IN")}`;



function ExpensePage() {
  const [category, setCategory] = useState("All");
  const [addOpen, setAddOpen] = useState(false);

  // pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // delete confirmation
  const [expenseToDelete, setExpenseToDelete] = useState<Expense | null>(null);

  const { data: categoryData } = useQuery({
    queryKey: ["categoryList",category],
    queryFn: () =>
      ListCategoryApi({ page: LOOKUP_PAGE, limit: LOOKUP_LIMIT, search: category }),
  });
  const categories: { _id: string; name: string }[] = categoryData?.data ?? [];
  const categoryNameById = useMemo(
    () => new Map(categories.map((c) => [c._id, c.name])),
    [categories],
  );

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["expenseList", currentPage, pageSize, category],
    queryFn: () =>
      ListShopExpenseApi({
        page: currentPage,
        limit: pageSize,
      }),
  });

  const expenses = data?.data ?? [];
  const totalCount = data?.pagination?.totalCount ?? 0;

  const { mutate: DeleteExpense, isPending } = useDeleteShopExpense();

  // client-side safety net in case the API ignores the `category` param
  const filtered = useMemo(
    () => expenses.filter((e) => category === "All" || e.category === category),
    [expenses, category],
  );

  const today = todayStr();
 
  const stats = [
    {
      label: "Today’s Expenses",
      value: formatAmount(
        expenses
          .filter((e) => e.expenseDate?.slice(0, 10) === today)
          .reduce((s, e) => s + (e.amount ?? 0), 0),
      ),
      icon: todayExpensesIcon,
      card: "border-[#F24DEB] bg-[#FF00F50D]",
      text: "text-primary",
    },
    {
      label: "Total Record Expenses",
      value: formatAmount(expenses.reduce((s, e) => s + (e.amount ?? 0), 0)),
      icon: totalExpensesIcon,
      card: "border-[#0EA300] bg-[#B0F5973D]",
      text: "text-[#0EA300]",
    },
    {
      label: "Expenses Entries",
      value: `${totalCount} Records`,
      icon: expenseEntriesIcon,
      card: "border-[#0078DA] bg-[#A9D8FF40]",
      text: "text-[#0078DA]",
    },
  ];

  const handleConfirmDialogClose = (open: boolean) => {
    if (!open && !isPending) setExpenseToDelete(null);
  };

  const handleConfirmDelete = () => {
    if (!expenseToDelete) return;
    DeleteExpense(
      {
        id: expenseToDelete._id,
        expenseName: expenseToDelete.description,
      },
      { onSuccess: () => setExpenseToDelete(null) },
    );
  };

  if (isError) {
    return (
      <div className="flex items-center justify-center">
        <ErrorHandling message={(error as Error).message} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:px-2">
      <PageHeader
        title="Shop Expense Management & Ledger"
        subtitle="Log shop rent, electricity, employee salaries, and operating expenses, automatically calculates net profit!"
        icon={expenseIcon}
        actions={[
          {
            label: "Record Expense",
            icon: <Plus />,
            onClick: () => setAddOpen(true),
          },
        ]}
      />

      {/* Summary cards: 1 col phones, 2 on sm, 3 from lg */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={`flex min-h-[91px] w-full items-center justify-between gap-[10px] rounded-[10px] border px-5 pb-[13px] pt-[14px] ${s.card} ${
              i === 2 ? "sm:col-span-2 lg:col-span-1" : ""
            }`}
          >
            <div className="flex min-w-0 flex-col gap-[10px]">
              <p
                className={`font-poppins text-[12px] font-normal uppercase leading-[1.3] ${s.text}`}
              >
                {s.label}
              </p>
              {isLoading ? (
                <Skeleton className="h-5 w-24" />
              ) : (
                <p className="truncate font-poppins text-[16px] font-semibold leading-[1.2] text-black">
                  {s.value}
                </p>
              )}
            </div>
            <span className="flex size-[29px] shrink-0 items-center justify-center rounded-[5px] p-[5px]">
              <Image
                src={s.icon}
                alt=""
                width={29}
                height={29}
                className="size-full object-contain"
              />
            </span>
          </div>
        ))}
      </section>

      {/* Category tabs (wrap onto more rows when there are many) */}
      <section className="rounded-[10px] bg-[#EFEFEF] px-4 py-3 sm:px-5">
        <Tabs
          value={category}
          onValueChange={(v) => {
            setCategory(v);
            setCurrentPage(1);
          }}
          className="min-w-0"
        >
          <TabsList
            variant="pills"
            className="h-auto flex-wrap justify-start gap-2 bg-transparent p-0"
          >
            <TabsTrigger variant="category" value="All">
              All
            </TabsTrigger>
            {categories.map((c) => (
              <TabsTrigger key={c._id} variant="category" value={c._id}>
                {c.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </section>

      {/* Mobile: card list (below md) */}
      <div className="flex flex-col gap-3 md:hidden">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[110px] w-full rounded-[10px]" />
          ))
        ) : filtered.length === 0 ? (
          <p className="rounded-[10px] bg-[#EFEFEF] py-8 text-center text-[12px] text-[#848484]">
            No expense records found
          </p>
        ) : (
          filtered.map((e) => (
            <div
              key={e._id}
              className="flex flex-col gap-2 rounded-[10px] bg-[#EFEFEF] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="break-words text-[14px] font-medium text-black">
                    {e.description || categoryNameById.get(e.category) || "-"}
                  </p>
                  {e.referenceNo && (
                    <p className="break-words text-[10px] text-[#848484]">
                      {e.referenceNo}
                    </p>
                  )}
                </div>
                <p className="shrink-0 text-[14px] font-semibold text-black">
                  {formatAmount(e.amount)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#585858]">
                <span>{categoryNameById.get(e.category) ?? "-"}</span>
                <span>•</span>
                <span>{formatDate(e.expenseDate)}</span>
                <span>•</span>
                <span>{(e.paymentMethod)}</span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <AddExpense isEdit id={e._id} />
                <Button
                  type="button"
                  aria-label="Delete"
                  variant="deleteicon"
                  onClick={() => setExpenseToDelete(e)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Tablet / desktop: table (md and up), scrolls sideways if needed */}
      <div className="hidden w-full overflow-x-auto md:block">
        <Table className="min-w-[800px]">
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Title And Description</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Payment Mode</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <ExpenseTableSkeleton />
            ) : filtered.length === 0 ? (
              <TableEmpty colSpan={6}>No expense records found</TableEmpty>
            ) : (
              filtered.map((e) => (
                <TableRow key={e._id}>
                  <TableCell className="min-w-[180px] max-w-[280px]">
                    <p className="whitespace-normal break-words" title={e.description}>
                      {e.description || "-"}
                    </p>
                    {e.referenceNo && (
                      <p
                        className="whitespace-normal break-words text-[10px] text-[#848484]"
                        title={e.referenceNo}
                      >
                        {e.referenceNo}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>{categoryNameById.get(e.category) ?? "-"}</TableCell>
                  <TableCell>{formatDate(e.expenseDate)}</TableCell>
                  <TableCell>{(e.paymentMethod)}</TableCell>
                  <TableCell>{formatAmount(e.amount)}</TableCell>
                  <TableCell>
                    <div className="flex items-center justify-center gap-2">
                      <AddExpense isEdit id={e._id} />
                      <Button
                        type="button"
                        aria-label="Delete"
                        variant="deleteicon"
                        onClick={() => setExpenseToDelete(e)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <PaginationComponent
        currentPage={currentPage}
        totalItems={totalCount}
        pageSizeOptions={[5, 10, 20, 50]}
        showItemsInfo
        itemsPerPage={pageSize}
        onPageChange={setCurrentPage}
        onItemsPerPageChange={(size) => {
          setPageSize(size);
          setCurrentPage(1);
        }}
      />

      <AddExpenseDialog open={addOpen} onOpenChange={setAddOpen} />

      <ConfirmationDialog
        open={!!expenseToDelete}
        onOpenChange={handleConfirmDialogClose}
        onConfirm={handleConfirmDelete}
        message={`Are you sure you want to delete this expense${
          expenseToDelete?.description ? ` "${expenseToDelete.description}"` : ""
        }?`}
        isPending={isPending}
      />
    </div>
  );
}

export default ExpensePage;