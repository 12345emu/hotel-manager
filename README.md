# Hotel Manager Pro

A modern, futuristic hotel management platform built with React, TypeScript, and Vite.

## Features

- 🏨 **Hotel Subscription System** - Multiple subscription tiers (Basic, Premium, Enterprise)
- 🚪 **Room Management** - Manage rooms, status, pricing, and amenities
- 📅 **Booking Management** - Handle reservations, check-ins, and check-outs
- 👥 **Client Management** - Track guests, loyalty points, and booking history
- 📊 **Analytics Dashboard** - Real-time occupancy rates and revenue tracking
- 🎨 **Modern UI** - Futuristic design with glassmorphism and gradient effects
- 🔐 **Authentication** - Secure login and registration system

## Getting Started

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser and navigate to `http://localhost:5173`

## Project Structure

```
src/
├── components/          # Reusable components
│   ├── RoomsManagement.tsx
│   ├── BookingsManagement.tsx
│   ├── ClientsManagement.tsx
│   └── ProtectedRoute.tsx
├── contexts/          # React contexts
│   └── AuthContext.tsx
├── pages/             # Page components
│   ├── LandingPage.tsx
│   ├── LoginPage.tsx
│   ├── RegisterPage.tsx
│   └── Dashboard.tsx
├── App.tsx            # Main app component with routing
└── main.tsx           # Entry point
```

## Usage

### For Hotels

1. **Register/Subscribe**: Visit the landing page and choose a subscription plan
2. **Login**: Access your dashboard with your credentials
3. **Manage Rooms**: Add, edit, and track room status
4. **Handle Bookings**: Create and manage reservations
5. **Track Clients**: View guest information and loyalty points

### Demo Credentials

The app uses mock authentication. You can register with any email/password combination.

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build

## Technologies Used

- **React 18** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **React Router** - Client-side routing
- **Lucide React** - Icon library

## Features in Detail

### Room Management
- View all rooms with status (Available, Occupied, Maintenance, Cleaning)
- Add new rooms with pricing and amenities
- Edit room details
- Track room availability

### Booking Management
- View all reservations
- Filter by status (Confirmed, Pending, Cancelled, Completed)
- Search by guest name or room number
- Manage check-ins and check-outs

### Client Management
- View guest database
- Track booking history
- Monitor loyalty points
- View total spending

## Future Enhancements

- Backend API integration
- Real-time notifications
- Payment processing
- Advanced analytics and reports
- Mobile app
- Multi-language support

## License

This project is open source and available under the MIT License.


