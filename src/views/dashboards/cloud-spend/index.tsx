import { Fragment, useMemo, useRef, useState } from 'react';
import { flexRender, getCoreRowModel, getSortedRowModel, useReactTable, type ColumnDef, type SortingState } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ChevronsUpDown, Search } from 'lucide-react';
import { environments, providers, statuses, type CloudResource } from 'src/api/cloud-spend/cloud-spend-data';
import { budgetStatus, getNorthstarReport, reportingPeriods, type ReportingPeriod } from 'src/api/cloud-spend/northstar-report';
import { Badge } from 'src/components/ui/badge';
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from 'src/components/ui/breadcrumb';
import { Button } from 'src/components/ui/button';
import { Card } from 'src/components/ui/card';
import { Input } from 'src/components/ui/input';
import { Label } from 'src/components/ui/label';
import { Progress } from 'src/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from 'src/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'src/components/ui/table';
import { DashboardCard } from 'src/components/shared/dashboard-card';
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

function SpendTable({ inventory }: { inventory: CloudResource[] }) {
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

const wholeUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const formatVariance = (value: number) => `${value < 0 ? '−' : value > 0 ? '+' : ''}${wholeUsd.format(Math.abs(value))}`;
const regular = "font-['Geist:Regular',Geist,sans-serif] font-normal";
const medium = "font-['Geist:Medium',Geist,sans-serif] font-medium";
const semibold = "font-['Geist:SemiBold',Geist,sans-serif] font-semibold";
const muted = 'text-[#656565] dark:text-muted-foreground';
const small = 'text-xs leading-4';
const figmaIcons = {
  breadcrumb: 'f6628142d9616fb6',
  calendar: '48f67a6e6a68bb16',
  down: '4da47c80c09d8a48',
  sort: '9263d96cbd4b64a3',
  next: 'b22e95103ac55875',
};

function DesignIcon({ name }: { name: keyof typeof figmaIcons }) {
  return <img src={`/assets/cloud-spend/${figmaIcons[name]}.svg`} alt="" className="block shrink-0 dark:brightness-150" />;
}

function summarize(resources: CloudResource[]) {
  const { spend, budget } = resources.reduce((totals, row) => ({
    spend: totals.spend + row.monthlySpend,
    budget: totals.budget + row.budget,
  }), { spend: 0, budget: 0 });
  return {
    spend, budget, variance: spend - budget, count: resources.length,
    utilisation: budget ? 100 * spend / budget : 0,
    status: budgetStatus(spend, budget),
  };
}

type Group = { name: string; resources: CloudResource[] };
type GroupSummary = ReturnType<typeof summarize> & { name: string };
const groupWidths = [325, 155, 154, 137, 131, 215, 145, 53];
const summaryBadgeColors: Record<CloudResource['status'], string> = {
  'Near budget': 'bg-[#fef3c6]! text-[#854d0e]! dark:bg-amber-950! dark:text-amber-200!',
  'On track': 'bg-[#d0fae5]! text-[#006044]! dark:bg-emerald-950! dark:text-emerald-200!',
  'Over budget': 'bg-red-100! text-red-800! dark:bg-red-950! dark:text-red-200!',
};

function GroupTable({ groups, level, period, onSelect }: {
  groups: Group[]; level: 'department' | 'environment'; period: string; onSelect: (name: string) => void;
}) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'spend', desc: true }]);
  const data = useMemo(() => groups.map(({ name, resources }) => ({ name, ...summarize(resources) })), [groups]);
  const groupColumns = useMemo<ColumnDef<GroupSummary>[]>(() => [
    { accessorKey: 'name', header: level === 'department' ? 'Department' : 'Environment' },
    { accessorKey: 'count', header: 'Resources' },
    { accessorKey: 'spend', header: 'Monthly spend', cell: ({ row }) => wholeUsd.format(row.original.spend) },
    { accessorKey: 'budget', header: 'Budget', cell: ({ row }) => wholeUsd.format(row.original.budget) },
    { accessorKey: 'variance', header: 'Variance', cell: ({ row }) => formatVariance(row.original.variance) },
    { accessorKey: 'utilisation', header: 'Budget utilisation', cell: ({ row }) => {
      const value = row.original.utilisation;
      return (
        <div className="flex items-center gap-2">
          <Progress value={Math.min(100, value)} aria-label="Budget utilisation" aria-valuetext={`${Math.round(value)}%`}
            className="w-[122px] shrink-0 [&_[data-slot=progress-track]]:h-[7px]! [&_[data-slot=progress-track]]:bg-[#ededed]! dark:[&_[data-slot=progress-track]]:bg-muted! [&_[data-slot=progress-indicator]]:rounded-full [&_[data-slot=progress-indicator]]:bg-[#525252]! dark:[&_[data-slot=progress-indicator]]:bg-muted-foreground!" />
          <span>{Math.round(value)}%</span>
        </div>
      );
    } },
    { accessorKey: 'status', header: 'Status', cell: ({ row }) => (
      <Badge variant="outline" className={cn(medium, 'h-5! rounded-[5px]! border-0! px-[7px]! py-0! text-xs leading-4', summaryBadgeColors[row.original.status])}>
        {row.original.status}
      </Badge>
    ) },
    { id: 'action', header: () => <span className="sr-only">Open details</span>, cell: ({ row }) => (
      <Button type="button" variant="ghost" aria-label={`Explore ${row.original.name}`}
        className="size-11! p-0!" onClick={(event) => { event.stopPropagation(); onSelect(row.original.name); }}>
        <DesignIcon name="next" />
      </Button>
    ) },
  ], [level, onSelect]);
  const table = useReactTable({
    data, columns: groupColumns, state: { sorting }, onSortingChange: setSorting, enableSortingRemoval: false,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(), getRowId: (row) => row.name,
  });
  const rightAligned = (id: string) => ['spend', 'budget', 'variance', 'action'].includes(id);
  return (
    <div className="overflow-hidden rounded-md border">
      <div role="region" aria-label={`Spend by ${level}`} tabIndex={0} className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&>[data-slot=table-container]]:overflow-visible">
        <Table aria-label={`Spend by ${level}`} className="min-w-[840px] table-fixed">
          <colgroup>{groupWidths.map((width, index) => <col key={index} style={{ width: `${width / 13.15}%` }} />)}</colgroup>
          <TableHeader className="bg-[#f5f5f5] dark:bg-muted">
            {table.getHeaderGroups().map((group) => (
              <TableRow key={group.id} className="hover:bg-transparent">
                {group.headers.map((header) => {
                  const { id } = header.column;
                  const content = flexRender(header.column.columnDef.header, header.getContext());
                  const order = header.column.getIsSorted();
                  return (
                    <TableHead key={header.id} scope="col" aria-sort={id === 'spend' ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
                      className={cn(medium, small, 'h-[37px]! px-3!', rightAligned(id) && 'text-right!', id === 'spend' && 'p-0!')}>
                      {id === 'spend' ? (
                        <Button type="button" variant="ghost" onClick={header.column.getToggleSortingHandler()}
                          className={cn(medium, small, 'h-[37px]! w-full justify-end gap-1 rounded-none px-3!')}>
                          {content}<DesignIcon name="sort" />
                        </Button>
                      ) : content}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((row) => (
              <TableRow key={row.id} className="h-[53px] cursor-pointer" onClick={() => onSelect(row.original.name)}>
                {row.getVisibleCells().map((cell) => {
                  const { id } = cell.column;
                  const prominent = id === 'name' || id === 'spend';
                  return (
                    <TableCell key={cell.id} className={cn(small, 'px-3! py-0!', prominent ? medium : cn(regular, muted),
                      rightAligned(id) && 'text-right tabular-nums', id === 'action' && 'px-0! pr-0.5!')}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className={cn(regular, small, muted, 'flex min-h-[43px] flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-3 py-2')}>
        <span>{data.length} {level}{data.length === 1 ? '' : 's'} in this view</span><span>USD · {period}</span>
      </div>
    </div>
  );
}

function NorthstarExplorer() {
  const inventory = useCloudSpend();
  const [period, setPeriod] = useState<ReportingPeriod>('2026-09');
  const [department, setDepartment] = useState<string>();
  const [environment, setEnvironment] = useState<string>();
  const scopeHeading = useRef<HTMLHeadingElement>(null);
  const periodInfo = reportingPeriods[period];
  const report = useMemo(() => getNorthstarReport(inventory, period), [inventory, period]);
  const activeDepartment = report.find((group) => group.name === department);
  const environmentGroups = activeDepartment ? environments.map((name) => ({
    name, resources: activeDepartment.resources.filter((row) => row.environment === name),
  })).filter((group) => group.resources.length > 0) : [];
  const activeEnvironment = environmentGroups.find((group) => group.name === environment);
  const summary = summarize(activeEnvironment?.resources ?? activeDepartment?.resources ?? report.flatMap((group) => group.resources));
  const level = activeDepartment ? 'environment' : 'department';
  const groups = activeDepartment ? environmentGroups : report;
  const scopeName = activeEnvironment?.name ?? activeDepartment?.name ?? 'Northstar Commerce';
  function navigateScope(nextDepartment?: string, nextEnvironment?: string) {
    setDepartment(nextDepartment);
    setEnvironment(nextEnvironment);
    requestAnimationFrame(() => scopeHeading.current?.focus());
  }
  const crumbs = [
    { name: 'Cloud spend', action: () => navigateScope() },
    { name: 'Northstar Commerce', action: () => navigateScope() },
    ...(department ? [{ name: department, action: () => navigateScope(department) }] : []),
    ...(environment ? [{ name: environment, action: () => navigateScope(department, environment) }] : []),
  ];
  const metrics = [
    { label: 'Monthly spend', value: wholeUsd.format(summary.spend), detail: periodInfo.label },
    { label: 'Monthly budget', value: wholeUsd.format(summary.budget), detail: 'Approved budget' },
    { label: 'Budget utilisation', value: `${Math.round(summary.utilisation)}%`, detail: `${formatVariance(summary.variance)} vs. budget`, secondary: true },
    { label: 'Resources', value: String(summary.count), detail: activeEnvironment ? `In ${activeEnvironment.name}` : `Across ${groups.length} ${level}${groups.length === 1 ? '' : 's'}` },
  ];
  return (
    <section aria-labelledby="cloud-explorer-title" className="min-h-[calc(100svh-147px)] min-w-0 rounded-md border bg-background">
      <div className="space-y-[3px] px-4 py-[19px] sm:px-6">
        <h1 id="cloud-explorer-title" className={cn(semibold, 'text-xl leading-7')}>Cloud Spend Explorer</h1>
        <p className={cn(regular, muted, 'text-sm leading-5')}>Explore {periodInfo.month} spending from organisation totals down to individual resources.</p>
      </div>
      <div className="space-y-4 px-4 py-[18px] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b pb-4">
          <Breadcrumb aria-label="Cloud spend hierarchy">
            <BreadcrumbList className="gap-2">
              {crumbs.map((crumb, index) => (
                <Fragment key={index}>
                  {index > 0 && <BreadcrumbSeparator><DesignIcon name="breadcrumb" /></BreadcrumbSeparator>}
                  <BreadcrumbItem>
                    {index === crumbs.length - 1 ? (
                      <BreadcrumbPage className={cn(semibold, small)}>{crumb.name}</BreadcrumbPage>
                    ) : (
                      <button type="button" onClick={crumb.action} className={cn(medium, small, muted, 'min-h-8 rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring')}>{crumb.name}</button>
                    )}
                  </BreadcrumbItem>
                </Fragment>
              ))}
            </BreadcrumbList>
          </Breadcrumb>
          <Select value={period} onValueChange={(value) => { if (value) setPeriod(value); }}>
            <SelectTrigger aria-label="Reporting period" className={cn(medium, small, 'h-[34px]! gap-[7px]! rounded-md! px-2.5! [&>svg]:hidden')}>
              <DesignIcon name="calendar" /><SelectValue>{periodInfo.short}</SelectValue><DesignIcon name="down" />
            </SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false}>
              {(Object.keys(reportingPeriods) as ReportingPeriod[]).map((key) => (
                <SelectItem key={key} value={key} className="min-h-11">{reportingPeriods[key].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <h2 ref={scopeHeading} tabIndex={-1} className={cn(semibold, 'w-fit rounded-sm text-[22px] leading-[30px] focus-visible:outline-2 focus-visible:outline-ring')}>{scopeName}</h2>
          <p className={cn(regular, muted, 'text-sm leading-5')}>
            {activeEnvironment ? `Environment overview · Review individual resources in ${department}.` : activeDepartment ? 'Department overview · Compare environments and open one to explore its resources.' : 'Organisation overview · Compare departments and open one to explore its environments.'}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <Card key={metric.label} className="gap-[3px]! rounded-md! border! border-solid! border-border! bg-background! px-4 py-3! shadow-none ring-0!">
              <p className={cn(medium, small, muted)}>{metric.label}</p>
              <p className={cn(semibold, 'text-[22px] leading-[30px] tabular-nums', metric.secondary && muted)}>{metric.value}</p>
              <p className={cn(regular, small, muted)}>{metric.detail}</p>
            </Card>
          ))}
        </div>
        {activeEnvironment ? (
          <>
            <h3 className={cn(semibold, 'text-sm leading-5')}>Spend by resource</h3>
            <div className="overflow-hidden rounded-md border">
              <SpendTable key={`${department}-${environment}`} inventory={activeEnvironment.resources} />
            </div>
          </>
        ) : (
          <>
            <div className="space-y-[3px]">
              <h3 className={cn(semibold, 'text-sm leading-5')}>Spend by {level}</h3>
              <p className={cn(regular, small, muted)}>{groups.length} {level}{groups.length === 1 ? '' : 's'} · Select a row to explore the next level.</p>
            </div>
            <GroupTable key={department ?? 'organisation'} groups={groups} level={level} period={periodInfo.label}
              onSelect={(name) => activeDepartment ? navigateScope(activeDepartment.name, name) : navigateScope(name)} />
          </>
        )}
      </div>
    </section>
  );
}

export default function CloudSpendExplorer() {
  return (
    <CloudSpendProvider>
      <NorthstarExplorer />
    </CloudSpendProvider>
  );
}
