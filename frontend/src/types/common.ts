export interface SelectOption {
  label: string;
  value: string;
}

export interface PaginatedResult<T> {
  items: T[];
  totalItems: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
}

export interface SalesDataPoint {
  month: string;
  revenue: number;
  orders: number;
}
