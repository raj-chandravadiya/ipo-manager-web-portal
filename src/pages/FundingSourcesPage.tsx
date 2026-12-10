import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Plus,
  Search,
  MoreVertical,
  Eye,
  Trash2,
  AlertTriangle,
  Copy,
  Check,
  CreditCard,
  Smartphone,
  Loader2,
  X,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { fundingSourceApi } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Badge } from '@/components/ui/Badge';
import { Toast } from '@/components/ui/Toast';
import type { FundingSource } from '@/types';

interface CopyableValueProps {
  value?: string | null;
  placeholder?: string;
  label?: string;
}

const CopyableValue: React.FC<CopyableValueProps> = ({
  value,
  placeholder = '—',
  label = 'Value',
}) => {
  const [copied, setCopied] = useState(false);

  if (!value) {
    return <span className="text-slate-400 italic">{placeholder}</span>;
  }

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error('Failed to copy to clipboard', err);
    }
  };

  return (
    <div className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-800 group">
      <span className="select-all font-medium">{value}</span>
      <button
        type="button"
        onClick={handleCopy}
        title={copied ? 'Copied!' : `Copy ${label}`}
        aria-label={copied ? 'Copied!' : `Copy ${label}`}
        className={`p-1 rounded transition-colors ${
          copied
            ? 'text-emerald-700 bg-emerald-50'
            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
        }`}
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-emerald-600 animate-in zoom-in-75 duration-100" />
        ) : (
          <Copy className="w-3.5 h-3.5" />
        )}
      </button>
    </div>
  );
};

export const FundingSourcesPage: React.FC = () => {
  const navigate = useNavigate();
  const { fundingSources: fallbackSources, refreshFundingSources } = useData();

  const [sources, setSources] = useState<FundingSource[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Search and Source Type Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceTypeFilter, setSourceTypeFilter] = useState<'ALL' | 'EXISTING_INVESTOR' | 'OTHER_INVESTOR'>('ALL');

  // Pagination
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Mobile toolbar toggle
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  // Three-dots dropdown menu state
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  // Delete Confirmation Modal State
  const [sourceToDelete, setSourceToDelete] = useState<FundingSource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Upper-right Pop-up Toast
  const [toast, setToast] = useState<{
    isOpen: boolean;
    variant: 'error' | 'success';
    title?: string;
    message: string;
  }>({
    isOpen: false,
    variant: 'error',
    message: '',
  });

  // Load funding sources directly from Backend API (zero frontend calculations)
  const loadSources = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fundingSourceApi.getFundingSources(
        sourceTypeFilter !== 'ALL' ? { sourceType: sourceTypeFilter } : undefined
      );
      if (res && res.success && Array.isArray(res.data)) {
        setSources(res.data);
      } else {
        setSources(fallbackSources);
      }
    } catch (err) {
      console.warn('Could not fetch funding sources from API, using fallback data:', err);
      setSources(fallbackSources);
    } finally {
      setIsLoading(false);
    }
  }, [sourceTypeFilter, fallbackSources]);

  useEffect(() => {
    loadSources();
  }, [sourceTypeFilter]);

  // Close 3-dots menu on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter records by search query
  const filteredSources = sources.filter((item) => {
    if (sourceTypeFilter !== 'ALL' && item.sourceType.code !== sourceTypeFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchInvestor = (item.investorName || '').toLowerCase().includes(q);
      const matchBank = (item.bank?.displayName || '').toLowerCase().includes(q) || (item.bank?.code || '').toLowerCase().includes(q);
      const matchRef = (item.referenceCode || '').toLowerCase().includes(q);
      const matchLabel = (item.displayLabel || '').toLowerCase().includes(q);
      const matchUpi = (item.upiId || '').toLowerCase().includes(q);
      const matchLastFour = (item.accountLastFour || '').includes(q);
      const matchMobile = (item.mobileNumber || '').includes(q);
      return matchInvestor || matchBank || matchRef || matchLabel || matchUpi || matchLastFour || matchMobile;
    }
    return true;
  });

  // Pagination calculation
  const total = filteredSources.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(page * limit, total);
  const paginatedSources = filteredSources.slice((page - 1) * limit, page * limit);

  // Handle Delete Confirmation
  const handleConfirmDelete = async () => {
    if (!sourceToDelete) return;
    setIsDeleting(true);
    try {
      const res = await fundingSourceApi.deleteFundingSource(sourceToDelete.id);
      if (res && res.success) {
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Funding source deleted',
          message: `${sourceToDelete.investorName}'s funding source has been successfully deleted.`,
        });
        await refreshFundingSources();
        await loadSources();
      } else {
        setToast({
          isOpen: true,
          variant: 'error',
          title: 'Cannot delete funding source',
          message: res?.message || 'Failed to delete funding source.',
        });
      }
    } catch (err: any) {
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Action failed',
        message: err.message || 'An unexpected error occurred while deleting the funding source.',
      });
    } finally {
      setIsDeleting(false);
      setSourceToDelete(null);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Upper-right Pop-up Toast */}
      <Toast
        isOpen={toast.isOpen}
        onClose={() => setToast((prev) => ({ ...prev, isOpen: false }))}
        variant={toast.variant}
        title={toast.title}
        message={toast.message}
        duration={4000}
      />

      {/* Top Header */}
      <PageHeader
        title="Funding Source"
        description="Manage investor payment accounts for UPI autopay and ASBA netbanking."
        className="flex-row items-start sm:items-center justify-between gap-3"
        actions={
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/funding-sources/new')}
            aria-label="Add funding source"
            className="gap-2 w-10 h-10 p-0 md:w-auto md:h-auto md:px-4 md:py-2 justify-center shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden md:inline">Add funding source</span>
          </Button>
        }
      />

      {/* Main Directory Card - Outer box removed on mobile so cards span full width */}
      <Card className="bg-transparent border-0 shadow-none md:bg-white md:border md:border-surface-border md:shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <CardHeader
          title="Funding directory"
          subtitle="These are payment references used for bidding. Bank credentials and OTPs are never stored."
          className="hidden md:flex"
        />
        <CardContent className="p-0 md:p-6 space-y-4">
          {/* Mobile Compact Toolbar */}
          <div className="md:hidden space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
                {[
                  { value: 'ALL', label: 'All' },
                  { value: 'EXISTING_INVESTOR', label: 'Existing' },
                  { value: 'OTHER_INVESTOR', label: 'Other' },
                ].map((opt) => {
                  const isSelected = sourceTypeFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setSourceTypeFilter(opt.value as any);
                        setPage(1);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#e8f5ee] text-[#0e4b3e] border-emerald-300 shadow-xs'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowMobileSearch((prev) => !prev)}
                aria-label="Toggle search"
                className={`p-2 rounded-lg border shrink-0 transition-colors ${
                  showMobileSearch || searchQuery
                    ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Search className="w-4 h-4" />
              </button>
            </div>

            {(showMobileSearch || searchQuery) && (
              <div className="relative">
                <Input
                  placeholder="Search investor, bank, UPI or ref"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  prefixIcon={<Search className="w-4 h-4 text-slate-400" />}
                />
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPage(1);
                    setShowMobileSearch(false);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Search bar (Desktop) */}
          <div className="hidden md:block w-full">
            <Input
              placeholder="Search by investor name, bank, payment identifier, or reference"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              prefixIcon={<Search className="w-4 h-4 text-slate-400" />}
            />
          </div>

          {/* Segmented Filter Bar (Desktop) */}
          <div className="hidden md:block pt-1">
            <SegmentedControl
              value={sourceTypeFilter}
              onChange={(v) => {
                setSourceTypeFilter(v as any);
                setPage(1);
              }}
              options={[
                { value: 'ALL', label: 'All sources' },
                { value: 'EXISTING_INVESTOR', label: 'Existing investor' },
                { value: 'OTHER_INVESTOR', label: 'Other investor' },
              ]}
            />
          </div>

          {/* Directory Listing */}
          <div ref={menuContainerRef} className="mt-2">
            {/* Mobile Card List (Single-Column Full Width) */}
            <div className="md:hidden space-y-3">
              {isLoading ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
                    <div className="w-5 h-5 border-2 border-[#0e4b3e] border-t-transparent rounded-full animate-spin" />
                    <span>Loading funding sources...</span>
                  </div>
                </div>
              ) : paginatedSources.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <CreditCard className="w-7 h-7 stroke-1.5" />
                    <p className="text-sm font-medium text-slate-600">No funding sources found</p>
                    <p className="text-xs text-slate-400">
                      {searchQuery || sourceTypeFilter !== 'ALL'
                        ? 'Try adjusting your search or filter criteria.'
                        : 'Add a funding source to track UPI mandates and bank blocks.'}
                    </p>
                    {(searchQuery || sourceTypeFilter !== 'ALL') && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSourceTypeFilter('ALL');
                          setPage(1);
                        }}
                        className="mt-1 text-xs font-semibold text-[#0e4b3e] hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                paginatedSources.map((source) => {
                  const isUpi = source.fundingMethod.code === 'UPI';
                  const paymentIdentifier = isUpi
                    ? source.upiId
                    : source.accountLastFour
                    ? `••••${source.accountLastFour}`
                    : null;
                  const isInvestor = source.sourceType.code === 'EXISTING_INVESTOR';
                  const linkedCount = source.linkedApplicationsCount ?? 0;
                  const isMenuOpen = activeMenuId === source.id;

                  return (
                    <div
                      key={source.id}
                      className="relative w-full h-[108px] rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs flex flex-col justify-between"
                    >
                      {/* Top row: Label + Type Badge + 3-dot Menu */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-2">
                          <Link
                            to={`/funding-sources/${source.id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-[#0e4b3e] truncate"
                          >
                            {source.displayLabel || source.investorName}
                          </Link>
                          <span
                            className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              isInvestor
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-sky-50 text-sky-800 border-sky-200'
                            }`}
                          >
                            {source.sourceType.displayName}
                          </span>
                        </div>

                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuId((prev) => (prev === source.id ? null : source.id));
                            }}
                            aria-label={`Actions for ${source.displayLabel || source.investorName}`}
                            className={`p-1 rounded-lg border transition-colors inline-flex items-center justify-center ${
                              isMenuOpen
                                ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {isMenuOpen && (
                            <div className="absolute right-0 mt-1.5 w-40 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1 z-40 text-left divide-y divide-slate-100">
                              <div className="py-0.5">
                                <Link
                                  to={`/funding-sources/${source.id}`}
                                  onClick={() => setActiveMenuId(null)}
                                  className="flex items-center px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                  <Eye className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                  <span>View Details</span>
                                </Link>
                              </div>
                              <div className="py-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setSourceToDelete(source);
                                  }}
                                  className="w-full flex items-center px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50/70"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-2 text-red-500" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Middle row: Bank & Method + Payment identifier (no extra titles) */}
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="truncate font-medium text-slate-700">
                          {source.bank.displayName} · {source.fundingMethod.displayName}
                        </span>
                        <div className="shrink-0">
                          {paymentIdentifier ? (
                            <CopyableValue
                              value={paymentIdentifier}
                              label={isUpi ? 'UPI ID' : 'Account'}
                            />
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </div>
                      </div>

                      {/* Bottom row */}
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="truncate">
                          {source.displayLabel &&
                          source.investorName &&
                          source.displayLabel !== source.investorName
                            ? source.investorName
                            : `${linkedCount} ${linkedCount === 1 ? 'application' : 'applications'}`}
                        </span>
                        {source.displayLabel &&
                          source.investorName &&
                          source.displayLabel !== source.investorName && (
                            <span className="shrink-0">
                              {linkedCount} {linkedCount === 1 ? 'app' : 'apps'}
                            </span>
                          )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Investor & Reference</th>
                  <th className="py-3 px-4">Investor type</th>
                  <th className="py-3 px-4">Bank & Method</th>
                  <th className="py-3 px-4">Payment identifier</th>
                  <th className="py-3 px-4">Applications</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <Loader2 className="w-6 h-6 animate-spin text-[#0e4b3e]" />
                        <span className="text-xs font-medium">Loading funding sources...</span>
                      </div>
                    </td>
                  </tr>
                ) : paginatedSources.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      <p className="text-sm font-medium text-slate-500">
                        No funding sources match your search and filter criteria.
                      </p>
                      {(searchQuery || sourceTypeFilter !== 'ALL') && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setSourceTypeFilter('ALL');
                            setPage(1);
                          }}
                          className="mt-3 px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-md transition-colors"
                        >
                          Reset filters
                        </button>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedSources.map((source) => {
                    const isUpi = source.fundingMethod.code === 'UPI';
                    const isMenuOpen = activeMenuId === source.id;
                    const paymentIdentifier = isUpi
                      ? source.upiId
                      : source.accountLastFour
                      ? `••••${source.accountLastFour}`
                      : null;

                    return (
                      <tr key={source.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* 1. Investor & Reference */}
                        <td className="py-3.5 px-4">
                          <Link
                            to={`/funding-sources/${source.id}`}
                            className="font-semibold text-slate-900 text-sm hover:text-[#0e4b3e] transition-colors"
                          >
                            {source.investorName}
                          </Link>
                          <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                            {source.displayLabel}
                          </div>
                        </td>

                        {/* 2. Investor type */}
                        <td className="py-3.5 px-4">
                          <Badge
                            variant={source.sourceType.code === 'EXISTING_INVESTOR' ? 'brand' : 'slate'}
                            size="sm"
                          >
                            {source.sourceType.displayName}
                          </Badge>
                        </td>

                        {/* 3. Bank & Method */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-1.5 font-medium text-slate-800">
                            {isUpi ? (
                              <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <CreditCard className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                            )}
                            <span>{source.bank.displayName}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {source.fundingMethod.displayName}
                          </div>
                        </td>

                        {/* 4. Payment identifier (Copiable) */}
                        <td className="py-3.5 px-4">
                          <CopyableValue
                            value={paymentIdentifier}
                            placeholder="N/A"
                            label={isUpi ? 'UPI ID' : 'Account Last Four'}
                          />
                        </td>

                        {/* 5. Applications (Backend calculated) */}
                        <td className="py-3.5 px-4">
                          <span className="text-slate-800 font-semibold">
                            {source.linkedApplicationsCount ?? 0}
                          </span>
                          <span className="text-slate-500 text-xs ml-1">linked</span>
                        </td>

                        {/* 6. Action Column (Three-dots button with View details & Delete Source) */}
                        <td className="py-3.5 px-4 text-right relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuId((prev) => (prev === source.id ? null : source.id));
                            }}
                            className={`p-1.5 rounded-lg border transition-colors inline-flex items-center justify-center ${
                              isMenuOpen
                                ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                                : 'border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                            }`}
                            aria-label={`Actions for ${source.investorName}`}
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {/* Dropdown Menu */}
                          {isMenuOpen && (
                            <div className="absolute right-4 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-40 text-left animate-in fade-in zoom-in-95 duration-100 divide-y divide-slate-100">
                              <div className="py-0.5">
                                <Link
                                  to={`/funding-sources/${source.id}`}
                                  onClick={() => setActiveMenuId(null)}
                                  className="flex items-center px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5 mr-2 text-slate-400" />
                                  <span>View details</span>
                                </Link>
                              </div>

                              <div className="py-0.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveMenuId(null);
                                    setSourceToDelete(source);
                                  }}
                                  className="w-full flex items-center px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-2 text-red-500" />
                                  <span>Delete Account</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
            </div>
          </div>

          {/* Pagination bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                Showing {startIdx}–{endIdx} of {total} records
              </span>

              <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
                <span className="text-slate-500">Show:</span>
                <select
                  value={limit}
                  onChange={(e) => {
                    setLimit(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-7 px-2 text-xs font-semibold bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-700 cursor-pointer shadow-2xs"
                >
                  <option value={10}>10 per page</option>
                  <option value={20}>20 per page</option>
                  <option value={50}>50 per page</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                Previous
              </Button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1];
                  const showEllipsis = prev && p - prev > 1;

                  return (
                    <React.Fragment key={p}>
                      {showEllipsis && <span className="px-1 text-slate-400">...</span>}
                      <button
                        type="button"
                        onClick={() => setPage(p)}
                        className={`h-7 min-w-[28px] px-2 rounded font-semibold text-xs transition-colors ${
                          page === p
                            ? 'bg-[#e8f5ee] text-[#0e4b3e] border border-emerald-300'
                            : 'border border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {p}
                      </button>
                    </React.Fragment>
                  );
                })}

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Modal (Aligned with Demat Accounts module) */}
      {sourceToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !isDeleting && setSourceToDelete(null)}
        >
          <div
            className="bg-white rounded-t-2xl sm:rounded-2xl border border-slate-200/90 shadow-2xl max-w-md w-full p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900">Delete Funding Source</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to delete the payment source for{' '}
                  <span className="font-semibold text-slate-900">
                    {sourceToDelete.investorName}
                  </span>
                  ? This action cannot be undone.
                </p>
                {sourceToDelete.isDeletionBlocked ? (
                  <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 leading-snug">
                    <span className="font-semibold">Notice:</span>{' '}
                    {sourceToDelete.deletionBlockedReason ||
                      `This funding source has ${sourceToDelete.linkedApplicationsCount || 0} linked active application(s). Linked funding sources cannot be deleted.`}
                  </div>
                ) : sourceToDelete.linkedApplicationsCount && sourceToDelete.linkedApplicationsCount > 0 ? (
                  <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 leading-snug">
                    <span className="font-semibold">Notice:</span> This funding source has{' '}
                    <span className="font-bold">{sourceToDelete.linkedApplicationsCount}</span> linked application(s) and cannot be deleted until those applications are removed or settled.
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSourceToDelete(null)}
                disabled={isDeleting}
                className="w-full sm:w-auto"
              >
                No, Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleConfirmDelete}
                isLoading={isDeleting}
                className="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white font-semibold"
              >
                Yes, Delete
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FundingSourcesPage;
