import { useState, useEffect } from 'react';
import { FileText, Settings, StickyNote, Download, BarChart3, Calendar, DollarSign, TrendingUp, Save, Plus, Edit, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from './Alert';
import jsPDF from 'jspdf';
import './MiscellaneousManagement.css';

// interface Report {
//   id: string;
//   type: 'revenue' | 'occupancy' | 'guests' | 'bookings';
//   title: string;
//   period: string;
//   data: any;
//   created_at: string;
// }

interface Note {
  id: string;
  title: string;
  content: string;
  priority: 'low' | 'medium' | 'high';
  created_at: string;
  updated_at: string;
}

interface Setting {
  key: string;
  value: string;
  label: string;
  type: 'text' | 'number' | 'boolean' | 'select';
  options?: string[];
}

export default function MiscellaneousManagement() {
  const { hotel } = useAuth();
  const { alerts, success, error, removeAlert } = useAlert();
  const [activeTab, setActiveTab] = useState<'reports' | 'settings' | 'notes' | 'utilities'>('reports');
  // const [reports, setReports] = useState<Report[]>([]); // Reserved for future use
  const [notes, setNotes] = useState<Note[]>([]);
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [noteForm, setNoteForm] = useState({
    title: '',
    content: '',
    priority: 'medium' as Note['priority'],
  });
  const [reportPeriod, setReportPeriod] = useState<'today' | 'week' | 'month' | 'year'>('month');
  const [reportData, setReportData] = useState<any>(null);

  useEffect(() => {
    loadNotes();
    loadSettings();
  }, [hotel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeTab === 'reports') {
      generateReport();
    }
  }, [activeTab, reportPeriod]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadNotes = async () => {
    try {
      // For now, load from localStorage. In production, this would be an API call
      const savedNotes = localStorage.getItem(`hotel_notes_${hotel?.id}`);
      if (savedNotes) {
        setNotes(JSON.parse(savedNotes));
      }
    } catch (err) {
      console.error('Failed to load notes:', err);
    }
  };

  const saveNotes = (updatedNotes: Note[]) => {
    localStorage.setItem(`hotel_notes_${hotel?.id}`, JSON.stringify(updatedNotes));
    setNotes(updatedNotes);
  };

  const loadSettings = () => {
    // Default settings
    const defaultSettings: Setting[] = [
      { key: 'currency', value: 'USD', label: 'Currency', type: 'select', options: ['USD', 'EUR', 'GBP', 'JPY', 'CAD'] },
      { key: 'date_format', value: 'MM/DD/YYYY', label: 'Date Format', type: 'select', options: ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD'] },
      { key: 'timezone', value: 'UTC', label: 'Timezone', type: 'select', options: ['UTC', 'EST', 'PST', 'GMT', 'CET'] },
      { key: 'auto_backup', value: 'true', label: 'Auto Backup', type: 'boolean' },
      { key: 'email_notifications', value: 'true', label: 'Email Notifications', type: 'boolean' },
    ];
    
    // Load saved settings from localStorage
    const savedSettings = localStorage.getItem(`hotel_settings_${hotel?.id}`);
    if (savedSettings) {
      const parsed = JSON.parse(savedSettings);
      setSettings(parsed.map((s: Setting) => ({ ...defaultSettings.find(d => d.key === s.key), ...s })));
    } else {
      setSettings(defaultSettings);
    }
  };

  const generateReport = async () => {
    try {
      setLoading(true);
      // Generate report data based on period
      const today = new Date();
      let startDate: Date;
      
      switch (reportPeriod) {
        case 'today':
          startDate = new Date(today);
          break;
        case 'week':
          startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startDate = new Date(today.getFullYear(), today.getMonth(), 1);
          break;
        case 'year':
          startDate = new Date(today.getFullYear(), 0, 1);
          break;
      }

      // Fetch bookings and payments for the period
      const bookingsResponse = await api.getBookings();
      const paymentsResponse = await api.getPayments(undefined, undefined, startDate.toISOString().split('T')[0], today.toISOString().split('T')[0]);

      const bookings = bookingsResponse.success && Array.isArray(bookingsResponse.data) ? bookingsResponse.data : [];
      const payments = paymentsResponse.success && Array.isArray(paymentsResponse.data) ? paymentsResponse.data : [];

      // Calculate statistics
      const totalRevenue = Array.isArray(payments)
        ? payments
            .filter((p: any) => p.status === 'completed')
            .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0)
        : 0;

      const totalBookings = Array.isArray(bookings) ? bookings.length : 0;
      const confirmedBookings = Array.isArray(bookings) 
        ? bookings.filter((b: any) => b.status === 'confirmed' || b.status === 'checked_in').length 
        : 0;
      const cancelledBookings = Array.isArray(bookings)
        ? bookings.filter((b: any) => b.status === 'cancelled').length
        : 0;

      // Get rooms data
      const roomsResponse = await api.getRooms();
      const rooms = roomsResponse.success && Array.isArray(roomsResponse.data) ? roomsResponse.data : [];
      const totalRooms = Array.isArray(rooms) ? rooms.length : 0;
      const occupiedRooms = Array.isArray(bookings)
        ? bookings.filter((b: any) => b.status === 'checked_in').length
        : 0;
      const occupancyRate = totalRooms > 0 ? (occupiedRooms / totalRooms) * 100 : 0;

      setReportData({
        period: reportPeriod,
        revenue: totalRevenue,
        bookings: totalBookings,
        confirmedBookings,
        cancelledBookings,
        occupancyRate,
        totalRooms,
        occupiedRooms,
      });
    } catch (err) {
      console.error('Failed to generate report:', err);
      error('Failed to generate report');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNote = () => {
    if (!noteForm.title || !noteForm.content) {
      error('Please fill in title and content');
      return;
    }

    const updatedNotes = [...notes];
    
    if (editingNote) {
      const index = updatedNotes.findIndex(n => n.id === editingNote.id);
      updatedNotes[index] = {
        ...editingNote,
        ...noteForm,
        updated_at: new Date().toISOString(),
      };
      success('Note updated successfully!');
    } else {
      const newNote: Note = {
        id: Date.now().toString(),
        ...noteForm,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      updatedNotes.push(newNote);
      success('Note created successfully!');
    }

    saveNotes(updatedNotes);
    setShowNoteModal(false);
    setEditingNote(null);
    setNoteForm({ title: '', content: '', priority: 'medium' });
  };

  const handleDeleteNote = (noteId: string) => {
    const updatedNotes = notes.filter(n => n.id !== noteId);
    saveNotes(updatedNotes);
    success('Note deleted successfully!');
  };

  const handleEditNote = (note: Note) => {
    setEditingNote(note);
    setNoteForm({
      title: note.title,
      content: note.content,
      priority: note.priority,
    });
    setShowNoteModal(true);
  };

  const handleSettingChange = (key: string, value: string) => {
    const updatedSettings = settings.map(s => 
      s.key === key ? { ...s, value } : s
    );
    setSettings(updatedSettings);
    localStorage.setItem(`hotel_settings_${hotel?.id}`, JSON.stringify(updatedSettings));
    success('Setting saved successfully!');
  };

  const exportData = async (type: 'bookings' | 'payments' | 'rooms' | 'all') => {
    try {
      setLoading(true);
      const doc = new jsPDF();
      let yPosition = 20;
      const pageHeight = doc.internal.pageSize.height;
      const margin = 20;
      const lineHeight = 7;
      let filename = '';

      // Set font
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text(`${hotel?.name || 'Hotel'} - Data Export`, margin, yPosition);
      yPosition += 10;

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(`Generated: ${new Date().toLocaleString()}`, margin, yPosition);
      yPosition += 10;

      // Helper function to add a new page if needed
      const checkPageBreak = (requiredSpace: number) => {
        if (yPosition + requiredSpace > pageHeight - margin) {
          doc.addPage();
          yPosition = margin;
          return true;
        }
        return false;
      };

      // Helper function to add a section header
      const addSectionHeader = (title: string) => {
        checkPageBreak(15);
        yPosition += 5;
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(title, margin, yPosition);
        yPosition += 8;
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
      };

      // Helper function to add table data
      const addTableRow = (columns: string[], widths: number[], isHeader = false) => {
        checkPageBreak(10);
        if (isHeader) {
          doc.setFont('helvetica', 'bold');
          doc.setFillColor(240, 240, 240);
          doc.rect(margin, yPosition - 5, doc.internal.pageSize.width - 2 * margin, 8, 'F');
        } else {
          doc.setFont('helvetica', 'normal');
        }

        let xPos = margin;
        columns.forEach((text, index) => {
          doc.text(text, xPos, yPosition, { maxWidth: widths[index] });
          xPos += widths[index];
        });
        yPosition += lineHeight;
      };

      // Export Bookings
      if (type === 'bookings' || type === 'all') {
        const bookingsResponse = await api.getBookings();
        if (bookingsResponse.success && bookingsResponse.data && Array.isArray(bookingsResponse.data)) {
          addSectionHeader('Bookings');
          const bookings = bookingsResponse.data;
          
          // Table headers
          addTableRow(
            ['Guest', 'Room', 'Check In', 'Check Out', 'Status', 'Amount'],
            [40, 30, 35, 35, 25, 25],
            true
          );

          // Table rows
          bookings.forEach((booking: any) => {
            const checkIn = booking.check_in ? new Date(booking.check_in).toLocaleDateString() : 'N/A';
            const checkOut = booking.check_out ? new Date(booking.check_out).toLocaleDateString() : 'N/A';
            const amount = booking.total_amount ? `$${Number(booking.total_amount).toFixed(2)}` : '$0.00';
            
            addTableRow(
              [
                booking.guest_name || 'N/A',
                booking.room_number || `Room ${booking.room_id || 'N/A'}`,
                checkIn,
                checkOut,
                booking.status || 'N/A',
                amount
              ],
              [40, 30, 35, 35, 25, 25]
            );
          });

          filename += 'bookings_';
        }
      }

      // Export Payments
      if (type === 'payments' || type === 'all') {
        const paymentsResponse = await api.getPayments();
        if (paymentsResponse.success && paymentsResponse.data && Array.isArray(paymentsResponse.data)) {
          addSectionHeader('Payments');
          const payments = paymentsResponse.data;
          
          // Table headers
          addTableRow(
            ['Receipt #', 'Guest', 'Amount', 'Method', 'Status', 'Date'],
            [35, 40, 30, 30, 25, 30],
            true
          );

          // Table rows
          payments.forEach((payment: any) => {
            const date = payment.processed_at || payment.created_at;
            const formattedDate = date ? new Date(date).toLocaleDateString() : 'N/A';
            
            addTableRow(
              [
                payment.receipt_number || 'N/A',
                payment.guest_name || 'N/A',
                `$${Number(payment.amount || 0).toFixed(2)}`,
                payment.payment_method || 'N/A',
                payment.status || 'N/A',
                formattedDate
              ],
              [35, 40, 30, 30, 25, 30]
            );
          });

          filename += 'payments_';
        }
      }

      // Export Rooms
      if (type === 'rooms' || type === 'all') {
        const roomsResponse = await api.getRooms();
        if (roomsResponse.success && roomsResponse.data && Array.isArray(roomsResponse.data)) {
          addSectionHeader('Rooms');
          const rooms = roomsResponse.data;
          
          // Table headers
          addTableRow(
            ['Room #', 'Type', 'Price/Night', 'Status'],
            [40, 50, 40, 40],
            true
          );

          // Table rows
          rooms.forEach((room: any) => {
            addTableRow(
              [
                room.room_number || 'N/A',
                room.room_type || 'N/A',
                `$${Number(room.price_per_night || 0).toFixed(2)}`,
                room.status || 'N/A'
              ],
              [40, 50, 40, 40]
            );
          });

          filename += 'rooms_';
        }
      }

      if (type === 'all') {
        filename = 'hotel_data_';
      }

      // Save PDF
      const dateStr = new Date().toISOString().split('T')[0];
      doc.save(`${filename}${dateStr}.pdf`);

      success('Data exported as PDF successfully!');
    } catch (err) {
      console.error('Export error:', err);
      error('Failed to export data as PDF');
    } finally {
      setLoading(false);
    }
  };


  return (
    <div className="miscellaneous-management">
      <AlertContainer alerts={alerts} onRemove={removeAlert} />
      
      <div className="misc-header">
        <div>
          <h2>Miscellaneous</h2>
          <p>Reports, settings, notes, and utilities</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="misc-tabs">
        <button
          className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          <BarChart3 size={18} />
          Reports
        </button>
        <button
          className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={18} />
          Settings
        </button>
        <button
          className={`tab-btn ${activeTab === 'notes' ? 'active' : ''}`}
          onClick={() => setActiveTab('notes')}
        >
          <StickyNote size={18} />
          Notes
        </button>
        <button
          className={`tab-btn ${activeTab === 'utilities' ? 'active' : ''}`}
          onClick={() => setActiveTab('utilities')}
        >
          <Download size={18} />
          Utilities
        </button>
      </div>

      {/* Reports Tab */}
      {activeTab === 'reports' && (
        <div className="misc-content">
          <div className="report-controls">
            <div className="period-selector">
              <label htmlFor="report-period-select">Report Period:</label>
              <select 
                id="report-period-select"
                value={reportPeriod} 
                onChange={(e) => setReportPeriod(e.target.value as any)}
                aria-label="Report Period"
              >
                <option value="today">Today</option>
                <option value="week">Last 7 Days</option>
                <option value="month">This Month</option>
                <option value="year">This Year</option>
              </select>
            </div>
            <button className="btn-secondary" onClick={generateReport}>
              <BarChart3 size={18} />
              Refresh Report
            </button>
          </div>

          {loading ? (
            <div className="loading-state">Generating Report...</div>
          ) : reportData ? (
            <div className="report-cards">
              <div className="report-card revenue">
                <div className="card-icon">
                  <DollarSign size={24} />
                </div>
                <div className="card-content">
                  <div className="card-label">Total Revenue</div>
                  <div className="card-value">${Number(reportData.revenue || 0).toFixed(2)}</div>
                </div>
              </div>

              <div className="report-card bookings">
                <div className="card-icon">
                  <Calendar size={24} />
                </div>
                <div className="card-content">
                  <div className="card-label">Total Bookings</div>
                  <div className="card-value">{reportData.bookings || 0}</div>
                  <div className="card-subtitle">
                    {reportData.confirmedBookings || 0} Confirmed, {reportData.cancelledBookings || 0} Cancelled
                  </div>
                </div>
              </div>

              <div className="report-card occupancy">
                <div className="card-icon">
                  <TrendingUp size={24} />
                </div>
                <div className="card-content">
                  <div className="card-label">Occupancy Rate</div>
                  <div className="card-value">{Number(reportData.occupancyRate || 0).toFixed(1)}%</div>
                  <div className="card-subtitle">
                    {reportData.occupiedRooms || 0} of {reportData.totalRooms || 0} Rooms
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="no-data">No report data available</div>
          )}
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <div className="misc-content">
          <div className="settings-list">
            {settings.map((setting) => (
              <div key={setting.key} className="setting-item">
                <div className="setting-label">
                  <label>{setting.label}</label>
                </div>
                <div className="setting-control">
                  {setting.type === 'boolean' ? (
                    <label className="toggle-switch">
                      <input
                        type="checkbox"
                        checked={setting.value === 'true'}
                        onChange={(e) => handleSettingChange(setting.key, e.target.checked ? 'true' : 'false')}
                        aria-label={setting.label}
                      />
                      <span className="toggle-slider"></span>
                    </label>
                  ) : setting.type === 'select' ? (
                    <select
                      value={setting.value}
                      onChange={(e) => handleSettingChange(setting.key, e.target.value)}
                      aria-label={setting.label}
                    >
                      {setting.options?.map(opt => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type={setting.type}
                      value={setting.value}
                      onChange={(e) => handleSettingChange(setting.key, e.target.value)}
                      aria-label={setting.label}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Notes Tab */}
      {activeTab === 'notes' && (
        <div className="misc-content">
          <div className="notes-header">
            <h3>Notes & Reminders</h3>
            <button className="btn-primary" onClick={() => { setEditingNote(null); setNoteForm({ title: '', content: '', priority: 'medium' }); setShowNoteModal(true); }}>
              <Plus size={18} />
              New Note
            </button>
          </div>

          <div className="notes-grid">
            {notes.length === 0 ? (
              <div className="no-data">No notes yet. Create your first note!</div>
            ) : (
              notes.map((note) => (
                <div key={note.id} className="note-card">
                  <div className="note-header">
                    <h4>{note.title}</h4>
                    <div className="note-actions">
                      <button className="icon-btn" onClick={() => handleEditNote(note)} title="Edit">
                        <Edit size={16} />
                      </button>
                      <button className="icon-btn danger" onClick={() => handleDeleteNote(note.id)} title="Delete">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="note-content">{note.content}</div>
                  <div className="note-footer">
                    <span className={`priority-badge priority-${note.priority}`}>
                      {note.priority}
                    </span>
                    <span className="note-date">
                      {new Date(note.updated_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Utilities Tab */}
      {activeTab === 'utilities' && (
        <div className="misc-content">
          <h3>Data Export</h3>
          <p className="section-description">Export your hotel data as PDF for backup or analysis</p>
          
          <div className="utility-cards">
            <div className="utility-card">
              <Calendar size={32} />
              <h4>Export Bookings</h4>
              <p>Export all booking data to JSON</p>
              <button className="btn-secondary" onClick={() => exportData('bookings')}>
                <Download size={18} />
                Export PDF
              </button>
            </div>

            <div className="utility-card">
              <DollarSign size={32} />
              <h4>Export Payments</h4>
              <p>Export all payment transactions to PDF</p>
              <button className="btn-secondary" onClick={() => exportData('payments')}>
                <Download size={18} />
                Export PDF
              </button>
            </div>

            <div className="utility-card">
              <FileText size={32} />
              <h4>Export Rooms</h4>
              <p>Export room inventory data to PDF</p>
              <button className="btn-secondary" onClick={() => exportData('rooms')}>
                <Download size={18} />
                Export PDF
              </button>
            </div>

            <div className="utility-card">
              <Download size={32} />
              <h4>Export All Data</h4>
              <p>Export complete hotel data to PDF</p>
              <button className="btn-primary" onClick={() => exportData('all')}>
                <Download size={18} />
                Export PDF All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Note Modal */}
      {showNoteModal && (
        <div className="modal-overlay" onClick={() => { setShowNoteModal(false); setEditingNote(null); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingNote ? 'Edit Note' : 'New Note'}</h3>
              <button className="modal-close" onClick={() => { setShowNoteModal(false); setEditingNote(null); }}>×</button>
            </div>
            <div className="note-form">
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  value={noteForm.title}
                  onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                  placeholder="Note title"
                />
              </div>
              <div className="form-group">
                <label>Priority</label>
                <select
                  value={noteForm.priority}
                  onChange={(e) => setNoteForm({ ...noteForm, priority: e.target.value as any })}
                  aria-label="Priority"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
              <div className="form-group">
                <label>Content *</label>
                <textarea
                  value={noteForm.content}
                  onChange={(e) => setNoteForm({ ...noteForm, content: e.target.value })}
                  rows={6}
                  placeholder="Note content..."
                />
              </div>
              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => { setShowNoteModal(false); setEditingNote(null); }}>
                  Cancel
                </button>
                <button type="button" className="btn-primary" onClick={handleSaveNote}>
                  <Save size={18} />
                  {editingNote ? 'Update Note' : 'Create Note'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

