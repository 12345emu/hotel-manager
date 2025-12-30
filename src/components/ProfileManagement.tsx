import { useState, useEffect } from 'react';
import { User, Mail, Phone, Save, Camera, X, ChevronDown, ChevronUp, Lock } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import './Management.css';

export default function ProfileManagement() {
  const { user, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    current_password: '',
    new_password: '',
    confirm_password: '',
  });
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [selectedAvatar, setSelectedAvatar] = useState<File | null>(null);
  const [securityExpanded, setSecurityExpanded] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        phone: user.phone || '',
        current_password: '',
        new_password: '',
        confirm_password: '',
      });
    }
    loadProfile();
  }, [user]);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const response = await api.getProfile();
      if (response.success && response.data) {
        const profile = response.data;
        setFormData(prev => ({
          ...prev,
          first_name: profile.first_name || '',
          last_name: profile.last_name || '',
          email: profile.email || '',
          phone: profile.phone || '',
        }));
        if (profile.avatar) {
          setAvatarPreview(`/api/users/avatar.php?path=${encodeURIComponent(profile.avatar)}`);
        }
      }
    } catch (error: any) {
      console.error('Failed to load profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError('Please select a valid image file');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        setError('Image size must be less than 2MB');
        return;
      }
      setSelectedAvatar(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatarPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
      setError('');
    }
  };

  const removeAvatar = () => {
    setSelectedAvatar(null);
    setAvatarPreview(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);

    try {
      // Update profile info
      const updateData: any = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        phone: formData.phone,
      };

      // If password fields are filled, validate and include password change
      if (formData.new_password || formData.current_password) {
        if (!formData.current_password) {
          setError('Current password is required to change password');
          setSaving(false);
          return;
        }
        if (formData.new_password.length < 6) {
          setError('New password must be at least 6 characters');
          setSaving(false);
          return;
        }
        if (formData.new_password !== formData.confirm_password) {
          setError('New passwords do not match');
          setSaving(false);
          return;
        }
        updateData.current_password = formData.current_password;
        updateData.new_password = formData.new_password;
      }

      const response = await api.updateProfile(updateData);

      if (response.success) {
        // Upload avatar if selected
        if (selectedAvatar) {
          try {
            await api.uploadAvatar(selectedAvatar);
          } catch (avatarError: any) {
            console.error('Failed to upload avatar:', avatarError);
            // Don't fail the whole update if avatar upload fails
          }
        }

        setSuccess('Profile updated successfully');
        // Reload profile to get updated data
        await loadProfile();
        // Clear password fields
        setFormData(prev => ({
          ...prev,
          current_password: '',
          new_password: '',
          confirm_password: '',
        }));
        setSelectedAvatar(null);
      } else {
        setError(response.message || 'Failed to update profile');
      }
    } catch (error: any) {
      setError(error.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const getInitials = () => {
    const first = formData.first_name?.charAt(0) || '';
    const last = formData.last_name?.charAt(0) || '';
    return (first + last).toUpperCase() || user?.email?.charAt(0).toUpperCase() || 'U';
  };

  if (loading) {
    return (
      <div className="management-container">
        <div className="loading-state">Loading profile...</div>
      </div>
    );
  }

  return (
    <div className="management-container">
      <div className="management-header">
        <div>
          <h2>Profile Settings</h2>
          <p>Manage your personal information and account settings</p>
        </div>
      </div>

      {error && (
        <div className="profile-alert profile-alert-error">
          {error}
        </div>
      )}

      {success && (
        <div className="profile-alert profile-alert-success">
          {success}
        </div>
      )}

      <form className="profile-form" onSubmit={handleSubmit}>
        {/* Profile Header Card */}
        <div className="profile-header-card">
          <div className="profile-avatar-wrapper">
            <div className="avatar-container-large">
              {avatarPreview ? (
                <img src={avatarPreview} alt="Profile" className="avatar-image" />
              ) : (
                <div className="avatar-placeholder-large">
                  <span>{getInitials()}</span>
                </div>
              )}
              <div className="avatar-overlay-large">
                <label htmlFor="avatar-upload" className="avatar-upload-btn-large">
                  <Camera size={24} />
                  <span>Change Photo</span>
                </label>
                {avatarPreview && (
                  <button
                    type="button"
                    className="avatar-remove-btn-large"
                    onClick={removeAvatar}
                    title="Remove avatar"
                  >
                    <X size={20} />
                  </button>
                )}
              </div>
              <input
                type="file"
                id="avatar-upload"
                accept="image/*"
                onChange={handleAvatarSelect}
                style={{ display: 'none' }}
              />
            </div>
          </div>
          <div className="profile-header-info">
            <h3 className="profile-name">
              {formData.first_name || formData.last_name 
                ? `${formData.first_name} ${formData.last_name}`.trim() 
                : 'User'}
            </h3>
            <p className="profile-email">
              <Mail size={16} />
              {formData.email}
            </p>
            <p className="profile-hint">
              JPG, PNG or GIF. Max size 2MB
            </p>
          </div>
        </div>

        {/* Personal Information Card */}
        <div className="profile-card">
          <div className="profile-card-header">
            <h3>
              <User size={20} />
              Personal Information
            </h3>
            <p>Update your personal details and contact information</p>
          </div>
          <div className="profile-card-body">
            <div className="form-row">
              <div className="form-group">
                <label>
                  <User size={16} className="input-icon" />
                  First Name
                </label>
                <input
                  type="text"
                  value={formData.first_name}
                  onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                  placeholder="John"
                />
              </div>
              <div className="form-group">
                <label>
                  <User size={16} className="input-icon" />
                  Last Name
                </label>
                <input
                  type="text"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  placeholder="Doe"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>
                  <Mail size={16} className="input-icon" />
                  Email Address
                </label>
                <input
                  type="email"
                  value={formData.email}
                  disabled
                  className="input-disabled"
                />
                <small className="form-hint">
                  Email cannot be changed
                </small>
              </div>
              <div className="form-group">
                <label>
                  <Phone size={16} className="input-icon" />
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+1 234-567-8900"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Security Card */}
        <div className="profile-card profile-card-collapsible">
          <div 
            className="profile-card-header profile-card-header-clickable"
            onClick={() => setSecurityExpanded(!securityExpanded)}
          >
            <div>
              <h3>
                <Lock size={20} />
                Security Settings
              </h3>
              <p>Change your password to keep your account secure</p>
            </div>
            <div className="profile-card-toggle">
              {securityExpanded ? (
                <ChevronUp size={24} />
              ) : (
                <ChevronDown size={24} />
              )}
            </div>
          </div>
          {securityExpanded && (
            <div className="profile-card-body profile-card-body-animated">
              <div className="security-note">
                <p>Leave password fields blank if you don't want to change your password</p>
              </div>
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  value={formData.current_password}
                  onChange={(e) => setFormData({ ...formData, current_password: e.target.value })}
                  placeholder="Enter current password"
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>New Password</label>
                  <input
                    type="password"
                    value={formData.new_password}
                    onChange={(e) => setFormData({ ...formData, new_password: e.target.value })}
                    placeholder="Enter new password (min. 6 characters)"
                  />
                </div>
                <div className="form-group">
                  <label>Confirm New Password</label>
                  <input
                    type="password"
                    value={formData.confirm_password}
                    onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
                    placeholder="Confirm new password"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="profile-form-actions">
          <button type="submit" className="btn-primary btn-save" disabled={saving}>
            <Save size={18} />
            {saving ? 'Saving Changes...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

