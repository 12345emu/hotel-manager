import { useState, useEffect } from 'react';
import { Clock, DollarSign, Calendar, Users, FileText, CheckCircle, AlertTriangle, Download, Printer, TrendingUp, TrendingDown, BarChart3 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from './Alert';
import jsPDF from 'jspdf';
import './EndOfDayManagement.css';

interface DailySummary {
  date: string;
  totalRevenue: number;
  totalBookings: number;
  checkIns: number;
  checkOuts: number;
  totalPayments: number;
  cashPayments: number;
  cardPayments: number;
  otherPayments: number;
  cancelledBookings: number;
  occupancyRate: number;
  averageRoomRate: number;
}

interface Transaction {
  id: string;
  type: string;
  description: string;
  amount: number;
  status: string;
}

export default function EndOfDayManagement() {
  const { hotel } = useAuth();
  const { alerts, success, error, removeAlert } = useAlert();
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [showCloseConfirmation, setShowCloseConfirmation] = useState(false);
  const [closedDays, setClosedDays] = useState<string[]>([]);

  useEffect(() => {
    loadDailySummary();
    loadClosedDays();
  }, [selectedDate, hotel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadDailySummary = async () => {
    try {
      setLoading(true);
      const date = selectedDate;

      // Fetch bookings for the selected date
      const bookingsResponse = await api.getBookings();
      const bookings = bookingsResponse.success && Array.isArray(bookingsResponse.data) 
        ? bookingsResponse.data.filter((b: any) => {
            const checkIn = b.check_in ? new Date(b.check_in).toISOString().split('T')[0] : null;
            const checkOut = b.check_out ? new Date(b.check_out).toISOString().split('T')[0] : null;
            return checkIn === date || checkOut === date || 
                   (checkIn && checkOut && checkIn <= date && checkOut >= date);
          })
        : [];

      // Fetch payments for the selected date
      const paymentsResponse = await api.getPayments(undefined, undefined, date, date);
      const payments = paymentsResponse.success && Array.isArray(paymentsResponse.data) 
        ? paymentsResponse.data.filter((p: any) => {
            const paymentDate = p.processed_at || p.created_at;
            return paymentDate ? new Date(paymentDate).toISOString().split('T')[0] === date : false;
          })
        : [];

      // Fetch rooms
      const roomsResponse = await api.getRooms();
      const rooms = roomsResponse.success && Array.isArray(roomsResponse.data) ? roomsResponse.data : [];

      // Calculate summary
      const totalRevenue = payments
        .filter((p: any) => p.status === 'completed')
        .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

      const cashPayments = payments
        .filter((p: any) => p.payment_method === 'cash' && p.status === 'completed')
        .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

      const cardPayments = payments
        .filter((p: any) => ['card', 'online'].includes(p.payment_method) && p.status === 'completed')
        .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0);

      const otherPayments = totalRevenue - cashPayments - cardPayments;

      const checkIns = bookings.filter((b: any) => {
        const checkInDate = b.check_in ? new Date(b.check_in).toISOString().split('T')[0] : null;
        return checkInDate === date && (b.status === 'checked_in' || b.status === 'confirmed');
      }).length;

      const checkOuts = bookings.filter((b: any) => {
        const checkOutDate = b.check_out ? new Date(b.check_out).toISOString().split('T')[0] : null;
        return checkOutDate === date && b.status === 'checked_out';
      }).length;

      const cancelledBookings = bookings.filter((b: any) => b.status === 'cancelled').length;

      const occupiedRooms = bookings.filter((b: any) => {
        const checkIn = b.check_in ? new Date(b.check_in).toISOString().split('T')[0] : null;
        const checkOut = b.check_out ? new Date(b.check_out).toISOString().split('T')[0] : null;
        return checkIn && checkOut && checkIn <= date && checkOut >= date && 
               ['confirmed', 'checked_in'].includes(b.status);
      }).length;

      const occupancyRate = rooms.length > 0 ? (occupiedRooms / rooms.length) * 100 : 0;

      const revenueBookings = bookings.filter((b: any) => {
        const checkIn = b.check_in ? new Date(b.check_in).toISOString().split('T')[0] : null;
        return checkIn === date;
      });
      const totalRoomRevenue = revenueBookings.reduce((sum: number, b: any) => sum + Number(b.total_amount || 0), 0);
      const averageRoomRate = revenueBookings.length > 0 ? totalRoomRevenue / revenueBookings.length : 0;

      setSummary({
        date,
        totalRevenue,
        totalBookings: bookings.length,
        checkIns,
        checkOuts,
        totalPayments: payments.length,
        cashPayments,
        cardPayments,
        otherPayments,
        cancelledBookings,
        occupancyRate,
        averageRoomRate,
      });

      // Load transactions
      const transactionsData: Transaction[] = payments.map((p: any) => ({
        id: p.id,
        type: 'payment',
        description: `Payment from ${p.guest_name || 'Guest'} - ${p.payment_method}`,
        amount: Number(p.amount || 0),
        status: p.status,
      }));

      setTransactions(transactionsData);
    } catch (err) {
      console.error('Failed to load daily summary:', err);
      error('Failed to load daily summary');
    } finally {
      setLoading(false);
    }
  };

  const loadClosedDays = () => {
    // Load closed days from localStorage
    const saved = localStorage.getItem(`closed_days_${hotel?.id}`);
    if (saved) {
      try {
        setClosedDays(JSON.parse(saved));
      } catch (err) {
        console.error('Failed to load closed days:', err);
      }
    }
  };

  const handleCloseDay = async () => {
    try {
      setIsClosing(true);
      
      // Save closed day
      const updatedClosedDays = [...closedDays, selectedDate];
      localStorage.setItem(`closed_days_${hotel?.id}`, JSON.stringify(updatedClosedDays));
      setClosedDays(updatedClosedDays);
      
      // Generate and download end-of-day report
      generateEndOfDayReport();
      
      success('Day closed successfully! End-of-day report has been generated.');
      setShowCloseConfirmation(false);
    } catch (err) {
      error('Failed to close day');
    } finally {
      setIsClosing(false);
    }
  };

  const generateEndOfDayReport = () => {
    if (!summary) return;

    const doc = new jsPDF();
    let yPosition = 20;
    const margin = 20;
    const pageHeight = doc.internal.pageSize.height;
    const lineHeight = 7;

    // Header
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('END OF DAY REPORT', margin, yPosition);
    yPosition += 10;

    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`${hotel?.name || 'Hotel'}`, margin, yPosition);
    yPosition += 7;

    doc.setFontSize(10);
    doc.text(`Date: ${new Date(selectedDate).toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    })}`, margin, yPosition);
    yPosition += 7;

    doc.text(`Generated: ${new Date().toLocaleString()}`, margin, yPosition);
    yPosition += 15;

    // Summary Section
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('DAILY SUMMARY', margin, yPosition);
    yPosition += 10;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');

    const summaryItems = [
      ['Total Revenue', `$${summary.totalRevenue.toFixed(2)}`],
      ['Total Bookings', summary.totalBookings.toString()],
      ['Check-Ins', summary.checkIns.toString()],
      ['Check-Outs', summary.checkOuts.toString()],
      ['Cancelled Bookings', summary.cancelledBookings.toString()],
      ['Occupancy Rate', `${summary.occupancyRate.toFixed(1)}%`],
      ['Average Room Rate', `$${summary.averageRoomRate.toFixed(2)}`],
    ];

    summaryItems.forEach(([label, value]) => {
      if (yPosition + 10 > pageHeight - margin) {
        doc.addPage();
        yPosition = margin;
      }
      doc.setFont('helvetica', 'bold');
      doc.text(`${label}:`, margin, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.text(value, margin + 80, yPosition);
      yPosition += lineHeight;
    });

    yPosition += 10;

    // Payment Breakdown
    if (yPosition + 30 > pageHeight - margin) {
      doc.addPage();
      yPosition = margin;
    }

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text('PAYMENT BREAKDOWN', margin, yPosition);
    yPosition += 10;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');

    const paymentItems = [
      ['Cash Payments', `$${summary.cashPayments.toFixed(2)}`],
      ['Card/Online Payments', `$${summary.cardPayments.toFixed(2)}`],
      ['Other Payments', `$${summary.otherPayments.toFixed(2)}`],
      ['Total Payments', summary.totalPayments.toString()],
    ];

    paymentItems.forEach(([label, value]) => {
      doc.setFont('helvetica', 'bold');
      doc.text(`${label}:`, margin, yPosition);
      doc.setFont('helvetica', 'normal');
      doc.text(value, margin + 80, yPosition);
      yPosition += lineHeight;
    });

    // Save PDF
    const dateStr = selectedDate.replace(/-/g, '');
    doc.save(`end_of_day_${dateStr}.pdf`);
  };

  const isDayClosed = closedDays.includes(selectedDate);
  const isToday = selectedDate === new Date().toISOString().split('T')[0];
  const canCloseDay = !isDayClosed && summary && summary.totalPayments > 0;

  if (loading && !summary) {
    return <div className="loading-state">Loading Daily Summary...</div>;
  }

  return (
    <div className="end-of-day-management">
      <AlertContainer alerts={alerts} removeAlert={removeAlert} />
      
      <div className="eod-header">
        <div>
          <h2>End of Day</h2>
          <p>Daily closing, reconciliation, and reports</p>
        </div>
        <div className="date-selector">
          <label htmlFor="eod-date">Select Date:</label>
          <input
            id="eod-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            max={new Date().toISOString().split('T')[0]}
          />
        </div>
      </div>

      {isDayClosed && (
        <div className="closed-day-banner">
          <CheckCircle size={20} />
          <span>This day has been closed. View the report below.</span>
        </div>
      )}

      {summary && (
        <>
          {/* Summary Cards */}
          <div className="summary-grid">
            <div className="summary-card revenue">
              <div className="card-icon">
                <DollarSign size={24} />
              </div>
              <div className="card-content">
                <div className="card-label">Total Revenue</div>
                <div className="card-value">${summary.totalRevenue.toFixed(2)}</div>
              </div>
            </div>

            <div className="summary-card bookings">
              <div className="card-icon">
                <Calendar size={24} />
              </div>
              <div className="card-content">
                <div className="card-label">Total Bookings</div>
                <div className="card-value">{summary.totalBookings}</div>
                <div className="card-subtitle">
                  {summary.checkIns} Check-ins, {summary.checkOuts} Check-outs
                </div>
              </div>
            </div>

            <div className="summary-card payments">
              <div className="card-icon">
                <FileText size={24} />
              </div>
              <div className="card-content">
                <div className="card-label">Total Payments</div>
                <div className="card-value">{summary.totalPayments}</div>
                <div className="card-subtitle">
                  ${summary.cashPayments.toFixed(2)} Cash, ${summary.cardPayments.toFixed(2)} Card
                </div>
              </div>
            </div>

            <div className="summary-card occupancy">
              <div className="card-icon">
                <TrendingUp size={24} />
              </div>
              <div className="card-content">
                <div className="card-label">Occupancy Rate</div>
                <div className="card-value">{summary.occupancyRate.toFixed(1)}%</div>
                <div className="card-subtitle">
                  Avg Rate: ${summary.averageRoomRate.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Payment Breakdown */}
          <div className="payment-breakdown">
            <h3>Payment Breakdown</h3>
            <div className="breakdown-grid">
              <div className="breakdown-item">
                <div className="breakdown-label">Cash</div>
                <div className="breakdown-value">${summary.cashPayments.toFixed(2)}</div>
              </div>
              <div className="breakdown-item">
                <div className="breakdown-label">Card/Online</div>
                <div className="breakdown-value">${summary.cardPayments.toFixed(2)}</div>
              </div>
              <div className="breakdown-item">
                <div className="breakdown-label">Other</div>
                <div className="breakdown-value">${summary.otherPayments.toFixed(2)}</div>
              </div>
              <div className="breakdown-item total">
                <div className="breakdown-label">Total</div>
                <div className="breakdown-value">${summary.totalRevenue.toFixed(2)}</div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="eod-actions">
            <button 
              className="btn-secondary" 
              onClick={generateEndOfDayReport}
            >
              <Download size={18} />
              Download Report (PDF)
            </button>
            <button 
              className="btn-secondary" 
              onClick={() => window.print()}
            >
              <Printer size={18} />
              Print Report
            </button>
            {canCloseDay && (
              <button 
                className="btn-primary close-day-btn" 
                onClick={() => setShowCloseConfirmation(true)}
                disabled={isClosing}
              >
                <CheckCircle size={18} />
                Close Day
              </button>
            )}
            {isDayClosed && (
              <div className="closed-indicator">
                <CheckCircle size={18} />
                Day Closed
              </div>
            )}
          </div>

          {/* Transactions Table */}
          {transactions.length > 0 && (
            <div className="transactions-section">
              <h3>Daily Transactions</h3>
              <div className="transactions-table-container">
                <table className="transactions-table">
                  <thead>
                    <tr>
                      <th>Type</th>
                      <th>Description</th>
                      <th>Amount</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((transaction) => (
                      <tr key={transaction.id}>
                        <td>
                          <span className="transaction-type">{transaction.type}</span>
                        </td>
                        <td>{transaction.description}</td>
                        <td>
                          <strong className="amount-positive">
                            ${transaction.amount.toFixed(2)}
                          </strong>
                        </td>
                        <td>
                          <span className={`status-badge status-${transaction.status}`}>
                            {transaction.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {!summary && !loading && (
        <div className="no-data">
          <AlertTriangle size={48} />
          <p>No data available for the selected date</p>
        </div>
      )}

      {/* Close Day Confirmation Modal */}
      {showCloseConfirmation && summary && (
        <div className="modal-overlay" onClick={() => setShowCloseConfirmation(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Close Day Confirmation</h3>
              <button className="modal-close" onClick={() => setShowCloseConfirmation(false)}>×</button>
            </div>
            <div className="close-confirmation-content">
              <AlertTriangle size={48} className="warning-icon" />
              <p>Are you sure you want to close the day for <strong>{new Date(selectedDate).toLocaleDateString()}</strong>?</p>
              
              <div className="close-summary">
                <h4>Summary:</h4>
                <ul>
                  <li>Total Revenue: <strong>${summary.totalRevenue.toFixed(2)}</strong></li>
                  <li>Total Bookings: <strong>{summary.totalBookings}</strong></li>
                  <li>Total Payments: <strong>{summary.totalPayments}</strong></li>
                  <li>Check-Ins: <strong>{summary.checkIns}</strong></li>
                  <li>Check-Outs: <strong>{summary.checkOuts}</strong></li>
                </ul>
              </div>

              <p className="warning-text">
                Once closed, this day cannot be reopened. Make sure all transactions are correct.
              </p>

              <div className="modal-actions">
                <button 
                  className="btn-secondary" 
                  onClick={() => setShowCloseConfirmation(false)}
                >
                  Cancel
                </button>
                <button 
                  className="btn-primary" 
                  onClick={handleCloseDay}
                  disabled={isClosing}
                >
                  {isClosing ? 'Closing...' : 'Confirm & Close Day'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

