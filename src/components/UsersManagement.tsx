import { useState, useEffect } from 'react';
import { Users, Search, Mail, Phone, Plus, Edit, Trash2, Shield, UserCheck, UserX } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from './Alert';
import './Management.css';

interface StaffUser {
  id: number;
  email: string;
  first_name: string;
  last_name: string;
  phone?: string;
  status: 'active' | 'inactive' | 'suspended';
  role: 'staff' | 'manager' | 'owner';
  created_at: string;
}

export default function UsersManagement() {
  const { hotel } = useAuth();
  const { alerts, success, error, removeAlert } = useAlert();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<StaffUser | null>(null);
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    first_name: '',
    last_name: '',
    phone: '',
    role: 'staff' as 'staff' | 'manager',
    status: 'active' as 'active' | 'inactive' | 'suspended',
  });

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await api.getUsers();
      if (response.success && response.data) {
        setUsers(response.data);
      } else {
        error('Failed to load users');
      }
    } catch (err: any) {
      console.error('Failed to load users:', err);
      error(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.email || !formData.first_name || !formData.last_name) {
      error('Please fill in all required fields');
      return;
    }

    if (!editingUser && !formData.password) {
      error('Password is required for new users');
      return;
    }

    try {
      if (editingUser) {
        // Update existing user
        const updateData: any = {
          id: editingUser.id,
          first_name: formData.first_name,
          last_name: formData.last_name,
          phone: formData.phone,
          status: formData.status,
        };

        if (formData.password) {
          updateData.password = formData.password;
        }

        if (formData.role !== editingUser.role) {
          updateData.role = formData.role;
        }

        const response = await api.updateUser(updateData);
        if (response.success) {
          success('User updated successfully');
          setShowModal(false);
          resetForm();
          loadUsers();
        } else {
          error(response.message || 'Failed to update user');
        }
      } else {
        // Create new user
        const response = await api.createUser({
          email: formData.email,
          password: formData.password,
          first_name: formData.first_name,
          last_name: formData.last_name,
          phone: formData.phone,
          role: formData.role,
        });
        if (response.success) {
          success('User created successfully');
          setShowModal(false);
          resetForm();
          loadUsers();
        } else {
          error(response.message || 'Failed to create user');
        }
      }
    } catch (err: any) {
      console.error('Failed to save user:', err);
      error(err.message || 'Failed to save user');
    }
  };

  const handleEdit = (user: StaffUser) => {
    setEditingUser(user);
    setFormData({
      email: user.email,
      password: '',
      first_name: user.first_name,
      last_name: user.last_name,
      phone: user.phone || '',
      role: user.role === 'owner' ? 'staff' : user.role,
      status: user.status,
    });
    setShowModal(true);
  };

  const handleDelete = async (user: StaffUser) => {
    const userName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email || 'this user';
    if (!window.confirm(`Are you sure you want to remove ${userName}?`)) {
      return;
    }

    try {
      const response = await api.deleteUser(user.id);
      if (response.success) {
        success('User removed successfully');
        loadUsers();
      } else {
        error(response.message || 'Failed to remove user');
      }
    } catch (err: any) {
      console.error('Failed to delete user:', err);
      error(err.message || 'Failed to remove user');
    }
  };

  const resetForm = () => {
    setFormData({
      email: '',
      password: '',
      first_name: '',
      last_name: '',
      phone: '',
      role: 'staff',
      status: 'active',
    });
    setEditingUser(null);
  };

  const filteredUsers = users.filter(user =>
    `${user.first_name || ''} ${user.last_name || ''}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (user.email || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'owner':
        return <span className="role-badge owner">Owner</span>;
      case 'manager':
        return <span className="role-badge manager">Manager</span>;
      case 'staff':
        return <span className="role-badge staff">Staff</span>;
      default:
        return <span className="role-badge">{role}</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'active':
        return <span className="status-badge active">Active</span>;
      case 'inactive':
        return <span className="status-badge inactive">Inactive</span>;
      case 'suspended':
        return <span className="status-badge suspended">Suspended</span>;
      default:
        return <span className="status-badge">{status}</span>;
    }
  };

  return (
    <div className="management-container">
      <AlertContainer alerts={alerts} onRemove={removeAlert} />
      
      <div className="management-header">
        <div>
          <h2>Staff Management</h2>
          <p>Manage your hotel staff and their access levels</p>
        </div>
        <button 
          className="btn-primary"
          onClick={() => {
            resetForm();
            setShowModal(true);
          }}
        >
          <Plus size={18} /> Add Staff
        </button>
      </div>

      <div className="management-filters">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search staff by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <div className="loading-state">Loading users...</div>
      ) : (
        <div className="users-table-container">
          <table className="management-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="empty-state">
                    {searchTerm ? 'No users found matching your search' : 'No staff members yet. Add your first staff member!'}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="user-name-cell">
                        <div className="user-avatar-small">
                          {(user.first_name || '').charAt(0).toUpperCase()}{(user.last_name || '').charAt(0).toUpperCase()}
                        </div>
                        <span>{user.first_name || ''} {user.last_name || ''}</span>
                      </div>
                    </td>
                    <td>
                      <div className="email-cell">
                        <Mail size={14} />
                        {user.email}
                      </div>
                    </td>
                    <td>
                      {user.phone ? (
                        <div className="phone-cell">
                          <Phone size={14} />
                          {user.phone}
                        </div>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td>{getRoleBadge(user.role)}</td>
                    <td>{getStatusBadge(user.status)}</td>
                    <td>{new Date(user.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className="action-buttons">
                        {user.role !== 'owner' && (
                          <>
                            <button
                              className="btn-icon edit"
                              onClick={() => handleEdit(user)}
                              title="Edit user"
                            >
                              <Edit size={16} />
                            </button>
                            <button
                              className="btn-icon delete"
                              onClick={() => handleDelete(user)}
                              title="Remove user"
                            >
                              <Trash2 size={16} />
                            </button>
                          </>
                        )}
                        {user.role === 'owner' && (
                          <span className="text-muted">Owner</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => {
          setShowModal(false);
          resetForm();
        }}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingUser ? 'Edit Staff Member' : 'Add New Staff Member'}</h3>
              <button className="modal-close" onClick={() => {
                setShowModal(false);
                resetForm();
              }}>
                ×
              </button>
            </div>
            <form onSubmit={handleSubmit} className="management-form">
              {!editingUser && (
                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                    placeholder="staff@example.com"
                  />
                </div>
              )}
              
              {!editingUser && (
                <div className="form-group">
                  <label>Password *</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    required={!editingUser}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                  />
                </div>
              )}

              {editingUser && (
                <div className="form-group">
                  <label>New Password (leave blank to keep current)</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Leave blank to keep current password"
                    minLength={6}
                  />
                </div>
              )}

              <div className="form-row">
                <div className="form-group">
                  <label>First Name *</label>
                  <input
                    type="text"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    required
                    placeholder="John"
                  />
                </div>
                <div className="form-group">
                  <label>Last Name *</label>
                  <input
                    type="text"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    required
                    placeholder="Doe"
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Phone</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+1-555-0123"
                />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Role *</label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as 'staff' | 'manager' })}
                    required
                  >
                    <option value="staff">Staff</option>
                    <option value="manager">Manager</option>
                  </select>
                </div>
                {editingUser && (
                  <div className="form-group">
                    <label>Status *</label>
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value as 'active' | 'inactive' | 'suspended' })}
                      required
                    >
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="suspended">Suspended</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => {
                  setShowModal(false);
                  resetForm();
                }}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  {editingUser ? 'Update Staff' : 'Create Staff'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

