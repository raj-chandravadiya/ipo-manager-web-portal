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
        actions={
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/funding-sources/new')}
            className="gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add funding source</span>
          </Button>
        }
      />

      {/* Main Directory Card */}
      <Card>
        <CardHeader
          title="Funding directory"
          subtitle="These are payment references used for bidding. Bank credentials and OTPs are never stored."
        />
        <CardContent className="space-y-4">
          {/* Search bar (Single wide input, payment type filter removed) */}
          <div className="w-full">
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

          {/* Segmented Filter Bar */}
          <div className="pt-1">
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

          {/* Directory Table */}
          <div
            ref={menuContainerRef}
            className="overflow-x-auto rounded-lg border border-slate-200 mt-2"
          >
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !isDeleting && setSourceToDelete(null)}
        >
          <div
            className="bg-white rounded-2xl border border-slate-200/90 shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95 duration-150"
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

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSourceToDelete(null)}
                disabled={isDeleting}
              >
                No, Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleConfirmDelete}
                isLoading={isDeleting}
                className="bg-red-600 hover:bg-red-700 text-white font-semibold"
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
