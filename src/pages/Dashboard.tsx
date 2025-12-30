import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  Calendar, Hotel, Clock, 
  ArrowUpRight, Search, Bell, Grid3x3,
  Home, CreditCard, FileText, X, Users, BookOpen, DollarSign,
  Bed, CheckCircle, ArrowDownRight, LogIn, LogOut, Trash2, Plus, Building2, UserCircle
} from 'lucide-react';
import { api } from '../services/api';
import ThemeToggle from '../components/ThemeToggle';
import HotelSelector from '../components/HotelSelector';
import SubscriptionBanner from '../components/SubscriptionBanner';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from '../components/Alert';
import CustomSelect from '../components/CustomSelect';
import RoomsManagement from '../components/RoomsManagement';
import BookingsManagement from '../components/BookingsManagement';
import ReservationManagement from '../components/ReservationManagement';
import ClientsManagement from '../components/ClientsManagement';
import HousekeepingManagement from '../components/HousekeepingManagement';
import CashieringManagement from '../components/CashieringManagement';
import MiscellaneousManagement from '../components/MiscellaneousManagement';
import EndOfDayManagement from '../components/EndOfDayManagement';
import UsersManagement from '../components/UsersManagement';
import HotelsManagement from '../components/HotelsManagement';
import ProfileManagement from '../components/ProfileManagement';
import './Dashboard.css';

export default function Dashboard() {
  const { hotel, logout } = useAuth();
  const navigate = useNavigate();
  const { alerts, success, error, removeAlert } = useAlert();
  const [activeTab, setActiveTab] = useState<'overview' | 'rooms' | 'bookings' | 'reservations' | 'clients' | 'housekeeping' | 'cashiering' | 'miscellaneous' | 'eod' | 'users' | 'hotels' | 'profile'>('overview');
  const [reservationFilter, setReservationFilter] = useState<'today' | 'tomorrow'>('today');
  const [reservationTab, setReservationTab] = useState<'arrivals' | 'departures' | 'stayovers' | 'inhouse' | 'pending'>('arrivals');
  const [activityFilter, setActivityFilter] = useState<'today' | 'tomorrow'>('today');
  const [activityTab, setActivityTab] = useState<'sales' | 'cancellations'>('sales');
  const [statsPeriod, setStatsPeriod] = useState<'today' | 'week' | 'month' | 'year' | 'custom'>('week');
  const [customDateRange, setCustomDateRange] = useState<{ start: string; end: string }>({
    start: new Date().toISOString().split('T')[0],
    end: new Date().toISOString().split('T')[0],
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<string>('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const notificationRef = useRef<HTMLDivElement>(null);
  interface GuestSummaryDay {
    day: string;
    date: string;
    guests: number;
  }

  interface RevenueSummaryDay {
    day: string;
    date: string;
    revenue: number;
  }

  interface DashboardStats {
    totalRooms: number;
    occupiedRooms: number;
    availableRooms: number;
    totalBookings: number;
    todayCheckIns: number;
    todayCheckOuts: number;
    revenue: number;
    occupancyRate: number;
    revenueChange: number;
    bookingsChange: number;
    newCustomers: number;
    totalCustomers: number;
    customersChange: number;
    guestSummary?: GuestSummaryDay[];
    revenueSummary?: RevenueSummaryDay[];
  }

  const [stats, setStats] = useState<DashboardStats>({
    totalRooms: 0,
    occupiedRooms: 0,
    availableRooms: 0,
    totalBookings: 0,
    todayCheckIns: 0,
    todayCheckOuts: 0,
    revenue: 0,
    occupancyRate: 0,
    revenueChange: 0,
    bookingsChange: 0,
    newCustomers: 0,
    totalCustomers: 0,
    customersChange: 0,
    guestSummary: []
  });
  const [reservations, setReservations] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [showReservationModal, setShowReservationModal] = useState(false);
  const [rooms, setRooms] = useState<any[]>([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ message: string; onConfirm: () => void } | null>(null);
  const [showRoomModal, setShowRoomModal] = useState(false);
  const [roomFormData, setRoomFormData] = useState({
    room_number: '',
    room_type: '',
    price_per_night: '',
    status: 'available' as 'available' | 'occupied' | 'maintenance' | 'cleaning',
    amenities: '',
    description: '',
  });
  const [reservationFormData, setReservationFormData] = useState({
    room_id: '',
    guest_name: '',
    guest_email: '',
    guest_phone: '',
    check_in: '',
    check_out: '',
    number_of_guests: 1,
    special_requests: '',
    status: 'pending' as 'pending' | 'confirmed',
    payment_status: 'pending' as 'pending' | 'paid',
  });

  // Reload all data when hotel changes
  useEffect(() => {
    if (hotel?.id) {
      // Reset stats when hotel changes to prevent showing old data
      setStats({
        totalRooms: 0,
        occupiedRooms: 0,
        availableRooms: 0,
        totalBookings: 0,
        todayCheckIns: 0,
        todayCheckOuts: 0,
        revenue: 0,
        occupancyRate: 0,
        revenueChange: 0,
        bookingsChange: 0,
        newCustomers: 0,
        totalCustomers: 0,
        customersChange: 0,
        guestSummary: [],
        revenueSummary: []
      });
      setReservations([]);
      setActivities([]);
      
      // Reload data for the new hotel
      if (activeTab === 'overview') {
        loadDashboardStats(statsPeriod);
        loadReservations();
        loadActivities();
      }
    }
  }, [hotel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeTab === 'overview') {
      loadDashboardStats(statsPeriod);
      loadReservations();
      loadActivities();
    }
  }, [activeTab, reservationFilter, reservationTab, activityFilter, activityTab, statsPeriod]); // eslint-disable-line react-hooks/exhaustive-deps

  // Close notifications dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
    };

    if (showNotifications) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showNotifications]);

  useEffect(() => {
    if (showReservationModal) {
      loadRooms();
    }
  }, [showReservationModal]);

  const loadDashboardStats = async (period: 'today' | 'week' | 'month' | 'year' | 'custom' = statsPeriod, startDate?: string, endDate?: string) => {
    try {
      const response = await api.getDashboardStats(period, startDate, endDate);
      if (response.success && response.data) {
        const data = response.data as DashboardStats;
        console.log('Dashboard stats received:', data); // Debug log
        
        // Ensure revenue is a number
        const revenue = typeof data.revenue === 'number' 
          ? data.revenue 
          : parseFloat(String(data.revenue || 0)) || 0;
        
        setStats({
          totalRooms: Number(data.totalRooms) || 0,
          occupiedRooms: Number(data.occupiedRooms) || 0,
          availableRooms: Number(data.availableRooms) || 0,
          totalBookings: Number(data.totalBookings) || 0,
          todayCheckIns: Number(data.todayCheckIns) || 0,
          todayCheckOuts: Number(data.todayCheckOuts) || 0,
          revenue: revenue,
          occupancyRate: Number(data.occupancyRate) || 0,
          revenueChange: Number(data.revenueChange) || 0,
          bookingsChange: Number(data.bookingsChange) || 0,
          newCustomers: Number(data.newCustomers) || 0,
          totalCustomers: Number(data.totalCustomers) || 0,
          customersChange: Number(data.customersChange) || 0,
          guestSummary: data.guestSummary || [],
          revenueSummary: data.revenueSummary || []
        });
      } else {
        console.error('Failed to load stats - response:', response);
      }
    } catch (error) {
      console.error('Failed to load stats:', error);
    }
  };

  const loadReservations = async () => {
    try {
      const response = await api.getBookings();
      if (response.success && response.data) {
        const bookings = Array.isArray(response.data) ? response.data : [];
        const today = new Date().toISOString().split('T')[0];
        const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        
        let filtered = bookings;
        
        // Filter by date
        if (reservationFilter === 'today') {
          if (reservationTab === 'arrivals') {
            filtered = bookings.filter((b: any) => b.check_in === today && b.status !== 'checked_in');
          } else if (reservationTab === 'departures') {
            filtered = bookings.filter((b: any) => b.check_out === today && b.status === 'checked_in');
          } else if (reservationTab === 'stayovers') {
            filtered = bookings.filter((b: any) => b.check_in < today && b.check_out > today && b.status === 'checked_in');
          } else if (reservationTab === 'inhouse') {
            filtered = bookings.filter((b: any) => b.status === 'checked_in');
          } else if (reservationTab === 'pending') {
            filtered = bookings.filter((b: any) => b.payment_status === 'pending' && b.status !== 'cancelled');
          }
        } else if (reservationFilter === 'tomorrow') {
          if (reservationTab === 'arrivals') {
            filtered = bookings.filter((b: any) => b.check_in === tomorrow && b.status !== 'checked_in');
          } else if (reservationTab === 'departures') {
            filtered = bookings.filter((b: any) => b.check_out === tomorrow && b.status === 'checked_in');
          }
        }
        
        setReservations(filtered.slice(0, 10)); // Limit to 10 for display
      }
    } catch (error) {
      console.error('Failed to load reservations:', error);
      setReservations([]);
    }
  };

  const loadActivities = async () => {
    try {
      const selectedDate = activityFilter === 'today' 
        ? new Date().toISOString().split('T')[0]
        : new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      if (activityTab === 'sales') {
        // Load sales (payments/transactions)
        const response = await api.getPayments(undefined, 'completed', selectedDate, selectedDate);
        if (response.success && response.data) {
          const payments = Array.isArray(response.data) ? response.data : [];
          const activitiesData = payments.map((payment: any) => ({
            id: payment.id,
            guest: payment.guest_name || 'N/A',
            check: `$${Number(payment.amount || 0).toFixed(2)}`,
            type: 'payment',
            method: payment.payment_method,
            room: payment.room_number || `Room ${payment.room_id || 'N/A'}`,
            time: payment.processed_at || payment.created_at
          }));
          setActivities(activitiesData.slice(0, 10)); // Limit to 10 for display
        } else {
          setActivities([]);
        }
      } else if (activityTab === 'cancellations') {
        // Load cancellations (cancelled bookings)
        const bookingsResponse = await api.getBookings();
        if (bookingsResponse.success && bookingsResponse.data) {
          const bookings = Array.isArray(bookingsResponse.data) ? bookingsResponse.data : [];
          const cancelledBookings = bookings.filter((booking: any) => {
            const bookingDate = booking.updated_at || booking.created_at;
            const bookingDateStr = bookingDate ? new Date(bookingDate).toISOString().split('T')[0] : '';
            return booking.status === 'cancelled' && bookingDateStr === selectedDate;
          });
          
          const activitiesData = cancelledBookings.map((booking: any) => ({
            id: booking.id,
            guest: booking.guest_name || 'N/A',
            check: `$${Number(booking.total_amount || 0).toFixed(2)}`,
            type: 'cancellation',
            method: 'N/A',
            room: booking.room_number || `Room ${booking.room_id || 'N/A'}`,
            time: booking.updated_at || booking.created_at
          }));
          setActivities(activitiesData.slice(0, 10)); // Limit to 10 for display
        } else {
          setActivities([]);
        }
      }
    } catch (error) {
      console.error('Failed to load activities:', error);
      setActivities([]);
    }
  };

  const loadRooms = async () => {
    try {
      const response = await api.getRooms();
      if (response.success && response.data) {
        const roomsData = Array.isArray(response.data) ? response.data : [];
        // Filter to only show available rooms (not occupied)
        const availableRooms = roomsData.filter((room: any) => 
          room.status !== 'occupied' && room.status !== 'maintenance'
        );
        setRooms(availableRooms);
      }
    } catch (error) {
      console.error('Failed to load rooms:', error);
      setRooms([]);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!roomFormData.room_number || !roomFormData.room_type || !roomFormData.price_per_night) {
      error('Please fill in all required fields');
      return;
    }

    try {
      const response = await api.createRoom({
        room_number: roomFormData.room_number,
        room_type: roomFormData.room_type,
        price_per_night: parseFloat(roomFormData.price_per_night),
        status: roomFormData.status,
        amenities: roomFormData.amenities || undefined,
        description: roomFormData.description || undefined,
      });

      if (response.success) {
        success('Room created successfully');
        setShowRoomModal(false);
        setRoomFormData({
          room_number: '',
          room_type: '',
          price_per_night: '',
          status: 'available',
          amenities: '',
          description: '',
        });
        // Reload dashboard stats to update room counts
        loadDashboardStats(statsPeriod);
        // Reload rooms for reservation modal
        loadRooms();
      } else {
        error('Failed to create room');
      }
    } catch (err: any) {
      error(err.message || 'Failed to create room');
    }
  };

  const handleCreateReservation = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!reservationFormData.room_id || !reservationFormData.guest_name || 
        !reservationFormData.check_in || !reservationFormData.check_out) {
      error('Please fill in all required fields');
      return;
    }

    try {
      const selectedRoom = rooms.find(r => r.id.toString() === reservationFormData.room_id);
      
      if (!selectedRoom) {
        error('Room not found');
        return;
      }

      const checkIn = new Date(reservationFormData.check_in);
      const checkOut = new Date(reservationFormData.check_out);
      
      if (checkOut <= checkIn) {
        error('Check-out date must be after check-in date');
        return;
      }
      
      const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
      const totalAmount = nights * selectedRoom.price_per_night;

      const response = await api.createBooking({
        room_id: parseInt(reservationFormData.room_id),
        guest_name: reservationFormData.guest_name,
        guest_email: reservationFormData.guest_email || undefined,
        guest_phone: reservationFormData.guest_phone || undefined,
        check_in: reservationFormData.check_in,
        check_out: reservationFormData.check_out,
        number_of_guests: reservationFormData.number_of_guests,
        total_amount: totalAmount,
        status: reservationFormData.status,
        payment_status: reservationFormData.payment_status,
        special_requests: reservationFormData.special_requests || undefined,
      });

      if (response.success) {
        success('Reservation created successfully!');
        setShowReservationModal(false);
        setReservationFormData({
          room_id: '',
          guest_name: '',
          guest_email: '',
          guest_phone: '',
          check_in: '',
          check_out: '',
          number_of_guests: 1,
          special_requests: '',
          status: 'pending',
          payment_status: 'pending',
        });
        // Refresh data
        loadReservations();
        loadDashboardStats();
      } else {
        error('Failed to create reservation');
      }
    } catch (error: any) {
      console.error('Reservation error:', error);
      error(error.message || 'Failed to create reservation');
    }
  };

  const handleStatusChange = async (reservationId: string, newStatus: 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled') => {
    try {
      const response = await api.updateBooking({ id: reservationId, status: newStatus });
      if (response.success) {
        success(`Reservation ${newStatus.replace('_', ' ')} successfully`);
        loadReservations();
        loadDashboardStats();
      } else {
        error('Failed to update reservation status');
      }
    } catch (error: any) {
      console.error('Status change error:', error);
      error(error.message || 'Failed to update reservation status');
    }
  };

  const handleCancelReservation = (reservationId: string) => {
    setConfirmAction({
      message: 'Are you sure you want to cancel this reservation?',
      onConfirm: () => {
        handleStatusChange(reservationId, 'cancelled');
        setShowConfirmModal(false);
        setConfirmAction(null);
      }
    });
    setShowConfirmModal(true);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };


  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Grid3x3, active: activeTab === 'overview', action: () => setActiveTab('overview') },
    { id: 'reservation', label: 'Reservation', icon: Calendar, active: activeTab === 'reservations', action: () => setActiveTab('reservations') },
    { id: 'frontoffice', label: 'Front Office', icon: Hotel, active: activeTab === 'rooms', action: () => setActiveTab('rooms') },
    { id: 'housekeeping', label: 'Housekeeping', icon: Home, active: activeTab === 'housekeeping', action: () => setActiveTab('housekeeping') },
    { id: 'cashiering', label: 'Cashiering', icon: CreditCard, active: activeTab === 'cashiering', action: () => setActiveTab('cashiering') },
    { id: 'miscellaneous', label: 'Miscellaneous', icon: FileText, active: activeTab === 'miscellaneous', action: () => setActiveTab('miscellaneous') },
    { id: 'eod', label: 'End of the day', icon: Clock, active: activeTab === 'eod', action: () => setActiveTab('eod') },
    { id: 'profile', label: 'Profile', icon: UserCircle, active: activeTab === 'profile', action: () => setActiveTab('profile') },
    // Conditionally render Staff Management
    ...(hotel?.role === 'owner' || hotel?.role === 'manager'
        ? [{ id: 'users', label: 'Staff Management', icon: Users, active: activeTab === 'users', action: () => setActiveTab('users') }]
        : []),
    // Conditionally render Hotels Management (only for owners)
    ...(hotel?.role === 'owner'
        ? [{ id: 'hotels', label: 'Hotels', icon: Building2, active: activeTab === 'hotels', action: () => setActiveTab('hotels') }]
        : []),
  ];

  // Format revenue properly
  const formatRevenue = (value: number): string => {
    if (typeof value !== 'number' || isNaN(value)) {
      return '0.00';
    }
    return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatNumber = (value: number): string => {
    if (typeof value !== 'number' || isNaN(value)) {
      return '0';
    }
    return value.toLocaleString('en-US');
  };

  return (
    <div className="dashboard-container">
      <AlertContainer alerts={alerts} onRemove={removeAlert} />
      
      {/* Left Sidebar */}
      <aside className="dashboard-sidebar">
        <div className="sidebar-logo">
          <img src="/HM-logo.png" alt="Hotel Manager" className="logo-icon" />
          <span>HOTEL MANAGER</span>
        </div>
        <nav className="sidebar-nav">
          {menuItems
            .filter((item) => {
              // Hide Staff Management if user is not owner or manager
              if (item.id === 'users') {
                return hotel?.role === 'owner' || hotel?.role === 'manager';
              }
              return true;
            })
            .map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${item.active ? 'active' : ''}`}
                onClick={() => {
                  console.log('Menu item clicked:', item.label, 'Setting tab to:', item.id === 'frontoffice' ? 'rooms' : item.id);
                  if (item.action) {
                    item.action();
                  }
                }}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button className="nav-item exit" onClick={handleLogout}>
            <X size={20} />
            <span>Exit</span>
          </button>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="dashboard-main-content">
        {/* Subscription Banner */}
        <SubscriptionBanner />
        
        {/* Top Header */}
        <header className="main-header">
          <div className="header-left">
            {hotel?.role === 'owner' && <HotelSelector />}
            <div className="date-display">
              {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
            </div>
            <div className="welcome-message">
              Welcome to {hotel?.name || 'Hotel Manager'}
            </div>
          </div>
          <div className="header-right">
            <div className="search-container">
              <Search size={18} />
              <input 
                type="text" 
                placeholder="Search..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <CustomSelect
              value={sortBy}
              onChange={(value) => setSortBy(value)}
              options={[
                { value: '', label: 'Sort by' },
                { value: 'date', label: 'Date' },
                { value: 'name', label: 'Name' },
                { value: 'status', label: 'Status' },
              ]}
              placeholder="Sort by"
            />
            <button 
              className={`icon-btn ${viewMode === 'grid' ? 'active' : ''}`}
              aria-label="Grid view" 
              title="Grid view" 
              type="button"
              onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
            >
              <Grid3x3 size={20} />
            </button>
            <button 
              className="icon-btn" 
              aria-label="Current time" 
              title={new Date().toLocaleTimeString()} 
              type="button"
            >
              <Clock size={20} />
            </button>
            <div className="notification-wrapper" ref={notificationRef}>
              <button 
                className="icon-btn notification-btn" 
                aria-label="Notifications" 
                title="Notifications" 
                type="button"
                onClick={() => setShowNotifications(!showNotifications)}
              >
                <Bell size={20} />
                {notifications.length > 0 && <span className="notification-dot"></span>}
              </button>
              {showNotifications && (
                <div className="notifications-dropdown">
                  <div className="notifications-header">
                    <h4>Notifications</h4>
                    <button 
                      className="clear-notifications"
                      onClick={() => setNotifications([])}
                    >
                      Clear all
                    </button>
                  </div>
                  <div className="notifications-list">
                    {notifications.length === 0 ? (
                      <div className="no-notifications">No new notifications</div>
                    ) : (
                      notifications.map((notif, idx) => (
                        <div key={idx} className="notification-item">
                          <div className="notification-content">
                            <div className="notification-title">{notif.title}</div>
                            <div className="notification-message">{notif.message}</div>
                            <div className="notification-time">{notif.time}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
            <ThemeToggle />
          </div>
        </header>

        {/* Overview Content */}
        {activeTab === 'overview' && (
          <>
            {/* Period Selector and Quick Actions */}
            <div className="period-selector-container">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <div className="period-selector">
                  <label>View Stats:</label>
                  <CustomSelect
                    value={statsPeriod}
                    onChange={(value) => {
                      const newPeriod = value as 'today' | 'week' | 'month' | 'year' | 'custom';
                      setStatsPeriod(newPeriod);
                      if (newPeriod === 'custom') {
                        // Load stats with current date range when switching to custom
                        loadDashboardStats('custom', customDateRange.start, customDateRange.end);
                      } else {
                        loadDashboardStats(newPeriod);
                      }
                    }}
                    options={[
                      { value: 'today', label: 'Today' },
                      { value: 'week', label: 'This Week' },
                      { value: 'month', label: 'This Month' },
                      { value: 'year', label: 'This Year' },
                      { value: 'custom', label: 'Custom Range' },
                    ]}
                    placeholder="Select Period"
                  />
                  {statsPeriod === 'custom' && (
                    <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', marginLeft: '1rem' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <label htmlFor="start-date" style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)' }}>Start Date</label>
                        <input
                          id="start-date"
                          type="date"
                          value={customDateRange.start}
                          onChange={(e) => {
                            const newStart = e.target.value;
                            setCustomDateRange({ ...customDateRange, start: newStart });
                            if (newStart && customDateRange.end) {
                              loadDashboardStats('custom', newStart, customDateRange.end);
                            }
                          }}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-primary)',
                            borderRadius: '8px',
                            fontSize: '0.875rem',
                            background: 'var(--bg-card)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>
                      <span style={{ marginTop: '1.5rem', color: 'var(--text-tertiary)' }}>to</span>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                        <label htmlFor="end-date" style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)' }}>End Date</label>
                        <input
                          id="end-date"
                          type="date"
                          value={customDateRange.end}
                          onChange={(e) => {
                            const newEnd = e.target.value;
                            setCustomDateRange({ ...customDateRange, end: newEnd });
                            if (customDateRange.start && newEnd) {
                              loadDashboardStats('custom', customDateRange.start, newEnd);
                            }
                          }}
                          style={{
                            padding: '0.5rem',
                            border: '1px solid var(--border-primary)',
                            borderRadius: '8px',
                            fontSize: '0.875rem',
                            background: 'var(--bg-card)',
                            color: 'var(--text-primary)',
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
                <button 
                  className="btn-primary"
                  onClick={() => setShowRoomModal(true)}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem' }}
                >
                  <Plus size={18} />
                  Add Room
                </button>
              </div>
            </div>

            {/* KPI Cards */}
            <div className="kpi-section">
              {/* Total Bookings Card */}
              <div className="kpi-card kpi-card-primary">
                <div className="kpi-card-icon-wrapper">
                  <BookOpen className="kpi-card-icon" size={24} />
                </div>
                <div className="kpi-card-content">
                  <div className="kpi-header">
                    <h3>Total Bookings</h3>
                  </div>
                  <div className="kpi-value">{formatNumber(stats.totalBookings)}</div>
                  <div className="kpi-footer">
                    <span className="kpi-subtitle">
                      {statsPeriod === 'week' ? 'This Week' : statsPeriod === 'month' ? 'This Month' : 'This Year'}
                    </span>
                    <span className={`kpi-change ${stats.bookingsChange >= 0 ? 'positive' : 'negative'}`}>
                      {stats.bookingsChange >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                      {Math.abs(stats.bookingsChange)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Total Customers Card */}
              <div className="kpi-card kpi-card-success">
                <div className="kpi-card-icon-wrapper">
                  <Users className="kpi-card-icon" size={24} />
                </div>
                <div className="kpi-card-content">
                  <div className="kpi-header">
                    <h3>Total Customers</h3>
                  </div>
                  <div className="kpi-value">{formatNumber(stats.totalCustomers)}</div>
                  <div className="kpi-footer">
                    <span className="kpi-subtitle">
                      {statsPeriod === 'week' ? 'This Week' : statsPeriod === 'month' ? 'This Month' : 'This Year'}
                    </span>
                    <span className={`kpi-change ${stats.customersChange >= 0 ? 'positive' : 'negative'}`}>
                      {stats.customersChange >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                      {Math.abs(stats.customersChange)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Revenue Card */}
              <div className="kpi-card kpi-card-warning">
                <div className="kpi-card-icon-wrapper">
                  <DollarSign className="kpi-card-icon" size={24} />
                </div>
                <div className="kpi-card-content">
                  <div className="kpi-header">
                    <h3>Revenue</h3>
                  </div>
                  <div className="kpi-value">${formatRevenue(stats.revenue)}</div>
                  <div className="kpi-footer">
                    <span className="kpi-subtitle">
                      {statsPeriod === 'today' ? 'Today' : 
                       statsPeriod === 'week' ? 'This Week' : 
                       statsPeriod === 'month' ? 'This Month' : 
                       statsPeriod === 'year' ? 'This Year' : 
                       'Custom Range'}
                    </span>
                    <span className={`kpi-change ${stats.revenueChange >= 0 ? 'positive' : 'negative'}`}>
                      {stats.revenueChange >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                      {Math.abs(stats.revenueChange)}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Occupancy Rate Card */}
              <div className="kpi-card kpi-card-info">
                <div className="kpi-card-icon-wrapper">
                  <Bed className="kpi-card-icon" size={24} />
                </div>
                <div className="kpi-card-content">
                  <div className="kpi-header">
                    <h3>Occupancy Rate</h3>
                  </div>
                  <div className="kpi-value">{formatNumber(stats.occupancyRate)}%</div>
                  <div className="kpi-footer">
                    <span className="kpi-subtitle">{formatNumber(stats.occupiedRooms)} / {formatNumber(stats.totalRooms)} Rooms</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Charts Section */}
            <div className="charts-section">
              <div className="chart-card">
                <div className="chart-header">
                  <h3>Guest Summary</h3>
                  <a href="#" className="report-link">Report &gt;</a>
                </div>
                <div className="chart-placeholder">
                  <div className="chart-bars" data-points={stats.guestSummary?.length || 0}>
                    {stats.guestSummary && stats.guestSummary.length > 0 ? (
                      (() => {
                        // Calculate max guests for scaling
                        const guestValues = stats.guestSummary.map(d => d.guests);
                        const maxGuests = Math.max(...guestValues, 1);
                        const minHeight = 8; // Minimum height for zero guests (in pixels)
                        const maxHeight = 180; // Maximum height (90% of 200px container)
                        const minGuestHeight = 30; // Minimum height when guests > 0 (in pixels)
                        
                        return stats.guestSummary.map((dayData) => {
                          // Calculate height in pixels for better visual distinction
                          let heightPx: number;
                          
                          if (dayData.guests === 0) {
                            // Zero guests - show very small bar
                            heightPx = minHeight;
                          } else if (maxGuests === 0) {
                            // All zeros - show minimum height
                            heightPx = minHeight;
                          } else {
                            // Scale from minGuestHeight to maxHeight based on ratio
                            const ratio = dayData.guests / maxGuests;
                            heightPx = minGuestHeight + (ratio * (maxHeight - minGuestHeight));
                          }
                          
                          // Check if this is today
                          const today = new Date().toISOString().split('T')[0];
                          const isToday = dayData.date === today;
                          
                          return (
                            <div key={dayData.day} className="chart-bar-wrapper">
                              <div 
                                className={`chart-bar ${isToday ? 'highlighted' : ''}`}
                                style={{ height: `${heightPx}px` }}
                              >
                                {dayData.guests > 0 && (
                                  <div className="chart-tooltip">
                                    {dayData.guests} {dayData.guests === 1 ? 'Guest' : 'Guests'}
                                  </div>
                                )}
                              </div>
                              <span className="chart-label">{dayData.day}</span>
                            </div>
                          );
                        });
                      })()
                    ) : (
                      // Fallback if no data
                      ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => (
                        <div key={day} className="chart-bar-wrapper">
                          <div 
                            className="chart-bar"
                            style={{ height: '5%' }}
                          ></div>
                          <span className="chart-label">{day}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-header">
                  <h3>Revenue Summary</h3>
                  <a href="#" className="report-link">Report &gt;</a>
                </div>
                <div className="chart-placeholder">
                  <div className="chart-bars" data-points={stats.revenueSummary?.length || 0}>
                    {stats.revenueSummary && stats.revenueSummary.length > 0 ? (
                      (() => {
                        // Calculate max revenue for scaling
                        const revenueValues = stats.revenueSummary.map(d => d.revenue);
                        const maxRevenue = Math.max(...revenueValues, 1);
                        const minHeight = 8; // Minimum height for zero revenue (in pixels)
                        const maxHeight = 180; // Maximum height (90% of 200px container)
                        const minRevenueHeight = 30; // Minimum height when revenue > 0 (in pixels)
                        
                        return stats.revenueSummary.map((dayData) => {
                          // Calculate height in pixels for better visual distinction
                          let heightPx: number;
                          
                          if (dayData.revenue === 0) {
                            // Zero revenue - show very small bar
                            heightPx = minHeight;
                          } else if (maxRevenue === 0) {
                            // All zeros - show minimum height
                            heightPx = minHeight;
                          } else {
                            // Scale from minRevenueHeight to maxHeight based on ratio
                            const ratio = dayData.revenue / maxRevenue;
                            heightPx = minRevenueHeight + (ratio * (maxHeight - minRevenueHeight));
                          }
                          
                          // Check if this is today
                          const today = new Date().toISOString().split('T')[0];
                          const isToday = dayData.date === today;
                          
                          return (
                            <div key={dayData.day} className="chart-bar-wrapper">
                              <div 
                                className={`chart-bar revenue ${isToday ? 'highlighted' : ''}`}
                                style={{ height: `${heightPx}px` }}
                              >
                                {dayData.revenue > 0 && (
                                  <div className="chart-tooltip">
                                    ${formatRevenue(dayData.revenue)}
                                  </div>
                                )}
                              </div>
                              <span className="chart-label">{dayData.day}</span>
                            </div>
                          );
                        });
                      })()
                    ) : (
                      // Fallback if no data
                      ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => (
                        <div key={day} className="chart-bar-wrapper">
                          <div 
                            className="chart-bar revenue"
                            style={{ height: '8px' }}
                          ></div>
                          <span className="chart-label">{day}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Section */}
            <div className="bottom-section">
              {/* Reservations */}
              <div className="reservations-panel">
                <div className="panel-header">
                  <h3>Reservations</h3>
                  <div className="panel-tabs">
                    {[
                      { id: 'arrivals', label: 'Arrivals' },
                      { id: 'departures', label: 'Departures' },
                      { id: 'stayovers', label: 'Stayovers' },
                      { id: 'inhouse', label: 'In-House' },
                      { id: 'pending', label: 'Pending Payments' }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        className={`tab-btn ${reservationTab === tab.id ? 'active' : ''}`}
                        onClick={() => setReservationTab(tab.id as any)}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="panel-filters">
                  <div className="radio-group">
                    <label>
                      <input
                        type="radio"
                        checked={reservationFilter === 'today'}
                        onChange={() => setReservationFilter('today')}
                      />
                      Today
                    </label>
                    <label>
                      <input
                        type="radio"
                        checked={reservationFilter === 'tomorrow'}
                        onChange={() => setReservationFilter('tomorrow')}
                      />
                      Tomorrow
                    </label>
                  </div>
                  <div className="search-box-small">
                    <Search size={16} />
                    <input type="text" placeholder="Search..." />
                  </div>
                  <button 
                    className="btn-new-reservation"
                    onClick={() => setShowReservationModal(true)}
                  >
                    + New Reservation
                  </button>
                </div>
                <div className="reservations-table">
                  <table>
                    <thead>
                      <tr>
                        <th><input type="checkbox" aria-label="Select all reservations" title="Select all reservations" /></th>
                        <th>Guest</th>
                        <th>Room</th>
                        <th>Status</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {reservations.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="no-reservations">
                            No reservations found
                          </td>
                        </tr>
                      ) : (
                        reservations.map((res: any) => (
                          <tr key={res.id}>
                            <td><input type="checkbox" aria-label={`Select ${res.guest_name || 'reservation'}`} title={`Select ${res.guest_name || 'reservation'}`} /></td>
                            <td>{res.guest_name || 'N/A'}</td>
                            <td>{res.room_number || `Room ${res.room_id}`}</td>
                            <td>
                              {res.status === 'cancelled' ? (
                                <span className="status-badge cancelled">
                                  Cancelled
                                </span>
                              ) : res.status === 'checked_out' ? (
                                <span className="status-badge checked-out">
                                  Checked Out
                                </span>
                              ) : res.status === 'checked_in' ? (
                                <span className="status-badge inhouse">
                                  In House
                                </span>
                              ) : res.status === 'confirmed' ? (
                                <span className="status-badge confirmed">
                                  Confirmed
                                </span>
                              ) : (
                                <span className="status-badge pending">
                                  Pending
                                </span>
                              )}
                            </td>
                            <td>
                              <div className="action-buttons-inline">
                                {res.status === 'pending' && (
                                  <button
                                    className="action-icon-btn confirm"
                                    onClick={() => handleStatusChange(res.id, 'confirmed')}
                                    title="Confirm Reservation"
                                    aria-label="Confirm reservation"
                                  >
                                    <CheckCircle size={18} />
                                  </button>
                                )}
                                {res.status === 'confirmed' && (
                                  <button
                                    className="action-icon-btn checkin"
                                    onClick={() => handleStatusChange(res.id, 'checked_in')}
                                    title="Check-in"
                                    aria-label="Check-in"
                                  >
                                    <LogIn size={18} />
                                  </button>
                                )}
                                {res.status === 'checked_in' && (
                                  <button
                                    className="action-icon-btn checkout"
                                    onClick={() => handleStatusChange(res.id, 'checked_out')}
                                    title="Check-out"
                                    aria-label="Check-out"
                                  >
                                    <LogOut size={18} />
                                  </button>
                                )}
                                {res.status !== 'cancelled' && res.status !== 'checked_out' && (
                                  <button
                                    className="action-icon-btn cancel"
                                    onClick={() => handleCancelReservation(res.id)}
                                    title="Cancel Reservation"
                                    aria-label="Cancel reservation"
                                  >
                                    <Trash2 size={18} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Today Activity */}
              <div className="activity-panel">
                <div className="panel-header">
                  <h3>Today Activity</h3>
                  <div className="panel-tabs">
                    <button
                      className={`tab-btn ${activityTab === 'sales' ? 'active' : ''}`}
                      onClick={() => setActivityTab('sales')}
                    >
                      Sales
                    </button>
                    <button
                      className={`tab-btn ${activityTab === 'cancellations' ? 'active' : ''}`}
                      onClick={() => setActivityTab('cancellations')}
                    >
                      Cancellations
                    </button>
                  </div>
                </div>
                <div className="panel-filters">
                  <div className="radio-group">
                    <label>
                      <input
                        type="radio"
                        checked={activityFilter === 'today'}
                        onChange={() => setActivityFilter('today')}
                      />
                      Today
                    </label>
                    <label>
                      <input
                        type="radio"
                        checked={activityFilter === 'tomorrow'}
                        onChange={() => setActivityFilter('tomorrow')}
                      />
                      Tomorrow
                    </label>
                  </div>
                </div>
                <div className="activity-table">
                  <table>
                    <thead>
                      <tr>
                        <th><input type="checkbox" aria-label="Select all activities" title="Select all activities" /></th>
                        <th>Guest</th>
                        <th>Room</th>
                        <th>Amount</th>
                        {activityTab === 'sales' && <th>Method</th>}
                        {activityTab === 'cancellations' && <th>Status</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {activities.length === 0 ? (
                        <tr>
                          <td colSpan={activityTab === 'sales' ? 5 : 5} className="no-activities">
                            {activityTab === 'sales' 
                              ? `No sales ${activityFilter === 'today' ? 'today' : 'tomorrow'}`
                              : `No cancellations ${activityFilter === 'today' ? 'today' : 'tomorrow'}`}
                          </td>
                        </tr>
                      ) : (
                        activities.map((act: any) => (
                          <tr key={act.id}>
                            <td><input type="checkbox" aria-label={`Select ${act.guest || 'activity'}`} title={`Select ${act.guest || 'activity'}`} /></td>
                            <td>{act.guest}</td>
                            <td>{act.room || 'N/A'}</td>
                            <td className={activityTab === 'cancellations' ? 'amount-cancelled' : 'amount-paid'}>
                              {act.check}
                            </td>
                            {activityTab === 'sales' && (
                              <td>
                                <span className="payment-method-badge">
                                  {act.method || 'N/A'}
                                </span>
                              </td>
                            )}
                            {activityTab === 'cancellations' && (
                              <td>
                                <span className="status-badge cancelled">Cancelled</span>
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}

        {/* Other Views */}
        {activeTab === 'rooms' && (
          <div className="content-wrapper" style={{ padding: '2rem' }}>
            <RoomsManagement />
          </div>
        )}

        {activeTab === 'bookings' && (
          <div className="content-wrapper">
            <BookingsManagement />
          </div>
        )}

        {activeTab === 'reservations' && (
          <div className="content-wrapper">
            <ReservationManagement />
          </div>
        )}

        {activeTab === 'clients' && (
          <div className="content-wrapper">
            <ClientsManagement />
          </div>
        )}

        {activeTab === 'housekeeping' && (
          <div className="content-wrapper">
            <HousekeepingManagement />
          </div>
        )}

        {activeTab === 'cashiering' && (
          <div className="content-wrapper">
            <CashieringManagement />
          </div>
        )}

        {activeTab === 'miscellaneous' && (
          <div className="content-wrapper">
            <MiscellaneousManagement />
          </div>
        )}

        {activeTab === 'eod' && (
          <div className="content-wrapper">
            <EndOfDayManagement />
          </div>
        )}

        {activeTab === 'users' && (
          <div className="content-wrapper">
            <UsersManagement />
          </div>
        )}

        {activeTab === 'hotels' && (
          <div className="content-wrapper">
            <HotelsManagement />
          </div>
        )}
        {activeTab === 'profile' && (
          <div className="content-wrapper">
            <ProfileManagement />
          </div>
        )}
      </main>

      {/* New Reservation Modal */}
      {showReservationModal && (
        <div className="modal-overlay" onClick={() => setShowReservationModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>New Reservation</h2>
              <button 
                className="modal-close" 
                onClick={() => setShowReservationModal(false)}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleCreateReservation} className="reservation-form">
              <div className="form-group">
                <label htmlFor="room_id">Room *</label>
                <select
                  id="room_id"
                  value={reservationFormData.room_id}
                  onChange={(e) => setReservationFormData({ ...reservationFormData, room_id: e.target.value })}
                  required
                >
                  <option value="">Select a room</option>
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.room_number} - {room.room_type} (${room.price_per_night}/night)
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="guest_name">Guest Name *</label>
                <input
                  type="text"
                  id="guest_name"
                  value={reservationFormData.guest_name}
                  onChange={(e) => setReservationFormData({ ...reservationFormData, guest_name: e.target.value })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="guest_email">Email</label>
                  <input
                    type="email"
                    id="guest_email"
                    value={reservationFormData.guest_email}
                    onChange={(e) => setReservationFormData({ ...reservationFormData, guest_email: e.target.value })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="guest_phone">Phone</label>
                  <input
                    type="tel"
                    id="guest_phone"
                    value={reservationFormData.guest_phone}
                    onChange={(e) => setReservationFormData({ ...reservationFormData, guest_phone: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="check_in">Check-in Date *</label>
                  <input
                    type="date"
                    id="check_in"
                    value={reservationFormData.check_in}
                    onChange={(e) => setReservationFormData({ ...reservationFormData, check_in: e.target.value })}
                    min={new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="check_out">Check-out Date *</label>
                  <input
                    type="date"
                    id="check_out"
                    value={reservationFormData.check_out}
                    onChange={(e) => setReservationFormData({ ...reservationFormData, check_out: e.target.value })}
                    min={reservationFormData.check_in || new Date().toISOString().split('T')[0]}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="number_of_guests">Number of Guests</label>
                  <input
                    type="number"
                    id="number_of_guests"
                    min="1"
                    value={reservationFormData.number_of_guests}
                    onChange={(e) => setReservationFormData({ ...reservationFormData, number_of_guests: parseInt(e.target.value) || 1 })}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="status">Status</label>
                  <select
                    id="status"
                    value={reservationFormData.status}
                    onChange={(e) => setReservationFormData({ ...reservationFormData, status: e.target.value as 'pending' | 'confirmed' })}
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="payment_status">Payment Status</label>
                <select
                  id="payment_status"
                  value={reservationFormData.payment_status}
                  onChange={(e) => setReservationFormData({ ...reservationFormData, payment_status: e.target.value as 'pending' | 'paid' })}
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="special_requests">Special Requests</label>
                <textarea
                  id="special_requests"
                  rows={3}
                  value={reservationFormData.special_requests}
                  onChange={(e) => setReservationFormData({ ...reservationFormData, special_requests: e.target.value })}
                />
              </div>

              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowReservationModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Reservation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Room Modal */}
      {showRoomModal && (
        <div className="modal-overlay" onClick={() => setShowRoomModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Add New Room</h3>
            <form className="room-form" onSubmit={handleCreateRoom}>
              <div className="form-row">
                <div className="form-group">
                  <label>Room Number *</label>
                  <input 
                    type="text" 
                    value={roomFormData.room_number}
                    onChange={(e) => setRoomFormData({ ...roomFormData, room_number: e.target.value })}
                    placeholder="101" 
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Room Type *</label>
                  <select 
                    value={roomFormData.room_type}
                    onChange={(e) => setRoomFormData({ ...roomFormData, room_type: e.target.value })}
                    required
                    title="Select room type"
                  >
                    <option value="">Select Type</option>
                    <option value="Standard">Standard</option>
                    <option value="Deluxe">Deluxe</option>
                    <option value="Suite">Suite</option>
                    <option value="Executive">Executive</option>
                    <option value="Presidential">Presidential</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Price per Night *</label>
                  <input 
                    type="number" 
                    value={roomFormData.price_per_night}
                    onChange={(e) => setRoomFormData({ ...roomFormData, price_per_night: e.target.value })}
                    placeholder="99" 
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Status *</label>
                  <select 
                    value={roomFormData.status}
                    onChange={(e) => setRoomFormData({ ...roomFormData, status: e.target.value as any })}
                    required
                    title="Select room status"
                  >
                    <option value="available">Available</option>
                    <option value="occupied">Occupied</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="cleaning">Cleaning</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Amenities (comma-separated)</label>
                <input 
                  type="text" 
                  value={roomFormData.amenities}
                  onChange={(e) => setRoomFormData({ ...roomFormData, amenities: e.target.value })}
                  placeholder="WiFi, TV, AC, Mini Bar"
                />
                <small style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>
                  Separate amenities with commas
                </small>
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea 
                  value={roomFormData.description}
                  onChange={(e) => setRoomFormData({ ...roomFormData, description: e.target.value })}
                  rows={3}
                  placeholder="Room description..."
                />
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowRoomModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Room
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && confirmAction && (
        <div className="modal-overlay" onClick={() => {
          setShowConfirmModal(false);
          setConfirmAction(null);
        }}>
          <div className="modal-content confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Confirm Action</h2>
              <button 
                className="modal-close" 
                onClick={() => {
                  setShowConfirmModal(false);
                  setConfirmAction(null);
                }}
                aria-label="Close modal"
              >
                <X size={20} />
              </button>
            </div>
            <div className="confirm-modal-body">
              <p>{confirmAction.message}</p>
            </div>
            <div className="modal-actions">
              <button 
                type="button" 
                className="btn-secondary" 
                onClick={() => {
                  setShowConfirmModal(false);
                  setConfirmAction(null);
                }}
              >
                Cancel
              </button>
              <button 
                type="button" 
                className="btn-primary btn-danger" 
                onClick={() => {
                  confirmAction.onConfirm();
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
