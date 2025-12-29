import { useState, useEffect } from 'react';
import { CreditCard, DollarSign, Receipt, FileText, Plus, Search, Filter, Calendar, TrendingUp, TrendingDown, Download, Printer } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from './Alert';
import './CashieringManagement.css';

interface Payment {
  id: string;
  booking_id: number;
  amount: number;
  payment_method: 'cash' | 'card' | 'bank_transfer' | 'online' | 'check' | 'other';
  payment_type: 'deposit' | 'full_payment' | 'partial' | 'refund' | 'adjustment';
  status: 'pending' | 'completed' | 'failed' | 'refunded' | 'cancelled';
  receipt_number?: string;
  guest_name?: string;
  room_number?: string;
  processed_at?: string;
  created_at: string;
}

interface Transaction {
  id: string;
  transaction_type: 'payment' | 'refund' | 'adjustment' | 'deposit' | 'charge';
  amount: number;
  description?: string;
  receipt_number?: string;
  guest_name?: string;
  room_number?: string;
  created_at: string;
}

interface Invoice {
  id: string;
  booking_id: number;
  invoice_number: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  guest_name?: string;
  room_number?: string;
  due_date?: string;
  issued_at?: string;
}

interface Booking {
  id: string;
  guest_name: string;
  room_number?: string;
  total_amount: number;
  payment_status: string;
  check_in: string;
  check_out: string;
}

export default function CashieringManagement() {
  const { hotel } = useAuth();
  const { alerts, success, error, removeAlert } = useAlert();
  const [activeView, setActiveView] = useState<'payments' | 'transactions' | 'invoices'>('payments');
  const [payments, setPayments] = useState<Payment[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFrom, setDateFrom] = useState(new Date().toISOString().split('T')[0]);
  const [dateTo, setDateTo] = useState(new Date().toISOString().split('T')[0]);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [showInvoiceView, setShowInvoiceView] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [paymentForm, setPaymentForm] = useState({
    booking_id: '',
    amount: '',
    payment_method: 'cash' as Payment['payment_method'],
    payment_type: 'full_payment' as Payment['payment_type'],
    notes: '',
  });
  const [invoiceForm, setInvoiceForm] = useState({
    booking_id: '',
    subtotal: '',
    tax_amount: '0',
    discount_amount: '0',
    due_date: '',
    notes: '',
  });
  const [summary, setSummary] = useState({
    total_income: 0,
    total_refunds: 0,
    total_transactions: 0,
  });

  useEffect(() => {
    loadData();
  }, [hotel?.id, activeView, dateFrom, dateTo]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadData = async () => {
    try {
      setLoading(true);
      
      if (activeView === 'payments') {
        const response = await api.getPayments(undefined, undefined, dateFrom, dateTo);
        if (response.success && response.data) {
          setPayments(Array.isArray(response.data) ? response.data : []);
        }
      } else if (activeView === 'transactions') {
        const response = await api.getTransactions(dateFrom, dateTo);
        if (response.success && response.data) {
          setTransactions(response.data.transactions || []);
          setSummary(response.data.summary || { total_income: 0, total_refunds: 0, total_transactions: 0 });
        }
      } else if (activeView === 'invoices') {
        const response = await api.getInvoices();
        if (response.success && response.data) {
          setInvoices(Array.isArray(response.data) ? response.data : []);
        }
      }
      
      // Load bookings for payment/invoice forms
      const bookingsResponse = await api.getBookings();
      if (bookingsResponse.success && bookingsResponse.data) {
        const bookingsData = Array.isArray(bookingsResponse.data) ? bookingsResponse.data : [];
        // Ensure IDs are strings and total_amount is properly formatted
        const formattedBookings = bookingsData.map((booking: any) => ({
          ...booking,
          id: String(booking.id),
          total_amount: parseFloat(booking.total_amount) || 0,
        }));
        setBookings(formattedBookings);
      }
    } catch (err) {
      console.error('Failed to load data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!paymentForm.booking_id || !paymentForm.amount) {
      error('Please fill in all required fields');
      return;
    }

    try {
      const response = await api.createPayment({
        booking_id: parseInt(paymentForm.booking_id),
        amount: parseFloat(paymentForm.amount),
        payment_method: paymentForm.payment_method,
        payment_type: paymentForm.payment_type,
        notes: paymentForm.notes || undefined,
      });

      if (response.success) {
        success('Payment processed successfully!');
        setShowPaymentModal(false);
        setPaymentForm({
          booking_id: '',
          amount: '',
          payment_method: 'cash',
          payment_type: 'full_payment',
          notes: '',
        });
        loadData();
      }
    } catch (err: any) {
      error(err.message || 'Failed to process payment');
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!invoiceForm.booking_id) {
      error('Please select a booking');
      return;
    }

    try {
      const response = await api.createInvoice({
        booking_id: parseInt(invoiceForm.booking_id),
        subtotal: invoiceForm.subtotal ? parseFloat(invoiceForm.subtotal) : undefined,
        tax_amount: parseFloat(invoiceForm.tax_amount) || 0,
        discount_amount: parseFloat(invoiceForm.discount_amount) || 0,
        due_date: invoiceForm.due_date || undefined,
        notes: invoiceForm.notes || undefined,
      });

      if (response.success) {
        success('Invoice created successfully!');
        setShowInvoiceModal(false);
        setInvoiceForm({
          booking_id: '',
          subtotal: '',
          tax_amount: '0',
          discount_amount: '0',
          due_date: '',
          notes: '',
        });
        loadData();
      }
    } catch (err: any) {
      error(err.message || 'Failed to create invoice');
    }
  };

  const filteredPayments = payments.filter(payment =>
    payment.guest_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    payment.receipt_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    payment.room_number?.includes(searchTerm)
  );

  const filteredTransactions = transactions.filter(transaction =>
    transaction.guest_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    transaction.receipt_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    transaction.description?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredInvoices = invoices.filter(invoice =>
    invoice.guest_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    invoice.invoice_number.toLowerCase().includes(searchTerm.toLowerCase()) ||
    invoice.room_number?.includes(searchTerm)
  );

  const getPaymentMethodColor = (method: Payment['payment_method']) => {
    const colors: Record<Payment['payment_method'], string> = {
      cash: '#22c55e',
      card: '#3b82f6',
      bank_transfer: '#6366f1',
      online: '#8b5cf6',
      check: '#f59e0b',
      other: '#6b7280',
    };
    return colors[method] || '#6b7280';
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
      case 'paid':
        return '#22c55e';
      case 'pending':
      case 'draft':
        return '#f59e0b';
      case 'failed':
      case 'cancelled':
      case 'overdue':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  };

  if (loading) {
    return <div className="loading-spinner">Loading Cashiering Data...</div>;
  }

  return (
    <div className="cashiering-management">
      <AlertContainer alerts={alerts} onRemove={removeAlert} />
      
      <div className="cashiering-header">
        <div>
          <h2>Cashiering Management</h2>
          <p>Manage payments, transactions, and invoices</p>
        </div>
        <div className="header-actions">
          {activeView === 'payments' && (
            <button className="btn-primary" onClick={() => setShowPaymentModal(true)}>
              <Plus size={18} />
              Process Payment
            </button>
          )}
          {activeView === 'invoices' && (
            <button className="btn-primary" onClick={() => setShowInvoiceModal(true)}>
              <Plus size={18} />
              Create Invoice
            </button>
          )}
        </div>
      </div>

      {/* View Tabs */}
      <div className="view-tabs">
        <button
          className={`tab-btn ${activeView === 'payments' ? 'active' : ''}`}
          onClick={() => setActiveView('payments')}
        >
          <CreditCard size={18} />
          Payments
        </button>
        <button
          className={`tab-btn ${activeView === 'transactions' ? 'active' : ''}`}
          onClick={() => setActiveView('transactions')}
        >
          <DollarSign size={18} />
          Transactions
        </button>
        <button
          className={`tab-btn ${activeView === 'invoices' ? 'active' : ''}`}
          onClick={() => setActiveView('invoices')}
        >
          <FileText size={18} />
          Invoices
        </button>
      </div>

      {/* Summary Cards (for transactions view) */}
      {activeView === 'transactions' && (
        <div className="summary-cards">
          <div className="summary-card income">
            <div className="summary-icon">
              <TrendingUp size={24} />
            </div>
            <div className="summary-content">
              <div className="summary-label">Total Income</div>
              <div className="summary-value">${Number(summary.total_income || 0).toFixed(2)}</div>
            </div>
          </div>
          <div className="summary-card refunds">
            <div className="summary-icon">
              <TrendingDown size={24} />
            </div>
            <div className="summary-content">
              <div className="summary-label">Total Refunds</div>
              <div className="summary-value">${Number(summary.total_refunds || 0).toFixed(2)}</div>
            </div>
          </div>
          <div className="summary-card transactions">
            <div className="summary-icon">
              <Receipt size={24} />
            </div>
            <div className="summary-content">
              <div className="summary-label">Transactions</div>
              <div className="summary-value">{summary.total_transactions || 0}</div>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="cashiering-filters">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by guest, receipt, invoice number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="date-filters">
          <div className="date-input">
            <Calendar size={18} />
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>
          <span>to</span>
          <div className="date-input">
            <Calendar size={18} />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Payments View */}
      {activeView === 'payments' && (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Receipt #</th>
                <th>Guest</th>
                <th>Room</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Type</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={8} className="no-data">No payments found</td>
                </tr>
              ) : (
                filteredPayments.map((payment) => (
                  <tr key={payment.id}>
                    <td><strong>{payment.receipt_number || 'N/A'}</strong></td>
                    <td>{payment.guest_name || 'N/A'}</td>
                    <td>{payment.room_number || 'N/A'}</td>
                    <td><strong>${Number(payment.amount || 0).toFixed(2)}</strong></td>
                    <td>
                      <span 
                        className="method-badge"
                        style={{
                          background: `${getPaymentMethodColor(payment.payment_method)}20`,
                          color: getPaymentMethodColor(payment.payment_method),
                          borderColor: getPaymentMethodColor(payment.payment_method)
                        }}
                      >
                        {payment.payment_method}
                      </span>
                    </td>
                    <td>{payment.payment_type.replace('_', ' ')}</td>
                    <td>
                      <span 
                        className="status-badge"
                        style={{
                          background: `${getStatusColor(payment.status)}20`,
                          color: getStatusColor(payment.status),
                          borderColor: getStatusColor(payment.status)
                        }}
                      >
                        {payment.status}
                      </span>
                    </td>
                    <td>{new Date(payment.processed_at || payment.created_at).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Transactions View */}
      {activeView === 'transactions' && (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Description</th>
                <th>Guest</th>
                <th>Room</th>
                <th>Amount</th>
                <th>Receipt</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="no-data">No transactions found</td>
                </tr>
              ) : (
                filteredTransactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td>
                      <span className={`transaction-type ${transaction.transaction_type}`}>
                        {transaction.transaction_type}
                      </span>
                    </td>
                    <td>{transaction.description || 'N/A'}</td>
                    <td>{transaction.guest_name || 'N/A'}</td>
                    <td>{transaction.room_number || 'N/A'}</td>
                    <td>
                      <strong className={transaction.transaction_type === 'refund' ? 'negative' : 'positive'}>
                        {transaction.transaction_type === 'refund' ? '-' : '+'}${Number(transaction.amount || 0).toFixed(2)}
                      </strong>
                    </td>
                    <td>{transaction.receipt_number || 'N/A'}</td>
                    <td>{new Date(transaction.created_at).toLocaleDateString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Invoices View */}
      {activeView === 'invoices' && (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Guest</th>
                <th>Room</th>
                <th>Subtotal</th>
                <th>Tax</th>
                <th>Discount</th>
                <th>Total</th>
                <th>Status</th>
                <th>Due Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={10} className="no-data">No invoices found</td>
                </tr>
              ) : (
                filteredInvoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td><strong>{invoice.invoice_number}</strong></td>
                    <td>{invoice.guest_name || 'N/A'}</td>
                    <td>{invoice.room_number || 'N/A'}</td>
                    <td>${Number(invoice.subtotal || 0).toFixed(2)}</td>
                    <td>${Number(invoice.tax_amount || 0).toFixed(2)}</td>
                    <td>${Number(invoice.discount_amount || 0).toFixed(2)}</td>
                    <td><strong>${Number(invoice.total_amount || 0).toFixed(2)}</strong></td>
                    <td>
                      <span 
                        className="status-badge"
                        style={{
                          background: `${getStatusColor(invoice.status)}20`,
                          color: getStatusColor(invoice.status),
                          borderColor: getStatusColor(invoice.status)
                        }}
                      >
                        {invoice.status}
                      </span>
                    </td>
                    <td>{invoice.due_date ? new Date(invoice.due_date).toLocaleDateString() : 'N/A'}</td>
                    <td>
                      <div className="invoice-actions">
                        <button
                          className="action-btn print"
                          onClick={() => {
                            setSelectedInvoice(invoice);
                            setShowInvoiceView(true);
                            setTimeout(() => window.print(), 100);
                          }}
                          title="Print Invoice"
                        >
                          <Printer size={16} />
                        </button>
                        <button
                          className="action-btn download"
                          onClick={() => {
                            setSelectedInvoice(invoice);
                            setShowInvoiceView(true);
                            setTimeout(() => {
                              window.print();
                            }, 100);
                          }}
                          title="Download Invoice"
                        >
                          <Download size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Process Payment Modal */}
      {showPaymentModal && (
        <div className="modal-overlay" onClick={() => setShowPaymentModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Process Payment</h3>
              <button className="modal-close" onClick={() => setShowPaymentModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreatePayment} className="payment-form">
              <div className="form-group">
                <label>Booking *</label>
                <select
                  value={paymentForm.booking_id}
                  onChange={(e) => {
                    const selectedBookingId = e.target.value;
                    // Find booking - handle both string and number ID comparison
                    const booking = bookings.find(b => String(b.id) === String(selectedBookingId));
                    setSelectedBooking(booking || null);
                    
                    if (booking) {
                      // Get the amount value - handle number, string, or decimal
                      let amountValue = '';
                      if (booking.total_amount !== undefined && booking.total_amount !== null) {
                        if (typeof booking.total_amount === 'number') {
                          amountValue = booking.total_amount.toString();
                        } else {
                          const parsed = parseFloat(String(booking.total_amount));
                          amountValue = isNaN(parsed) ? '' : parsed.toString();
                        }
                      }
                      
                      setPaymentForm({ 
                        ...paymentForm, 
                        booking_id: selectedBookingId, 
                        amount: amountValue
                      });
                    } else {
                      setPaymentForm({ ...paymentForm, booking_id: selectedBookingId, amount: '' });
                    }
                  }}
                  required
                >
                  <option value="">Select Booking</option>
                  {bookings
                    .filter(booking => booking.payment_status === 'pending')
                    .map(booking => (
                      <option key={booking.id} value={booking.id}>
                        {booking.guest_name} - Room {booking.room_number} (${booking.total_amount})
                      </option>
                    ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Amount *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Payment Method *</label>
                  <select
                    value={paymentForm.payment_method}
                    onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value as any })}
                    required
                  >
                    <option value="cash">Cash</option>
                    <option value="card">Card</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="online">Online</option>
                    <option value="check">Check</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Payment Type</label>
                <select
                  value={paymentForm.payment_type}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_type: e.target.value as any })}
                >
                  <option value="full_payment">Full Payment</option>
                  <option value="deposit">Deposit</option>
                  <option value="partial">Partial</option>
                  <option value="refund">Refund</option>
                  <option value="adjustment">Adjustment</option>
                </select>
              </div>

              <div className="form-group">
                <label>Notes</label>
                <textarea
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowPaymentModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Process Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Invoice Modal */}
      {showInvoiceModal && (
        <div className="modal-overlay" onClick={() => setShowInvoiceModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create Invoice</h3>
              <button className="modal-close" onClick={() => setShowInvoiceModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateInvoice} className="invoice-form">
              <div className="form-group">
                <label>Booking *</label>
                <select
                  value={invoiceForm.booking_id}
                  onChange={(e) => {
                    const selectedBookingId = e.target.value;
                    // Find booking - handle both string and number ID comparison
                    const booking = bookings.find(b => String(b.id) === String(selectedBookingId));
                    setSelectedBooking(booking || null);
                    
                    if (booking) {
                      // Get the subtotal value - handle number, string, or decimal
                      let subtotalValue = '';
                      if (booking.total_amount !== undefined && booking.total_amount !== null) {
                        if (typeof booking.total_amount === 'number') {
                          subtotalValue = booking.total_amount.toString();
                        } else {
                          const parsed = parseFloat(String(booking.total_amount));
                          subtotalValue = isNaN(parsed) ? '' : parsed.toString();
                        }
                      }
                      
                      setInvoiceForm({ 
                        ...invoiceForm, 
                        booking_id: selectedBookingId, 
                        subtotal: subtotalValue
                      });
                    } else {
                      setInvoiceForm({ ...invoiceForm, booking_id: selectedBookingId, subtotal: '' });
                    }
                  }}
                  required
                >
                  <option value="">Select Booking</option>
                  {bookings
                    .filter(booking => booking.payment_status === 'pending')
                    .map(booking => (
                      <option key={booking.id} value={booking.id}>
                        {booking.guest_name} - Room {booking.room_number} (${booking.total_amount})
                      </option>
                    ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Subtotal</label>
                  <input
                    type="number"
                    step="0.01"
                    value={invoiceForm.subtotal}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, subtotal: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Tax Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    value={invoiceForm.tax_amount}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, tax_amount: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Discount Amount</label>
                  <input
                    type="number"
                    step="0.01"
                    value={invoiceForm.discount_amount}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, discount_amount: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>Due Date</label>
                  <input
                    type="date"
                    value={invoiceForm.due_date}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, due_date: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Notes</label>
                <textarea
                  value={invoiceForm.notes}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, notes: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowInvoiceModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Print/Download View */}
      {showInvoiceView && selectedInvoice && (
        <div className="invoice-print-view">
          <div className="invoice-print-header">
            <button className="btn-secondary" onClick={() => { setShowInvoiceView(false); setSelectedInvoice(null); }}>
              Close
            </button>
            <button className="btn-primary" onClick={() => window.print()}>
              <Printer size={18} />
              Print Invoice
            </button>
          </div>
          <div className="invoice-document" id="invoice-document">
            <div className="invoice-header">
              <div className="invoice-logo">
                <h1>{hotel?.name || 'Hotel'}</h1>
                {hotel?.address && <p className="hotel-address">{hotel.address}</p>}
                {hotel?.phone && <p className="hotel-phone">{hotel.phone}</p>}
                {hotel?.email && <p className="hotel-email">{hotel.email}</p>}
              </div>
              <div className="invoice-info">
                <h2>INVOICE</h2>
                <div className="invoice-number">#{selectedInvoice.invoice_number}</div>
              </div>
            </div>

            <div className="invoice-details">
              <div className="invoice-section">
                <h3>Bill To:</h3>
                <p><strong>{selectedInvoice.guest_name || 'Guest'}</strong></p>
                {selectedInvoice.room_number && (
                  <p>Room: {selectedInvoice.room_number}</p>
                )}
              </div>
              <div className="invoice-section">
                <h3>Invoice Details:</h3>
                <p><strong>Issue Date:</strong> {selectedInvoice.issued_at ? new Date(selectedInvoice.issued_at).toLocaleDateString() : new Date().toLocaleDateString()}</p>
                {selectedInvoice.due_date && (
                  <p><strong>Due Date:</strong> {new Date(selectedInvoice.due_date).toLocaleDateString()}</p>
                )}
                <p><strong>Status:</strong> <span className={`status-text ${selectedInvoice.status}`}>{selectedInvoice.status}</span></p>
              </div>
            </div>

            <div className="invoice-items">
              <table className="invoice-table">
                <thead>
                  <tr>
                    <th>Description</th>
                    <th>Quantity</th>
                    <th>Rate</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Room Accommodation</td>
                    <td>1</td>
                    <td>${Number(selectedInvoice.subtotal || 0).toFixed(2)}</td>
                    <td>${Number(selectedInvoice.subtotal || 0).toFixed(2)}</td>
                  </tr>
                  {Number(selectedInvoice.tax_amount || 0) > 0 && (
                    <tr>
                      <td colSpan={3}>Tax</td>
                      <td>${Number(selectedInvoice.tax_amount || 0).toFixed(2)}</td>
                    </tr>
                  )}
                  {Number(selectedInvoice.discount_amount || 0) > 0 && (
                    <tr>
                      <td colSpan={3}>Discount</td>
                      <td>-${Number(selectedInvoice.discount_amount || 0).toFixed(2)}</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="total-row">
                    <td colSpan={3}><strong>Total</strong></td>
                    <td><strong>${Number(selectedInvoice.total_amount || 0).toFixed(2)}</strong></td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {selectedInvoice.notes && (
              <div className="invoice-notes">
                <h3>Notes:</h3>
                <p>{selectedInvoice.notes}</p>
              </div>
            )}

            <div className="invoice-footer">
              <p>Thank you for your business!</p>
              <p className="footer-info">
                {hotel?.name || 'Hotel'} | {hotel?.address || ''} | {hotel?.phone || ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

