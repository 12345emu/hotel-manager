import { useState } from 'react';
import { Calendar, Search, Filter, CheckCircle, XCircle, Clock } from 'lucide-react';
import './Management.css';

interface Booking {
  id: string;
  guestName: string;
  roomNumber: string;
  checkIn: string;
  checkOut: string;
  status: 'confirmed' | 'pending' | 'cancelled' | 'completed';
  totalAmount: number;
  guests: number;
}

export default function BookingsManagement() {
  const [bookings] = useState<Booking[]>([
    { id: '1', guestName: 'John Doe', roomNumber: '101', checkIn: '2024-01-15', checkOut: '2024-01-18', status: 'confirmed', totalAmount: 297, guests: 2 },
    { id: '2', guestName: 'Jane Smith', roomNumber: '202', checkIn: '2024-01-16', checkOut: '2024-01-20', status: 'confirmed', totalAmount: 596, guests: 1 },
    { id: '3', guestName: 'Bob Johnson', roomNumber: '103', checkIn: '2024-01-17', checkOut: '2024-01-19', status: 'pending', totalAmount: 598, guests: 2 },
    { id: '4', guestName: 'Alice Williams', roomNumber: '201', checkIn: '2024-01-14', checkOut: '2024-01-15', status: 'completed', totalAmount: 149, guests: 1 },
    { id: '5', guestName: 'Charlie Brown', roomNumber: '102', checkIn: '2024-01-20', checkOut: '2024-01-22', status: 'cancelled', totalAmount: 298, guests: 2 },
  ]);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const getStatusColor = (status: Booking['status']) => {
    switch (status) {
      case 'confirmed': return '#22c55e';
      case 'pending': return '#f59e0b';
      case 'cancelled': return '#ef4444';
      case 'completed': return '#6366f1';
      default: return '#6b7280';
    }
  };

  const getStatusIcon = (status: Booking['status']) => {
    switch (status) {
      case 'confirmed': return <CheckCircle />;
      case 'pending': return <Clock />;
      case 'cancelled': return <XCircle />;
      case 'completed': return <CheckCircle />;
      default: return <Clock />;
    }
  };

  const filteredBookings = bookings.filter(booking => {
    const matchesSearch = booking.guestName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         booking.roomNumber.includes(searchTerm);
    const matchesFilter = filterStatus === 'all' || booking.status === filterStatus;
    return matchesSearch && matchesFilter;
  });

  return (
    <div className="management-container">
      <div className="management-header">
        <div>
          <h2>Booking Management</h2>
          <p>View and manage all reservations</p>
        </div>
        <button className="btn-primary">
          <Calendar /> New Booking
        </button>
      </div>

      <div className="management-filters">
        <div className="search-box">
          <Search />
          <input
            type="text"
            placeholder="Search by guest name or room number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <Filter />
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="all">All Status</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending">Pending</option>
            <option value="cancelled">Cancelled</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      <div className="bookings-table">
        <table>
          <thead>
            <tr>
              <th>Guest Name</th>
              <th>Room</th>
              <th>Check-in</th>
              <th>Check-out</th>
              <th>Guests</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredBookings.map((booking) => (
              <tr key={booking.id}>
                <td><strong>{booking.guestName}</strong></td>
                <td>Room {booking.roomNumber}</td>
                <td>{new Date(booking.checkIn).toLocaleDateString()}</td>
                <td>{new Date(booking.checkOut).toLocaleDateString()}</td>
                <td>{booking.guests}</td>
                <td><strong>${booking.totalAmount}</strong></td>
                <td>
                  <span 
                    className="status-badge"
                    style={{ 
                      background: `${getStatusColor(booking.status)}20`,
                      color: getStatusColor(booking.status),
                      borderColor: getStatusColor(booking.status)
                    }}
                  >
                    {getStatusIcon(booking.status)}
                    <span>{booking.status}</span>
                  </span>
                </td>
                <td>
                  <div className="table-actions">
                    <button className="btn-icon">Edit</button>
                    <button className="btn-icon danger">Cancel</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


