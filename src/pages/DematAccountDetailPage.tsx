import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, Copy, Check, Loader2 } from 'lucide-react';
import { dematAccountApi, type DematAccountDetailData } from '@/services/api';
import { useData } from '@/context/DataContext';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Alert } from '@/components/ui/Alert';
import { Toast } from '@/components/ui/Toast';

export const DematAccountDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { refreshDematAccounts } = useData();

  // Account details loaded directly from Backend API (zero frontend calculations)
  const [account, setAccount] = useState<DematAccountDetailData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);

  const [panCopied, setPanCopied] = useState(false);
  const [mobileCopied, setMobileCopied] = useState(false);

  // Upper-right Pop-up Toast
  const [toast, setToast] = useState<{
    isOpen: boolean;
    variant: 'error' | 'success';
    title: string;
    message: string;
  }>({
    isOpen: false,
    variant: 'error',
    title: '',
    message: '',
  });

  const loadAccount = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      const res = await dematAccountApi.getDematAccountById(Number(id));
      if (res && res.success && res.data) {
        setAccount(res.data);
      } else {
        setAccount(null);
      }
    } catch (err: any) {
      console.error('Failed to load demat account details:', err);
      setAccount(null);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  // Handle Account Deletion Confirmation
  const handleConfirmDelete = async () => {
    if (!account) return;
    setIsDeleting(true);
    try {
      const res = await dematAccountApi.deleteDematAccount(account.id);
      if (res && res.success) {
        setToast({
          isOpen: true,
          variant: 'success',
          title: 'Account deleted',
          message: `${account.holderName}'s account has been successfully deleted.`,
        });
        await refreshDematAccounts();
        setTimeout(() => {
          navigate('/demat-accounts');
        }, 1200);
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
        title: 'Action failed',
        message: err.message || 'An unexpected error occurred while deleting the account.',
      });
    } finally {
      setIsDeleting(false);
      setShowDeleteModal(false);
    }
  };

  // Loading skeleton state
  if (isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-pulse">
        <div className="h-4 bg-slate-200 rounded w-48"></div>
        <div className="flex justify-between items-center">
          <div className="space-y-2">
            <div className="h-8 bg-slate-200 rounded w-64"></div>
            <div className="h-4 bg-slate-200 rounded w-36"></div>
          </div>
          <div className="h-9 bg-slate-200 rounded w-44"></div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="h-64 bg-slate-100 rounded-xl border border-slate-200"></div>
            <div className="h-80 bg-slate-100 rounded-xl border border-slate-200"></div>
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div className="h-48 bg-slate-100 rounded-xl border border-slate-200"></div>
            <div className="h-48 bg-slate-100 rounded-xl border border-slate-200"></div>
          </div>
        </div>
      </div>
    );
  }

  // Not Found State
  if (!account) {
    return (
      <div className="p-12 text-center space-y-4 max-w-md mx-auto">
        <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto">
          <AlertTriangle className="w-6 h-6 text-slate-400" />
        </div>
        <h2 className="text-lg font-bold text-slate-800">Demat Account Not Found</h2>
        <p className="text-xs text-slate-500">
          The requested demat account profile does not exist or has been removed.
        </p>
        <Button variant="secondary" onClick={() => navigate('/demat-accounts')} className="mt-2">
          Back to Demat Accounts
        </Button>
      </div>
    );
  }

  // ALL METRICS, COUNTS, BLOCKS, AND ALLOTMENT DATA ARE PRE-CALCULATED BY BACKEND
  const linkedApps = account.linkedApplications || [];
  const displayedApps = linkedApps.slice(0, 5);
  const hasMoreThan5 = (account.linkedApplicationsCount ?? linkedApps.length) > 5;

  const formattedDate = account.createdAt
    ? new Date(account.createdAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : '12 Sep 2026';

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

      {/* Top Header & Navigation */}
      <div>
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <Link to="/demat-accounts" className="hover:text-slate-800 transition-colors font-medium">
            Demate Accounts
          </Link>
          <span>/</span>
          <span className="text-slate-900 font-medium truncate max-w-md">{account.holderName}</span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            {/* Top title with holder name and type tag */}
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">{account.holderName}</h1>
              <Badge
                variant={
                  account.holderType?.code === 'OWN'
                    ? 'brand'
                    : account.holderType?.code === 'FAMILY_FRIEND'
                    ? 'blue'
                    : 'slate'
                }
                size="md"
              >
                {account.holderType?.displayName || 'Holder'}
              </Badge>
            </div>
            {/* Added date */}
            <p className="text-xs text-slate-500 mt-1">
              Added {formattedDate}
            </p>
          </div>

          {/* Top Right Back Button */}
          <div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate('/demat-accounts')}
              className="flex items-center gap-1.5 shadow-2xs font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Demat Accounts</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 2-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Account Details & Linked Investment Records */}
        <div className="lg:col-span-8 space-y-6">
          {/* Account Details View Card */}
          <Card>
            <CardContent className="p-6 md:p-8 space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-bold text-slate-900">Account Details</h3>
                <span className="text-xs text-slate-400 font-medium">Identity Profile</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
                {/* Full Unmasked PAN with Copy */}
                <div className="space-y-1 p-3 bg-slate-50/70 rounded-xl border border-slate-100">
                  <span className="text-slate-500 font-semibold">PAN</span>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-sm font-bold font-mono text-slate-900">
                      {account.panNumber || 'Not stored'}
                    </span>
                    {account.panNumber && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(account.panNumber!);
                          setPanCopied(true);
                          setTimeout(() => setPanCopied(false), 1500);
                        }}
                        title={panCopied ? 'Copied!' : 'Copy PAN'}
                        aria-label="Copy PAN"
                        className={`p-1 rounded transition-colors ${
                          panCopied
                            ? 'text-emerald-700 bg-emerald-50'
                            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/60'
                        }`}
                      >
                        {panCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 pt-0.5">
                    {account.holderType?.code === 'THIRD_PARTY'
                      ? 'Third party holders never store a PAN.'
                      : 'Unique PAN registered for this holder.'}
                  </p>
                </div>

                {/* Mobile Number with Copy */}
                <div className="space-y-1 p-3 bg-slate-50/70 rounded-xl border border-slate-100">
                  <span className="text-slate-500 font-semibold">Mobile Number</span>
                  <div className="flex items-center gap-2 pt-0.5">
                    <span className="text-sm font-bold font-mono text-slate-900">
                      {account.mobileNumber || '—'}
                    </span>
                    {account.mobileNumber && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(account.mobileNumber!);
                          setMobileCopied(true);
                          setTimeout(() => setMobileCopied(false), 1500);
                        }}
                        title={mobileCopied ? 'Copied!' : 'Copy Mobile'}
                        aria-label="Copy Mobile"
                        className={`p-1 rounded transition-colors ${
                          mobileCopied
                            ? 'text-emerald-700 bg-emerald-50'
                            : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/60'
                        }`}
                      >
                        {mobileCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 pt-0.5">
                    Contact mobile associated with this holder.
                  </p>
                </div>

                {/* Ownership Type */}
                <div className="space-y-1 p-3 bg-slate-50/70 rounded-xl border border-slate-100">
                  <span className="text-slate-500 font-semibold">Ownership Type</span>
                  <div className="text-sm font-bold text-slate-900 pt-0.5">
                    {account.holderType?.displayName || '—'}
                  </div>
                  <p className="text-[11px] text-slate-400 pt-0.5">
                    {account.holderType?.code === 'OWN'
                      ? 'Primary personal account holder.'
                      : account.holderType?.code === 'FAMILY_FRIEND'
                      ? 'Family member or friend identity.'
                      : 'Third-party investor profile.'}
                  </p>
                </div>

                {/* Registration Date */}
                <div className="space-y-1 p-3 bg-slate-50/70 rounded-xl border border-slate-100">
                  <span className="text-slate-500 font-semibold">Registration Date</span>
                  <div className="text-sm font-bold text-slate-900 pt-0.5">
                    {formattedDate}
                  </div>
                  <p className="text-[11px] text-slate-400 pt-0.5">
                    Date this account was added to your workspace.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Linked Investment Records Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-900">Linked investment records</h3>
                <span className="text-xs text-slate-500 font-medium">
                  {account.linkedApplicationsCount ?? 0}{' '}
                  {account.linkedApplicationsCount === 1 ? 'record' : 'records'}
                </span>
              </div>

              {/* Table with IPO name, funding source, category, lots, Allotment, IPO status */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">IPO Name</th>
                      <th className="py-2.5 px-4">Funding Source</th>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4">Lots</th>
                      <th className="py-2.5 px-4">Allotment</th>
                      <th className="py-2.5 px-4 text-right">IPO Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {displayedApps.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-400">
                          No investment records linked to this account yet.
                        </td>
                      </tr>
                    ) : (
                      displayedApps.map((app) => (
                        <tr key={app.id} className="hover:bg-slate-50/60 transition-colors">
                          {/* 1. IPO Name */}
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            <Link
                              to={`/ipos/${app.ipoId}`}
                              className="hover:text-[#0e4b3e] transition-colors"
                            >
                              {app.ipoName}
                            </Link>
                          </td>

                          {/* 2. Funding Source */}
                          <td className="py-3 px-4 text-slate-600">
                            {app.fundingSource}
                          </td>

                          {/* 3. Category */}
                          <td className="py-3 px-4 text-slate-700">
                            {app.category}
                          </td>

                          {/* 4. Lots */}
                          <td className="py-3 px-4 text-slate-700 font-medium">
                            {app.lots} {app.lots === 1 ? 'lot' : 'lots'}
                          </td>

                          {/* 5. Allotment Status (Pre-calculated by BE) */}
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${
                                app.allotmentStatusCode === 'ALLOTTED'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/60'
                                  : app.allotmentStatusCode === 'PARTIALLY_ALLOTTED'
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200/60'
                                  : app.allotmentStatusCode === 'NOT_ALLOTTED' ||
                                    app.allotmentStatusCode === 'NOT_FOUND' ||
                                    app.allotmentStatusCode === 'NOT_AVAILABLE'
                                  ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200/60'
                              }`}
                            >
                              {app.allotmentStatus}
                            </span>
                          </td>

                          {/* 6. IPO Status */}
                          <td className="py-3 px-4 text-right">
                            <Badge
                              variant={
                                app.ipoStatusCode === 'LISTED'
                                  ? 'slate'
                                  : app.ipoStatusCode === 'OPEN'
                                  ? 'green'
                                  : app.ipoStatusCode === 'CLOSED'
                                  ? 'amber'
                                  : 'blue'
                              }
                              size="sm"
                            >
                              {app.ipoStatus}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* View all applications if more than 5 */}
              {hasMoreThan5 && (
                <div className="pt-2 border-t border-slate-100 flex justify-center">
                  <Link
                    to={`/applications?search=${encodeURIComponent(account.holderName)}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0e4b3e] hover:text-[#0b382e] hover:underline transition-colors py-1"
                  >
                    <span>View all applications ({account.linkedApplicationsCount ?? linkedApps.length})</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Record Summary & Deletion Protection */}
        <div className="lg:col-span-4 space-y-6">
          {/* Record Summary Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Record summary</h3>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Holder</span>
                  <span className="font-semibold text-slate-900">{account.holderName}</span>
                </div>
                {/* Full Unmasked PAN */}
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">PAN</span>
                  <span className="font-mono font-semibold text-slate-900">
                    {account.panNumber || 'Not stored'}
                  </span>
                </div>
                {/* Active applications count directly from Backend */}
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Active applications</span>
                  <span className="font-semibold text-slate-900">
                    {account.activeApplicationsCount ?? 0}
                  </span>
                </div>
                {/* Linked applications count directly from Backend */}
                <div className="flex items-center justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-600">Linked applications</span>
                  <span className="font-semibold text-slate-900">
                    {account.linkedApplicationsCount ?? 0}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Delete Account Card */}
          <Card>
            <CardContent className="p-6 space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">Delete account</h3>

              {account.isDeletionBlocked ? (
                <>
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 flex items-start gap-2.5 text-amber-950 text-xs">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <div className="font-semibold text-amber-900">Deletion blocked</div>
                      <div className="text-amber-800 leading-relaxed">
                        {account.deletionBlockedReason ||
                          `This holder has ${account.activeApplicationsCount ?? 0} linked active applications. Linked holders cannot be deleted.`}
                      </div>
                    </div>
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    disabled
                    className="w-full bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed opacity-75"
                  >
                    Delete account
                  </Button>

                  <p className="text-xs text-slate-500 leading-relaxed">
                    Deleting identity data would break the ownership trail. Accounts with active linked applications cannot be removed.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-600">
                    This account has no linked applications. You can safely delete it.
                  </p>
                  <Button
                    type="button"
                    variant="danger"
                    isLoading={isDeleting}
                    onClick={() => setShowDeleteModal(true)}
                    className="w-full bg-red-600 hover:bg-red-700 text-white font-semibold"
                  >
                    Delete account
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete Confirmation Modal (Yes / No) */}
      {showDeleteModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => !isDeleting && setShowDeleteModal(false)}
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
                <h3 className="text-base font-bold text-slate-900">Delete Demat Account</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Are you sure you want to delete{' '}
                  <span className="font-semibold text-slate-900">{account.holderName}</span>?
                  This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setShowDeleteModal(false)}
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

export default DematAccountDetailPage;
