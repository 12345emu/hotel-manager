import { useState, useEffect } from 'react';
import { Hotel, Plus, Edit, Trash2, CheckCircle, XCircle, Wrench, AlertCircle, ArrowRight, X } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import './Management.css';

interface Room {
  id: string;
  room_number: string;
  room_type: string;
  status: 'available' | 'occupied' | 'maintenance' | 'cleaning';
  price_per_night: number;
  amenities?: string;
  description?: string;
  images?: string[];
}

export default function RoomsManagement() {
  const { hotel } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [formData, setFormData] = useState({
    room_number: '',
    room_type: '',
    price_per_night: '',
    status: 'available',
    amenities: '',
    description: '',
  });
  const [error, setError] = useState('');
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);

  useEffect(() => {
    loadRooms();
  }, []);

  const loadRooms = async () => {
    try {
      setLoading(true);
      const response = await api.getRooms();
      if (response.success && response.data) {
        const roomsData = Array.isArray(response.data) ? response.data : [];
        setRooms(roomsData);
      }
    } catch (error) {
      console.error('Failed to load rooms:', error);
      setRooms([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.room_number || !formData.room_type || !formData.price_per_night) {
      setError('Please fill in all required fields');
      return;
    }

    try {
      if (editingRoom) {
        // Update existing room
        const response = await api.updateRoom({
          id: parseInt(editingRoom.id),
          room_number: formData.room_number,
          room_type: formData.room_type,
          price_per_night: parseFloat(formData.price_per_night),
          status: formData.status,
          amenities: formData.amenities || undefined,
          description: formData.description || undefined,
        });

        if (response.success) {
          setShowModal(false);
          setEditingRoom(null);
          resetForm();
          loadRooms();
        }
      } else {
        // Create new room
        const response = await api.createRoom({
          room_number: formData.room_number,
          room_type: formData.room_type,
          price_per_night: parseFloat(formData.price_per_night),
          status: formData.status,
          amenities: formData.amenities || undefined,
          description: formData.description || undefined,
        });

        if (response.success) {
          const roomId = response.data.id;
          
          // Upload images if any were selected
          if (selectedImages.length > 0) {
            try {
              setUploadingImages(true);
              await api.uploadRoomImages(parseInt(roomId), selectedImages);
            } catch (uploadError: any) {
              console.error('Failed to upload images:', uploadError);
              // Don't block room creation if image upload fails
            } finally {
              setUploadingImages(false);
            }
          }
          
          setShowModal(false);
          resetForm();
          loadRooms();
        }
      }
    } catch (error: any) {
      setError(error.message || 'Failed to save room');
      setUploadingImages(false);
    }
  };

  const handleDelete = async (roomId: string) => {
    if (!confirm('Are you sure you want to delete this room?')) {
      return;
    }

    try {
      // Note: You'll need to add a deleteRoom method to the API
      // For now, we'll just show an alert
      alert('Delete functionality will be implemented soon');
    } catch (error: any) {
      alert(error.message || 'Failed to delete room');
    }
  };

  const resetForm = () => {
    setFormData({
      room_number: '',
      room_type: '',
      price_per_night: '',
      status: 'available',
      amenities: '',
      description: '',
    });
    setEditingRoom(null);
    setError('');
    setSelectedImages([]);
    setImagePreviews([]);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Limit to 3 images total
    const totalImages = selectedImages.length + files.length;
    if (totalImages > 3) {
      setError('Maximum 3 images allowed');
      return;
    }
    
    // Validate file types and sizes
    const validFiles: File[] = [];
    files.forEach(file => {
      if (!file.type.startsWith('image/')) {
        setError(`${file.name} is not a valid image file`);
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(`${file.name} exceeds 5MB limit`);
        return;
      }
      validFiles.push(file);
    });
    
    setSelectedImages([...selectedImages, ...validFiles]);
    setError('');
    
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

  const openEditModal = (room: Room) => {
    setEditingRoom(room);
    setFormData({
      room_number: room.room_number,
      room_type: room.room_type,
      price_per_night: room.price_per_night.toString(),
      status: room.status,
      amenities: room.amenities || '',
      description: room.description || '',
    });
    setSelectedImages([]);
    setImagePreviews([]);
    setShowModal(true);
  };

  const openCreateModal = () => {
    resetForm();
    setShowModal(true);
  };

  const getStatusColor = (status: Room['status']) => {
    switch (status) {
      case 'available': return '#22c55e';
      case 'occupied': return '#f59e0b';
      case 'maintenance': return '#ef4444';
      case 'cleaning': return '#6366f1';
      default: return '#6b7280';
    }
  };

  const getStatusIcon = (status: Room['status']) => {
    switch (status) {
      case 'available': return <CheckCircle size={16} />;
      case 'occupied': return <Hotel size={16} />;
      case 'maintenance': return <Wrench size={16} />;
      case 'cleaning': return <XCircle size={16} />;
      default: return <Hotel size={16} />;
    }
  };

  const parseAmenities = (amenities?: string): string[] => {
    if (!amenities) return [];
    try {
      return JSON.parse(amenities);
    } catch {
      return amenities.split(',').map(a => a.trim());
    }
  };

  if (loading) {
    return (
      <div className="management-container">
        <div className="loading-state">Loading rooms...</div>
      </div>
    );
  }

  return (
    <div className="management-container">
      <div className="management-header">
        <div>
          <h2>Room Management</h2>
          <p>Manage all your hotel rooms and their status</p>
        </div>
        <button className="btn-primary" onClick={openCreateModal}>
          <Plus size={18} />
          Add Room
        </button>
      </div>

      {rooms.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">
            <Hotel size={64} />
          </div>
          <h3>No Rooms Yet</h3>
          <p>Get started by adding your first room to your hotel.</p>
          <div className="empty-state-steps">
            <div className="step-item">
              <div className="step-number">1</div>
              <div className="step-content">
                <strong>Click "Add Room"</strong>
                <p>Start by adding your first room</p>
              </div>
            </div>
            <div className="step-item">
              <div className="step-number">2</div>
              <div className="step-content">
                <strong>Fill in Room Details</strong>
                <p>Enter room number, type, and price</p>
              </div>
            </div>
            <div className="step-item">
              <div className="step-number">3</div>
              <div className="step-content">
                <strong>Start Managing</strong>
                <p>Once rooms are added, you can create reservations</p>
              </div>
            </div>
          </div>
          <button className="btn-primary" onClick={openCreateModal}>
            <Plus size={18} />
            Add Your First Room
          </button>
        </div>
      ) : (
        <div className="rooms-grid">
          {rooms.map((room) => (
            <div key={room.id} className="room-card">
              {room.images && room.images.length > 0 && (
                <div className="room-image-preview">
                  <img 
                    src={`/api/rooms/images.php?path=${encodeURIComponent(room.images[0])}`} 
                    alt={`Room ${room.room_number}`}
                    loading="lazy"
                  />
                </div>
              )}
              <div className="room-header">
                <div>
                  <h3>Room {room.room_number}</h3>
                  <span className="room-type">{room.room_type}</span>
                </div>
                <div 
                  className="room-status"
                  style={{ 
                    background: `${getStatusColor(room.status)}20`,
                    color: getStatusColor(room.status),
                    borderColor: getStatusColor(room.status)
                  }}
                >
                  {getStatusIcon(room.status)}
                  <span>{room.status}</span>
                </div>
              </div>
              
              <div className="room-details">
                <div className="room-price">${room.price_per_night}/night</div>
                {room.amenities && parseAmenities(room.amenities).length > 0 && (
                  <div className="room-amenities">
                    {parseAmenities(room.amenities).map((amenity, idx) => (
                      <span key={idx} className="amenity-tag">{amenity}</span>
                    ))}
                  </div>
                )}
                {room.description && (
                  <p className="room-description">{room.description}</p>
                )}
              </div>

              <div className="room-actions">
                <button className="btn-icon" onClick={() => openEditModal(room)}>
                  <Edit size={16} />
                </button>
                <button className="btn-icon danger" onClick={() => handleDelete(room.id)}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => { setShowModal(false); resetForm(); }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>{editingRoom ? 'Edit Room' : 'Add New Room'}</h3>
            
            {error && (
              <div className="error-message" style={{ 
                padding: '0.75rem', 
                marginBottom: '1rem', 
                background: 'rgba(239, 68, 68, 0.1)', 
                border: '1px solid #ef4444', 
                borderRadius: '8px', 
                color: '#ef4444',
                fontSize: '0.875rem'
              }}>
                {error}
              </div>
            )}

            <form className="room-form" onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Room Number *</label>
                  <input 
                    type="text" 
                    value={formData.room_number}
                    onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
                    placeholder="101" 
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Room Type *</label>
                  <select 
                    value={formData.room_type}
                    onChange={(e) => setFormData({ ...formData, room_type: e.target.value })}
                    required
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
                    value={formData.price_per_night}
                    onChange={(e) => setFormData({ ...formData, price_per_night: e.target.value })}
                    placeholder="99" 
                    min="0"
                    step="0.01"
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Status *</label>
                  <select 
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    required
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
                  value={formData.amenities}
                  onChange={(e) => setFormData({ ...formData, amenities: e.target.value })}
                  placeholder="WiFi, TV, AC, Mini Bar"
                />
                <small style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem' }}>
                  Separate amenities with commas
                </small>
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea 
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  placeholder="Room description..."
                />
              </div>

              {!editingRoom && (
                <div className="form-group">
                  <label>Room Images (up to 3 images, optional)</label>
                  <div className="image-upload-container">
                    <input
                      type="file"
                      id="room-images"
                      accept="image/*"
                      multiple
                      onChange={handleImageSelect}
                      style={{ display: 'none' }}
                    />
                    <label htmlFor="room-images" className="image-upload-button">
                      <Plus size={20} />
                      <span>Select Images</span>
                    </label>
                    <small style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem', marginTop: '0.5rem', display: 'block' }}>
                      {selectedImages.length}/3 images selected. Max 5MB per image.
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
                  </div>
                </div>
              )}

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => { setShowModal(false); resetForm(); }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={uploadingImages}>
                  {uploadingImages ? 'Uploading Images...' : (editingRoom ? 'Update' : 'Create') + ' Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
