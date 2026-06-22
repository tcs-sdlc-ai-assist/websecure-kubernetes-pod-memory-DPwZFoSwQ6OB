import { useState, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';

/**
 * Default number of rows per page.
 * @type {number}
 */
const DEFAULT_PAGE_SIZE = 10;

/**
 * Available page size options.
 * @type {Array<number>}
 */
const PAGE_SIZE_OPTIONS = [5, 10, 20, 50];

/**
 * Compares two values for sorting purposes.
 * Handles strings, numbers, booleans, dates, and null/undefined.
 * @param {*} a - First value
 * @param {*} b - Second value
 * @param {'asc'|'desc'} direction - Sort direction
 * @returns {number} Comparison result
 */
function compareValues(a, b, direction) {
  const multiplier = direction === 'asc' ? 1 : -1;

  if (a === null || a === undefined) return 1 * multiplier;
  if (b === null || b === undefined) return -1 * multiplier;

  if (typeof a === 'number' && typeof b === 'number') {
    return (a - b) * multiplier;
  }

  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return (Number(a) - Number(b)) * multiplier;
  }

  // Try date comparison
  if (typeof a === 'string' && typeof b === 'string') {
    const dateA = new Date(a);
    const dateB = new Date(b);
    if (!isNaN(dateA.getTime()) && !isNaN(dateB.getTime()) && a.includes('-')) {
      return (dateA.getTime() - dateB.getTime()) * multiplier;
    }
  }

  // Default string comparison
  const strA = String(a).toLowerCase();
  const strB = String(b).toLowerCase();
  if (strA < strB) return -1 * multiplier;
  if (strA > strB) return 1 * multiplier;
  return 0;
}

/**
 * Checks if a row matches the search query against searchable columns.
 * @param {Object} row - The data row
 * @param {string} query - The search query (lowercased)
 * @param {Array<Object>} columns - Column definitions
 * @returns {boolean} Whether the row matches
 */
function rowMatchesSearch(row, query, columns) {
  if (!query) return true;

  return columns.some((col) => {
    if (col.searchable === false) return false;

    const value = typeof col.accessor === 'function'
      ? col.accessor(row)
      : row[col.accessor];

    if (value === null || value === undefined) return false;

    return String(value).toLowerCase().includes(query);
  });
}

/**
 * SortIcon component.
 * Renders a sort direction indicator for table column headers.
 *
 * @param {{ direction: 'asc'|'desc'|null, active: boolean }} props
 * @returns {React.ReactElement}
 */
function SortIcon({ direction, active }) {
  return (
    <span className="inline-flex flex-col ml-1" aria-hidden="true">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className={`h-3 w-3 -mb-0.5 ${active && direction === 'asc' ? 'text-brand-600' : 'text-gray-300'}`}
        viewBox="0 0 20 20"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z"
          clipRule="evenodd"
        />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className={`h-3 w-3 -mt-0.5 ${active && direction === 'desc' ? 'text-brand-600' : 'text-gray-300'}`}
        viewBox="0 0 20 20"
        fill="currentColor"
      >
        <path
          fillRule="evenodd"
          d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
          clipRule="evenodd"
        />
      </svg>
    </span>
  );
}

SortIcon.propTypes = {
  direction: PropTypes.oneOf(['asc', 'desc']),
  active: PropTypes.bool.isRequired,
};

/**
 * DataTable component.
 * Reusable sortable data table with column definitions, sorting, pagination,
 * and optional search/filter. Used for pod lists, event logs, and alert tables.
 *
 * Column definition shape:
 * {
 *   id: string,              // Unique column identifier
 *   header: string,          // Column header text
 *   accessor: string|func,   // Property key or function (row) => value
 *   sortable?: boolean,      // Whether column is sortable (default: true)
 *   searchable?: boolean,    // Whether column is included in search (default: true)
 *   render?: function,       // Custom render function (value, row) => ReactNode
 *   className?: string,      // Additional class names for the cell
 *   headerClassName?: string, // Additional class names for the header cell
 * }
 *
 * @param {{
 *   columns: Array<Object>,
 *   data: Array<Object>,
 *   keyField?: string,
 *   defaultSortColumn?: string,
 *   defaultSortDirection?: 'asc'|'desc',
 *   showSearch?: boolean,
 *   searchPlaceholder?: string,
 *   showPagination?: boolean,
 *   defaultPageSize?: number,
 *   emptyMessage?: string,
 *   className?: string,
 *   onRowClick?: function,
 *   filters?: Array<{ id: string, label: string, options: Array<{ value: string, label: string }> }>,
 * }} props
 * @returns {React.ReactElement}
 */
export function DataTable({
  columns,
  data,
  keyField = 'id',
  defaultSortColumn = null,
  defaultSortDirection = 'asc',
  showSearch = false,
  searchPlaceholder = 'Search…',
  showPagination = true,
  defaultPageSize = DEFAULT_PAGE_SIZE,
  emptyMessage = 'No data available',
  className = '',
  onRowClick = null,
  filters = [],
}) {
  const [sortColumn, setSortColumn] = useState(defaultSortColumn);
  const [sortDirection, setSortDirection] = useState(defaultSortDirection);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [activeFilters, setActiveFilters] = useState(() => {
    const initial = {};
    filters.forEach((f) => {
      initial[f.id] = '';
    });
    return initial;
  });

  /**
   * Resolves the value from a row using the column accessor.
   * @param {Object} row - The data row
   * @param {string|function} accessor - The accessor key or function
   * @returns {*} The resolved value
   */
  const resolveValue = useCallback((row, accessor) => {
    if (typeof accessor === 'function') {
      return accessor(row);
    }
    return row[accessor];
  }, []);

  /**
   * Handles column header click for sorting.
   * @param {string} columnId - The column ID to sort by
   */
  const handleSort = useCallback((columnId) => {
    setSortColumn((prevColumn) => {
      if (prevColumn === columnId) {
        setSortDirection((prevDir) => (prevDir === 'asc' ? 'desc' : 'asc'));
        return prevColumn;
      }
      setSortDirection('asc');
      return columnId;
    });
    setCurrentPage(1);
  }, []);

  /**
   * Handles search input change.
   * @param {React.ChangeEvent<HTMLInputElement>} e - The change event
   */
  const handleSearchChange = useCallback((e) => {
    setSearchQuery(e.target.value);
    setCurrentPage(1);
  }, []);

  /**
   * Handles filter select change.
   * @param {string} filterId - The filter ID
   * @param {string} value - The selected value
   */
  const handleFilterChange = useCallback((filterId, value) => {
    setActiveFilters((prev) => ({
      ...prev,
      [filterId]: value,
    }));
    setCurrentPage(1);
  }, []);

  /**
   * Handles page size change.
   * @param {React.ChangeEvent<HTMLSelectElement>} e - The change event
   */
  const handlePageSizeChange = useCallback((e) => {
    const newSize = Number(e.target.value);
    setPageSize(newSize);
    setCurrentPage(1);
  }, []);

  // Filtered data
  const filteredData = useMemo(() => {
    const lowerQuery = searchQuery.toLowerCase().trim();

    let result = data;

    // Apply search filter
    if (lowerQuery) {
      result = result.filter((row) => rowMatchesSearch(row, lowerQuery, columns));
    }

    // Apply dropdown filters
    filters.forEach((filterDef) => {
      const filterValue = activeFilters[filterDef.id];
      if (filterValue) {
        result = result.filter((row) => {
          const rowValue = typeof filterDef.accessor === 'function'
            ? filterDef.accessor(row)
            : row[filterDef.id];
          return String(rowValue) === filterValue;
        });
      }
    });

    return result;
  }, [data, searchQuery, columns, filters, activeFilters]);

  // Sorted data
  const sortedData = useMemo(() => {
    if (!sortColumn) return filteredData;

    const column = columns.find((col) => col.id === sortColumn);
    if (!column) return filteredData;

    return [...filteredData].sort((a, b) => {
      const valueA = resolveValue(a, column.accessor);
      const valueB = resolveValue(b, column.accessor);
      return compareValues(valueA, valueB, sortDirection);
    });
  }, [filteredData, sortColumn, sortDirection, columns, resolveValue]);

  // Pagination calculations
  const totalRows = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const safeCurrentPage = Math.min(currentPage, totalPages);

  const paginatedData = useMemo(() => {
    if (!showPagination) return sortedData;
    const startIndex = (safeCurrentPage - 1) * pageSize;
    return sortedData.slice(startIndex, startIndex + pageSize);
  }, [sortedData, safeCurrentPage, pageSize, showPagination]);

  const startRow = totalRows === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
  const endRow = Math.min(safeCurrentPage * pageSize, totalRows);

  /**
   * Generates an array of page numbers for pagination display.
   * @returns {Array<number|string>} Page numbers and ellipsis markers
   */
  const pageNumbers = useMemo(() => {
    const pages = [];
    const maxVisible = 5;

    if (totalPages <= maxVisible + 2) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);

      let start = Math.max(2, safeCurrentPage - 1);
      let end = Math.min(totalPages - 1, safeCurrentPage + 1);

      if (safeCurrentPage <= 3) {
        start = 2;
        end = Math.min(maxVisible, totalPages - 1);
      } else if (safeCurrentPage >= totalPages - 2) {
        start = Math.max(2, totalPages - maxVisible + 1);
        end = totalPages - 1;
      }

      if (start > 2) {
        pages.push('ellipsis-start');
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < totalPages - 1) {
        pages.push('ellipsis-end');
      }

      pages.push(totalPages);
    }

    return pages;
  }, [totalPages, safeCurrentPage]);

  /**
   * Generates a row key from the row data.
   * @param {Object} row - The data row
   * @param {number} index - The row index
   * @returns {string} A unique key for the row
   */
  const getRowKey = useCallback((row, index) => {
    if (row[keyField] !== undefined && row[keyField] !== null) {
      return String(row[keyField]);
    }
    return `row-${index}`;
  }, [keyField]);

  const hasFiltersOrSearch = showSearch || filters.length > 0;

  return (
    <div className={`bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden ${className}`.trim()}>
      {/* Search and Filters Bar */}
      {hasFiltersOrSearch && (
        <div className="flex flex-wrap items-center gap-3 px-4 py-3 border-b border-gray-200 bg-gray-50">
          {/* Search Input */}
          {showSearch && (
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z"
                  clipRule="evenodd"
                />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder={searchPlaceholder}
                aria-label="Search table"
                className="w-full rounded-md border border-gray-300 pl-9 pr-3 py-1.5 text-sm text-gray-900 placeholder-gray-400 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              />
            </div>
          )}

          {/* Dropdown Filters */}
          {filters.map((filterDef) => (
            <div key={filterDef.id} className="flex items-center gap-1.5">
              <label
                htmlFor={`filter-${filterDef.id}`}
                className="text-xs font-medium text-gray-500 whitespace-nowrap"
              >
                {filterDef.label}:
              </label>
              <select
                id={`filter-${filterDef.id}`}
                value={activeFilters[filterDef.id] || ''}
                onChange={(e) => handleFilterChange(filterDef.id, e.target.value)}
                className="rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value="">All</option>
                {filterDef.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {columns.map((col) => {
                const isSortable = col.sortable !== false;
                const isActive = sortColumn === col.id;

                return (
                  <th
                    key={col.id}
                    scope="col"
                    className={`px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap ${isSortable ? 'cursor-pointer select-none hover:text-gray-700' : ''} ${col.headerClassName || ''}`.trim()}
                    onClick={isSortable ? () => handleSort(col.id) : undefined}
                    aria-sort={
                      isActive
                        ? sortDirection === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : undefined
                    }
                  >
                    <div className="flex items-center">
                      <span>{col.header}</span>
                      {isSortable && (
                        <SortIcon
                          direction={isActive ? sortDirection : null}
                          active={isActive}
                        />
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {paginatedData.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-sm text-gray-500"
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              paginatedData.map((row, rowIndex) => (
                <tr
                  key={getRowKey(row, rowIndex)}
                  className={`bg-white hover:bg-gray-50 transition-colors ${onRowClick ? 'cursor-pointer' : ''}`.trim()}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((col) => {
                    const value = resolveValue(row, col.accessor);
                    const rendered = col.render
                      ? col.render(value, row)
                      : value !== null && value !== undefined
                        ? String(value)
                        : '—';

                    return (
                      <td
                        key={col.id}
                        className={`px-4 py-3 text-sm text-gray-700 whitespace-nowrap ${col.className || ''}`.trim()}
                      >
                        {rendered}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {showPagination && totalRows > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-gray-200 bg-gray-50">
          {/* Row Info & Page Size */}
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <span>
              Showing {startRow}–{endRow} of {totalRows}
            </span>
            <div className="flex items-center gap-1.5">
              <label htmlFor="page-size-select" className="text-xs text-gray-500">
                Rows:
              </label>
              <select
                id="page-size-select"
                value={pageSize}
                onChange={handlePageSizeChange}
                className="rounded-md border border-gray-300 px-1.5 py-1 text-xs text-gray-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Page Navigation */}
          <nav className="flex items-center gap-1" aria-label="Table pagination">
            {/* Previous Button */}
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safeCurrentPage <= 1}
              aria-label="Previous page"
              className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            {/* Page Numbers */}
            {pageNumbers.map((page, idx) => {
              if (typeof page === 'string') {
                return (
                  <span
                    key={page}
                    className="inline-flex items-center justify-center px-1.5 py-1 text-xs text-gray-400"
                  >
                    …
                  </span>
                );
              }

              const isCurrentPage = page === safeCurrentPage;

              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  aria-label={`Page ${page}`}
                  aria-current={isCurrentPage ? 'page' : undefined}
                  className={`inline-flex items-center justify-center rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 ${
                    isCurrentPage
                      ? 'bg-brand-600 text-white border border-brand-600 shadow-sm'
                      : 'border border-gray-300 bg-white text-gray-700 shadow-sm hover:bg-gray-50'
                  }`}
                >
                  {page}
                </button>
              );
            })}

            {/* Next Button */}
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safeCurrentPage >= totalPages}
              aria-label="Next page"
              className="inline-flex items-center justify-center rounded-md border border-gray-300 bg-white px-2 py-1 text-xs font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-1 transition-colors disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}

DataTable.propTypes = {
  /** Array of column definitions */
  columns: PropTypes.arrayOf(
    PropTypes.shape({
      /** Unique column identifier */
      id: PropTypes.string.isRequired,
      /** Column header text */
      header: PropTypes.string.isRequired,
      /** Property key or function (row) => value */
      accessor: PropTypes.oneOfType([PropTypes.string, PropTypes.func]).isRequired,
      /** Whether column is sortable (default: true) */
      sortable: PropTypes.bool,
      /** Whether column is included in search (default: true) */
      searchable: PropTypes.bool,
      /** Custom render function (value, row) => ReactNode */
      render: PropTypes.func,
      /** Additional class names for the cell */
      className: PropTypes.string,
      /** Additional class names for the header cell */
      headerClassName: PropTypes.string,
    })
  ).isRequired,
  /** Array of data objects to display */
  data: PropTypes.arrayOf(PropTypes.object).isRequired,
  /** Property name to use as the unique row key */
  keyField: PropTypes.string,
  /** Column ID to sort by initially */
  defaultSortColumn: PropTypes.string,
  /** Initial sort direction */
  defaultSortDirection: PropTypes.oneOf(['asc', 'desc']),
  /** Whether to show the search input */
  showSearch: PropTypes.bool,
  /** Placeholder text for the search input */
  searchPlaceholder: PropTypes.string,
  /** Whether to show pagination controls */
  showPagination: PropTypes.bool,
  /** Default number of rows per page */
  defaultPageSize: PropTypes.number,
  /** Message displayed when there are no rows */
  emptyMessage: PropTypes.string,
  /** Additional CSS class names for the container */
  className: PropTypes.string,
  /** Callback when a row is clicked: (row) => void */
  onRowClick: PropTypes.func,
  /** Array of filter definitions for dropdown filters */
  filters: PropTypes.arrayOf(
    PropTypes.shape({
      /** Unique filter identifier (should match a data property) */
      id: PropTypes.string.isRequired,
      /** Display label for the filter */
      label: PropTypes.string.isRequired,
      /** Available filter options */
      options: PropTypes.arrayOf(
        PropTypes.shape({
          value: PropTypes.string.isRequired,
          label: PropTypes.string.isRequired,
        })
      ).isRequired,
      /** Optional accessor function for the filter value */
      accessor: PropTypes.func,
    })
  ),
};

export default DataTable;