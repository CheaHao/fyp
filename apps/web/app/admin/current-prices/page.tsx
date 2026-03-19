'use client';

import { useState, useMemo } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { formatDistanceToNow } from 'date-fns';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useCurrentPrices } from '@/hooks/use-pricing';
import { useCategories } from '@/hooks/use-categories';
import { useSupermarkets } from '@/hooks/use-retailers';
import { useProducts } from '@/hooks/use-products';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { formatPrice } from '@/lib/utils';
import type { CurrentPrice } from '@/types';

export default function CurrentPricesPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [filterCategory, setFilterCategory] = useState('');
  const [filterSupermarket, setFilterSupermarket] = useState('');
  const [filterProduct, setFilterProduct] = useState('');

  const { data, isLoading } = useCurrentPrices({
    page,
    limit: pageSize,
    categoryId: filterCategory || undefined,
    supermarketId: filterSupermarket || undefined,
    productId: filterProduct || undefined,
  });

  const { data: categoriesData } = useCategories({ limit: 200 });
  const { data: supermarketsData } = useSupermarkets({ limit: 200 });
  const { data: productsData } = useProducts({
    limit: 200,
    categoryId: filterCategory || undefined,
  });

  const categories = categoriesData?.data ?? [];
  const supermarkets = supermarketsData?.data ?? [];
  const products = productsData?.data ?? [];

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.categoryId, c.categoryName])),
    [categories],
  );
  const supermarketMap = useMemo(
    () => new Map(supermarkets.map((s) => [s.supermarketId, s.name])),
    [supermarkets],
  );
  const productMap = useMemo(() => new Map(products.map((p) => [p.productId, p.name])), [products]);

  const columns: ColumnDef<CurrentPrice>[] = [
    {
      accessorKey: 'productName',
      header: 'Product',
      cell: ({ row }) => <span className="font-medium">{row.original.productName ?? '—'}</span>,
    },
    {
      accessorKey: 'supermarketName',
      header: 'Supermarket',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{row.original.supermarketName ?? '—'}</span>
      ),
    },
    {
      accessorKey: 'price',
      header: 'Price',
      cell: ({ row }) => (
        <span className="font-medium">{formatPrice(parseFloat(row.original.price))}</span>
      ),
    },
    {
      accessorKey: 'observedAt',
      header: 'Observed',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">
          {formatDistanceToNow(new Date(row.original.observedAt), { addSuffix: true })}
        </span>
      ),
    },
  ];

  const totalPages = data ? Math.ceil(data.total / pageSize) : 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Current Prices"
        description={`${data?.total ?? 0} current price records`}
      />

      <div className="flex flex-wrap items-center gap-3">
        <Select
          value={filterCategory}
          onValueChange={(v) => {
            setFilterCategory(v === 'all' ? '' : (v ?? ''));
            setFilterProduct('');
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Categories">
              {filterCategory
                ? (categoryMap.get(filterCategory) ?? 'All Categories')
                : 'All Categories'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.categoryId} value={c.categoryId}>
                {c.categoryName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filterSupermarket}
          onValueChange={(v) => {
            setFilterSupermarket(v === 'all' ? '' : (v ?? ''));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Supermarkets">
              {filterSupermarket
                ? (supermarketMap.get(filterSupermarket) ?? 'All Supermarkets')
                : 'All Supermarkets'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Supermarkets</SelectItem>
            {supermarkets.map((s) => (
              <SelectItem key={s.supermarketId} value={s.supermarketId}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select
          value={filterProduct}
          onValueChange={(v) => {
            setFilterProduct(v === 'all' ? '' : (v ?? ''));
            setPage(1);
          }}
        >
          <SelectTrigger className="w-56">
            <SelectValue placeholder="All Products">
              {filterProduct ? (productMap.get(filterProduct) ?? 'All Products') : 'All Products'}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Products</SelectItem>
            {products.map((p) => (
              <SelectItem key={p.productId} value={p.productId}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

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
        emptyMessage="No current prices found."
      />
    </div>
  );
}
