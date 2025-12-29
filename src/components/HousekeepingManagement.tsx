import { useState, useEffect } from 'react';
import { Home, Plus, CheckCircle, Clock, AlertCircle, User, Filter, Search, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { useAlert } from '../hooks/useAlert';
import { AlertContainer } from './Alert';
import './HousekeepingManagement.css';

interface HousekeepingTask {
  id: string;
  room_id: number;
  room_number: string;
  room_type: string;
  task_type: 'checkout' | 'stayover' | 'deep_clean' | 'maintenance' | 'inspection';
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  assigned_to?: string;
  notes?: string;
  started_at?: string;
  completed_at?: string;
  guest_name?: string;
  check_out?: string;
}

interface Room {
  id: string;
  room_number: string;
  room_type: string;
  status: string;
}

export default function HousekeepingManagement() {
  const { hotel } = useAuth();
  const { alerts, success, error, removeAlert } = useAlert();
  const [tasks, setTasks] = useState<HousekeepingTask[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterPriority, setFilterPriority] = useState<string>('all');
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    room_id: '',
    task_type: 'checkout' as HousekeepingTask['task_type'],
    priority: 'medium' as HousekeepingTask['priority'],
    assigned_to: '',
    notes: '',
  });

  useEffect(() => {
    loadTasks();
    loadRooms();
  }, [hotel?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadTasks = async () => {
    try {
      setLoading(true);
      const response = await api.getHousekeepingTasks();
      if (response.success && response.data) {
        const tasksData = Array.isArray(response.data) ? response.data : [];
        setTasks(tasksData);
      }
    } catch (err) {
      console.error('Failed to load tasks:', err);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const loadRooms = async () => {
    try {
      const response = await api.getRooms();
      if (response.success && response.data) {
        const roomsData = Array.isArray(response.data) ? response.data : [];
        setRooms(roomsData);
      }
    } catch (err) {
      console.error('Failed to load rooms:', err);
      setRooms([]);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.room_id) {
      error('Please select a room');
      return;
    }

    try {
      const response = await api.createHousekeepingTask({
        room_id: parseInt(formData.room_id),
        task_type: formData.task_type,
        priority: formData.priority,
        assigned_to: formData.assigned_to || undefined,
        notes: formData.notes || undefined,
      });

      if (response.success) {
        success('Housekeeping task created successfully!');
        setShowModal(false);
        setFormData({
          room_id: '',
          task_type: 'checkout',
          priority: 'medium',
          assigned_to: '',
          notes: '',
        });
        loadTasks();
      }
    } catch (err: any) {
      error(err.message || 'Failed to create task');
    }
  };

  const handleUpdateStatus = async (taskId: string, newStatus: HousekeepingTask['status']) => {
    try {
      const response = await api.updateHousekeepingTask({ id: taskId, status: newStatus });
      if (response.success) {
        success(`Task ${newStatus.replace('_', ' ')} successfully`);
        loadTasks();
      }
    } catch (err: any) {
      error(err.message || 'Failed to update task status');
    }
  };

  const filteredTasks = tasks.filter(task => {
    const matchesSearch = 
      task.room_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.assigned_to?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      task.guest_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus === 'all' || task.status === filterStatus;
    const matchesType = filterType === 'all' || task.task_type === filterType;
    const matchesPriority = filterPriority === 'all' || task.priority === filterPriority;

    return matchesSearch && matchesStatus && matchesType && matchesPriority;
  });

  const getStatusColor = (status: HousekeepingTask['status']) => {
    switch (status) {
      case 'completed': return '#22c55e';
      case 'in_progress': return '#3b82f6';
      case 'pending': return '#f59e0b';
      case 'cancelled': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getPriorityColor = (priority: HousekeepingTask['priority']) => {
    switch (priority) {
      case 'urgent': return '#ef4444';
      case 'high': return '#f59e0b';
      case 'medium': return '#3b82f6';
      case 'low': return '#6b7280';
      default: return '#6b7280';
    }
  };

  const getTaskTypeLabel = (type: HousekeepingTask['task_type']) => {
    const labels: Record<HousekeepingTask['task_type'], string> = {
      checkout: 'Checkout',
      stayover: 'Stayover',
      deep_clean: 'Deep Clean',
      maintenance: 'Maintenance',
      inspection: 'Inspection',
    };
    return labels[type] || type;
  };

  const pendingTasks = tasks.filter(t => t.status === 'pending').length;
  const inProgressTasks = tasks.filter(t => t.status === 'in_progress').length;
  const completedToday = tasks.filter(t => 
    t.status === 'completed' && 
    t.completed_at && 
    new Date(t.completed_at).toDateString() === new Date().toDateString()
  ).length;

  if (loading) {
    return <div className="loading-spinner">Loading Housekeeping Tasks...</div>;
  }

  return (
    <div className="housekeeping-management">
      <AlertContainer alerts={alerts} onRemove={removeAlert} />
      
      <div className="housekeeping-header">
        <div>
          <h2>Housekeeping Management</h2>
          <p>Manage room cleaning tasks and assignments</p>
        </div>
        <button className="btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={18} />
          New Task
        </button>
      </div>

      {/* Stats Cards */}
      <div className="housekeeping-stats">
        <div className="stat-card">
          <div className="stat-icon pending">
            <Clock size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{pendingTasks}</div>
            <div className="stat-label">Pending Tasks</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon in-progress">
            <RefreshCw size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{inProgressTasks}</div>
            <div className="stat-label">In Progress</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon completed">
            <CheckCircle size={24} />
          </div>
          <div className="stat-content">
            <div className="stat-value">{completedToday}</div>
            <div className="stat-label">Completed Today</div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="housekeeping-filters">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by room, staff, or guest..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="filter-group">
          <Filter size={18} />
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <div className="filter-group">
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)}>
            <option value="all">All Types</option>
            <option value="checkout">Checkout</option>
            <option value="stayover">Stayover</option>
            <option value="deep_clean">Deep Clean</option>
            <option value="maintenance">Maintenance</option>
            <option value="inspection">Inspection</option>
          </select>
        </div>

        <div className="filter-group">
          <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}>
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Tasks Table */}
      <div className="tasks-table-container">
        <table className="tasks-table">
          <thead>
            <tr>
              <th>Room</th>
              <th>Task Type</th>
              <th>Priority</th>
              <th>Assigned To</th>
              <th>Status</th>
              <th>Guest</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filteredTasks.length === 0 ? (
              <tr>
                <td colSpan={7} className="no-data">
                  No housekeeping tasks found
                </td>
              </tr>
            ) : (
              filteredTasks.map((task) => (
                <tr key={task.id}>
                  <td>
                    <div className="room-info">
                      <strong>{task.room_number}</strong>
                      <span className="room-type">{task.room_type}</span>
                    </div>
                  </td>
                  <td>
                    <span className="task-type-badge">
                      {getTaskTypeLabel(task.task_type)}
                    </span>
                  </td>
                  <td>
                    <span 
                      className="priority-badge"
                      style={{
                        background: `${getPriorityColor(task.priority)}20`,
                        color: getPriorityColor(task.priority),
                        borderColor: getPriorityColor(task.priority)
                      }}
                    >
                      {task.priority}
                    </span>
                  </td>
                  <td>
                    {task.assigned_to ? (
                      <div className="assigned-staff">
                        <User size={14} />
                        <span>{task.assigned_to}</span>
                      </div>
                    ) : (
                      <span className="unassigned">Unassigned</span>
                    )}
                  </td>
                  <td>
                    <span 
                      className="status-badge"
                      style={{
                        background: `${getStatusColor(task.status)}20`,
                        color: getStatusColor(task.status),
                        borderColor: getStatusColor(task.status)
                      }}
                    >
                      {task.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td>
                    {task.guest_name ? (
                      <span className="guest-name">{task.guest_name}</span>
                    ) : (
                      <span className="no-guest">-</span>
                    )}
                  </td>
                  <td>
                    <div className="task-actions">
                      {task.status === 'pending' && (
                        <button
                          className="action-btn start"
                          onClick={() => handleUpdateStatus(task.id, 'in_progress')}
                          title="Start Task"
                        >
                          <Clock size={16} />
                        </button>
                      )}
                      {task.status === 'in_progress' && (
                        <button
                          className="action-btn complete"
                          onClick={() => handleUpdateStatus(task.id, 'completed')}
                          title="Complete Task"
                        >
                          <CheckCircle size={16} />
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

      {/* Create Task Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Create Housekeeping Task</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateTask} className="task-form">
              <div className="form-group">
                <label>Room *</label>
                <select
                  value={formData.room_id}
                  onChange={(e) => setFormData({ ...formData, room_id: e.target.value })}
                  required
                >
                  <option value="">Select Room</option>
                  {rooms.map(room => (
                    <option key={room.id} value={room.id}>
                      {room.room_number} - {room.room_type} ({room.status})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Task Type *</label>
                  <select
                    value={formData.task_type}
                    onChange={(e) => setFormData({ ...formData, task_type: e.target.value as any })}
                    required
                  >
                    <option value="checkout">Checkout</option>
                    <option value="stayover">Stayover</option>
                    <option value="deep_clean">Deep Clean</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="inspection">Inspection</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value as any })}
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label>Assigned To</label>
                <input
                  type="text"
                  value={formData.assigned_to}
                  onChange={(e) => setFormData({ ...formData, assigned_to: e.target.value })}
                  placeholder="Staff name or ID"
                />
              </div>

              <div className="form-group">
                <label>Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  rows={3}
                  placeholder="Additional notes or instructions..."
                />
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create Task
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

