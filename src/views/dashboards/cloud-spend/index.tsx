import { useMemo, useRef, useState } from 'react';
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown, Search } from 'lucide-react';
import { environments, providers, statuses, type CloudResource } from 'src/api/cloud-spend/cloud-spend-data';
import { Badge } from 'src/components/ui/badge';
import { Button } from 'src/components/ui/button';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'src/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'src/components/ui/table';
import { DashboardCard } from 'src/components/shared/dashboard-card';
import StyleDivider from 'src/components/shared/StyleDivider';
import { CloudSpendProvider, useCloudSpend } from 'src/context/cloud-spend-context/CloudSpendContext';
import { cn } from 'src/lib/utils';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const signedUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', signDisplay: 'exceptZero' });
const utcDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });
const statusColors: Record<CloudResource['status'], string> = {
  'Over budget': 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200',
  'Near budget': 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200',
  'On track': 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200',
};
const numericColumns = new Set(['monthlySpend', 'budget', 'variance']);
const columns: ColumnDef<CloudResource>[] = [
  {
    accessorKey: 'name', header: 'Resource name', size: 266,
    cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
  },
  {
    accessorKey: 'monthlySpend', header: 'Monthly spend', size: 156,
    cell: ({ row }) => <span className="font-medium">{usd.format(row.original.monthlySpend)}</span>,
  },
  {
    accessorKey: 'budget', header: 'Budget', size: 144,
    cell: ({ row }) => usd.format(row.original.budget),
  },
  {
    accessorKey: 'variance', header: 'Variance', size: 144,
    cell: ({ row }) => (
      <span className={cn(row.original.variance > 0 && 'text-red-700 dark:text-red-300')}>
        {signedUsd.format(row.original.variance)}
      </span>
    ),
  },
  { accessorKey: 'owner', header: 'Owner', size: 190 },
  {
    accessorKey: 'status', header: 'Status', size: 140,
    cell: ({ row }) => (
      <Badge variant="outline" className={cn('rounded-full border-transparent text-xs', statusColors[row.original.status])}>
        {row.original.status}
      </Badge>
    ),
  },
  { accessorKey: 'provider', header: 'Provider', size: 138 },
  { accessorKey: 'service', header: 'Service', size: 176 },
  { accessorKey: 'account', header: 'Billing account', size: 220 },
  { accessorKey: 'region', header: 'Region', size: 176 },
  { accessorKey: 'environment', header: 'Environment', size: 146 },
  { accessorKey: 'costCenter', header: 'Cost center', size: 132 },
  { accessorKey: 'id', header: 'Resource ID', size: 130 },
  {
    accessorKey: 'lastUpdated', header: 'Last updated (UTC)', size: 216,
    cell: ({ row }) => <time dateTime={new Date(row.original.lastUpdated).toISOString()}>{utcDate.format(row.original.lastUpdated)}</time>,
  },
];

const filterFields = [
  { key: 'provider', label: 'Provider', options: providers },
  { key: 'environment', label: 'Environment', options: environments },
  { key: 'status', label: 'Status', options: statuses },
] as const;
const defaultFilters = { provider: 'all', environment: 'all', status: 'all' };
const scrollHelpId = 'cloud-spend-scroll-help';

function SpendTable() {
  const inventory = useCloudSpend();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState(defaultFilters);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'monthlySpend', desc: true }]);
  const tableViewport = useRef<HTMLDivElement>(null);
  const resetVerticalScroll = () => {
    if (tableViewport.current) tableViewport.current.scrollTop = 0;
  };
  const hasFilters = Boolean(search.trim()) || filterFields.some(({ key }) => filters[key] !== 'all');
  const clearFilters = () => {
    setSearch('');
    setFilters(defaultFilters);
    resetVerticalScroll();
  };
  const data = useMemo(() => {
    const terms = search.toLowerCase().trim().split(/\s+/).filter(Boolean);
    return inventory.filter((resource) => {
      if (filterFields.some(({ key }) => filters[key] !== 'all' && filters[key] !== resource[key])) return false;
      const normalized = [resource.name, resource.id, resource.provider, resource.service, resource.account,
        resource.region, resource.environment, resource.owner, resource.costCenter, resource.status].join(' ').toLowerCase();
      return terms.every((term) => normalized.includes(term));
    });
  }, [filters, inventory, search]);

  const table = useReactTable({
    data, columns, state: { sorting }, onSortingChange: setSorting,
    getRowId: (row) => row.id,
    enableMultiSort: false,
    enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const rows = table.getRowModel().rows;

  return (
    <DashboardCard className="min-w-0 gap-0 py-0">
      <div className="border-b px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 grow basis-full space-y-1.5 lg:basis-56">
            <Label htmlFor="cloud-spend-search">Search resources</Label>
            <div className="relative">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input id="cloud-spend-search" type="search" className="h-11! pl-9!" value={search}
                placeholder="Name, ID, owner, or service"
                onChange={(event) => { setSearch(event.target.value); resetVerticalScroll(); }} />
            </div>
          </div>
          {filterFields.map(({ key, label, options }) => (
            <div key={key} className="min-w-32 flex-1 space-y-1.5 lg:flex-none">
              <Label htmlFor={`cloud-spend-${key}`}>{label}</Label>
              <Select value={filters[key]} onValueChange={(value) => {
                setFilters((current) => ({ ...current, [key]: value ?? 'all' }));
                resetVerticalScroll();
              }}>
                <SelectTrigger id={`cloud-spend-${key}`} className="h-11! w-full lg:w-38">
                  <SelectValue>{filters[key] === 'all' ? 'All' : filters[key]}</SelectValue>
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  <SelectItem className="min-h-11" value="all">All</SelectItem>
                  {options.map((option) => <SelectItem className="min-h-11" key={option} value={option}>{option}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          ))}
          <Button type="button" variant="outline" className="min-h-11" onClick={clearFilters} disabled={!hasFilters}>Clear filters</Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 text-sm sm:px-6">
        <p role="status" className="font-medium tabular-nums">{rows.length} of {inventory.length} resources</p>
        <p id={scrollHelpId} className="text-muted-foreground">USD · Scroll to see more rows and columns</p>
      </div>

      <div ref={tableViewport} role="region" aria-label="Cloud spend results" aria-describedby={scrollHelpId}
        tabIndex={0} className="max-h-[62vh] min-h-40 overflow-auto border-t focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>[data-slot=table-container]]:overflow-visible">
        <Table aria-label="Cloud resource spending and budgets" className="table-fixed" style={{ minWidth: table.getTotalSize() }}>
          <colgroup>
            {table.getAllLeafColumns().map((column) => <col key={column.id} style={{ width: column.getSize() }} />)}
          </colgroup>
          <TableHeader className="sticky top-0 z-10 bg-muted shadow-[inset_0_-1px_0_var(--border)]">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id}>
                {group.headers.map(({ id, column, getContext }) => {
                  const order = column.getIsSorted();
                  const SortIcon = order === 'asc' ? ArrowUp : order === 'desc' ? ArrowDown : ChevronsUpDown;
                  return (
                    <TableHead key={id} scope="col" className="p-0"
                      aria-sort={order === 'asc' ? 'ascending' : order === 'desc' ? 'descending' : undefined}>
                      <Button type="button" variant="ghost"
                        className={cn('h-11 w-full justify-start rounded-none px-4 text-sm font-semibold focus-visible:ring-inset', numericColumns.has(id) && 'justify-end')}
                        onClick={() => { column.toggleSorting(); resetVerticalScroll(); }}>
                        {flexRender(column.columnDef.header, getContext())}
                        <SortIcon aria-hidden="true" className="size-3.5" />
                      </Button>
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {rows.length ? rows.map((row) => (
              <TableRow key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <TableCell key={cell.id} className={cn('h-10 px-4', numericColumns.has(cell.column.id) && 'text-right tabular-nums')}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </TableCell>
                ))}
              </TableRow>
            )) : (
              <TableRow><TableCell colSpan={columns.length} className="p-4">No resources match your search and filters.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </DashboardCard>
  );
}

export default function CloudSpendExplorer() {
  return (
    <CloudSpendProvider>
      <div className="min-w-0 space-y-px border bg-border">
        <div className="bg-background px-4 py-5 sm:px-6">
          <h1 className="text-xl font-semibold">Cloud Spend Explorer</h1>
          <p className="mt-1 text-sm text-muted-foreground">Compare monthly cloud spend against budget across providers, billing accounts, and teams. Uses fictional billing data.</p>
        </div>
        <StyleDivider />
        <SpendTable />
      </div>
    </CloudSpendProvider>
  );
}
