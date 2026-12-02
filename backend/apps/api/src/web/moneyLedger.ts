export interface PaymentLedgerFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  className?: string;
  method?: string;
  state?: string;
  dateFrom?: string;
  dateTo?: string;
}

export interface PaymentLedgerQuery {
  page: number;
  pageSize: number;
  offset: number;
  where: string;
  values: unknown[];
}

export function buildPaymentLedgerQuery(filters: PaymentLedgerFilters): PaymentLedgerQuery {
  const page = Math.max(0, Math.floor(filters.page ?? 0));
  const pageSize = Math.min(100, Math.max(1, Math.floor(filters.pageSize ?? 25)));
  const values: unknown[] = [];
  const clauses: string[] = [];
  const bind = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  const search = filters.search?.trim();
  if (search) {
    const p = bind(`%${search}%`);
    clauses.push(`(p.receipt_no ILIKE ${p} OR l.first_name || ' ' || l.last_name ILIKE ${p} OR cl.name ILIKE ${p})`);
  }
  if (filters.className) clauses.push(`cl.name = ${bind(filters.className)}`);
  if (filters.method) clauses.push(`p.method::text = ${bind(filters.method)}`);
  if (filters.state) clauses.push(`p.state::text = ${bind(filters.state)}`);
  if (filters.dateFrom) {
    clauses.push(`p.paid_at >= ((${bind(filters.dateFrom)}::date)::timestamp AT TIME ZONE 'Africa/Nairobi')`);
  }
  if (filters.dateTo) {
    clauses.push(`p.paid_at < (((${bind(filters.dateTo)}::date + 1))::timestamp AT TIME ZONE 'Africa/Nairobi')`);
  }
  const offset = page * pageSize;
  return {
    page,
    pageSize,
    offset,
    where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
    values: [...values, pageSize, offset],
  };
}
