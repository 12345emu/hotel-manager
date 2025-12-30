import { Link } from 'react-router-dom';
import { Hotel, Zap, Shield, BarChart3, Users, Calendar, Settings } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import './LandingPage.css';

export default function LandingPage() {
  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <div className="nav-container">
          <div className="logo">
            <img src="/HM-logo.png" alt="Hotel Manager" className="logo-icon" />
            <span>HotelManager Pro</span>
          </div>
          <div className="nav-links">
            <ThemeToggle />
            <Link to="/login">Login</Link>
            <Link to="/register" className="btn-primary">Get Started</Link>
          </div>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-content">
          <div className="hero-badge">
            <Zap className="badge-icon" />
            <span>Enterprise Hotel Management</span>
          </div>
          <h1 className="hero-title">
            Streamline Your Hotel Operations
            <span className="gradient-text"> with Confidence</span>
          </h1>
          <p className="hero-description">
            A comprehensive platform designed for modern hotels. Manage reservations, 
            track occupancy, engage guests, and grow your business with powerful analytics 
            and intuitive tools.
          </p>
          <div className="hero-actions">
            <Link to="/register" className="btn-hero-primary">
              Start Free Trial
            </Link>
            <Link to="/login" className="btn-hero-secondary">
              Sign In
            </Link>
          </div>
          <div className="hero-stats">
            <div className="stat-item">
              <div className="stat-number">10K+</div>
              <div className="stat-label">Hotels</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">50M+</div>
              <div className="stat-label">Bookings</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">99.9%</div>
              <div className="stat-label">Uptime</div>
            </div>
          </div>
        </div>
        <div className="hero-visual">
          <div className="dashboard-preview">
            <div className="preview-header">
              <div className="preview-dots">
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
            <div className="preview-content">
              <div className="preview-card">
                <BarChart3 />
                <span>Analytics</span>
              </div>
              <div className="preview-card">
                <Users />
                <span>Guests</span>
              </div>
              <div className="preview-card">
                <Calendar />
                <span>Bookings</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="features">
        <div className="features-container">
          <div className="section-header">
            <h2 className="section-title">Complete Hotel Management Solution</h2>
            <p className="section-subtitle">
              Everything you need to run your hotel efficiently, all in one platform
            </p>
          </div>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">
                <Calendar />
              </div>
              <h3>Reservation Management</h3>
              <p>Streamline bookings with real-time availability, automated confirmations, and seamless check-in/check-out processes.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <Users />
              </div>
              <h3>Guest Relationship Management</h3>
              <p>Build lasting relationships with comprehensive guest profiles, preferences tracking, and personalized service delivery.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <Hotel />
              </div>
              <h3>Room & Inventory Control</h3>
              <p>Optimize room allocation, track maintenance schedules, and manage housekeeping with intelligent automation.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <BarChart3 />
              </div>
              <h3>Business Intelligence</h3>
              <p>Make data-driven decisions with advanced analytics, revenue reports, and occupancy forecasting tools.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <Shield />
              </div>
              <h3>Enterprise Security</h3>
              <p>Bank-level encryption, GDPR compliance, and regular security audits to protect your data and guests' privacy.</p>
            </div>
            <div className="feature-card">
              <div className="feature-icon">
                <Settings />
              </div>
              <h3>Customizable Workflows</h3>
              <p>Tailor the platform to your hotel's unique operations with flexible settings and integration capabilities.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="pricing">
        <div className="pricing-container">
          <div className="section-header">
            <h2 className="section-title">Choose Your Plan</h2>
            <p className="section-subtitle">
              Flexible pricing designed to scale with your business
            </p>
          </div>
          <div className="pricing-grid">
            <div className="pricing-card">
              <h3>Basic</h3>
              <div className="price">
                <span className="currency">$</span>
                <span className="amount">49</span>
                <span className="period">/month</span>
              </div>
              <p className="price-description">Perfect for small hotels and B&Bs</p>
              <ul className="pricing-features">
                <li>Up to 50 rooms</li>
                <li>Basic booking management</li>
                <li>Email support</li>
                <li>Standard reports</li>
                <li>Mobile app access</li>
              </ul>
              <Link to="/register?plan=basic" className="btn-pricing">Get Started</Link>
            </div>
            <div className="pricing-card featured">
              <div className="popular-badge">Most Popular</div>
              <h3>Premium</h3>
              <div className="price">
                <span className="currency">$</span>
                <span className="amount">99</span>
                <span className="period">/month</span>
              </div>
              <p className="price-description">Ideal for growing hotel chains</p>
              <ul className="pricing-features">
                <li>Up to 200 rooms</li>
                <li>Advanced booking system</li>
                <li>Priority support</li>
                <li>Advanced analytics</li>
                <li>API access</li>
                <li>Custom integrations</li>
              </ul>
              <Link to="/register?plan=premium" className="btn-pricing">Get Started</Link>
            </div>
            <div className="pricing-card">
              <h3>Enterprise</h3>
              <div className="price">
                <span className="currency">$</span>
                <span className="amount">299</span>
                <span className="period">/month</span>
              </div>
              <p className="price-description">For large hotel groups and resorts</p>
              <ul className="pricing-features">
                <li>Unlimited rooms</li>
                <li>Custom integrations</li>
                <li>24/7 dedicated support</li>
                <li>Custom reports & analytics</li>
                <li>White-label options</li>
                <li>On-site training</li>
              </ul>
              <Link to="/register?plan=enterprise" className="btn-pricing">Contact Sales</Link>
            </div>
          </div>
        </div>
      </section>

      <footer className="landing-footer">
        <div className="footer-container">
          <div className="footer-content">
            <div className="footer-section">
              <div className="footer-logo">
                <img src="/HM-logo.png" alt="Hotel Manager" className="logo-icon" />
                <span>HotelManager Pro</span>
              </div>
              <p>Leading hotel management platform trusted by thousands of properties worldwide.</p>
            </div>
            <div className="footer-section">
              <h4>Product</h4>
              <ul>
                <li><Link to="/">Features</Link></li>
                <li><Link to="/">Pricing</Link></li>
                <li><Link to="/">Integrations</Link></li>
                <li><Link to="/">Updates</Link></li>
              </ul>
            </div>
            <div className="footer-section">
              <h4>Company</h4>
              <ul>
                <li><Link to="/">About</Link></li>
                <li><Link to="/">Blog</Link></li>
                <li><Link to="/">Careers</Link></li>
                <li><Link to="/">Contact</Link></li>
              </ul>
            </div>
            <div className="footer-section">
              <h4>Support</h4>
              <ul>
                <li><Link to="/">Help Center</Link></li>
                <li><Link to="/">Documentation</Link></li>
                <li><Link to="/">API Docs</Link></li>
                <li><Link to="/">Status</Link></li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <p>&copy; 2024 HotelManager Pro. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
