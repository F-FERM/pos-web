"use client";

import { AddCustomerDialog } from "@/src/components/customer-dues/AddCustomeDuesDialog";
import SearchBar from "@/src/components/common/PosSearchBar";
import { PaginationComponent } from "@/src/components/common/PaginationComponent";
import ErrorHandling from "@/src/components/Error/ErrorHandling";
import FormCombobox from "@/src/components/common/form/FormCombobox";
import FormInput from "@/src/components/common/form/FormInput";
import { Button } from "@/src/components/ui/button";
import { Form } from "@/src/components/ui/form";
import { Skeleton } from "@/src/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/src/components/ui/tabs";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  Camera,
  CircleCheck,
  LogOut,
  Minus,
  Plus,
  RotateCcw,
  ScanBarcode,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { LocalStorage } from "@/src/utility/localStorage";
import { useRouter } from "next/navigation";
import { ListProductApi } from "@/src/api/product/api/getAll";
import { ListCategoryApi } from "@/src/api/category/api/getAll";
import { ListCustomerApi } from "@/src/api/customer/api/getAll";
import { Product as ApiProduct } from "@/src/interfaces/product/getAll.type";
import { Customer } from "@/src/interfaces/customer/getAll.type";

/* ───────────── types & helpers ───────────── */

type PosProduct = {
  id: string;
  name: string;
  category: string;
  price: number; 
  stock: number; 
  unit: string;
  maxQty: number; 
  unlimited: boolean; 
  lowStock: number; 
  barcode: string;
};

type CartItem = { product: PosProduct; qty: number };

type CustomerFormValues = {
  customerId: string; 
  customerPhone: string;
};

const toPosProduct = (p: ApiProduct): PosProduct => {
  const inv = p.inventoryManagement;
  const unlimited = !inv?.enableStockTracking || !!inv?.allowSellingWhenOutOfStock;
  const stock = inv?.openingStock ?? 0;
  return {
    id: p._id,
    name: p.basicInfo?.name ?? "-",
    category: p.basicInfo?.categoryId?.name ?? "Uncategorized",
    price: p.pricingAndTax?.sellingPrice ?? 0,
    stock,
    unit: p.basicInfo?.unitId?.symbol ?? "",
    maxQty: unlimited ? Infinity : stock,
    unlimited,
    lowStock: inv?.lowStockAlert ?? 0,
    barcode: p.basicInfo?.barcode ?? "",
  };
};

function useDebounce<T>(value: T, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

const PAYMENT_MODES = ["Cash", "UPI", "Card", "Credit"] as const;
type PaymentMode = (typeof PAYMENT_MODES)[number];
const CURRENCY = "₹";
const LOOKUP_PAGE = 1;
const LOOKUP_LIMIT = 100;
const round2 = (n: number) => Math.round(n * 100) / 100;

const CUSTOMER_EMPTY: CustomerFormValues = { customerId: "", customerPhone: "" };
const amountInput =
  "h-6 w-[108px] rounded-[10px] border border-[#C0C0C0] bg-[#EDEDED] px-2 text-right text-[12px] text-[#484848] outline-none focus:border-[#F24DEB]";
const qtyButton =
  "flex size-8 items-center justify-center rounded-[6px] border border-[#C0C0C0] bg-[#EDEDED] text-black transition-colors hover:border-[#F24DEB] lg:size-6";

/* ───────────── page ───────────── */

export default function PosBillingPage() {
  const router = useRouter();

  // product filters + pagination
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query.trim(), 400);
  const [category, setCategory] = useState("All"); 
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);

  // cart state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null); 
  const [customerSearch, setCustomerSearch] = useState("");
  const debouncedCustomerSearch = useDebounce(customerSearch.trim(), 400);
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [discountInput, setDiscountInput] = useState("");
  const [taxInput, setTaxInput] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("Cash");
  const [receivedInput, setReceivedInput] = useState("");

  // customer name + phone live in a react-hook-form so FormCombobox / FormInput work
  const customerForm = useForm<CustomerFormValues>({ defaultValues: CUSTOMER_EMPTY });
  const customerId = customerForm.watch("customerId");
  const customerPhone = customerForm.watch("customerPhone");

  /* ───────────── data ───────────── */

  const { data: categoryData } = useQuery({
    queryKey: ["categoryList"],
    queryFn: () =>
      ListCategoryApi({ page: LOOKUP_PAGE, limit: LOOKUP_LIMIT, search: "" }),
  });
  const categories: { _id: string; name: string }[] = categoryData?.data ?? [];

  const { data: customerData } = useQuery({
    queryKey: ["customerList", "pos", debouncedCustomerSearch],
    queryFn: () =>
      ListCustomerApi({
        page: LOOKUP_PAGE,
        limit: LOOKUP_LIMIT,
        search: debouncedCustomerSearch,
      }),
    placeholderData: keepPreviousData,
  });

  const customers = useMemo(
    () => (customerData?.data ?? []).filter((c) => c.isActive !== false),
    [customerData],
  );

  const customerOptions = useMemo(
    () => [
     
      ...customers.map((c) => ({
        value: c._id,
        label:  `${c.name} ` ,
      })),
    ],
    [customers],
  );

  const categoryId = category === "All" ? undefined : category;

  const { data, isLoading, isFetching, isPlaceholderData, isError, error } = useQuery({
    queryKey: ["productList", currentPage, pageSize, debouncedQuery, categoryId],
    queryFn: () =>
      ListProductApi({
        page: currentPage,
        limit: pageSize,
        search: debouncedQuery,
        categoryId,
      }),
    placeholderData: keepPreviousData,
  });

  const totalCount = data?.pagination?.totalCount ?? 0;

  // only active products that are allowed at the POS
  const products = useMemo(
    () =>
      (data?.data ?? [])
        .filter((p) => p.isActive !== false && p.advancedInfo?.availableAtPos !== false)
        .map(toPosProduct),
    [data],
  );

  /* ───────────── cart actions ───────────── */

  const addToCart = (product: PosProduct) =>
    setCart((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (!found) {
        if (product.maxQty <= 0) return prev;
        return [...prev, { product, qty: 1 }];
      }
      if (found.qty >= product.maxQty) return prev;
      return prev.map((i) =>
        i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i,
      );
    });

  const changeQty = (id: string, delta: number) =>
    setCart((prev) =>
      prev
        .map((i) =>
          i.product.id === id
            ? { ...i, qty: Math.min(i.product.maxQty, i.qty + delta) }
            : i,
        )
        .filter((i) => i.qty > 0),
    );

  const removeItem = (id: string) =>
    setCart((prev) => prev.filter((i) => i.product.id !== id));

  // Barcode scanner: exact barcode match with a single result goes straight to the cart
  useEffect(() => {
    if (!debouncedQuery || isPlaceholderData || products.length !== 1) return;
    const match = products[0];
    if (match.barcode && match.barcode === debouncedQuery) {
      addToCart(match);
      setQuery("");
      setCurrentPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, debouncedQuery, isPlaceholderData]);

  // picking a customer fills in the phone number; clearing resets it
  const handleSelectCustomer = (value: string) => {
    const c = !value ? null : (customers.find((x) => x._id === value) ?? null);
    setSelectedCustomer(c);
    customerForm.setValue("customerId", c ? c._id : "");
    customerForm.setValue("customerPhone", c?.phone ?? "");
  };

  const resetBill = () => {
    setCart([]);
    setSelectedCustomer(null);
    setCustomerSearch("");
    customerForm.reset(CUSTOMER_EMPTY);
    setDiscountInput("");
    setTaxInput("");
    setReceivedInput("");
  };

  // totals
  const subtotal = cart.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const discount = Math.min(parseFloat(discountInput) || 0, subtotal);
  const taxAmount = ((subtotal - discount) * (parseFloat(taxInput) || 0)) / 100;
  const grandTotal = round2(subtotal - discount + taxAmount);
  const received = parseFloat(receivedInput) || 0;
  const changeDue = Math.max(0, round2(received - grandTotal));

  const handleCheckout = () => {
    if (cart.length === 0) return;
    // TODO: call your create-sale API here
    // customer: selectedCustomer?._id (null = walk-in), phone: customerPhone
    resetBill();
  };

  const handleLogout = () => {
    LocalStorage.removeItem("access_token");
    router.push("/login");
  };

  return (
    <div className="flex flex-col gap-3 lg:h-[calc(100dvh-71px-1.5rem)] lg:flex-row lg:px-2">
      {/* ───────────── LEFT SECTION ───────────── */}
      <section className="flex min-h-[460px] min-w-0 flex-1 flex-col gap-3 overflow-hidden rounded-[10px] border border-[#DADADA] bg-[#EFEFEF] p-3 sm:p-5 lg:min-h-0">
        {/* Scanner + Camera Backup */}
        <div className="flex w-full items-center justify-between gap-3">
          <SearchBar
            icon={ScanBarcode}
            iconClassName="text-[#F24DEB]"
            placeholder="Scan barcode or search product"
            value={query}
            onSearch={(v) => {
              setQuery(v);
              setCurrentPage(1);
            }}
            className="min-w-0 max-w-none flex-1 [&_input::placeholder]:text-[#AFAFAF]"
          />

          <Button variant="cameraBackup" className="shrink-0" aria-label="Camera Backup">
            <Camera className="text-[#F24DEB]" />
            <span className="hidden sm:inline">Camera Backup</span>
          </Button>
        </div>

        {/* Category tabs: one row, scrolls sideways on every screen size */}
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
            onWheel={(e) => {
              if (e.deltaY !== 0) e.currentTarget.scrollLeft += e.deltaY;
            }}
            className="h-auto w-full flex-nowrap justify-start gap-2 overflow-x-auto overflow-y-hidden bg-transparent p-0 pb-1 [scrollbar-width:thin]"
          >
            <TabsTrigger
              variant="category"
              value="All"
              className="shrink-0 whitespace-nowrap"
            >
              All
            </TabsTrigger>
            {categories.map((cat) => (
              <TabsTrigger
                key={cat._id}
                variant="category"
                value={cat._id}
                className="shrink-0 whitespace-nowrap"
              >
                {cat.name}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Product grid */}
        <div
          className={`grid max-h-[60dvh] flex-1 grid-cols-[repeat(auto-fill,minmax(135px,1fr))] content-start gap-3 overflow-y-auto p-1 transition-opacity [scrollbar-width:thin] sm:grid-cols-[repeat(auto-fill,minmax(165px,1fr))] lg:max-h-none ${
            isFetching && !isLoading ? "opacity-60" : ""
          }`}
        >
          {isLoading ? (
            Array.from({ length: 12 }).map((_, i) => (
              <Skeleton key={i} className="h-[112px] w-full rounded-[10px]" />
            ))
          ) : isError ? (
            <div className="col-span-full flex items-center justify-center">
              <ErrorHandling message={(error as Error).message} />
            </div>
          ) : products.length === 0 ? (
            <p className="col-span-full py-12 text-center text-[12px] text-[#AFAFAF]">
              No products found.
            </p>
          ) : (
            products.map((p) => {
              // out: opening stock is 0 · low: opening stock <= low stock alert
              const out = p.stock <= 0;
              const low = !out && p.stock <= p.lowStock;
              // block the card when out of stock, unless selling past zero is allowed
              const blocked = out && !p.unlimited;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addToCart(p)}
                  disabled={blocked}
                  className={`flex min-w-0 flex-col items-stretch rounded-[10px] border border-transparent bg-[#FFFFFF33] p-3 text-left shadow-[0px_0px_4px_0px_#00000040] transition-colors hover:border-primary ${
                    blocked ? "cursor-not-allowed opacity-60" : "cursor-pointer"
                  }`}
                >
                  {/* Category badge */}
                  <span className="mb-3 inline-flex h-[18px] w-fit max-w-full items-center rounded-[20px] border-[0.5px] border-[#AFAFAF] bg-[#BFBFBF73] px-[9px] text-[10px] font-normal text-black">
                    <span className="block truncate leading-[14px]" title={p.category}>
                      {p.category}
                    </span>
                  </span>

                  {/* Name + divider */}
                  <div className="mt-auto border-b-[0.5px] border-[#898989] pb-[6px]">
                    <h6
                      title={p.name}
                      className="line-clamp-2 break-words text-[13px] font-medium leading-[1.4] text-black"
                    >
                      {p.name}
                    </h6>
                  </div>

                  {/* Selling price / opening stock */}
                <div className="flex w-full items-center justify-between gap-1 border-t-0 pt-[10px]">
  <span className="shrink-0 text-[12px] font-semibold leading-[1.4] text-black">
    {CURRENCY} {p.price}
  </span>
  <span
    className={`truncate text-[10px] leading-[1.4] ${
      out
        ? "font-medium text-red-500"
        : low
          ? "font-medium text-yellow-600"
          : "font-normal text-[#AFAFAF]"
    }`}
  >
    {out ? "Out of stock" : `${p.stock}${p.unit ? ` ${p.unit}` : ""}`}
  </span>
</div>
                </button>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <div className="shrink-0">
          <PaginationComponent
            currentPage={currentPage}
            totalItems={totalCount}
            pageSizeOptions={[12, 24, 48, 100]}
            showItemsInfo
            itemsPerPage={pageSize}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </div>
      </section>

      {/* ───────────── RIGHT SECTION ───────────── */}
      <section className="flex min-h-[420px] w-full shrink-0 flex-col overflow-hidden rounded-[10px] border border-[#DADADA] bg-[#EFEFEF] lg:min-h-0 lg:w-[clamp(320px,32vw,430px)]">
        {/* Cart header + customer */}
        <div className="shrink-0 space-y-3 bg-[#E5E5E5] px-4 pb-2 pt-4">
          <div className="flex items-center justify-between gap-1">
            <h3 className="flex min-w-0 items-center gap-2 text-[15px] font-medium text-[#484848]">
              <ShoppingBag className="size-[22px] shrink-0 text-[#F24DEB]" />
              <span className="truncate">Current Billing Cart ({cart.length})</span>
            </h3>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={resetBill}
                className="flex shrink-0 items-center gap-1 text-[12px] text-red-500 hover:underline"
              >
                <RotateCcw className="size-3" />
                Clear
              </button>
            )}
          </div>

          <Form {...customerForm}>
     <div className="flex items-end gap-2">
  {/* Customer name */}
  <div className="min-w-0 flex-1">
    <FormCombobox
      label="Customer Name"
      name="customerId"
      placeholder="Select customer"
      options={customerOptions}
      value={customerId}
      onChange={(val) => handleSelectCustomer(val as string)}
      setSearch={setCustomerSearch}
      valueLabel={selectedCustomer ? selectedCustomer.name : undefined}
    />
  </div>

  {/* Phone number */}
  <div className="min-w-0 flex-1">
    <FormInput
      type="tel"
      label="Phone Number"
      name="customerPhone"
      placeholder="Optional"
      value={customerPhone}
    />
  </div>

  {/* Add customer */}
  <Button
    type="button"
    size="icon"
    aria-label="Add new customer"
    onClick={() => setAddCustomerOpen(true)}
    className="mb-2"
  >
    <Plus className="size-4" />
  </Button>
</div>
          </Form>
        </div>

        {/* Cart items */}
        <div className="max-h-[320px] min-h-[140px] flex-1 space-y-2 overflow-y-auto border-y border-[#D5D5D5] bg-[#F2F2F2] p-3 [scrollbar-width:thin] lg:max-h-none lg:min-h-[96px]">
          {cart.length === 0 ? (
            <div className="flex h-full min-h-[120px] flex-col items-center justify-center gap-2 text-center text-[#AFAFAF]">
              <ShoppingBag className="size-10 stroke-1" />
              <p className="text-[12px] font-medium">Cart is currently empty</p>
              <p className="text-[10px]">Scan a barcode or tap a product card.</p>
            </div>
          ) : (
            cart.map(({ product, qty }) => (
              <div
                key={product.id}
                className="flex items-center justify-between gap-2 rounded-[14px] border border-[#D5D5D5] bg-[#EAEAEA] px-3 py-2"
              >
                <div className="min-w-0">
                  <h5
                    title={product.name}
                    className="line-clamp-2 break-words text-[12px] font-medium text-black"
                  >
                    {product.name}
                  </h5>
                  <p className="text-[10px] text-[#848484]">
                    {CURRENCY} {product.price} x {qty} = {CURRENCY}{" "}
                    {round2(product.price * qty)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    className={qtyButton}
                    onClick={() => changeQty(product.id, -1)}
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-4 text-center text-[12px] text-black">{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    className={qtyButton}
                    onClick={() => changeQty(product.id, 1)}
                  >
                    <Plus className="size-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Remove item"
                    className="ml-1 flex size-8 items-center justify-center text-red-500 transition-colors hover:text-red-600 lg:size-auto"
                    onClick={() => removeItem(product.id)}
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Totals + payment + checkout (compacts on short screens) */}
        <div className="shrink-0 space-y-3 bg-[#E5E5E5] px-4 py-4 text-[12px] text-[#848484] [@media(max-height:760px)]:space-y-2 [@media(max-height:760px)]:py-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[#484848]">Subtotal</span>
              <span className="text-[#434343]">
                {CURRENCY} {round2(subtotal)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#484848]">Discount ({CURRENCY})</span>
              <input
                type="number"
                min="0"
                value={discountInput}
                onChange={(e) => setDiscountInput(e.target.value)}
                className={amountInput}
              />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#484848]">GST / Tax Rate (%)</span>
              <input
                type="number"
                min="0"
                value={taxInput}
                onChange={(e) => setTaxInput(e.target.value)}
                className={amountInput}
              />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#BDBDBD] pt-3 text-[14px] font-semibold text-black">
            <span>Grand Total</span>
            <span>
              {CURRENCY} {grandTotal}
            </span>
          </div>

          {/* Payment mode: 2x2 on tiny phones, 4 across otherwise */}
          <Tabs
            value={paymentMode}
            onValueChange={(v) => setPaymentMode(v as PaymentMode)}
          >
            <TabsList
              variant="pills"
              className="grid h-auto w-full grid-cols-2 gap-2 bg-transparent p-0 min-[360px]:grid-cols-4"
            >
              {PAYMENT_MODES.map((mode) => (
                <TabsTrigger key={mode} variant="payment" value={mode} className="w-full">
                  {mode}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>

          {/* Cash received */}
          {paymentMode === "Cash" && (
            <div className="space-y-2 rounded-[10px] border border-[#57135433] bg-[#FF00F50F] px-3 py-2">
              <div className="flex items-center justify-between gap-2 text-[#484848]">
                <span>Amount Received ({CURRENCY}):</span>
                <input
                  type="number"
                  min="0"
                  placeholder={String(grandTotal)}
                  value={receivedInput}
                  onChange={(e) => setReceivedInput(e.target.value)}
                  className="h-6 w-[108px] rounded-[10px] border border-[#DDB9DA] bg-[#F3E6F2] px-2 text-right text-[12px] text-[#8B8B8B] outline-none placeholder:text-[#AFAFAF] focus:border-[#F24DEB]"
                />
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#DDB9DA] pt-2">
                <span className="text-[#484848]">Change Due to Customer:</span>
                <span className="font-medium text-[#484848]">
                  {CURRENCY} {changeDue}
                </span>
              </div>
            </div>
          )}

          <Button
            type="button"
            variant="completeBill"
            onClick={handleCheckout}
            disabled={cart.length === 0}
          >
            <CircleCheck className="size-[18px]" />
            Complete &amp; Bill
          </Button>

          <button
            type="button"
            onClick={handleLogout}
            className="mt-1 flex w-full cursor-pointer items-center gap-2 px-4 py-2 text-sm text-red-500 transition-colors duration-150 hover:bg-red-50"
          >
            <LogOut size={16} />
            <span>Logout</span>
          </button>
        </div>
      </section>

      {/* Add new customer (plus button next to the phone number) */}
      <AddCustomerDialog open={addCustomerOpen} onOpenChange={setAddCustomerOpen} />
    </div>
  );
}