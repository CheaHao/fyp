'use client';

import { useState, useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { usePriceHistories } from '@/hooks/use-pricing';
import { useSupermarkets } from '@/hooks/use-retailers';
import { useCategories } from '@/hooks/use-categories';
import { useProducts } from '@/hooks/use-products';
import { useProductListings } from '@/hooks/use-retailers';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { formatPrice } from '@/lib/utils';
import type { PriceHistory } from '@/types';

export default function PriceHistoryPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Cascading dropdown state
  const [supermarketId, setSupermarketId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [productId, setProductId] = useState('');

  // Fetch dropdown data
  const { data: supermarketsRes } = useSupermarkets({ limit: 200 });
  const { data: categoriesRes } = useCategories({ limit: 200 });
  const { data: productsRes } = useProducts({
    limit: 200,
    categoryId: categoryId || undefined,
  });
  const { data: listingsRes } = useProductListings({
    limit: 1,
    productId: productId || undefined,
    supermarketId: supermarketId || undefined,
  });

  const supermarkets = supermarketsRes?.data ?? [];
  const categories = categoriesRes?.data ?? [];
  const products = productsRes?.data ?? [];

  const supermarketMap = useMemo(
    () => new Map(supermarkets.map((s) => [s.supermarketId, s.name])),
    [supermarkets],
  );
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.categoryId, c.categoryName])),
    [categories],
  );
  const productMap = useMemo(() => new Map(products.map((p) => [p.productId, p.name])), [products]);

  // Resolve the product listing ID from selected product + supermarket
  const resolvedListingId = useMemo(() => {
    if (!productId || !supermarketId) return undefined;
    const listing = listingsRes?.data?.[0];
    return listing?.productListingId;
  }, [productId, supermarketId, listingsRes]);

  const { data, isLoading } = usePriceHistories({
    page,
    limit: pageSize,
    productListingId: resolvedListingId,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const columns: ColumnDef<PriceHistory>[] = [
    {
      accessorKey: 'price',
      header: 'Price',
      cell: ({ row }) => (
        <span className="font-medium">{formatPrice(parseFloat(row.original.price))}</span>
      ),
    },
    {
      id: 'unitPrice',
      header: 'Unit Price',
      cell: ({ row }) => {
        const { unitPrice, unitPriceUnit } = row.original;
        if (!unitPrice) return '—';
        return `${formatPrice(parseFloat(unitPrice))}/${unitPriceUnit ?? 'unit'}`;
      },
    },
    {
      accessorKey: 'source',
      header: 'Source',
      cell: ({ row }) => <StatusBadge status={row.original.source} />,
    },
    {
      accessorKey: 'observedAt',
      header: 'Observed',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">
          {format(new Date(row.original.observedAt), 'MMM dd, yyyy HH:mm')}
        </span>
      ),
    },
  ];

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Price History"
        description="Historical price records per product listing"
      />

      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Supermarket</Label>
          <Select
            value={supermarketId}
            onValueChange={(v) => {
              setSupermarketId(v ?? '');
              setProductId('');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-52">
              <SelectValue placeholder="Select supermarket">
                {supermarketId
                  ? (supermarketMap.get(supermarketId) ?? 'Select supermarket')
                  : 'Select supermarket'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {supermarkets.map((s) => (
                <SelectItem key={s.supermarketId} value={s.supermarketId}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Category</Label>
          <Select
            value={categoryId}
            onValueChange={(v) => {
              setCategoryId(v ?? '');
              setProductId('');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-52">
              <SelectValue placeholder="All categories">
                {categoryId ? (categoryMap.get(categoryId) ?? 'All categories') : 'All categories'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.categoryId} value={c.categoryId}>
                  {c.categoryName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Product</Label>
          <Select
            value={productId}
            onValueChange={(v) => {
              setProductId(v ?? '');
              setPage(1);
            }}
          >
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select product">
                {productId ? (productMap.get(productId) ?? 'Select product') : 'Select product'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {products.map((p) => (
                <SelectItem key={p.productId} value={p.productId}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs">Start Date</Label>
          <Input
            type="date"
            className="w-40"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">End Date</Label>
          <Input
            type="date"
            className="w-40"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {!resolvedListingId && (
        <p className="text-muted-foreground text-sm">
          Select a supermarket and product to view price history.
        </p>
      )}

      {resolvedListingId && (
        <DataTable
          columns={columns}
          data={data?.data ?? []}
          pageCount={totalPages}
          pageIndex={page - 1}
          pageSize={pageSize}
          onPageChange={(p) => setPage(p + 1)}
          onPageSizeChange={(s) => {
            setPageSize(s);
            setPage(1);
          }}
          isLoading={isLoading}
          emptyMessage="No price history found."
        />
      )}
    </div>
  );
}
