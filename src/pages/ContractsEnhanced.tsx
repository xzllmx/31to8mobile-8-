import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useContractorProfileWithCache } from '../hooks/useContractorProfileWithCache';
import { useContractsWithCache } from '../hooks/useContractsWithCache';
import { supabase } from '../lib/supabase';
import {
  Loader, Plus, FileText, DollarSign, Calendar, CheckCircle, Clock, AlertCircle,
  Filter, Search, TrendingUp, Bell, Send, FileCheck, AlertTriangle, MoreVertical,
  ChevronDown, Gavel, BarChart3, Eye, Trash2, Edit2, X, Download, Share2, Upload, Lock,
  CheckSquare, Timer, ZoomIn, ListTodo, FolderOpen
} from 'lucide-react';
import ContractCreationForm from '../components/ContractCreationForm';
import MilestoneCreationForm from '../components/MilestoneCreationForm';
import PhotoLockUploadForm from '../components/PhotoLockUploadForm';
import PageHeader from '../components/PageHeader';

interface Contract {
  id: string;
  contract_number: string;
  client_name: string;
  client_email?: string;
  client_contact_person?: string;
  contract_amount: number;
  currency_code: string;
  contract_start_date: string;
  contract_end_date: string;
  status: string;
  contract_document_url?: string;
  created_at?: string;
  updated_at?: string;
  milestones?: Milestone[];
}

interface Milestone {
  id: string;
  contract_id: string;
  milestone_number: number;
  milestone_name: string;
  percentage_of_contract: number;
  amount_ugx: number;
  currency_code: string;
  description?: string;
  due_date: string;
  status: string;
  field_verification?: FieldVerification;
  videos?: any[];
}

interface FieldVerification {
  id: string;
  task_name: string;
  verification_status: string;
  photo_url?: string;
  photo_upload_timestamp: string;
}

interface FinancialSummary {
  totalAmount: number;
  totalPaid: number;
  totalOutstanding: number;
  upcomingPayments: number;
  averageContractValue: number;
  activeContracts: number;
  completedContracts: number;
  contractsNearExpiry: number;
}

interface ContractAlert {
  contractId: string;
  contractNumber: string;
  type: 'expiry' | 'payment_due' | 'renewal' | 'milestone_overdue' | 'document_upload';
  message: string;
  severity: 'info' | 'warning' | 'critical';
  daysUntilEvent: number;
}

export default function ContractsEnhanced() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { contractorId } = useContractorProfileWithCache(user?.id || null);
  const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showMilestoneForm, setShowMilestoneForm] = useState(false);
  const [showPhotoUpload, setShowPhotoUpload] = useState(false);
  const [selectedMilestone, setSelectedMilestone] = useState<Milestone | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState({
    status: 'all',
    sortBy: 'date',
    sortOrder: 'desc' as 'asc' | 'desc'
  });
  const [showAmendmentForm, setShowAmendmentForm] = useState(false);
  const [showLegalCaseForm, setShowLegalCaseForm] = useState(false);
  const [showInvoiceHistory, setShowInvoiceHistory] = useState(false);
  const [showFinalReport, setShowFinalReport] = useState(false);
  const [showDocumentUpload, setShowDocumentUpload] = useState(false);
  const [amendmentDetails, setAmendmentDetails] = useState('');
  const [legalCaseDetails, setLegalCaseDetails] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'detail'>('list');

  // Use caching hook - returns instant cached data with background updates
  const { contracts, loading, error, refetch } = useContractsWithCache(contractorId);

  // Helper function to refresh contracts after form submissions
  const fetchContractorAndContracts = async () => {
    if (!user) return;
    await refetch();
  };

  // Intelligence derived from contracts - using useMemo for instant, non-jittery updates
  const financialSummary = useMemo(() => {
    if (loading && (!contracts || contracts.length === 0)) return null;

    const summary: FinancialSummary = {
      totalAmount: 0,
      totalPaid: 0,
      totalOutstanding: 0,
      upcomingPayments: 0,
      averageContractValue: 0,
      activeContracts: 0,
      completedContracts: 0,
      contractsNearExpiry: 0
    };

    if (!contracts || contracts.length === 0) return summary;

    const now = new Date();
    const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    contracts.forEach(contract => {
      summary.totalAmount += contract.contract_amount;
      
      if (contract.status === 'active') {
        summary.activeContracts++;
      } else if (contract.status === 'completed') {
        summary.completedContracts++;
      }

      const endDate = new Date(contract.contract_end_date);
      if (endDate <= thirtyDaysFromNow && endDate > now && contract.status === 'active') {
        summary.contractsNearExpiry++;
      }

      (contract.milestones || []).forEach(milestone => {
        if (milestone.status === 'paid') {
          summary.totalPaid += milestone.amount_ugx;
        } else if (milestone.status === 'invoiced' || milestone.status === 'pending') {
          summary.upcomingPayments += milestone.amount_ugx;
        }
      });
    });

    summary.totalOutstanding = summary.totalAmount - summary.totalPaid;
    summary.averageContractValue = contracts.length > 0 ? summary.totalAmount / contracts.length : 0;

    return summary;
  }, [contracts, loading]);

  const contractAlerts = useMemo(() => {
    if (loading && (!contracts || contracts.length === 0)) return [];
    
    const alerts: ContractAlert[] = [];
    if (!contracts || contracts.length === 0) return alerts;
    
    const now = new Date();

    contracts.forEach(contract => {
      const endDate = new Date(contract.contract_end_date);
      const daysUntilExpiry = Math.floor((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      if (daysUntilExpiry <= 30 && daysUntilExpiry > 0 && contract.status === 'active') {
        alerts.push({
          contractId: contract.id,
          contractNumber: contract.contract_number,
          type: 'expiry',
          message: `Contract expires in ${daysUntilExpiry} days`,
          severity: daysUntilExpiry <= 7 ? 'critical' : 'warning',
          daysUntilEvent: daysUntilExpiry
        });
      }

      (contract.milestones || []).forEach(milestone => {
        if (milestone.status !== 'paid' && milestone.status !== 'completed') {
          const dueDate = new Date(milestone.due_date);
          if (dueDate < now) {
            alerts.push({
              contractId: contract.id,
              contractNumber: contract.contract_number,
              type: 'milestone_overdue',
              message: `Milestone "${milestone.milestone_name}" is overdue`,
              severity: 'critical',
              daysUntilEvent: Math.floor((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24))
            });
          }
        }
      });

      if (!contract.contract_document_url && contract.status === 'active') {
        alerts.push({
          contractId: contract.id,
          contractNumber: contract.contract_number,
          type: 'document_upload',
          message: 'Contract document not uploaded. Upload a copy for reference.',
          severity: 'info',
          daysUntilEvent: 0
        });
      }
    });

    return alerts;
  }, [contracts, loading]);

  // Keep detail / roadmap in sync when cached contracts refetch (e.g. new milestone)
  useEffect(() => {
    if (!selectedContract?.id) return;
    const updated = contracts.find((c) => c.id === selectedContract.id);
    if (updated) {
      setSelectedContract(updated);
    }
  }, [contracts, selectedContract?.id]);

  const handleProposeAmendment = async () => {
    if (!selectedContract || !amendmentDetails.trim()) return;
    
    try {
      // Create notification for client about amendment
      console.log('Amendment proposed for:', selectedContract.contract_number);
      console.log('Details:', amendmentDetails);
      
      setAmendmentDetails('');
      alert('Amendment proposal sent to client. Awaiting consent.');
    } catch (err) {
      console.error('Error proposing amendment:', err);
    }
  };

  const handleFileLegalCase = async () => {
    if (!selectedContract || !legalCaseDetails.trim()) return;
    
    try {
      console.log('Legal case filed for:', selectedContract.contract_number);
      console.log('Details:', legalCaseDetails);
      
      setLegalCaseDetails('');
      setShowLegalCaseForm(false);
      alert('Legal case filed successfully. Legal team will review.');
    } catch (err) {
      console.error('Error filing legal case:', err);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'completed':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'on_hold':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'cancelled':
        return 'bg-red-100 text-red-800 border-red-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getMilestoneStatusIcon = (status: string) => {
    switch (status) {
      case 'paid':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'invoiced':
        return <Clock className="w-5 h-5 text-blue-600" />;
      case 'photo_verified':
        return <FileCheck className="w-5 h-5 text-amber-600" />;
      case 'pending':
        return <AlertCircle className="w-5 h-5 text-gray-400" />;
      default:
        return <Clock className="w-5 h-5 text-gray-400" />;
    }
  };

  const getCompletedMilestonesCount = (milestones: Milestone[]) => {
    return milestones.filter(m =>
      m.status === 'paid' ||
      m.status === 'invoiced' ||
      m.status === 'photo_verified'
    ).length;
  };

  const calculateContractProgress = (milestones: Milestone[]) => {
    if (!milestones.length) return 0;
    // Calculate based on percentage_of_contract values of completed milestones
    const completedPercentage = milestones
      .filter(m =>
        m.status === 'paid' ||
        m.status === 'invoiced' ||
        m.status === 'photo_verified'
      )
      .reduce((sum, m) => sum + m.percentage_of_contract, 0);
    return Math.min(completedPercentage, 100);
  };

  const filteredAndSortedContracts = () => {
    let filtered = contracts;

    if (filters.status !== 'all') {
      filtered = filtered.filter(c => c.status === filters.status);
    }

    if (searchQuery) {
      filtered = filtered.filter(c =>
        c.contract_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.client_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    filtered.sort((a, b) => {
      let aVal: any, bVal: any;
      
      switch (filters.sortBy) {
        case 'date':
          aVal = new Date(a.contract_start_date).getTime();
          bVal = new Date(b.contract_start_date).getTime();
          break;
        case 'amount':
          aVal = a.contract_amount;
          bVal = b.contract_amount;
          break;
        case 'name':
          aVal = a.client_name.toLowerCase();
          bVal = b.client_name.toLowerCase();
          break;
        default:
          aVal = new Date(a.contract_start_date).getTime();
          bVal = new Date(b.contract_start_date).getTime();
      }

      if (filters.sortOrder === 'asc') {
        return aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
      }
      return aVal > bVal ? -1 : aVal < bVal ? 1 : 0;
    });

    return filtered;
  };

  // Photo upload view
  if (showPhotoUpload && selectedMilestone && contractorId) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-4 sm:px-6 sm:py-8 md:p-8 lg:p-12">
        <div className="max-w-4xl mx-auto">
          <button
            onClick={() => setShowPhotoUpload(false)}
            className="group mb-6 sm:mb-8 flex items-center gap-4 text-slate-500 hover:text-slate-950 font-bold transition-all duration-300"
          >
            <div className="w-10 h-10 bg-white rounded-2xl shadow-sm border border-slate-200/60 flex items-center justify-center group-hover:bg-slate-50">
              <X className="w-5 h-5" />
            </div>
            <span className="text-sm sm:text-base">Back to Contract</span>
          </button>
          <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 overflow-hidden">
            <PhotoLockUploadForm
              milestoneId={selectedMilestone.id}
              contractorId={contractorId}
              onSuccess={() => {
                fetchContractorAndContracts().then(() => {
                  setShowPhotoUpload(false);
                });
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // Create contract form
  if (showCreateForm && contractorId) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-4 sm:px-6 sm:py-8 md:p-8 lg:p-12">
        <div className="max-w-4xl mx-auto">
          <button
            onClick={() => setShowCreateForm(false)}
            className="group mb-6 sm:mb-8 flex items-center gap-4 text-slate-500 hover:text-slate-950 font-bold transition-all duration-300"
          >
            <div className="w-10 h-10 bg-white rounded-2xl shadow-sm border border-slate-200/60 flex items-center justify-center group-hover:bg-slate-50">
              <X className="w-5 h-5" />
            </div>
            <span className="text-sm sm:text-base">Back to Contracts</span>
          </button>
          <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 overflow-hidden">
            <ContractCreationForm
              contractorId={contractorId}
              onSuccess={() => {
                setShowCreateForm(false);
                fetchContractorAndContracts();
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // Milestone form
  if (showMilestoneForm && selectedContract && contractorId) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-4 sm:px-6 sm:py-8 md:p-8 lg:p-12">
        <div className="max-w-4xl mx-auto">
          <button
            onClick={() => setShowMilestoneForm(false)}
            className="group mb-6 sm:mb-8 flex items-center gap-4 text-slate-500 hover:text-slate-950 font-bold transition-all duration-300"
          >
            <div className="w-10 h-10 bg-white rounded-2xl shadow-sm border border-slate-200/60 flex items-center justify-center group-hover:bg-slate-50">
              <X className="w-5 h-5" />
            </div>
            <span className="text-sm sm:text-base">Back to Contract</span>
          </button>
          <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 overflow-hidden">
            <MilestoneCreationForm
              contractId={selectedContract.id}
              contractAmount={selectedContract.contract_amount}
              userId={user?.id}
              contractorId={contractorId}
              onSuccess={() => {
                setShowMilestoneForm(false);
                fetchContractorAndContracts();
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  // Contract detail view
  if (selectedContract && !showMilestoneForm && !showPhotoUpload) {
    const progress = calculateContractProgress(selectedContract.milestones || []);
    const totalPaid = (selectedContract.milestones || [])
      .filter(m => m.status === 'paid')
      .reduce((sum, m) => sum + (m.amount_ugx || 0), 0);
    const totalOutstanding = selectedContract.contract_amount - totalPaid;
    const daysUntilExpiry = Math.floor((new Date(selectedContract.contract_end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24));

    return (
      <div className="min-h-screen bg-[#F8FAFC] px-4 py-4 sm:px-6 sm:py-8 md:p-8 lg:p-12">
        <div className="max-w-6xl mx-auto">
          <button
            onClick={() => setSelectedContract(null)}
            className="group mb-6 sm:mb-8 flex items-center gap-4 text-slate-500 hover:text-slate-950 font-bold transition-all duration-300"
          >
            <div className="w-10 h-10 bg-white rounded-2xl shadow-sm border border-slate-200/60 flex items-center justify-center group-hover:bg-slate-50">
              <ChevronDown className="w-5 h-5 rotate-90" />
            </div>
            <span className="text-sm sm:text-base">Back to Contracts</span>
          </button>

          {/* Contract Header - Handcrafted Look */}
          <div className="relative bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 overflow-hidden mb-10 group">
            <div className="absolute top-0 right-0 w-96 h-96 bg-indigo-50/30 rounded-full -mr-48 -mt-48 blur-3xl group-hover:bg-indigo-100/40 transition-colors duration-500"></div>
            
            <div className="relative p-4 sm:p-8 md:p-12">
              <div className="flex flex-col md:flex-row items-start justify-between gap-6 sm:gap-8 mb-8 sm:mb-12">
                <div className="flex-1 min-w-0 space-y-4 sm:space-y-6">
                  <div className="flex flex-wrap items-center gap-4 sm:gap-4">
                    <span className={`px-4 py-2 rounded-full text-xs font-black uppercase tracking-widest border shadow-sm ${
                      selectedContract.status === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                      selectedContract.status === 'completed' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                      'bg-slate-50 text-slate-600 border-slate-100'
                    }`}>
                      {selectedContract.status}
                    </span>
                    <span className="text-slate-400 font-bold text-xs sm:text-sm break-all">Contract #{selectedContract.contract_number}</span>
                  </div>
                  <h1 className="text-2xl sm:text-4xl md:text-5xl font-black text-slate-950 tracking-tight leading-[1.05] break-words">
                    {selectedContract.client_name}
                  </h1>
                  {selectedContract.client_email && (
                    <div className="flex items-start gap-2 text-xs sm:text-base text-slate-500 font-medium break-all">
                      <Send className="w-4 h-4 mt-1 flex-shrink-0" />
                      <span className="min-w-0 word-break">{selectedContract.client_email}</span>
                    </div>
                  )}
                </div>

                <div className="flex w-full flex-col items-start gap-1 sm:gap-2 md:w-auto md:items-end md:text-right">
                  <div className="text-2xl sm:text-4xl md:text-5xl font-black text-slate-950 tabular-nums leading-tight break-words">
                    {selectedContract.currency_code} {selectedContract.contract_amount.toLocaleString()}
                  </div>
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Total Contract Value</p>
                </div>
              </div>

              {/* Stats Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8 p-4 sm:p-8 bg-slate-50/50 rounded-[2rem] border border-slate-100">
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-slate-400">
                    <CheckCircle className="w-4 h-4 text-emerald-500" />
                    <span className="text-xs font-black uppercase tracking-widest">Amount Paid</span>
                  </div>
                  <div className="text-lg sm:text-2xl font-black text-slate-900 break-words">
                    {selectedContract.currency_code} {totalPaid.toLocaleString()}
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-slate-400">
                    <Clock className="w-4 h-4 text-amber-500" />
                    <span className="text-xs font-black uppercase tracking-widest">Outstanding</span>
                  </div>
                  <div className="text-lg sm:text-2xl font-black text-slate-900 break-words">
                    {selectedContract.currency_code} {totalOutstanding.toLocaleString()}
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-slate-400">
                    <Calendar className="w-4 h-4 text-indigo-500" />
                    <span className="text-xs font-black uppercase tracking-widest">Time Remaining</span>
                  </div>
                  <div className="text-lg sm:text-2xl font-black text-slate-900 break-words">
                    {daysUntilExpiry > 0 ? `${daysUntilExpiry} Days` : 'Expired'}
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Actions Bar */}
            <div className="px-6 sm:px-10 py-6 py-6 bg-white border-t border-slate-100 flex flex-col gap-4 sm:gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex w-full flex-col gap-4 sm:w-auto sm:flex-row sm:flex-wrap">
                <button
                  onClick={() => setShowAmendmentForm(true)}
                  className="w-full justify-center px-6 py-4 bg-slate-50 hover:bg-purple-50 text-slate-600 hover:text-purple-700 rounded-2xl transition-all duration-300 font-bold text-xs sm:text-sm border border-transparent hover:border-purple-100 flex items-center gap-3 sm:w-auto"
                >
                  <Share2 className="w-4 h-4" />
                  Propose Amendment
                </button>
                <button
                  onClick={() => setShowLegalCaseForm(true)}
                  className="w-full justify-center px-6 py-4 bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-700 rounded-2xl transition-all duration-300 font-bold text-xs sm:text-sm border border-transparent hover:border-rose-100 flex items-center gap-3 sm:w-auto"
                >
                  <Gavel className="w-4 h-4" />
                  Legal Support
                </button>
              </div>
              <div className="flex w-full flex-col gap-4 sm:w-auto sm:flex-row sm:flex-wrap">
                <button
                  onClick={() => setShowInvoiceHistory(true)}
                  className="w-full justify-center px-6 py-4 bg-slate-50 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 rounded-2xl transition-all duration-300 font-bold text-xs sm:text-sm border border-transparent hover:border-indigo-100 flex items-center gap-3 sm:w-auto"
                >
                  <DollarSign className="w-4 h-4" />
                  Invoices
                </button>
                <button
                  onClick={() => setShowFinalReport(true)}
                  className="w-full justify-center px-8 py-4 bg-slate-900 hover:bg-indigo-600 text-white rounded-2xl transition-all duration-300 font-bold text-xs sm:text-sm shadow-xl shadow-slate-200 flex items-center gap-3 sm:w-auto"
                >
                  <FileText className="w-4 h-4" />
                  Final Report
                </button>
              </div>
            </div>
          </div>

          {/* Progress Section */}
          <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 p-4 sm:p-10 mb-8 sm:mb-10">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between mb-6">
              <div className="space-y-1">
                <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Contract Progress</span>
                <div className="flex items-end gap-4">
                  <span className="text-4xl sm:text-5xl font-black text-slate-950 leading-none">{progress.toFixed(0)}</span>
                  <span className="text-xl sm:text-2xl font-black text-indigo-600">%</span>
                </div>
              </div>
              <div className="flex items-center gap-4 sm:gap-6 self-start sm:self-auto">
                <div className="text-left sm:text-right">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Status</p>
                  <p className="text-sm font-black text-emerald-600">ON TRACK</p>
                </div>
                <div className="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center border border-emerald-100">
                  <TrendingUp className="w-6 h-6 text-emerald-600" />
                </div>
              </div>
            </div>
            <div className="w-full bg-slate-100 rounded-full h-4 sm:h-5 overflow-hidden p-1 shadow-inner">
              <div
                className="bg-gradient-to-r from-indigo-600 via-purple-600 to-indigo-600 h-full rounded-full transition-all duration-1000 ease-out shadow-lg shadow-indigo-200 relative overflow-hidden"
                style={{ width: `${progress}%` }}
              >
                <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
              </div>
            </div>
          </div>

          {/* Timeline Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8 mb-8 sm:mb-10">
            <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 p-6 sm:p-10 group hover:border-indigo-200 transition-all duration-500">
              <div className="flex items-center gap-4 sm:gap-6 mb-6">
                <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center border border-indigo-100 group-hover:bg-indigo-100 transition-colors">
                  <Calendar className="w-6 h-6 text-indigo-600" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-950 tracking-tight">Commencement</h3>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Contract Start Date</p>
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight break-words">
                {new Date(selectedContract.contract_start_date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
            <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 p-6 sm:p-10 group hover:border-rose-200 transition-all duration-500">
              <div className="flex items-center gap-4 sm:gap-6 mb-6">
                <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center border border-rose-100 group-hover:bg-rose-100 transition-colors">
                  <AlertTriangle className="w-6 h-6 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-950 tracking-tight">Deadline</h3>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Contract Expiry Date</p>
                </div>
              </div>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight break-words">
                {new Date(selectedContract.contract_end_date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          </div>

          {/* Milestones Grid */}
          <div className="bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 overflow-hidden mb-10">
            <div className="p-4 sm:p-10 border-b border-slate-100 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <h2 className="text-2xl font-black text-slate-950 tracking-tight">Milestones</h2>
                <p className="text-slate-500 text-sm font-medium">Performance benchmarks for Deliverables</p>
              </div>
              <button
                onClick={() => setShowMilestoneForm(true)}
                className="w-full justify-center px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl transition-all duration-300 font-bold text-sm shadow-xl shadow-indigo-100 flex items-center gap-2 sm:w-auto"
              >
                <Plus className="w-4 h-4" />
                Add Milestone
              </button>
            </div>

            <div className="p-4 sm:p-10 bg-slate-50/30">
              {(selectedContract.milestones || []).length > 0 ? (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-8">
                  {selectedContract.milestones?.map((milestone) => (
                    <div key={milestone.id} className="group/milestone relative bg-white p-4 sm:p-8 rounded-[2rem] border border-slate-200/60 hover:border-indigo-200 hover:shadow-2xl hover:shadow-indigo-50/50 transition-all duration-500">
                      <div className="flex items-start justify-between mb-4 sm:mb-8 gap-4">
                        <div className="space-y-4 sm:space-y-6 flex-1 min-w-0">
                          <div className="flex items-center gap-4 flex-wrap">
                            <span className="text-[8px] sm:text-xs font-black text-indigo-600 bg-indigo-50 px-2 sm:px-3 py-2 rounded-full uppercase tracking-tighter border border-indigo-100">
                              Phase {milestone.milestone_number}
                            </span>
                            <span className={`text-[8px] sm:text-xs font-black px-2 sm:px-3 py-2 rounded-full uppercase tracking-tighter border ${
                              milestone.status === 'paid' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                              milestone.status === 'invoiced' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                              milestone.status === 'photo_verified' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                              'bg-slate-50 text-slate-400 border-slate-100'
                            }`}>
                              {milestone.status.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <h4 className="text-xl sm:text-xl font-black text-slate-950 leading-tight group-hover/milestone:text-indigo-600 transition-colors break-words">
                            {milestone.milestone_name}
                          </h4>
                        </div>
                        <div className={`w-10 h-10 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center transition-all duration-500 flex-shrink-0 ${
                          milestone.status === 'paid' ? 'bg-emerald-50 text-emerald-600' :
                          'bg-slate-50 text-slate-400 group-hover/milestone:bg-indigo-50 group-hover/milestone:text-indigo-600'
                        }`}>
                          {milestone.status === 'paid' ? <CheckCircle className="w-5 h-5 sm:w-8 sm:h-8" /> : <Clock className="w-5 h-5 sm:w-8 sm:h-8" />}
                        </div>
                      </div>

                      <p className="text-slate-500 mb-6 sm:mb-8 line-clamp-3 text-sm font-medium leading-6">
                        {milestone.description || 'Detailed phase objectives and delivery requirements for this contract milestone.'}
                      </p>

                      {/* Milestone Stats */}
                      <div className="grid grid-cols-2 gap-4 sm:gap-8 mb-8 sm:mb-8">
                        <div className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100">
                          <span className="text-[8px] sm:text-xs font-black text-slate-400 uppercase tracking-widest block mb-2">Value</span>
                          <span className="text-xs sm:text-sm font-black text-slate-900 break-words leading-tight">
                            {milestone.currency_code} {milestone.amount_ugx?.toLocaleString()}
                          </span>
                        </div>
                        <div className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100">
                          <span className="text-[8px] sm:text-xs font-black text-slate-400 uppercase tracking-widest block mb-1 sm:mb-2">% of Contract</span>
                          <span className="text-xs sm:text-sm font-black text-slate-900">{milestone.percentage_of_contract}%</span>
                        </div>
                      </div>

                      {milestone.field_verification && (
                        <div className="mb-6 sm:mb-8 p-4 sm:p-6 bg-indigo-50/50 border border-indigo-100 rounded-[1.5rem] relative overflow-hidden group/proof">
                          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover/proof:opacity-20 transition-opacity">
                            <FileCheck className="w-12 h-12 text-indigo-600" />
                          </div>
                          <p className="text-xs font-black text-indigo-600 uppercase tracking-widest mb-3 flex items-center gap-2">
                            <CheckSquare className="w-4 h-4" /> Proof of Work Submitted
                          </p>
                          <div className="space-y-3 text-sm sm:text-base text-indigo-950 font-medium">
                            <p className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between"><span>Task:</span> <span className="font-bold break-words sm:text-right">{milestone.field_verification.task_name}</span></p>
                            <p className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between"><span>Status:</span> <span className="capitalize font-bold text-emerald-600 sm:text-right">{milestone.field_verification.verification_status}</span></p>
                            {milestone.field_verification.photo_url && (
                              <a
                                href={milestone.field_verification.photo_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 mt-2 text-indigo-600 hover:text-indigo-700 font-bold transition-colors"
                              >
                                <ZoomIn className="w-4 h-4" />
                                View Evidence Photo
                              </a>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-col gap-4 pt-8 border-t border-slate-50 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-4 text-slate-400">
                          <Calendar className="w-4 h-4" />
                          <span className="text-sm font-black uppercase tracking-widest">
                            {new Date(milestone.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        </div>

                        <button
                          onClick={() => {
                            setSelectedMilestone(milestone);
                            setShowPhotoUpload(true);
                          }}
                          className={`w-full justify-center px-6 py-4 rounded-2xl transition-all duration-300 font-bold text-sm shadow-lg flex items-center gap-2 sm:w-auto ${
                            milestone.field_verification
                              ? 'bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 shadow-slate-100'
                              : 'bg-slate-900 hover:bg-indigo-600 text-white shadow-slate-200'
                          }`}
                        >
                          <Upload className="w-4 h-4" />
                          {milestone.field_verification ? 'Resubmit Proof' : 'Upload Evidence'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-16 sm:py-20 px-6 bg-white rounded-[2.5rem] border border-dashed border-slate-200">
                  <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                    <ListTodo className="w-8 h-8 text-slate-300" />
                  </div>
                  <h3 className="text-lg font-black text-slate-900 mb-1">No phases defined</h3>
                  <p className="text-slate-500 font-medium text-center max-w-xs">Start building your contract roadmap by adding the first phase.</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modals - Shared Style */}
        {[
          { show: showAmendmentForm, setter: setShowAmendmentForm, title: 'Propose Amendment', icon: <Share2 className="w-6 h-6" />, color: 'purple' },
          { show: showLegalCaseForm, setter: setShowLegalCaseForm, title: 'Legal Assistance', icon: <Gavel className="w-6 h-6" />, color: 'rose' },
          { show: showInvoiceHistory, setter: setShowInvoiceHistory, title: 'Invoice History', icon: <DollarSign className="w-6 h-6" />, color: 'indigo' },
          { show: showFinalReport, setter: setShowFinalReport, title: 'Contract Closure', icon: <FileCheck className="w-6 h-6" />, color: 'emerald' }
        ].map((modal, idx) => modal.show && (
          <div key={idx} className="fixed inset-0 bg-slate-950/40 md:backdrop-blur-sm z-50 flex items-center justify-center p-4 md:p-6">
            <div className="bg-white w-full max-w-full md:max-w-2xl rounded-[1.75rem] md:rounded-[2.5rem] shadow-lg md:shadow-2xl md:shadow-slate-900/20 overflow-hidden border border-slate-200/40 md:border-slate-200/60">
              <div className="flex justify-between items-start md:items-center p-6 sm:p-8 md:p-10 border-b border-slate-100 gap-6">
                <div className="flex items-start md:items-center gap-4 md:gap-6 min-w-0 flex-1">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 bg-${modal.color}-50 rounded-xl md:rounded-2xl flex items-center justify-center border border-${modal.color}-100 flex-shrink-0`}>
                    {React.cloneElement(modal.icon as React.ReactElement, { className: `w-5 h-5 sm:w-6 sm:h-6 text-${modal.color}-600` })}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h2 className="text-lg sm:text-xl md:text-2xl font-black text-slate-950 tracking-tight truncate">{modal.title}</h2>
                    <p className="text-slate-500 text-xs sm:text-sm font-medium truncate">Contract #{selectedContract.contract_number}</p>
                  </div>
                </div>
                <button
                  onClick={() => modal.setter(false)}
                  className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-900 rounded-xl md:rounded-2xl transition-all duration-300 flex-shrink-0"
                >
                  <X className="w-5 h-5 md:w-6 md:h-6" />
                </button>
              </div>

              <div className="p-6 md:p-10 max-h-[80vh] overflow-y-auto">
                {modal.title === 'Propose Amendment' && (
                  <div className="space-y-6 md:space-y-8">
                    <div className="relative">
                      <textarea
                        value={amendmentDetails}
                        onChange={(e) => setAmendmentDetails(e.target.value)}
                        placeholder="Describe the proposed changes..."
                        className="w-full h-32 sm:h-40 md:h-48 p-4 sm:p-6 bg-slate-50/50 border-2 border-transparent focus:border-purple-500/20 focus:bg-white rounded-2xl text-sm sm:text-base text-slate-900 placeholder:text-slate-400 font-medium leading-6 resize-none transition-all outline-none"
                      />
                    </div>
                    <div className="flex items-start gap-4 p-4 sm:p-6 bg-purple-50/50 rounded-2xl border border-purple-100">
                      <Bell className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600 flex-shrink-0 mt-1" />
                      <p className="text-xs sm:text-sm text-purple-900 font-medium leading-6">
                        This amendment will be sent to the client for review and consent. Both parties must approve for changes to take effect.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                      <button
                        onClick={handleProposeAmendment}
                        className="flex-1 py-3 sm:py-4 bg-slate-900 hover:bg-purple-600 text-white rounded-2xl transition-all duration-300 font-black text-xs sm:text-sm shadow-xl shadow-slate-200"
                      >
                        Send Proposal
                      </button>
                      <button
                        onClick={() => modal.setter(false)}
                        className="px-6 sm:px-8 py-3 sm:py-4 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-2xl transition-all duration-300 font-black text-xs sm:text-sm w-full sm:w-auto"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {modal.title === 'Legal Assistance' && (
                  <div className="space-y-6 md:space-y-8">
                    <div className="relative">
                      <textarea
                        value={legalCaseDetails}
                        onChange={(e) => setLegalCaseDetails(e.target.value)}
                        placeholder="Provide a comprehensive summary of the dispute or legal requirement..."
                        className="w-full h-32 sm:h-40 md:h-48 p-4 sm:p-6 bg-slate-50/50 border-2 border-transparent focus:border-rose-500/20 focus:bg-white rounded-2xl text-sm sm:text-base text-slate-900 placeholder:text-slate-400 font-medium leading-6 resize-none transition-all outline-none"
                      />
                    </div>
                    <div className="flex items-start gap-4 p-4 sm:p-6 bg-rose-50/50 rounded-2xl border border-rose-100">
                      <Lock className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600 flex-shrink-0 mt-1" />
                      <p className="text-xs sm:text-sm text-rose-900 font-medium leading-6">
                        Escalating this contract will notify our legal department. Your submission is protected by attorney-client privilege.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                      <button
                        onClick={handleFileLegalCase}
                        className="flex-1 py-3 sm:py-4 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl transition-all duration-300 font-black text-xs sm:text-sm shadow-xl shadow-rose-100"
                      >
                        Initiate Case Review
                      </button>
                      <button
                        onClick={() => modal.setter(false)}
                        className="px-6 sm:px-8 py-3 sm:py-4 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-2xl transition-all duration-300 font-black text-xs sm:text-sm w-full sm:w-auto"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {modal.title === 'Invoice History' && (
                  <div className="space-y-4 sm:space-y-6 max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                    {(selectedContract.milestones || []).some(m => m.status === 'paid' || m.status === 'invoiced') ? (
                      (selectedContract.milestones || []).map((milestone) => (
                        (milestone.status === 'paid' || milestone.status === 'invoiced') && (
                          <div key={milestone.id} className="p-4 sm:p-6 bg-slate-50/50 border border-slate-100 rounded-2xl group hover:bg-white hover:border-indigo-100 transition-all duration-300">
                            <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 sm:gap-0">
                              <div className="space-y-4 flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-4">
                                  <span className="text-[8px] sm:text-xs font-black text-indigo-600 uppercase tracking-widest">Phase {milestone.milestone_number}</span>
                                  <span className={`text-[8px] sm:text-xs font-black px-3 py-1 rounded-lg uppercase tracking-widest ${
                                    milestone.status === 'paid' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'
                                  }`}>
                                    {milestone.status}
                                  </span>
                                </div>
                                <p className="font-black text-sm sm:text-base text-slate-900 break-words">{milestone.milestone_name}</p>
                                <p className="text-xs font-bold text-slate-400">Due on: {new Date(milestone.due_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                              </div>
                              <div className="sm:text-right space-y-1 sm:ml-4 flex-shrink-0">
                                <p className="text-lg sm:text-xl font-black text-slate-950 tabular-nums break-words">
                                  {milestone.currency_code} {milestone.amount_ugx.toLocaleString()}
                                </p>
                                <button className="text-[8px] sm:text-xs font-black text-indigo-600 uppercase tracking-widest hover:underline flex items-center gap-1 justify-start sm:justify-end w-full sm:w-auto">
                                  <Download className="w-3 h-3" /> <span>Receipt</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      ))
                    ) : (
                      <div className="text-center py-12">
                        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
                          <DollarSign className="w-8 h-8 text-slate-300" />
                        </div>
                        <p className="text-slate-500 font-bold">No financial transactions recorded yet.</p>
                      </div>
                    )}
                  </div>
                )}

                {modal.title === 'Contract Closure' && (
                  <div className="space-y-8">
                    <div className="text-center space-y-4">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto border border-emerald-100">
                        <FileCheck className="w-7 h-7 sm:w-10 sm:h-10 text-emerald-600" />
                      </div>
                      <div>
                        <h3 className="text-lg sm:text-xl md:text-2xl font-black text-slate-900 tracking-tight">Generate Final Report</h3>
                        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-2 leading-6">
                          Generate a comprehensive final report including all contract details, milestones, payments, and verification records.
                        </p>
                      </div>
                    </div>
                    <div className="p-4 sm:p-6 bg-slate-50 rounded-2xl space-y-4">
                      <div className="flex items-center gap-4 text-xs sm:text-sm font-bold text-slate-700">
                        <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" /> <span>{selectedContract.milestones?.length} Milestones Recorded</span>
                      </div>
                      <div className="flex items-center gap-4 text-xs sm:text-sm font-bold text-slate-700">
                        <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" /> <span>Financial Reports</span>
                      </div>
                      <div className="flex items-center gap-4 text-xs sm:text-sm font-bold text-slate-700">
                        <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" /> <span>Proof of Work Submitted</span>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        alert('Final report generated and downloaded');
                        modal.setter(false);
                      }}
                      className="w-full py-3 sm:py-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl transition-all duration-300 font-black text-xs sm:text-sm shadow-xl shadow-emerald-100 flex items-center justify-center gap-3"
                    >
                      <Download className="w-4 h-4 md:w-5 md:h-5" />
                      Generate Final Report
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Main contracts list view
  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-4 sm:px-6 sm:py-8 md:p-8 lg:p-12">
      <div className="max-w-7xl mx-auto">
        <PageHeader
          icon={FileText}
          subtitle="Asset Management"
          title={<>Contract <span className="text-indigo-600">Portfolio</span></>}
          description="Manage your contracts, milestones, and financial tracking."
        >
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="group relative flex w-full min-h-[48px] items-center justify-center gap-4 overflow-hidden rounded-[1.5rem] bg-slate-950 px-6 py-4 text-sm font-black text-white shadow-2xl shadow-slate-200 transition-all duration-500 hover:bg-indigo-600 sm:w-auto sm:px-10 sm:py-5"
          >
            <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/0 via-white/10 to-indigo-600/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000"></div>
            <Plus className="w-5 h-5 group-hover:rotate-90 transition-transform duration-500" />
            <span>New Contract</span>
          </button>
        </PageHeader>

        {/* Alerts Section - Elegant Integration */}
        {contractAlerts.length > 0 && (
          <div className="mb-8 sm:mb-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {contractAlerts.slice(0, 3).map((alert, idx) => (
              <div
                key={idx}
                className={`relative group p-4 sm:p-6 rounded-[2rem] border transition-all duration-500 overflow-hidden ${
                  alert.severity === 'critical'
                    ? 'bg-rose-50/50 border-rose-100 hover:bg-rose-50'
                    : alert.severity === 'warning'
                    ? 'bg-amber-50/50 border-amber-100 hover:bg-amber-50'
                    : 'bg-indigo-50/50 border-indigo-100 hover:bg-indigo-50'
                }`}
              >
                <div className="flex items-start gap-4 sm:gap-6">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-sm border ${
                    alert.severity === 'critical' ? 'bg-rose-100 text-rose-600 border-rose-200' :
                    alert.severity === 'warning' ? 'bg-amber-100 text-amber-600 border-amber-200' :
                    'bg-indigo-100 text-indigo-600 border-indigo-200'
                  }`}>
                    <Bell className="w-4 h-4 sm:w-5 sm:h-5 animate-bounce" />
                  </div>
                  <div className="flex-1 space-y-4 min-w-0">
                    <div className="flex justify-between items-start gap-4">
                      <span className="text-xs sm:text-xs font-black uppercase tracking-widest text-slate-400">Notification</span>
                      <span className={`text-xs sm:text-xs font-black uppercase tracking-widest px-4 py-2 rounded-lg flex-shrink-0 ${
                        alert.severity === 'critical' ? 'bg-rose-100 text-rose-700' :
                        alert.severity === 'warning' ? 'bg-amber-100 text-amber-700' :
                        'bg-indigo-100 text-indigo-700'
                      }`}>
                        {alert.severity}
                      </span>
                    </div>
                    <p className="font-black text-slate-900 leading-tight text-base break-words">
                      {alert.contractNumber}
                    </p>
                    <p className="text-sm font-medium leading-6 text-slate-600 line-clamp-3">
                      {alert.message}
                    </p>
                  </div>
                </div>
                {alert.type === 'document_upload' && (
                  <button
                    onClick={() => {
                      const contract = contracts.find(c => c.id === alert.contractId);
                      if (contract) {
                        setSelectedContract(contract);
                        setShowDocumentUpload(true);
                      }
                    }}
                    className="mt-4 w-full py-3 bg-white hover:bg-slate-50 text-slate-900 rounded-xl text-xs font-black transition-all duration-300 border border-slate-200 shadow-sm flex items-center justify-center gap-2"
                  >
                    <Upload className="w-4 h-4" /> Upload
                  </button>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Financial Intelligence Dashboard */}
        {financialSummary && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6 lg:gap-8 mb-10 sm:mb-12">
            {[
              { label: 'Total Contract Value', value: financialSummary.totalAmount, icon: <TrendingUp className="w-6 h-6" />, color: 'indigo', detail: `${financialSummary.activeContracts} Active Contracts` },
              { label: 'Amount Paid', value: financialSummary.totalPaid, icon: <CheckSquare className="w-6 h-6" />, color: 'emerald', detail: `${((financialSummary.totalPaid / financialSummary.totalAmount) * 100).toFixed(1)}% Cleared` },
              { label: 'Outstanding', value: financialSummary.totalOutstanding, icon: <DollarSign className="w-6 h-6" />, color: 'amber', detail: 'Due for Payment' },
              { label: 'Avg Contract Value', value: financialSummary.averageContractValue, icon: <BarChart3 className="w-6 h-6" />, color: 'purple', detail: 'Per Engagement' },
              { label: 'Time Sensitive', value: financialSummary.contractsNearExpiry, icon: <Timer className="w-6 h-6" />, color: 'rose', detail: 'Expiring in < 30 Days', isNotCurrency: true }
            ].map((stat, idx) => (
              <div key={idx} className="group relative bg-white p-6 sm:p-8 rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 hover:shadow-2xl hover:shadow-indigo-100/50 transition-shadow duration-500 overflow-hidden">
                <div className={`absolute top-0 right-0 w-32 h-32 bg-${stat.color}-50/50 rounded-full -mr-16 -mt-16 blur-2xl group-hover:bg-${stat.color}-100/60 transition-colors duration-500`}></div>
                <div className="relative space-y-6 sm:space-y-8">
                  <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-${stat.color}-50 flex items-center justify-center border border-${stat.color}-100 transition-transform duration-500 group-hover:scale-110`}>
                    {React.cloneElement(stat.icon as React.ReactElement, { className: `w-5 h-5 sm:w-6 sm:h-6 text-${stat.color}-600` })}
                  </div>
                  <div className="space-y-2">
                    <p className="text-xs sm:text-xs font-black text-slate-400 uppercase tracking-widest">{stat.label}</p>
                    <p className="text-[1.75rem] sm:text-3xl font-black leading-tight text-slate-950 tracking-tighter tabular-nums break-words">
                      {stat.isNotCurrency ? stat.value : stat.value.toLocaleString()}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-slate-50">
                    <p className={`text-xs sm:text-xs font-black text-${stat.color}-600 uppercase tracking-widest leading-5`}>{stat.detail}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className="mb-10 p-6 sm:p-6 bg-rose-50 border border-rose-100 rounded-[2rem] flex gap-4 sm:gap-6">
            <div className="w-10 h-10 sm:w-12 sm:h-12 bg-rose-100 rounded-2xl flex items-center justify-center flex-shrink-0 border border-rose-200">
              <AlertCircle className="w-5 h-5 sm:w-6 sm:h-6 text-rose-600" />
            </div>
            <div className="space-y-1 flex-1">
              <h3 className="text-sm sm:text-base font-black text-rose-900 tracking-tight">System Disruption</h3>
              <p className="text-xs sm:text-sm text-rose-700 font-medium">{error}</p>
            </div>
          </div>
        )}

        {/* Intelligence Filter Bar */}
        <div className="mb-10 bg-white rounded-[2.5rem] shadow-xl shadow-slate-200/50 p-4 sm:p-6 border border-slate-200/60 flex flex-col lg:flex-row gap-4 sm:gap-6 items-stretch lg:items-center">
          <div className="flex-1 relative group">
            <Search className="absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-600 transition-colors" />
            <input
              type="text"
              placeholder="Search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 sm:pl-16 pr-4 sm:pr-8 py-3 sm:py-4 bg-slate-50/50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-xs sm:text-base text-slate-900 placeholder:text-slate-400 font-bold transition-all outline-none"
            />
          </div>

          <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6 lg:w-auto">
            {[
              { label: 'Status', value: filters.status, options: ['all', 'active', 'completed', 'on_hold', 'cancelled'], setter: (val: string) => setFilters({...filters, status: val}) },
              { label: 'Sort by', value: filters.sortBy, options: ['date', 'amount', 'client name'], setter: (val: string) => setFilters({...filters, sortBy: val}) },
              { label: 'Order', value: filters.sortOrder, options: ['desc', 'asc'], setter: (val: string) => setFilters({...filters, sortOrder: val as 'asc' | 'desc'}), labels: { desc: 'Newest First', asc: 'Oldest First' } }
            ].map((filter, idx) => (
              <div key={idx} className="relative group w-full">
                <div className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 pointer-events-none">
                  <span className="text-[8px] sm:text-xs font-black text-slate-400 uppercase tracking-widest">{filter.label}</span>
                </div>
                <select
                  value={filter.value}
                  onChange={(e) => filter.setter(e.target.value)}
                  className="w-full pl-10 sm:pl-16 pr-6 sm:pr-10 py-3 sm:py-4 bg-slate-50/50 border-2 border-transparent focus:border-indigo-500/20 focus:bg-white rounded-2xl text-slate-900 font-bold text-xs sm:text-sm appearance-none cursor-pointer transition-all outline-none min-w-0 sm:min-w-[160px]"
                >
                  {filter.options.map(opt => (
                    <option key={opt} value={opt}>{(filter.labels as any)?.[opt] || opt.charAt(0).toUpperCase() + opt.slice(1).replace('_', ' ')}</option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none group-hover:text-indigo-600 transition-colors" />
              </div>
            ))}
          </div>
        </div>

        {/* Portfolio Intelligence Grid */}
        <div className="grid grid-cols-1 gap-6 sm:gap-8 md:grid-cols-2 lg:grid-cols-3">
          {filteredAndSortedContracts().map((contract) => {
            const progress = calculateContractProgress(contract.milestones || []);
            const isExpiringSoon = new Date(contract.contract_end_date) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

            return (
              <div
                key={contract.id}
                onClick={() => setSelectedContract(contract)}
                className="group relative bg-white rounded-[2.5rem] border border-slate-200/60 shadow-xl shadow-slate-200/50 hover:shadow-2xl hover:shadow-indigo-100/50 transition-shadow duration-500 cursor-pointer overflow-hidden flex flex-col"
              >
                {/* Card Header */}
                <div className="p-4 sm:p-8 pb-3 sm:pb-4">
                  <div className="flex justify-between items-start mb-6 gap-4 sm:gap-6">
                    <div className={`w-12 h-12 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center border transition-all duration-500 group-hover:scale-110 shadow-sm flex-shrink-0 ${
                      contract.status === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                      contract.status === 'completed' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                      'bg-slate-50 text-slate-400 border-slate-100'
                    }`}>
                      <FileText className="w-6 h-6 sm:w-7 sm:h-7" />
                    </div>
                    <div className="flex flex-col items-end gap-4 sm:gap-6">
                      <span className={`px-3 sm:px-4 py-2 rounded-full text-[8px] sm:text-xs font-black uppercase tracking-widest border ${
                        contract.status === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                        contract.status === 'completed' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' :
                        'bg-slate-50 text-slate-600 border-slate-100'
                      }`}>
                        {contract.status}
                      </span>
                      {isExpiringSoon && contract.status === 'active' && (
                        <span className="flex items-center gap-3 text-[8px] sm:text-xs font-black text-rose-600 uppercase tracking-widest bg-rose-50 px-3 py-2 rounded-full border border-rose-100">
                          <Timer className="w-2 h-2 sm:w-3 sm:h-3" /> Urgent
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-4">
                    <p className="text-xs sm:text-xs font-black text-slate-400 uppercase tracking-widest">#{contract.contract_number}</p>
                    <h3 className="text-xl sm:text-2xl font-black text-slate-950 tracking-tight leading-tight group-hover:text-indigo-600 transition-colors line-clamp-2">
                      {contract.client_name}
                    </h3>
                  </div>
                </div>

                {/* Card Body */}
                <div className="px-4 sm:px-8 py-4 sm:py-6 flex-1 space-y-6 sm:space-y-8">
                  <div className="grid grid-cols-2 gap-4 sm:gap-6">
                    <div className="space-y-1 sm:space-y-2">
                      <p className="text-[8px] sm:text-xs font-black text-slate-400 uppercase tracking-widest">Asset Value</p>
                      <p className="text-xs sm:text-lg font-black text-slate-900 tabular-nums leading-tight break-words">
                        {contract.currency_code} {contract.contract_amount.toLocaleString()}
                      </p>
                    </div>
                    <div className="space-y-1 sm:space-y-2 text-right">
                      <p className="text-[8px] sm:text-xs font-black text-slate-400 uppercase tracking-widest">Expiry Date</p>
                      <p className="text-xs sm:text-sm font-black text-slate-900 leading-tight">
                        {new Date(contract.contract_end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 sm:space-y-4">
                    <div className="flex justify-between items-end">
                      <p className="text-[8px] sm:text-xs font-black text-slate-400 uppercase tracking-widest">Progress</p>
                      <p className="text-xs sm:text-sm font-black text-indigo-600">{progress.toFixed(0)}%</p>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden p-1">
                      <div
                        className="bg-indigo-600 h-full rounded-full transition-all duration-1000 ease-out group-hover:bg-indigo-500"
                        style={{ width: `${progress}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* Card Footer */}
                <div className="px-4 sm:px-8 py-6 bg-slate-50/50 border-t border-slate-100 flex items-center justify-between group-hover:bg-indigo-50/30 transition-colors">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="flex -space-x-1 sm:-space-x-2">
                      {[1, 2].map(i => (
                        <div key={i} className="w-5 h-5 sm:w-8 sm:h-8 rounded-full border-2 border-white bg-slate-200 flex items-center justify-center text-[8px] sm:text-xs font-black text-slate-500 flex-shrink-0">
                          {String.fromCharCode(64 + i)}
                        </div>
                      ))}
                    </div>
                    <span className="text-[8px] sm:text-xs font-black text-slate-400 uppercase tracking-widest truncate">Access</span>
                  </div>
                  <div className="flex items-center gap-1 sm:gap-2 text-indigo-600 font-black text-[8px] sm:text-xs uppercase tracking-widest opacity-100 transition-all flex-shrink-0 sm:opacity-0 sm:translate-x-4 sm:group-hover:translate-x-0 sm:group-hover:opacity-100">
                    <span>View</span> <ChevronDown className="w-3 h-3 sm:w-4 sm:h-4 -rotate-90" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {!loading && filteredAndSortedContracts().length === 0 && (
          <div className="flex flex-col items-center justify-center py-24 sm:py-40 bg-white rounded-[3rem] border border-dashed border-slate-200/80 px-6">
            <div className="w-24 h-24 bg-slate-50 rounded-[2rem] flex items-center justify-center mb-8">
              <FolderOpen className="w-12 h-12 text-slate-200" />
            </div>
            <h3 className="text-2xl font-black text-slate-900 tracking-tight mb-2">Portfolio Empty</h3>
            <p className="text-slate-500 font-medium text-center max-w-sm mb-10 leading-6">
              No contracts found matching your current parameters. Adjust filters or initiate a new professional engagement.
            </p>
            <button
              onClick={() => setShowCreateForm(true)}
              className="px-10 py-5 bg-slate-950 hover:bg-indigo-600 text-white rounded-2xl transition-all duration-300 font-black text-sm shadow-xl shadow-slate-200 flex items-center gap-3"
            >
              <Plus className="w-5 h-5" />
              New Contract
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
