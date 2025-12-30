// Use proxy in development, direct URL in production
const API_BASE_URL = import.meta.env.DEV 
  ? '/api'  // Use Vite proxy in development
  : 'http://localhost/hotel-manager/backend/api';  // Direct URL in production

interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
}

class ApiService {
  private getToken(): string | null {
    // Try new auth structure first
    const authStr = localStorage.getItem('auth');
    if (authStr) {
      try {
        const auth = JSON.parse(authStr);
        const token = auth?.token || null;
        console.log('Token from auth:', token ? 'Found' : 'Not found', auth);
        return token;
      } catch (e) {
        console.error('Error parsing auth from localStorage:', e);
        // Fall through to old structure
      }
    }
    
    // Fallback to old hotel structure for backward compatibility
    const oldSaved = localStorage.getItem('hotel');
    if (oldSaved) {
      try {
        const hotel = JSON.parse(oldSaved);
        const token = hotel?.token || null;
        console.log('Token from hotel (legacy):', token ? 'Found' : 'Not found');
        return token;
      } catch (e) {
        console.error('Error parsing hotel from localStorage:', e);
        return null;
      }
    }
    
    console.warn('No auth or hotel found in localStorage');
    return null;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const token = this.getToken();
    const url = `${API_BASE_URL}${endpoint}`;

    console.log('API Request:', { url, method: options.method || 'GET', hasToken: !!token });

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };

    // Add Authorization header if token exists
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      console.log('Adding Authorization header with token');
    } else {
      console.warn('No token found in localStorage');
    }

    // Merge with existing headers if they exist
    if (options.headers) {
      if (options.headers instanceof Headers) {
        options.headers.forEach((value, key) => {
          headers[key] = value;
        });
      } else if (Array.isArray(options.headers)) {
        options.headers.forEach(([key, value]) => {
          headers[key] = value;
        });
      } else {
        Object.assign(headers, options.headers);
      }
    }

    const config: RequestInit = {
      ...options,
      headers: headers as HeadersInit,
      mode: 'cors',
      credentials: 'omit',
    };

    // Add token to query string for GET requests if not in header
    if (token && !headers['Authorization']) {
      const separator = endpoint.includes('?') ? '&' : '?';
      const urlWithToken = `${url}${separator}token=${encodeURIComponent(token)}`;
      try {
        const response = await fetch(urlWithToken, config);
        if (!response.ok) {
          const text = await response.text();
          throw new Error(`HTTP ${response.status}: ${text.substring(0, 200)}`);
        }
        return await response.json();
      } catch (error) {
        if (error instanceof TypeError && error.message === 'Failed to fetch') {
          throw new Error(`Cannot connect to ${urlWithToken}. Make sure Apache is running in XAMPP.`);
        }
        throw error;
      }
    }

    try {
      console.log('Making request to:', url);
      console.log('Request method:', config.method || 'GET');
      console.log('Request headers:', headers);
      console.log('Has Authorization header:', !!headers['Authorization']);
      if (headers['Authorization']) {
        console.log('Token (first 20 chars):', headers['Authorization'].substring(0, 20) + '...');
      }
      
      const response = await fetch(url, config);
      
      console.log('Response status:', response.status, response.statusText);
      
      // Get response text first to check if it's empty
      const responseText = await response.text();
      
      // Handle empty responses
      if (!responseText || responseText.trim() === '') {
        console.error('Empty response from server');
        if (!response.ok) {
          throw new Error(`Server returned empty response (${response.status} ${response.statusText})`);
        }
        // Return empty success response
        return { success: true, data: undefined, message: 'Success' } as ApiResponse<T>;
      }
      
      // Try to parse as JSON
      let data;
      try {
        data = JSON.parse(responseText);
      } catch (parseError) {
        console.error('Failed to parse JSON response:', responseText);
        // If it's an error status, try to extract error message
        if (!response.ok) {
          throw new Error(`Server error (${response.status}): ${responseText || response.statusText}`);
        }
        throw new Error(`Server returned invalid JSON (${response.status}): ${responseText.substring(0, 200)}`);
      }
      
      console.log('Response data:', data);
      
      if (!response.ok) {
        const errorMessage = data?.message || data?.error || `Request failed with status ${response.status}`;
        throw new Error(errorMessage);
      }
      
      return data;
    } catch (error) {
      console.error('Fetch error details:', error);
      
      if (error instanceof TypeError && error.message === 'Failed to fetch') {
        // Check if using proxy
        const isProxy = API_BASE_URL.startsWith('/');
        const errorMsg = isProxy
          ? `Cannot connect via proxy. The backend at http://localhost/hotel-manager/backend/api may not be accessible. Please verify Apache is running and restart the Vite dev server.`
          : `Cannot connect to ${url}. Please verify:\n1. Apache is running in XAMPP\n2. URL is correct: ${API_BASE_URL}\n3. Open http://localhost/hotel-manager/backend/verify.php to verify setup`;
        
        throw new Error(errorMsg);
      }
      if (error instanceof Error) {
        throw error;
      }
      throw new Error('Network error');
    }
  }

  // Authentication
  async login(email: string, password: string) {
    return this.request<{ hotel: any; token: string }>('/auth/login.php', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(data: {
    name: string;
    email: string;
    password: string;
    subscription: string;
    address?: string;
    phone?: string;
    website?: string;
  }) {
    return this.request<{ hotel: any; token: string }>('/auth/register.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Dashboard
  async getDashboardStats(period: 'today' | 'week' | 'month' | 'year' | 'custom' = 'week', startDate?: string, endDate?: string) {
    let url = `/dashboard/stats.php?period=${period}`;
    if (period === 'custom' && startDate && endDate) {
      url += `&start_date=${startDate}&end_date=${endDate}`;
    }
    return this.request(url);
  }

  // Hotels
  async getHotels() {
    return this.request('/hotels/index.php');
  }

  async createHotel(data: {
    name: string;
    subscription: string;
    email?: string;
    address?: string;
    phone?: string;
    website?: string;
  }) {
    return this.request('/hotels/index.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateHotel(data: {
    id: number;
    name?: string;
    email?: string;
    address?: string;
    phone?: string;
    website?: string;
    subscription?: string;
    status?: string;
  }) {
    return this.request('/hotels/index.php', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteHotel(id: number) {
    return this.request(`/hotels/index.php?id=${id}`, {
      method: 'DELETE',
    });
  }

  async switchHotel(hotelId: string) {
    return this.request('/hotels/switch.php', {
      method: 'POST',
      body: JSON.stringify({ hotel_id: hotelId }),
    });
  }

  // Subscription
  async getSubscriptionStatus() {
    return this.request<{
      subscription: string;
      start_date: string;
      end_date: string;
      status: string;
      is_expired: boolean;
      days_remaining: number;
      is_active: boolean;
    }>('/subscription/status.php');
  }

  // Rooms
  async getRooms() {
    return this.request('/rooms/index.php');
  }

  async createRoom(data: {
    room_number: string;
    room_type: string;
    price_per_night: number;
    status?: string;
    amenities?: string;
    description?: string;
  }) {
    return this.request('/rooms/index.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateRoom(data: {
    id: number;
    room_number?: string;
    room_type?: string;
    price_per_night?: number;
    status?: string;
    amenities?: string;
    description?: string;
  }) {
    return this.request('/rooms/update.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async uploadRoomImages(roomId: number, images: File[]) {
    const formData = new FormData();
    formData.append('room_id', roomId.toString());
    
    images.forEach((file) => {
      formData.append('images[]', file);
    });

    const token = this.getToken();
    const response = await fetch('/api/rooms/upload.php', {
      method: 'POST',
      headers: token ? {
        'Authorization': `Bearer ${token}`
      } : {},
      body: formData,
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'Failed to upload images');
    }
    
    return data;
  }

  // Profile
  async getProfile() {
    return this.request('/users/profile.php');
  }

  async updateProfile(data: {
    first_name?: string;
    last_name?: string;
    phone?: string;
    current_password?: string;
    new_password?: string;
  }) {
    return this.request('/users/profile.php', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async uploadAvatar(file: File) {
    const formData = new FormData();
    formData.append('avatar', file);

    const token = this.getToken();
    const response = await fetch('/api/users/avatar_upload.php', {
      method: 'POST',
      headers: token ? {
        'Authorization': `Bearer ${token}`
      } : {},
      body: formData,
    });

    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || 'Failed to upload avatar');
    }
    
    return data;
  }

  // Bookings
  async getBookings() {
    return this.request('/bookings/index.php');
  }

  async createBooking(data: {
    room_id: number;
    guest_name: string;
    guest_email?: string;
    guest_phone?: string;
    check_in: string;
    check_out: string;
    number_of_guests?: number;
    total_amount: number;
    status?: string;
    payment_status?: string;
    special_requests?: string;
    client_id?: number;
  }) {
    return this.request('/bookings/index.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateBooking(data: {
    id: string;
    guest_name?: string;
    guest_email?: string;
    guest_phone?: string;
    room_id?: number;
    check_in?: string;
    check_out?: string;
    number_of_guests?: number;
    total_amount?: number;
    special_requests?: string;
    status?: 'pending' | 'confirmed' | 'checked_in' | 'checked_out' | 'cancelled';
    payment_status?: 'pending' | 'paid' | 'refunded';
  }) {
    return this.request('/bookings/update.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

      // Clients
      async getClients() {
        return this.request('/clients/index.php');
      }

  // Users/Staff
  async getUsers() {
    return this.request<Array<{
      id: number;
      email: string;
      first_name: string;
      last_name: string;
      phone?: string;
      status: 'active' | 'inactive' | 'suspended';
      role: 'staff' | 'manager' | 'owner';
      created_at: string;
    }>>('/users/index.php');
  }

  async createUser(data: {
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    phone?: string;
    role: 'staff' | 'manager';
  }) {
    return this.request('/users/index.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateUser(data: {
    id: number;
    first_name?: string;
    last_name?: string;
    phone?: string;
    password?: string;
    role?: 'staff' | 'manager';
    status?: 'active' | 'inactive' | 'suspended';
  }) {
    return this.request('/users/update.php', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  }

  async deleteUser(id: number) {
    return this.request('/users/delete.php', {
      method: 'DELETE',
      body: JSON.stringify({ id }),
    });
  }

      async createClient(data: {
        first_name: string;
        last_name: string;
        email?: string;
        phone?: string;
        address?: string;
        notes?: string;
      }) {
        return this.request('/clients/index.php', {
          method: 'POST',
          body: JSON.stringify(data),
        });
      }

      async updateClient(data: {
        id: string;
        first_name?: string;
        last_name?: string;
        email?: string;
        phone?: string;
        address?: string;
        notes?: string;
      }) {
        return this.request('/clients/update.php', {
          method: 'POST',
          body: JSON.stringify(data),
        });
      }

      async deleteClient(clientId: string) {
        return this.request('/clients/delete.php', {
          method: 'POST',
          body: JSON.stringify({ id: clientId }),
        });
      }

      async searchClients(query: string) {
        return this.request(`/clients/search.php?q=${encodeURIComponent(query)}`);
      }

  // Housekeeping
  async getHousekeepingTasks(status?: string, taskType?: string) {
    const params = new URLSearchParams();
    if (status) params.append('status', status);
    if (taskType) params.append('task_type', taskType);
    const query = params.toString();
    return this.request(`/housekeeping/index.php${query ? '?' + query : ''}`);
  }

  async createHousekeepingTask(data: {
    room_id: number;
    task_type: 'checkout' | 'stayover' | 'deep_clean' | 'maintenance' | 'inspection';
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    assigned_to?: string;
    notes?: string;
  }) {
    return this.request('/housekeeping/index.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateHousekeepingTask(data: {
    id: string;
    status?: 'pending' | 'in_progress' | 'completed' | 'cancelled';
    assigned_to?: string;
    priority?: 'low' | 'medium' | 'high' | 'urgent';
    notes?: string;
  }) {
    return this.request('/housekeeping/update.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Cashiering
  async getPayments(bookingId?: number, status?: string, dateFrom?: string, dateTo?: string) {
    const params = new URLSearchParams();
    if (bookingId) params.append('booking_id', bookingId.toString());
    if (status) params.append('status', status);
    if (dateFrom) params.append('date_from', dateFrom);
    if (dateTo) params.append('date_to', dateTo);
    const query = params.toString();
    return this.request(`/cashiering/payments.php${query ? '?' + query : ''}`);
  }

  async createPayment(data: {
    booking_id: number;
    amount: number;
    payment_method: 'cash' | 'card' | 'bank_transfer' | 'online' | 'check' | 'other';
    payment_type?: 'deposit' | 'full_payment' | 'partial' | 'refund' | 'adjustment';
    status?: 'pending' | 'completed' | 'failed' | 'refunded' | 'cancelled';
    notes?: string;
    processed_by?: string;
  }) {
    return this.request('/cashiering/payments.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getTransactions(dateFrom?: string, dateTo?: string, transactionType?: string) {
    const params = new URLSearchParams();
    if (dateFrom) params.append('date_from', dateFrom);
    if (dateTo) params.append('date_to', dateTo);
    if (transactionType) params.append('transaction_type', transactionType);
    const query = params.toString();
    return this.request(`/cashiering/transactions.php${query ? '?' + query : ''}`);
  }

  async getInvoices(bookingId?: number, status?: string) {
    const params = new URLSearchParams();
    if (bookingId) params.append('booking_id', bookingId.toString());
    if (status) params.append('status', status);
    const query = params.toString();
    return this.request(`/cashiering/invoices.php${query ? '?' + query : ''}`);
  }

  async createInvoice(data: {
    booking_id: number;
    subtotal?: number;
    tax_amount?: number;
    discount_amount?: number;
    status?: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
    due_date?: string;
    notes?: string;
  }) {
    return this.request('/cashiering/invoices.php', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
}

export const api = new ApiService();

