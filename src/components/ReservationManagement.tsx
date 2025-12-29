import { useState, useEffect, useRef } from 'react';
import { Calendar, Search, Filter, Plus, LogIn, LogOut, User, Phone, Mail, Eye, Edit, MoreVertical, Users, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from '../components/Alert';
import CustomSelect from './CustomSelect';
import './ReservationManagement.css';

interface Reservation {
  id: string;
  guest_name: string;
  guest_email?: string;
  guest_phone?: string;
  room_id: number;
  room_number?: string;
  check_in: string;
  check_out: string;
  number_of_guests: number;
  status: 'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';
  total_amount: number;
  payment_status: 'pending' | 'paid' | 'refunded';
  special_requests?: string;
  client_id?: number;
}

interface Room {
  id: string;
  room_number: string;
  room_type: string;
  price_per_night: number;
  status: string;
}

export default function ReservationManagement() {
  const { hotel } = useAuth();
  const { alerts, success, error, removeAlert } = useAlert();
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<'all' | 'arrivals' | 'departures' | 'inhouse' | 'pending'>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingReservation, setEditingReservation] = useState<Reservation | null>(null);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  const [showActionMenu, setShowActionMenu] = useState<string | null>(null);
  const [clientSearchTerm, setClientSearchTerm] = useState('');
  const [clientSearchResults, setClientSearchResults] = useState<any[]>([]);
  const [showClientSearch, setShowClientSearch] = useState(false);
  const [selectedClient, setSelectedClient] = useState<any | null>(null);
  const clientSearchRef = useRef<HTMLDivElement>(null);
  const [formData, setFormData] = useState({
    client_id: '',
    guest_name: '',
    guest_email: '',
    guest_phone: '',
    room_id: '',
    check_in: '',
    check_out: '',
    number_of_guests: 1,
    special_requests: '',
    status: 'pending' as 'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled',
    payment_status: 'pending' as 'pending' | 'paid' | 'refunded',
  });

  useEffect(() => {
    loadReservations();
    loadRooms();
    loadClients();
  }, [hotel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (clientSearchRef.current && !clientSearchRef.current.contains(event.target as Node)) {
        setShowClientSearch(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadReservations = async () => {
    try {
      setLoading(true);
      const response = await api.getBookings();
      if (response.success && response.data) {
        // Ensure data is an array and convert numeric fields
        const reservationsData = Array.isArray(response.data) 
          ? response.data.map((reservation: any) => ({
              ...reservation,
              id: reservation.id.toString(),
              room_id: parseInt(reservation.room_id) || 0,
              total_amount: parseFloat(reservation.total_amount) || 0,
              number_of_guests: parseInt(reservation.number_of_guests) || 1,
            }))
          : [];
        setReservations(reservationsData);
      }
    } catch (error) {
      console.error('Failed to load reservations:', error);
      setReservations([]);
    } finally {
      setLoading(false);
    }
  };

  const loadRooms = async () => {
    try {
      const response = await api.getRooms();
      if (response.success && response.data) {
        // Ensure data is an array and convert IDs to strings for consistency
        const roomsData = Array.isArray(response.data) 
          ? response.data.map((room: any) => ({
              ...room,
              id: room.id.toString(), // Ensure ID is string
            }))
          : [];
        // Filter to only show available rooms (not occupied or maintenance)
        const availableRooms = roomsData.filter((room: any) => 
          room.status !== 'occupied' && room.status !== 'maintenance'
        );
        setRooms(availableRooms);
        console.log('Loaded rooms:', availableRooms);
      }
    } catch (error) {
      console.error('Failed to load rooms:', error);
      setRooms([]); // Set empty array on error
    }
  };

  const loadClients = async () => {
    try {
      const response = await api.getClients();
      if (response.success && response.data) {
        setClients(Array.isArray(response.data) ? response.data : []);
      }
    } catch (err: any) {
      console.error('Failed to load clients:', err);
      setClients([]);
    }
  };

  const searchClients = async (query: string) => {
    if (query.length < 2) {
      setClientSearchResults([]);
      return;
    }

    try {
      const response = await api.searchClients(query);
      if (response.success && response.data) {
        setClientSearchResults(Array.isArray(response.data) ? response.data : []);
      }
    } catch (err) {
      console.error('Failed to search clients:', err);
      setClientSearchResults([]);
    }
  };

  const handleClientSelect = (client: any) => {
    setSelectedClient(client);
    setFormData({
      ...formData,
      client_id: client.id.toString(),
      guest_name: `${client.first_name} ${client.last_name}`,
      guest_email: client.email || '',
      guest_phone: client.phone || '',
    });
    setClientSearchTerm('');
    setShowClientSearch(false);
  };

  const handleClientSearchChange = (value: string) => {
    setClientSearchTerm(value);
    if (value.length >= 2) {
      searchClients(value);
      setShowClientSearch(true);
    } else {
      setClientSearchResults([]);
      setShowClientSearch(false);
    }
  };

  const clearClientSelection = () => {
    setSelectedClient(null);
    setFormData({
      ...formData,
      client_id: '',
      guest_name: '',
      guest_email: '',
      guest_phone: '',
    });
    setClientSearchTerm('');
  };

  const filteredReservations = reservations.filter(reservation => {
    const matchesSearch = 
      reservation.guest_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reservation.guest_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      reservation.guest_phone?.includes(searchTerm) ||
      reservation.room_number?.includes(searchTerm);

    const matchesStatus = filterStatus === 'all' || reservation.status === filterStatus;
    
    const today = new Date().toISOString().split('T')[0];
    let matchesType = true;
    
    if (filterType === 'arrivals') {
      matchesType = reservation.check_in === today && reservation.status !== 'checked_in';
    } else if (filterType === 'departures') {
      matchesType = reservation.check_out === today && reservation.status === 'checked_in';
    } else if (filterType === 'inhouse') {
      matchesType = reservation.status === 'checked_in';
    } else if (filterType === 'pending') {
      matchesType = reservation.status === 'pending';
    }

    return matchesSearch && matchesStatus && matchesType;
  });

  const resetForm = () => {
    setFormData({
      client_id: '',
      guest_name: '',
      guest_email: '',
      guest_phone: '',
      room_id: '',
      check_in: '',
      check_out: '',
      number_of_guests: 1,
      special_requests: '',
      status: 'pending',
      payment_status: 'pending',
    });
    setEditingReservation(null);
    setSelectedClient(null);
    setClientSearchTerm('');
  };

  const openEditModal = (reservation: Reservation) => {
    setEditingReservation(reservation);
    setFormData({
      guest_name: reservation.guest_name,
      guest_email: reservation.guest_email || '',
      guest_phone: reservation.guest_phone || '',
      room_id: reservation.room_id.toString(),
      check_in: reservation.check_in,
      check_out: reservation.check_out,
      number_of_guests: reservation.number_of_guests,
      special_requests: reservation.special_requests || '',
      status: reservation.status,
      payment_status: reservation.payment_status,
    });
    setShowModal(true);
    setShowActionMenu(null);
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.room_id || !formData.check_in || !formData.check_out) {
      error('Please fill in all required fields');
      return;
    }

    try {
      // Find room by ID (handle both string and number comparison)
      const selectedRoom = rooms.find(r => 
        r.id.toString() === formData.room_id.toString() || 
        parseInt(r.id.toString()) === parseInt(formData.room_id)
      );
      
      if (!selectedRoom) {
        error('Room not found. Please select a room from the list.');
        return;
      }

      const checkIn = new Date(formData.check_in);
      const checkOut = new Date(formData.check_out);
      
      if (checkOut <= checkIn) {
        error('Check-out date must be after check-in date');
        return;
      }
      
      const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
      const totalAmount = nights * selectedRoom.price_per_night;

      if (editingReservation) {
        // Update existing reservation
        const updateData: any = {
          id: editingReservation.id,
          guest_name: formData.guest_name,
          guest_email: formData.guest_email || undefined,
          guest_phone: formData.guest_phone || undefined,
          check_in: formData.check_in,
          check_out: formData.check_out,
          number_of_guests: formData.number_of_guests,
          special_requests: formData.special_requests || undefined,
          status: formData.status,
          payment_status: formData.payment_status,
        };

        // Only update room_id and total_amount if room changed
        if (formData.room_id !== editingReservation.room_id.toString()) {
          const selectedRoom = rooms.find(r => 
            r.id.toString() === formData.room_id.toString() || 
            parseInt(r.id.toString()) === parseInt(formData.room_id)
          );
          if (selectedRoom) {
            updateData.room_id = parseInt(formData.room_id);
            const checkIn = new Date(formData.check_in);
            const checkOut = new Date(formData.check_out);
            const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
            updateData.total_amount = nights * selectedRoom.price_per_night;
          }
        } else {
          // Recalculate total if dates changed but room didn't
          const checkIn = new Date(formData.check_in);
          const checkOut = new Date(formData.check_out);
          const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
          const selectedRoom = rooms.find(r => 
            r.id.toString() === formData.room_id.toString() || 
            parseInt(r.id.toString()) === parseInt(formData.room_id)
          );
          if (selectedRoom) {
            updateData.total_amount = nights * selectedRoom.price_per_night;
          }
        }

        const response = await api.updateBooking(updateData);

        if (response.success) {
          success('Reservation updated successfully!');
          setShowModal(false);
          resetForm();
          loadReservations();
        }
      } else {
        // Create new reservation
        const response = await api.createBooking({
          room_id: parseInt(formData.room_id),
          client_id: formData.client_id ? parseInt(formData.client_id) : undefined,
          guest_name: formData.guest_name,
          guest_email: formData.guest_email || undefined,
          guest_phone: formData.guest_phone || undefined,
          check_in: formData.check_in,
          check_out: formData.check_out,
          number_of_guests: formData.number_of_guests,
          total_amount: totalAmount,
          status: formData.status,
          payment_status: formData.payment_status,
          special_requests: formData.special_requests || undefined,
        });

        if (response.success) {
          success('Reservation created successfully!');
          setShowModal(false);
          resetForm();
          loadReservations();
        }
      }
    } catch (error: any) {
      const errorMessage = error.message || `Failed to ${editingReservation ? 'update' : 'create'} reservation`;
      console.error('Reservation error:', error);
      error(errorMessage);
    }
  };

  const handleStatusChange = async (reservationId: string, newStatus: 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled') => {
    try {
      // Update booking status via API
      const response = await api.updateBooking({ id: reservationId, status: newStatus });
      if (response.success) {
        success(`Reservation ${newStatus.replace('_', ' ')} successfully`);
        loadReservations();
      }
    } catch (error: any) {
      error(error.message || 'Failed to update reservation status');
    }
  };

  const getStatusColor = (status: Reservation['status']) => {
    switch (status) {
      case 'confirmed': return '#22c55e';
      case 'pending': return '#f59e0b';
      case 'checked_in': return '#3b82f6';
      case 'checked_out': return '#6366f1';
      case 'cancelled': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getStatusLabel = (status: Reservation['status']) => {
    switch (status) {
      case 'confirmed': return 'Confirmed';
      case 'pending': return 'Pending';
      case 'checked_in': return 'Checked In';
      case 'checked_out': return 'Checked Out';
      case 'cancelled': return 'Cancelled';
      default: return status;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const availableRooms = rooms.filter(room => room.status === 'available');

  return (
    <div className="reservation-management">
      <AlertContainer alerts={alerts} onRemove={removeAlert} />
      
      <div className="reservation-header">
        <div>
          <h2>Reservation Management</h2>
          <p>Manage all hotel reservations and bookings</p>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={18} />
          New Reservation
        </button>
      </div>

      <div className="reservation-filters">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by guest name, email, phone, or room..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="filter-group">
          <Filter size={18} />
          <CustomSelect
            value={filterType}
            onChange={(value) => setFilterType(value as any)}
            options={[
              { value: 'all', label: 'All Reservations' },
              { value: 'arrivals', label: "Today's Arrivals" },
              { value: 'departures', label: "Today's Departures" },
              { value: 'inhouse', label: 'In House' },
              { value: 'pending', label: 'Pending' },
            ]}
            placeholder="Filter by type"
          />
        </div>

        <div className="filter-group">
          <CustomSelect
            value={filterStatus}
            onChange={(value) => setFilterStatus(value)}
            options={[
              { value: 'all', label: 'All Status' },
              { value: 'pending', label: 'Pending' },
              { value: 'confirmed', label: 'Confirmed' },
              { value: 'checked_in', label: 'Checked In' },
              { value: 'checked_out', label: 'Checked Out' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
            placeholder="Filter by status"
          />
        </div>
      </div>

      {loading ? (
        <div className="loading-state">Loading reservations...</div>
      ) : (
        <div className="reservations-table-container">
          <table className="reservations-table">
            <thead>
              <tr>
                <th>Guest Name</th>
                <th>Contact</th>
                <th>Room</th>
                <th>Check In</th>
                <th>Check Out</th>
                <th>Guests</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Payment</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredReservations.length === 0 ? (
                <tr>
                  <td colSpan={10} className="no-data">
                    No reservations found
                  </td>
                </tr>
              ) : (
                filteredReservations.map((reservation) => (
                  <tr key={reservation.id}>
                    <td>
                      <div className="guest-info">
                        <User size={16} />
                        <span>{reservation.guest_name}</span>
                      </div>
                    </td>
                    <td>
                      <div className="contact-info">
                        {reservation.guest_email && (
                          <div className="contact-item">
                            <Mail size={14} />
                            <span>{reservation.guest_email}</span>
                          </div>
                        )}
                        {reservation.guest_phone && (
                          <div className="contact-item">
                            <Phone size={14} />
                            <span>{reservation.guest_phone}</span>
                          </div>
                        )}
                      </div>
                    </td>
                    <td>{reservation.room_number || `Room ${reservation.room_id}`}</td>
                    <td>{formatDate(reservation.check_in)}</td>
                    <td>{formatDate(reservation.check_out)}</td>
                    <td>{reservation.number_of_guests}</td>
                    <td>${Number(reservation.total_amount || 0).toFixed(2)}</td>
                    <td>
                      <span 
                        className="status-badge" 
                        style={{ backgroundColor: getStatusColor(reservation.status) }}
                      >
                        {getStatusLabel(reservation.status)}
                      </span>
                    </td>
                    <td>
                      <span className={`payment-status ${reservation.payment_status}`}>
                        {reservation.payment_status}
                      </span>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          className="action-btn edit"
                          onClick={() => openEditModal(reservation)}
                          title="Edit Reservation"
                        >
                          <Edit size={16} />
                        </button>
                        <div className="action-menu-wrapper">
                          <button
                            className="action-btn menu"
                            onClick={() => setShowActionMenu(showActionMenu === reservation.id ? null : reservation.id)}
                            title="More Options"
                          >
                            <MoreVertical size={16} />
                          </button>
                          {showActionMenu === reservation.id && (
                            <>
                              <div className="action-menu-backdrop" onClick={() => setShowActionMenu(null)}></div>
                              <div className="action-menu">
                                <button
                                  className="menu-item"
                                  onClick={() => {
                                    handleStatusChange(reservation.id, 'confirmed');
                                    setShowActionMenu(null);
                                  }}
                                  disabled={reservation.status === 'confirmed'}
                                >
                                  Confirm
                                </button>
                                <button
                                  className="menu-item"
                                  onClick={() => {
                                    handleStatusChange(reservation.id, 'checked_in');
                                    setShowActionMenu(null);
                                  }}
                                  disabled={reservation.status === 'checked_in'}
                                >
                                  Check In
                                </button>
                                <button
                                  className="menu-item"
                                  onClick={() => {
                                    handleStatusChange(reservation.id, 'checked_out');
                                    setShowActionMenu(null);
                                  }}
                                  disabled={reservation.status === 'checked_out'}
                                >
                                  Check Out
                                </button>
                                <button
                                  className="menu-item danger"
                                  onClick={() => {
                                    handleStatusChange(reservation.id, 'cancelled');
                                    setShowActionMenu(null);
                                  }}
                                  disabled={reservation.status === 'cancelled'}
                                >
                                  Cancel
                                </button>
                                <div className="menu-divider"></div>
                                <button
                                  className="menu-item"
                                  onClick={async () => {
                                    try {
                                      await api.updateBooking({ id: reservation.id, payment_status: 'paid' });
                                      success('Payment status updated');
                                      loadReservations();
                                    } catch (err: any) {
                                      error(err.message || 'Failed to update payment status');
                                    }
                                    setShowActionMenu(null);
                                  }}
                                  disabled={reservation.payment_status === 'paid'}
                                >
                                  Mark as Paid
                                </button>
                                <button
                                  className="menu-item"
                                  onClick={() => {
                                    setSelectedReservation(reservation);
                                    setShowActionMenu(null);
                                  }}
                                >
                                  View Details
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => { setShowModal(false); resetForm(); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingReservation ? 'Edit Reservation' : 'New Reservation'}</h3>
              <button className="modal-close" onClick={() => { setShowModal(false); resetForm(); }}>×</button>
            </div>
            <form onSubmit={handleCreateReservation} className="reservation-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Guest Name *</label>
                  <input
                    type="text"
                    value={formData.guest_name}
                    onChange={(e) => setFormData({ ...formData, guest_name: e.target.value })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Number of Guests *</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.number_of_guests}
                    onChange={(e) => setFormData({ ...formData, number_of_guests: parseInt(e.target.value) })}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    value={formData.guest_email}
                    onChange={(e) => setFormData({ ...formData, guest_email: e.target.value })}
                    disabled={!!selectedClient}
                  />
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="tel"
                    value={formData.guest_phone}
                    onChange={(e) => setFormData({ ...formData, guest_phone: e.target.value })}
                    disabled={!!selectedClient}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Room *</label>
                  <CustomSelect
                    value={formData.room_id}
                    onChange={(value) => setFormData({ ...formData, room_id: value })}
                    options={[
                      { value: '', label: 'Select Room' },
                      ...availableRooms.map(room => ({
                        value: room.id,
                        label: `${room.room_number} - ${room.room_type} ($${room.price_per_night}/night)`
                      }))
                    ]}
                    placeholder="Select Room"
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Check In Date *</label>
                  <input
                    type="date"
                    value={formData.check_in}
                    onChange={(e) => setFormData({ ...formData, check_in: e.target.value })}
                    min={new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Check Out Date *</label>
                  <input
                    type="date"
                    value={formData.check_out}
                    onChange={(e) => setFormData({ ...formData, check_out: e.target.value })}
                    min={formData.check_in || new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Special Requests</label>
                <textarea
                  value={formData.special_requests}
                  onChange={(e) => setFormData({ ...formData, special_requests: e.target.value })}
                  rows={3}
                />
              </div>

              {editingReservation && (
                <div className="form-row">
                  <div className="form-group">
                    <label>Status</label>
                    <CustomSelect
                      value={formData.status}
                      onChange={(value) => setFormData({ ...formData, status: value as any })}
                      options={[
                        { value: 'pending', label: 'Pending' },
                        { value: 'confirmed', label: 'Confirmed' },
                        { value: 'checked_in', label: 'Checked In' },
                        { value: 'checked_out', label: 'Checked Out' },
                        { value: 'cancelled', label: 'Cancelled' },
                      ]}
                      placeholder="Select Status"
                    />
                  </div>
                  <div className="form-group">
                    <label>Payment Status</label>
                    <CustomSelect
                      value={formData.payment_status}
                      onChange={(value) => setFormData({ ...formData, payment_status: value as any })}
                      options={[
                        { value: 'pending', label: 'Pending' },
                        { value: 'paid', label: 'Paid' },
                        { value: 'refunded', label: 'Refunded' },
                      ]}
                      placeholder="Select Payment Status"
                    />
                  </div>
                </div>
              )}

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => { setShowModal(false); resetForm(); }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingReservation ? 'Update Reservation' : 'Create Reservation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {selectedReservation && (
        <div className="modal-overlay" onClick={() => setSelectedReservation(null)}>
          <div className="modal-content details-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Reservation Details</h3>
              <button className="modal-close" onClick={() => setSelectedReservation(null)}>×</button>
            </div>
            <div className="reservation-details">
              <div className="detail-section">
                <h4>Guest Information</h4>
                <div className="detail-item">
                  <strong>Name:</strong> {selectedReservation.guest_name}
                </div>
                {selectedReservation.guest_email && (
                  <div className="detail-item">
                    <strong>Email:</strong> {selectedReservation.guest_email}
                  </div>
                )}
                {selectedReservation.guest_phone && (
                  <div className="detail-item">
                    <strong>Phone:</strong> {selectedReservation.guest_phone}
                  </div>
                )}
                <div className="detail-item">
                  <strong>Number of Guests:</strong> {selectedReservation.number_of_guests}
                </div>
              </div>

              <div className="detail-section">
                <h4>Booking Information</h4>
                <div className="detail-item">
                  <strong>Room:</strong> {selectedReservation.room_number || `Room ${selectedReservation.room_id}`}
                </div>
                <div className="detail-item">
                  <strong>Check In:</strong> {formatDate(selectedReservation.check_in)}
                </div>
                <div className="detail-item">
                  <strong>Check Out:</strong> {formatDate(selectedReservation.check_out)}
                </div>
                <div className="detail-item">
                  <strong>Total Amount:</strong> ${Number(selectedReservation.total_amount || 0).toFixed(2)}
                </div>
              </div>

              <div className="detail-section">
                <h4>Status</h4>
                <div className="detail-item">
                  <strong>Reservation Status:</strong>
                  <span 
                    className="status-badge" 
                    style={{ backgroundColor: getStatusColor(selectedReservation.status) }}
                  >
                    {getStatusLabel(selectedReservation.status)}
                  </span>
                </div>
                <div className="detail-item">
                  <strong>Payment Status:</strong>
                  <span className={`payment-status ${selectedReservation.payment_status}`}>
                    {selectedReservation.payment_status}
                  </span>
                </div>
              </div>

              {selectedReservation.special_requests && (
                <div className="detail-section">
                  <h4>Special Requests</h4>
                  <p>{selectedReservation.special_requests}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

