import { useState, useEffect } from 'react';
import { 
  Hotel, Search, Mail, Phone, Plus, Edit, Trash2, MapPin, Globe, Calendar, CreditCard, 
  CheckCircle, XCircle, Grid3x3, Home, Users, Bed, FileText, DollarSign, Settings, X
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from './Alert';
import RoomsManagement from './RoomsManagement';
import ReservationManagement from './ReservationManagement';
import UsersManagement from './UsersManagement';
import CashieringManagement from './CashieringManagement';
import HousekeepingManagement from './HousekeepingManagement';
import ClientsManagement from './ClientsManagement';
import './Management.css';
import './HotelsManagement.css';

interface HotelData {
  id: number;
  name: string;
  email?: string;
  address?: string;
  phone?: string;
  website?: string;
  subscription: string;
  subscription_start_date: string;
  subscription_end_date: string;
  subscription_status: string;
  status: string;
  created_at: string;
  role: string;
  images?: string[];
}

type ManagementTab = 'overview' | 'rooms' | 'reservations' | 'staff' | 'cashiering' | 'housekeeping' | 'clients' | 'settings';

export default function HotelsManagement() {
  const { hotel: currentHotel, switchHotel, loadHotels } = useAuth();
  const { alerts, success, error, removeAlert } = useAlert();
  const [hotels, setHotels] = useState<HotelData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedHotelId, setSelectedHotelId] = useState<number | null>(null);
  const [selectedHotel, setSelectedHotel] = useState<HotelData | null>(null);
  const [activeTab, setActiveTab] = useState<ManagementTab>('overview');
  const [showModal, setShowModal] = useState(false);
  const [editingHotel, setEditingHotel] = useState<HotelData | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    address: '',
    phone: '',
    website: '',
    subscription: 'basic' as 'basic' | 'premium' | 'enterprise',
    status: 'active' as 'active' | 'inactive',
  });
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);

  useEffect(() => {
    loadHotelsList();
  }, []);

  useEffect(() => {
    // Set selected hotel when hotels are loaded
    if (hotels.length > 0 && !selectedHotelId && currentHotel) {
      const hotel = hotels.find(h => h.id.toString() === currentHotel.id);
      if (hotel) {
        setSelectedHotelId(hotel.id);
        setSelectedHotel(hotel);
      } else if (hotels.length > 0) {
        // If current hotel not found, select first hotel
        setSelectedHotelId(hotels[0].id);
        setSelectedHotel(hotels[0]);
      }
    }
  }, [hotels, currentHotel]);

  const loadHotelsList = async () => {
    try {
      setLoading(true);
      const response = await api.getHotels();
      if (response.success && response.data) {
        setHotels(response.data);
      } else {
        error('Failed to load hotels');
      }
    } catch (err: any) {
      console.error('Failed to load hotels:', err);
      error(err.message || 'Failed to load hotels');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectHotel = async (hotel: HotelData) => {
    try {
      setSelectedHotelId(hotel.id);
      setSelectedHotel(hotel);
      // Switch to the selected hotel
      await switchHotel(hotel.id.toString());
      setActiveTab('overview');
      success(`Switched to ${hotel.name}`);
    } catch (err: any) {
      console.error('Failed to switch hotel:', err);
      error(err.message || 'Failed to switch hotel');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.subscription) {
      error('Please fill in all required fields');
      return;
    }

    try {
      if (editingHotel) {
        const updateData: any = {
          id: editingHotel.id,
          name: formData.name,
          email: formData.email || undefined,
          address: formData.address || undefined,
          phone: formData.phone || undefined,
          website: formData.website || undefined,
          subscription: formData.subscription,
          status: formData.status,
        };
        
        const response = await api.updateHotel(updateData);
        if (response.success) {
          // Upload images if any
          if (selectedImages.length > 0) {
            await uploadImages(editingHotel.id);
          }
          
          success('Hotel updated successfully');
          setShowModal(false);
          resetForm();
          loadHotelsList();
          loadHotels();
          // Update selected hotel if it was the one being edited
          if (selectedHotelId === editingHotel.id) {
            const updated = hotels.find(h => h.id === editingHotel.id);
            if (updated) {
              setSelectedHotel(updated);
            }
          }
        } else {
          error(response.message || 'Failed to update hotel');
        }
      } else {
        const createData: any = {
          name: formData.name,
          subscription: formData.subscription,
          email: formData.email || undefined,
          address: formData.address || undefined,
          phone: formData.phone || undefined,
          website: formData.website || undefined,
        };
        
        const response = await api.createHotel(createData);
        if (response.success) {
          const newHotelId = response.data.id;
          
          // Upload images if any
          if (selectedImages.length > 0) {
            await uploadImages(newHotelId);
          }
          
          success('Hotel created successfully');
          setShowModal(false);
          resetForm();
          loadHotelsList();
          loadHotels();
        } else {
          error(response.message || 'Failed to create hotel');
        }
      }
    } catch (err: any) {
      console.error('Failed to save hotel:', err);
      error(err.message || 'Failed to save hotel');
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Limit to 7 images total
    const totalImages = selectedImages.length + files.length;
    if (totalImages > 7) {
      error('Maximum 7 images allowed');
      return;
    }
    
    // Validate file types and sizes
    const validFiles: File[] = [];
    files.forEach(file => {
      if (!file.type.startsWith('image/')) {
        error(`${file.name} is not a valid image file`);
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        error(`${file.name} exceeds 5MB limit`);
        return;
      }
      validFiles.push(file);
    });
    
    setSelectedImages([...selectedImages, ...validFiles]);
    
    // Create previews
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreviews(prev => [...prev, reader.result as string]);
      };
      reader.readAsDataURL(file);
    });
  };

  const removeImage = (index: number) => {
    setSelectedImages(prev => prev.filter((_, i) => i !== index));
    setImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const uploadImages = async (hotelId: number): Promise<boolean> => {
    if (selectedImages.length === 0) {
      return true; // No images to upload
    }

    try {
      setUploadingImages(true);
      const formDataUpload = new FormData();
      formDataUpload.append('hotel_id', hotelId.toString());
      
      selectedImages.forEach((file) => {
        formDataUpload.append('images[]', file);
      });

      const authStr = localStorage.getItem('auth');
      const token = authStr ? JSON.parse(authStr).token : null;

      const response = await fetch('/api/hotels/upload.php', {
        method: 'POST',
        headers: token ? {
          'Authorization': `Bearer ${token}`
        } : {},
        body: formDataUpload,
      });

      const data = await response.json();
      
      if (data.success) {
        return true;
      } else {
        error(data.message || 'Failed to upload images');
        return false;
      }
    } catch (err: any) {
      console.error('Failed to upload images:', err);
      error(err.message || 'Failed to upload images');
      return false;
    } finally {
      setUploadingImages(false);
    }
  };

  const handleDelete = async (hotelId: number) => {
    const hotel = hotels.find(h => h.id === hotelId);
    const hotelName = hotel?.name || 'this hotel';
    
    if (!window.confirm(`Are you sure you want to delete ${hotelName}? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await api.deleteHotel(hotelId);
      if (response.success) {
        success('Hotel deleted successfully');
        if (selectedHotelId === hotelId) {
          setSelectedHotelId(null);
          setSelectedHotel(null);
        }
        loadHotelsList();
        loadHotels();
      } else {
        error(response.message || 'Failed to delete hotel');
      }
    } catch (err: any) {
      console.error('Failed to delete hotel:', err);
      error(err.message || 'Failed to delete hotel');
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      address: '',
      phone: '',
      website: '',
      subscription: 'basic',
      status: 'active',
    });
    setSelectedImages([]);
    setImagePreviews([]);
    setEditingHotel(null);
  };

  const openEditModal = (hotel: HotelData) => {
    setEditingHotel(hotel);
    setFormData({
      name: hotel.name,
      email: hotel.email || '',
      address: hotel.address || '',
      phone: hotel.phone || '',
      website: hotel.website || '',
      subscription: hotel.subscription as 'basic' | 'premium' | 'enterprise',
      status: hotel.status as 'active' | 'inactive',
    });
    setSelectedImages([]);
    setImagePreviews([]);
    setShowModal(true);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const getSubscriptionColor = (subscription: string) => {
    switch (subscription) {
      case 'basic': return '#6366f1';
      case 'premium': return '#8b5cf6';
      case 'enterprise': return '#ec4899';
      default: return '#6b7280';
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const filteredHotels = hotels.filter(hotel =>
    hotel.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (hotel.email && hotel.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
    (hotel.address && hotel.address.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const tabs: { id: ManagementTab; label: string; icon: any }[] = [
    { id: 'overview', label: 'Overview', icon: Grid3x3 },
    { id: 'rooms', label: 'Rooms', icon: Bed },
    { id: 'reservations', label: 'Reservations', icon: Calendar },
    { id: 'staff', label: 'Staff', icon: Users },
    { id: 'cashiering', label: 'Cashiering', icon: DollarSign },
    { id: 'housekeeping', label: 'Housekeeping', icon: Home },
    { id: 'clients', label: 'Clients', icon: FileText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  if (loading) {
    return (
      <div className="management-container">
        <div className="loading-state">Loading hotels...</div>
      </div>
    );
  }

  return (
    <div className="hotels-management-container">
      <AlertContainer alerts={alerts} removeAlert={removeAlert} />
      
      <div className="hotels-layout">
        {/* Left Panel - Hotel List */}
        <div className="hotels-sidebar">
          <div className="hotels-sidebar-header">
            <h2>My Hotels</h2>
            <button className="btn-primary" onClick={openCreateModal}>
              <Plus size={18} />
              Add Hotel
            </button>
          </div>

          <div className="hotels-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search hotels..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="hotels-list">
            {filteredHotels.length === 0 ? (
              <div className="empty-state-small">
                <Hotel size={32} />
                <p>No hotels found</p>
              </div>
            ) : (
              filteredHotels.map((hotel) => (
                <div
                  key={hotel.id}
                  className={`hotel-list-item ${selectedHotelId === hotel.id ? 'active' : ''}`}
                  onClick={() => handleSelectHotel(hotel)}
                >
                  <div className="hotel-list-item-header">
                    <h3>{hotel.name}</h3>
                    <span 
                      className="subscription-badge-small"
                      style={{
                        background: `${getSubscriptionColor(hotel.subscription)}20`,
                        color: getSubscriptionColor(hotel.subscription),
                      }}
                    >
                      {hotel.subscription.charAt(0).toUpperCase() + hotel.subscription.slice(1)}
                    </span>
                  </div>
                  {hotel.email && (
                    <div className="hotel-list-item-detail">
                      <Mail size={14} />
                      <span>{hotel.email}</span>
                    </div>
                  )}
                  <div className="hotel-list-item-actions">
                    <button 
                      className="btn-icon-small" 
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(hotel);
                      }}
                    >
                      <Edit size={14} />
                    </button>
                    <button 
                      className="btn-icon-small danger" 
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(hotel.id);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Panel - Management Tabs */}
        <div className="hotels-content">
          {selectedHotel ? (
            <>
              <div className="hotels-content-header">
                <div>
                  <h2>{selectedHotel.name}</h2>
                  <p>Manage all aspects of this hotel</p>
                </div>
                <div 
                  className="status-badge"
                  style={{
                    background: selectedHotel.status === 'active' ? '#22c55e20' : '#ef444420',
                    color: selectedHotel.status === 'active' ? '#22c55e' : '#ef4444',
                    borderColor: selectedHotel.status === 'active' ? '#22c55e' : '#ef4444'
                  }}
                >
                  {selectedHotel.status === 'active' ? <CheckCircle size={14} /> : <XCircle size={14} />}
                  <span>{selectedHotel.status}</span>
                </div>
              </div>

              <div className="hotels-tabs">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      className={`hotels-tab ${activeTab === tab.id ? 'active' : ''}`}
                      onClick={() => setActiveTab(tab.id)}
                    >
                      <Icon size={18} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="hotels-tab-content">
                {activeTab === 'overview' && (
                  <div className="hotel-overview">
                    <div className="overview-grid">
                      <div className="overview-card">
                        <h3>Hotel Information</h3>
                        <div className="overview-details">
                          {selectedHotel.email && (
                            <div className="overview-detail-item">
                              <Mail size={16} />
                              <span>{selectedHotel.email}</span>
                            </div>
                          )}
                          {selectedHotel.phone && (
                            <div className="overview-detail-item">
                              <Phone size={16} />
                              <span>{selectedHotel.phone}</span>
                            </div>
                          )}
                          {selectedHotel.address && (
                            <div className="overview-detail-item">
                              <MapPin size={16} />
                              <span>{selectedHotel.address}</span>
                            </div>
                          )}
                          {selectedHotel.website && (
                            <div className="overview-detail-item">
                              <Globe size={16} />
                              <a href={selectedHotel.website} target="_blank" rel="noopener noreferrer">
                                {selectedHotel.website}
                              </a>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="overview-card">
                        <h3>Subscription</h3>
                        <div className="overview-details">
                          <div className="overview-detail-item">
                            <span className="overview-label">Plan:</span>
                            <span 
                              className="subscription-badge"
                              style={{
                                background: `${getSubscriptionColor(selectedHotel.subscription)}20`,
                                color: getSubscriptionColor(selectedHotel.subscription),
                                borderColor: getSubscriptionColor(selectedHotel.subscription)
                              }}
                            >
                              {selectedHotel.subscription.charAt(0).toUpperCase() + selectedHotel.subscription.slice(1)}
                            </span>
                          </div>
                          <div className="overview-detail-item">
                            <span className="overview-label">Start Date:</span>
                            <span>{formatDate(selectedHotel.subscription_start_date)}</span>
                          </div>
                          <div className="overview-detail-item">
                            <span className="overview-label">End Date:</span>
                            <span>{formatDate(selectedHotel.subscription_end_date)}</span>
                          </div>
                          <div className="overview-detail-item">
                            <span className="overview-label">Status:</span>
                            <span>{selectedHotel.subscription_status}</span>
                          </div>
                        </div>
                      </div>
                      <div className="overview-card">
                        <h3>Created</h3>
                        <div className="overview-details">
                          <div className="overview-detail-item">
                            <Calendar size={16} />
                            <span>{formatDate(selectedHotel.created_at)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Hotel Images Gallery */}
                    {selectedHotel.images && selectedHotel.images.length > 0 && (
                      <div className="overview-card overview-images-card">
                        <h3>Hotel Images</h3>
                        <div className="hotel-images-gallery">
                          {selectedHotel.images.map((image, index) => (
                            <div key={index} className="hotel-image-item">
                              <img 
                                src={`/api/hotels/images.php?path=${encodeURIComponent(image)}`} 
                                alt={`${selectedHotel.name} - Image ${index + 1}`}
                                loading="lazy"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                {activeTab === 'rooms' && <RoomsManagement />}
                {activeTab === 'reservations' && <ReservationManagement />}
                {activeTab === 'staff' && <UsersManagement />}
                {activeTab === 'cashiering' && <CashieringManagement />}
                {activeTab === 'housekeeping' && <HousekeepingManagement />}
                {activeTab === 'clients' && <ClientsManagement />}
                {activeTab === 'settings' && (
                  <div className="hotel-settings">
                    <button className="btn-primary" onClick={() => openEditModal(selectedHotel)}>
                      <Edit size={18} />
                      Edit Hotel Settings
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="hotels-empty-state">
              <Hotel size={64} />
              <h3>Select a Hotel</h3>
              <p>Choose a hotel from the list to start managing it</p>
            </div>
          )}
        </div>
      </div>

      {/* Hotel Create/Edit Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => { setShowModal(false); resetForm(); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>{editingHotel ? 'Edit Hotel' : 'Add New Hotel'}</h3>
            
            <form className="management-form" onSubmit={handleSubmit}>
              <div className="form-group">
                <label>Hotel Name *</label>
                <input 
                  type="text" 
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Grand Hotel" 
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Email</label>
                  <input 
                    type="email" 
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="hotel@example.com"
                  />
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input 
                    type="tel" 
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+1 234 567 8900"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Address</label>
                <input 
                  type="text" 
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="123 Main Street, City, State, ZIP"
                />
              </div>

              <div className="form-group">
                <label>Website</label>
                <input 
                  type="url" 
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://www.hotel.com"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Subscription Plan *</label>
                  <select 
                    value={formData.subscription}
                    onChange={(e) => setFormData({ ...formData, subscription: e.target.value as any })}
                    required
                    title="Select subscription plan"
                  >
                    <option value="basic">Basic</option>
                    <option value="premium">Premium</option>
                    <option value="enterprise">Enterprise</option>
                  </select>
                </div>
                {editingHotel && (
                  <div className="form-group">
                    <label>Status *</label>
                    <select 
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                      required
                      title="Select hotel status"
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="form-group">
                <label>Hotel Images (up to 7 images)</label>
                <div className="image-upload-container">
                  <input
                    type="file"
                    id="hotel-images"
                    accept="image/*"
                    multiple
                    onChange={handleImageSelect}
                    style={{ display: 'none' }}
                  />
                  <label htmlFor="hotel-images" className="image-upload-button">
                    <Plus size={20} />
                    <span>Select Images</span>
                  </label>
                  <small style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem', marginTop: '0.5rem', display: 'block' }}>
                    {selectedImages.length}/7 images selected. Max 5MB per image.
                  </small>
                  
                  {imagePreviews.length > 0 && (
                    <div className="image-preview-grid">
                      {imagePreviews.map((preview, index) => (
                        <div key={index} className="image-preview-item">
                          <img src={preview} alt={`Preview ${index + 1}`} />
                          <button
                            type="button"
                            className="remove-image-btn"
                            onClick={() => removeImage(index)}
                          >
                            <X size={16} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  
                  {editingHotel && editingHotel.images && editingHotel.images.length > 0 && (
                    <div className="existing-images" style={{ marginTop: '1rem' }}>
                      <h4 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>Current Images:</h4>
                      <div className="image-preview-grid">
                        {editingHotel.images.map((image, index) => (
                          <div key={index} className="image-preview-item">
                            <img src={`/api/hotels/images.php?path=${encodeURIComponent(image)}`} alt={`Hotel ${index + 1}`} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => { setShowModal(false); resetForm(); }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={uploadingImages}>
                  {uploadingImages ? 'Uploading...' : editingHotel ? 'Update' : 'Create'} Hotel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
