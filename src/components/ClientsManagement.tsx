import { useState, useEffect } from 'react';
import { Users, Search, Mail, Phone, Calendar, Star, Plus, Edit, Trash2, Eye } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from './Alert';
import './Management.css';

interface Client {
  id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  address?: string;
  loyalty_points: number;
  total_bookings: number;
  total_spent: number;
  last_visit?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export default function ClientsManagement() {
  const { hotel } = useAuth();
  const { alerts, success, error, removeAlert } = useAlert();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    address: '',
    notes: '',
  });

  const filteredClients = clients.filter(client =>
    client.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    client.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="management-container">
      <div className="management-header">
        <div>
          <h2>Client Management</h2>
          <p>Manage your guest database and loyalty program</p>
        </div>
        <button className="btn-primary">
          <Users /> Add Client
        </button>
      </div>

      <div className="management-filters">
        <div className="search-box">
          <Search />
          <input
            type="text"
            placeholder="Search clients by name or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="clients-grid">
        {filteredClients.map((client) => (
          <div key={client.id} className="client-card">
            <div className="client-header">
              <div className="client-avatar">
                {client.name.charAt(0)}
              </div>
              <div>
                <h3>{client.name}</h3>
                <div className="client-contact">
                  <span><Mail /> {client.email}</span>
                  <span><Phone /> {client.phone}</span>
                </div>
              </div>
            </div>

            <div className="client-stats">
              <div className="stat-item">
                <Calendar />
                <div>
                  <div className="stat-value">{client.totalBookings}</div>
                  <div className="stat-label">Total Bookings</div>
                </div>
              </div>
              <div className="stat-item">
                <Star />
                <div>
                  <div className="stat-value">{client.loyaltyPoints}</div>
                  <div className="stat-label">Loyalty Points</div>
                </div>
              </div>
            </div>

            <div className="client-footer">
              <div className="client-info">
                <span>Total Spent: <strong>${client.totalSpent.toLocaleString()}</strong></span>
                <span>Last Visit: {new Date(client.lastVisit).toLocaleDateString()}</span>
              </div>
              <div className="client-actions">
                <button className="btn-icon">View</button>
                <button className="btn-icon">Edit</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


