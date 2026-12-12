import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Plus,
  Search,
  MoreVertical,
  Eye,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  X,
  Loader2,
} from 'lucide-react';
import { useData } from '@/context/DataContext';
import { usePrivacy } from '@/context/PrivacyContext';
import { dematAccountApi } from '@/services/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Alert } from '@/components/ui/Alert';
import { Toast } from '@/components/ui/Toast';
import type { DematAccount } from '@/types';

interface CopyableValueProps {
  value?: string | null;
  displayValue?: string;
  placeholder?: string;
  label?: string;
}

const CopyableValue: React.FC<CopyableValueProps> = ({
  value,
  displayValue,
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
      <span className="select-all">{displayValue ?? value}</span>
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

export const DematAccountsPage: React.FC = () => {
  const navigate = useNavigate();
  const { dematAccounts: fallbackAccounts, refreshDematAccounts } = useData();
  const { formatPan, formatMobile } = usePrivacy();

  // Live Demat Accounts State
  const [accounts, setAccounts] = useState<DematAccount[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Search and Ownership Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [ownershipFilter, setOwnershipFilter] = useState<'ALL' | 'OWN' | 'FAMILY_FRIEND' | 'THIRD_PARTY'>('ALL');

  // Pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // Action Menu State (Three-dots dropdown)
  const [activeMenuId, setActiveMenuId] = useState<number | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  // Delete Confirmation Modal State
  const [accountToDelete, setAccountToDelete] = useState<DematAccount | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast Notifications
  const [toast, setToast] = useState<{
    isOpen: boolean;
    variant: 'error' | 'success';
    title?: string;
    message: string;
    duration?: number;
  }>({
    isOpen: false,
    variant: 'error',
    message: '',
  });

  // Fetch accounts from Backend API
  const loadAccounts = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await dematAccountApi.getDematAccounts(
        ownershipFilter !== 'ALL' ? { holderType: ownershipFilter } : undefined
      );
      if (res && res.success && Array.isArray(res.data)) {
        setAccounts(res.data);
      } else {
        setAccounts(fallbackAccounts);
      }
    } catch (err) {
      console.warn('Could not fetch demat accounts from API, using fallback data:', err);
      setAccounts(fallbackAccounts);
    } finally {
      setIsLoading(false);
    }
  }, [ownershipFilter, fallbackAccounts]);

  useEffect(() => {
    loadAccounts();
  }, [ownershipFilter]);

  // Close action dropdown on outside click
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

  // Filter accounts by search query
  const filteredAccounts = accounts.filter((acc) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchName = acc.holderName.toLowerCase().includes(q);
      const matchPan = (acc.panNumber || '').toLowerCase().includes(q);
      const matchMobile = (acc.mobileNumber || '').includes(q);
      return matchName || matchPan || matchMobile;
    }
    return true;
  });

  // Reset page on filter changes
  useEffect(() => {
    setPage(1);
  }, [searchQuery, ownershipFilter]);

  // Pagination calculations
  const total = filteredAccounts.length;
  const totalPages = Math.ceil(total / limit) || 1;
  const paginatedAccounts = filteredAccounts.slice((page - 1) * limit, page * limit);
  const startIdx = total === 0 ? 0 : (page - 1) * limit + 1;
  const endIdx = Math.min(page * limit, total);

  // Handle Account Deletion Confirmation
  const handleConfirmDelete = async () => {
    if (!accountToDelete) return;
    setIsDeleting(true);
    try {
      const res = await dematAccountApi.deleteDematAccount(accountToDelete.id);
      if (res && res.success) {
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Account deleted',
          message: `${accountToDelete.holderName}'s account has been successfully deleted.`,
        });
        await loadAccounts();
        await refreshDematAccounts();
      } else {
        setToast({
          isOpen: true,
          variant: 'error',
          title: 'Cannot delete account',
          message: res?.message || 'Failed to delete Demat account.',
        });
      }
    } catch (err: any) {
      setToast({
        isOpen: true,
        variant: 'error',
        title: 'Cannot delete account',
        message: err.message || 'An unexpected error occurred while deleting the account.',
      });
    } finally {
      setIsDeleting(false);
      setAccountToDelete(null);
    }
  };

  const [showMobileSearch, setShowMobileSearch] = useState(false);

  const handleResetFilters = () => {
    setSearchQuery('');
    setOwnershipFilter('ALL');
    setPage(1);
    setShowMobileSearch(false);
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
        duration={toast.duration || 4000}
      />

      {/* Top Page Header */}
      <PageHeader
        title="Demate Accounts"
        description="Manage holder identities and their linked investment records."
        className="flex-row items-start sm:items-center justify-between gap-3"
        actions={
          <Button
            variant="primary"
            size="md"
            onClick={() => navigate('/demat-accounts/new')}
            aria-label="Add Demat account"
            className="gap-2 w-10 h-10 p-0 md:w-auto md:h-auto md:px-4 md:py-2 justify-center shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden md:inline">Add Demat account</span>
          </Button>
        }
      />

      {/* Main Table Card - Outer box removed on mobile so cards span full width */}
      <Card className="bg-transparent border-0 shadow-none md:bg-white md:border md:border-surface-border md:shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
        <CardContent className="p-0 md:p-6 space-y-4 md:space-y-5">
          <div ref={menuContainerRef} className="space-y-4 md:space-y-5">
            {/* Mobile Compact Toolbar */}
            <div className="md:hidden space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {[
                    { value: 'ALL', label: 'All' },
                    { value: 'OWN', label: 'Self' },
                    { value: 'FAMILY_FRIEND', label: 'Family' },
                    { value: 'THIRD_PARTY', label: 'Third party' },
                  ].map((seg) => {
                    const isSelected = ownershipFilter === seg.value;
                    return (
                      <button
                        key={seg.value}
                        type="button"
                        onClick={() => setOwnershipFilter(seg.value as any)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border whitespace-nowrap shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#e8f5ee] text-[#0e4b3e] border-emerald-300 shadow-xs'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {seg.label}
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
                    placeholder="Search by name, PAN or mobile"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    prefixIcon={<Search className="w-4 h-4 text-slate-400" />}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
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

            {/* Search and Filters Bar (Desktop) */}
            <div className="hidden md:flex md:flex-row md:items-end justify-between gap-4">
              {/* Search Input - 'masked' word removed from placeholder */}
              <div className="w-full md:max-w-md">
                <Input
                  label="Search"
                  placeholder="Search by name, PAN or mobile"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  prefixIcon={<Search className="w-4 h-4 text-slate-400" />}
                />
              </div>

              {/* Modern Ownership Segment Selector */}
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-slate-700">Ownership type</span>
                <div className="inline-flex items-center p-1 bg-slate-100/90 rounded-xl border border-slate-200/80 shadow-xs flex-wrap">
                  {[
                    { value: 'ALL', label: 'All holders' },
                    { value: 'OWN', label: 'Self' },
                    { value: 'FAMILY_FRIEND', label: 'Family / friend' },
                    { value: 'THIRD_PARTY', label: 'Third party' },
                  ].map((seg) => {
                    const isSelected = ownershipFilter === seg.value;
                    return (
                      <button
                        key={seg.value}
                        type="button"
                        onClick={() => setOwnershipFilter(seg.value as any)}
                        className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all duration-150 ${
                          isSelected
                            ? 'bg-white text-[#0e4b3e] shadow-xs border border-emerald-100 font-bold'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-white/40'
                        }`}
                      >
                        {seg.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Filter Reset if filters active (Desktop) */}
            {(searchQuery || ownershipFilter !== 'ALL') && (
              <div className="hidden md:flex items-center justify-end pt-1">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Reset filters</span>
                </button>
              </div>
            )}

            {/* Mobile Card List (Single-Column Full Width) */}
            <div className="md:hidden space-y-3">
              {isLoading ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
                    <div className="w-5 h-5 border-2 border-[#0e4b3e] border-t-transparent rounded-full animate-spin" />
                    <span>Loading demat accounts...</span>
                  </div>
                </div>
              ) : paginatedAccounts.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                  <div className="flex flex-col items-center gap-2 text-slate-400">
                    <Search className="w-7 h-7 stroke-1.5" />
                    <p className="text-sm font-medium text-slate-600">No demat accounts found</p>
                    <p className="text-xs text-slate-400">
                      {searchQuery || ownershipFilter !== 'ALL'
                        ? 'Try adjusting your search or filter criteria.'
                        : 'Add your first demat account to start tracking applications.'}
                    </p>
                    {(searchQuery || ownershipFilter !== 'ALL') && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-1 text-xs font-semibold text-[#0e4b3e] hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                paginatedAccounts.map((acc) => {
                  const holderCode = acc.holderType?.code;
                  const holderBadgeClass =
                    holderCode === 'OWN'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : holderCode === 'FAMILY_FRIEND'
                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200';
                  const linkedCount = acc.linkedApplicationsCount || 0;
                  const isMenuOpen = activeMenuId === acc.id;

                  return (
                    <div
                      key={acc.id}
                      className="relative w-full h-[108px] rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs flex flex-col justify-between"
                    >
                      {/* Top row: Holder Name + Badge + 3-dot Menu */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex items-center gap-2">
                          <Link
                            to={`/demat-accounts/${acc.id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-[#0e4b3e] truncate"
                          >
                            {acc.holderName}
                          </Link>
                          <span
                            className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${holderBadgeClass}`}
                          >
                            {acc.holderType?.displayName || 'Account'}
                          </span>
                        </div>

                        <div className="relative shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveMenuId((prev) => (prev === acc.id ? null : acc.id));
                            }}
                            aria-label={`Actions for ${acc.holderName}`}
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
                                  to={`/demat-accounts/${acc.id}`}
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
                                    setAccountToDelete(acc);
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

                      {/* Middle row: PAN & Mobile without extra titles */}
                      <div className="flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0 truncate">
                          <CopyableValue
                            value={acc.panNumber}
                            displayValue={formatPan(acc.panNumber, 'No PAN')}
                            placeholder="No PAN"
                            label="PAN"
                          />
                        </div>
                        <div className="shrink-0">
                          <CopyableValue
                            value={acc.mobileNumber}
                            displayValue={formatMobile(acc.mobileNumber, '—')}
                            placeholder="—"
                            label="Mobile number"
                          />
                        </div>
                      </div>

                      {/* Bottom row: linked count */}
                      <div className="text-[11px] text-slate-500 truncate">
                        {linkedCount} {linkedCount === 1 ? 'application' : 'applications'}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Demat Accounts Data Table (Desktop) */}
            <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200 min-h-[380px]">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Holder</th>
                    <th className="py-3 px-4">Ownership</th>
                    <th className="py-3 px-4">PAN</th>
                    <th className="py-3 px-4">Mobile Number</th>
                    <th className="py-3 px-4">Total Applications</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, idx) => (
                      <tr key={idx} className="animate-pulse">
                        <td className="py-4 px-4">
                          <div className="h-4 bg-slate-200 rounded w-28"></div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="h-4 bg-slate-200 rounded w-20"></div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="h-4 bg-slate-200 rounded w-24"></div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="h-4 bg-slate-200 rounded w-24"></div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="h-4 bg-slate-200 rounded w-16"></div>
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="h-7 w-7 bg-slate-200 rounded-lg ml-auto"></div>
                        </td>
                      </tr>
                    ))
                  ) : paginatedAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-14 text-center text-slate-400">
                        <p className="font-semibold text-slate-700 text-sm">No Demat accounts found</p>
                        <p className="text-xs text-slate-400 mt-1">
                          No holder profiles matched your search or ownership filter.
                        </p>
                        {(searchQuery || ownershipFilter !== 'ALL') && (
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="mt-3 px-3 py-1.5 text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200 rounded-md transition-colors"
                          >
                            Reset filters
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    paginatedAccounts.map((acc) => {
                      const isMenuOpen = activeMenuId === acc.id;

                      return (
                        <tr key={acc.id} className="hover:bg-slate-50/70 transition-colors">
                          {/* 1. Holder Name */}
                          <td className="py-3.5 px-4 font-semibold text-slate-900 text-sm">
                            <Link
                              to={`/demat-accounts/${acc.id}`}
                              className="hover:text-[#0e4b3e] transition-colors"
                            >
                              {acc.holderName}
                            </Link>
                          </td>

                          {/* 2. Ownership */}
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium ${
                                acc.holderType.code === 'OWN'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/60'
                                  : acc.holderType.code === 'FAMILY_FRIEND'
                                  ? 'bg-blue-50 text-blue-800 border border-blue-200/60'
                                  : 'bg-slate-100 text-slate-700 border border-slate-200'
                              }`}
                            >
                              {acc.holderType.displayName}
                            </span>
                          </td>

                          {/* 3. PAN (Copiable) */}
                          <td className="py-3.5 px-4">
                            <CopyableValue
                              value={acc.panNumber}
                              displayValue={formatPan(acc.panNumber, 'Not stored')}
                              placeholder="Not stored"
                              label="PAN"
                            />
                          </td>

                          {/* 4. Mobile Number (Copiable) */}
                          <td className="py-3.5 px-4">
                            <CopyableValue
                              value={acc.mobileNumber}
                              displayValue={formatMobile(acc.mobileNumber, '—')}
                              placeholder="—"
                              label="Mobile number"
                            />
                          </td>

                          {/* 5. Total Applications (Renamed from Applications) */}
                          <td className="py-3.5 px-4 text-slate-800">
                            <span className="font-semibold text-slate-900">
                              {acc.linkedApplicationsCount || 0}
                            </span>
                            <span className="text-slate-500 text-xs ml-1">linked</span>
                          </td>

                          {/* 7. Action Column (Three-dots button with View details & Delete Account) */}
                          <td className="py-3.5 px-4 text-right relative">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveMenuId((prev) => (prev === acc.id ? null : acc.id));
                              }}
                              className={`p-1.5 rounded-lg border transition-colors inline-flex items-center justify-center ${
                                isMenuOpen
                                  ? 'bg-[#e8f5ee] border-emerald-300 text-[#0e4b3e]'
                                  : 'border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                              aria-label={`Actions for ${acc.holderName}`}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>

                            {/* Dropdown Menu */}
                            {isMenuOpen && (
                              <div className="absolute right-4 mt-1.5 w-44 bg-white rounded-xl shadow-xl border border-slate-200/90 py-1.5 z-40 text-left animate-in fade-in zoom-in-95 duration-100 divide-y divide-slate-100">
                                <div className="py-0.5">
                                  <Link
                                    to={`/demat-accounts/${acc.id}`}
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
                                      setAccountToDelete(acc);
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

            {/* Table Footer / Pagination */}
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
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:text-slate-300 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>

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
                          className={`px-2.5 py-1 text-xs font-semibold rounded border transition-colors ${
                            page === p
                              ? 'bg-[#e8f5ee] text-[#0e4b3e] border-emerald-300 font-bold'
                              : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {p}
                        </button>
                      </React.Fragment>
                    );
                  })}

                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:text-slate-300 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Modal (Yes / No) */}
      {accountToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !isDeleting && setAccountToDelete(null)}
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
                <h3 className="text-base font-bold text-slate-900">Delete Demat Account</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-slate-900">
                    {accountToDelete.holderName}
                  </span>
                  ? This action cannot be undone.
                </p>
                {accountToDelete.isDeletionBlocked ? (
                  <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 leading-snug">
                    <span className="font-semibold">Notice:</span>{' '}
                    {accountToDelete.deletionBlockedReason ||
                      `This holder profile has ${accountToDelete.linkedApplicationsCount || 0} linked application(s) and cannot be deleted.`}
                  </div>
                ) : accountToDelete.linkedApplicationsCount && accountToDelete.linkedApplicationsCount > 0 ? (
                  <div className="mt-2.5 p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 leading-snug">
                    <span className="font-semibold">Notice:</span> This holder profile has{' '}
                    <span className="font-bold">{accountToDelete.linkedApplicationsCount}</span> linked application(s) and cannot be deleted until those applications are removed or settled.
                  </div>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setAccountToDelete(null)}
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

      {/* Bottom Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Alert variant="info" title="PAN uniqueness">
          Self and Family / friend holders must have a unique PAN in this workspace. Third-party holders never store a PAN.
        </Alert>

        <Alert variant="info" title="Linked records stay protected">
          Accounts with linked applications or funding sources cannot be deleted. You can still edit permitted identity fields.
        </Alert>
      </div>
    </div>
  );
};

export default DematAccountsPage;
