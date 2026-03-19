'use client';

import { useState } from 'react';
import { ColumnDef } from '@tanstack/react-table';
import { format } from 'date-fns';

import { PageHeader } from '@/components/admin/page-header';
import { DataTable } from '@/components/admin/data-table';
import { StatusBadge } from '@/components/admin/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usePriceHistories } from '@/hooks/use-pricing';
import { DEFAULT_PAGE_SIZE } from '@/lib/constants';
import { formatPrice } from '@/lib/utils';
import type { PriceHistory } from '@/types';

export default function PriceHistoryPage() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [listingId, setListingId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data, isLoading } = usePriceHistories({
    page,
    limit: pageSize,
    productListingId: listingId || undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
  });

  const columns: ColumnDef<PriceHistory>[] = [
    {
      accessorKey: 'productListingId',
      header: 'Listing ID',
      cell: ({ row }) => <code className="text-xs">{row.original.productListingId}</code>,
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
          <Label className="text-xs">Product Listing ID</Label>
          <Input
            className="w-72"
            placeholder="Enter listing ID to filter…"
            value={listingId}
            onChange={(e) => {
              setListingId(e.target.value);
              setPage(1);
            }}
          />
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

      {!listingId && (
        <p className="text-muted-foreground text-sm">
          Enter a Product Listing ID to view price history.
        </p>
      )}

      {listingId && (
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
