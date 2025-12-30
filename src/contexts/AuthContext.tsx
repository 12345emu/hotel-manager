import { createContext, useContext, useState, ReactNode } from 'react';
import { api } from '../services/api';

interface User {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  status?: string;
}

interface Hotel {
  id: string;
  name: string;
  email?: string;
  subscription: 'basic' | 'premium' | 'enterprise';
  subscription_start_date?: string;
  subscription_end_date?: string;
  subscription_status?: 'active' | 'expired' | 'cancelled';
  address?: string;
  phone?: string;
  website?: string;
  role?: 'owner' | 'manager' | 'staff';
}

interface AuthContextType {
  user: User | null;
  hotel: Hotel | null;
  hotels: Hotel[];
  login: (email: string, password: string) => Promise<boolean>;
  register: (hotelData: { 
    name: string; 
    email: string; 
    password: string; 
    subscription: string;
    address?: string;
    phone?: string;
    website?: string;
    first_name?: string;
    last_name?: string;
  }) => Promise<boolean>;
  switchHotel: (hotelId: string) => Promise<boolean>;
  createHotel: (hotelData: {
    name: string;
    subscription: string;
    email?: string;
    address?: string;
    phone?: string;
    website?: string;
  }) => Promise<boolean>;
  loadHotels: () => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthState {
  user: User | null;
  hotel: Hotel | null;
  hotels: Hotel[];
  token: string | null;
}

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [authState, setAuthState] = useState<AuthState>(() => {
    const saved = localStorage.getItem('auth');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return { user: null, hotel: null, hotels: [], token: null };
      }
    }
    return { user: null, hotel: null, hotels: [], token: null };
  });

  const saveAuthState = (state: AuthState) => {
    setAuthState(state);
    localStorage.setItem('auth', JSON.stringify(state));
  };

  const login = async (email: string, password: string): Promise<boolean> => {
    try {
      const response = await api.login(email, password);
      
      if (response.success && response.data) {
        const user: User = {
          id: response.data.user.id.toString(),
          email: response.data.user.email,
          first_name: response.data.user.first_name,
          last_name: response.data.user.last_name,
          phone: response.data.user.phone,
          status: response.data.user.status,
        };

        const hotels: Hotel[] = (response.data.hotels || []).map((h: any) => ({
          id: h.id.toString(),
          name: h.name,
          email: h.email,
          subscription: h.subscription,
          subscription_start_date: h.subscription_start_date,
          subscription_end_date: h.subscription_end_date,
          subscription_status: h.subscription_status,
          role: h.role,
        }));

        const defaultHotel: Hotel = {
          id: response.data.hotel.id.toString(),
          name: response.data.hotel.name,
          email: response.data.hotel.email,
          subscription: response.data.hotel.subscription,
          subscription_start_date: response.data.hotel.subscription_start_date,
          subscription_end_date: response.data.hotel.subscription_end_date,
          subscription_status: response.data.hotel.subscription_status,
          role: response.data.hotel.role,
        };

        const newState: AuthState = {
          user,
          hotel: defaultHotel,
          hotels,
          token: response.data.token,
        };

        saveAuthState(newState);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  };

  const register = async (hotelData: { 
    name: string; 
    email: string; 
    password: string; 
    subscription: string;
    address?: string;
    phone?: string;
    website?: string;
    first_name?: string;
    last_name?: string;
  }): Promise<boolean> => {
    try {
      const response = await api.register(hotelData);
      
      if (response.success && response.data) {
        const user: User = {
          id: response.data.user.id.toString(),
          email: response.data.user.email,
          first_name: response.data.user.first_name,
          last_name: response.data.user.last_name,
          phone: response.data.user.phone,
          status: response.data.user.status,
        };

        const hotels: Hotel[] = (response.data.hotels || []).map((h: any) => ({
          id: h.id.toString(),
          name: h.name,
          email: h.email,
          subscription: h.subscription,
          subscription_start_date: h.subscription_start_date,
          subscription_end_date: h.subscription_end_date,
          subscription_status: h.subscription_status,
          role: h.role || 'owner',
        }));

        const defaultHotel: Hotel = {
          id: response.data.hotel.id.toString(),
          name: response.data.hotel.name,
          email: response.data.hotel.email,
          subscription: response.data.hotel.subscription,
          subscription_start_date: response.data.hotel.subscription_start_date,
          subscription_end_date: response.data.hotel.subscription_end_date,
          subscription_status: response.data.hotel.subscription_status,
          role: 'owner',
        };

        const newState: AuthState = {
          user,
          hotel: defaultHotel,
          hotels,
          token: response.data.token,
        };

        saveAuthState(newState);
        return true;
      }
      return false;
    } catch (error: any) {
      console.error('Registration error:', error);
      throw new Error(error.message || 'Registration failed. Please check your connection and try again.');
    }
  };

  const switchHotel = async (hotelId: string): Promise<boolean> => {
    try {
      const response = await api.switchHotel(hotelId);
      
      if (response.success && response.data) {
        const newHotel: Hotel = {
          id: response.data.hotel.id.toString(),
          name: response.data.hotel.name,
          email: response.data.hotel.email,
          subscription: response.data.hotel.subscription,
          subscription_start_date: response.data.hotel.subscription_start_date,
          subscription_end_date: response.data.hotel.subscription_end_date,
          subscription_status: response.data.hotel.subscription_status,
          role: response.data.hotel.role,
        };

        const newState: AuthState = {
          ...authState,
          hotel: newHotel,
          token: response.data.token,
        };

        saveAuthState(newState);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Switch hotel error:', error);
      throw error;
    }
  };

  const createHotel = async (hotelData: {
    name: string;
    subscription: string;
    email?: string;
    address?: string;
    phone?: string;
    website?: string;
  }): Promise<boolean> => {
    try {
      const response = await api.createHotel(hotelData);
      
      if (response.success && response.data) {
        const newHotel: Hotel = {
          id: response.data.id.toString(),
          name: response.data.name,
          email: response.data.email,
          subscription: response.data.subscription,
          subscription_start_date: response.data.subscription_start_date,
          subscription_end_date: response.data.subscription_end_date,
          subscription_status: response.data.subscription_status,
        };

        // Reload hotels list
        await loadHotels();
        
        // Optionally switch to the new hotel
        await switchHotel(newHotel.id);
        
        return true;
      }
      return false;
    } catch (error) {
      console.error('Create hotel error:', error);
      throw error;
    }
  };

  const loadHotels = async (): Promise<void> => {
    try {
      const response = await api.getHotels();
      
      if (response.success && response.data) {
        const hotels: Hotel[] = (response.data || []).map((h: any) => ({
          id: h.id.toString(),
          name: h.name,
          email: h.email,
          subscription: h.subscription,
          subscription_start_date: h.subscription_start_date,
          subscription_end_date: h.subscription_end_date,
          subscription_status: h.subscription_status,
          role: h.role,
        }));

        const newState: AuthState = {
          ...authState,
          hotels,
        };

        saveAuthState(newState);
      }
    } catch (error) {
      console.error('Load hotels error:', error);
    }
  };

  const logout = () => {
    saveAuthState({ user: null, hotel: null, hotels: [], token: null });
  };

  return (
    <AuthContext.Provider value={{ 
      user: authState.user, 
      hotel: authState.hotel,
      hotels: authState.hotels,
      login, 
      register, 
      switchHotel,
      createHotel,
      loadHotels,
      logout, 
      isAuthenticated: !!authState.user 
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};
