'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { formatDistanceToNow } from 'date-fns';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { useCurrentPrices } from '@/hooks/use-pricing';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { formatPrice } from '@/lib/utils';
import type { CurrentPrice } from '@/types';

export default function CurrentPricesPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const { data, isLoading } = useCurrentPrices({ page, limit: pageSize });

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
      id: 'unitPrice',
      header: 'Unit Price',
      cell: ({ row }) => {
        const { unitPrice, unitPriceUnit } = row.original;
        if (!unitPrice) return '—';
        return `${formatPrice(parseFloat(unitPrice))}/${unitPriceUnit ?? 'unit'}`;
      },
    },
    {
      accessorKey: 'observedAt',
      header: 'Observed',
      cell: ({ row }) => (
        <span className="text-muted-foreground text-sm">
          {formatDistanceToNow(new Date(row.original.observedAt), {
            addSuffix: true,
          })}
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
