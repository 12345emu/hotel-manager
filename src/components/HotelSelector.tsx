import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { Hotel, Plus, ChevronDown, Check } from 'lucide-react';
import './HotelSelector.css';

export default function HotelSelector() {
  const { hotel, hotels, switchHotel, createHotel, loadHotels } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    subscription: 'basic',
    email: '',
    address: '',
    phone: '',
    website: '',
  });
  const [error, setError] = useState('');

  useEffect(() => {
    if (hotels.length === 0) {
      loadHotels();
    }
  }, []);

  const handleSwitch = async (hotelId: string) => {
    if (hotelId === hotel?.id) {
      setIsOpen(false);
      return;
    }

    try {
      setLoading(true);
      await switchHotel(hotelId);
      setIsOpen(false);
    } catch (err: any) {
      setError(err.message || 'Failed to switch hotel');
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.name.trim()) {
      setError('Hotel name is required');
      return;
    }

    try {
      setLoading(true);
      await createHotel(formData);
      setShowCreateForm(false);
      setFormData({
        name: '',
        subscription: 'basic',
        email: '',
        address: '',
        phone: '',
        website: '',
      });
    } catch (err: any) {
      setError(err.message || 'Failed to create hotel');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="hotel-selector">
      <button 
        className="hotel-selector-button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={loading}
      >
        <Hotel className="hotel-icon" />
        <span className="hotel-name">{hotel?.name || 'Select Hotel'}</span>
        <ChevronDown className={`chevron ${isOpen ? 'open' : ''}`} />
      </button>

      {isOpen && (
        <div className="hotel-dropdown">
          <div className="hotel-list">
            {hotels.length === 0 ? (
              <div className="no-hotels">No hotels found</div>
            ) : (
              hotels.map((h) => (
                <button
                  key={h.id}
                  className={`hotel-item ${h.id === hotel?.id ? 'active' : ''}`}
                  onClick={() => handleSwitch(h.id)}
                  disabled={loading}
                >
                  <div className="hotel-item-content">
                    <div className="hotel-item-name">{h.name}</div>
                    <div className="hotel-item-subscription">{h.subscription}</div>
                  </div>
                  {h.id === hotel?.id && <Check className="check-icon" />}
                </button>
              ))
            )}
          </div>

          <div className="hotel-divider"></div>

          {showCreateForm ? (
            <form className="create-hotel-form" onSubmit={handleCreate}>
              <h3>Create New Hotel</h3>
              
              {error && <div className="error-message">{error}</div>}

              <input
                type="text"
                placeholder="Hotel Name *"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />

              <select
                value={formData.subscription}
                onChange={(e) => setFormData({ ...formData, subscription: e.target.value })}
                title="Select subscription plan"
              >
                <option value="basic">Basic</option>
                <option value="premium">Premium</option>
                <option value="enterprise">Enterprise</option>
              </select>

              <input
                type="email"
                placeholder="Contact Email (optional)"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />

              <input
                type="text"
                placeholder="Address (optional)"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />

              <input
                type="tel"
                placeholder="Phone (optional)"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />

              <input
                type="url"
                placeholder="Website (optional)"
                value={formData.website}
                onChange={(e) => setFormData({ ...formData, website: e.target.value })}
              />

              <div className="form-actions">
                <button type="submit" disabled={loading} className="btn-create">
                  {loading ? 'Creating...' : 'Create Hotel'}
                </button>
                <button 
                  type="button" 
                  onClick={() => {
                    setShowCreateForm(false);
                    setError('');
                    setFormData({
                      name: '',
                      subscription: 'basic',
                      email: '',
                      address: '',
                      phone: '',
                      website: '',
                    });
                  }}
                  className="btn-cancel"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              className="create-hotel-button"
              onClick={() => setShowCreateForm(true)}
            >
              <Plus />
              Create New Hotel
            </button>
          )}
        </div>
      )}
    </div>
  );
}

