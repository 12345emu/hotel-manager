import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Hotel, Mail, Lock, Building2, CreditCard, CheckCircle, ArrowRight, ArrowLeft, Shield, Check, Plus, X } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import './RegisterPage.css';

interface FormData {
  // Step 1: Hotel Information
  hotelName: string;
  hotelAddress: string;
  phone: string;
  website: string;
  
  // Step 2: Account Details
  email: string;
  password: string;
  confirmPassword: string;
  
  // Step 3: Subscription
  subscription: string;
  
  // Step 4: Terms
  acceptTerms: boolean;
}

export default function RegisterPage() {
  const [searchParams] = useSearchParams();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<FormData>({
    hotelName: '',
    hotelAddress: '',
    phone: '',
    website: '',
    email: '',
    password: '',
    confirmPassword: '',
    subscription: searchParams.get('plan') || 'basic',
    acceptTerms: false
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormData, string>>>({});
  const [loading, setLoading] = useState(false);
  const [selectedImages, setSelectedImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const totalSteps = 4;

  useEffect(() => {
    const plan = searchParams.get('plan');
    if (plan) {
      setFormData(prev => ({ ...prev, subscription: plan }));
    }
  }, [searchParams]);

  const validateStep = (step: number): boolean => {
    const newErrors: Partial<Record<keyof FormData, string>> = {};

    if (step === 1) {
      if (!formData.hotelName.trim()) newErrors.hotelName = 'Hotel name is required';
      if (!formData.hotelAddress.trim()) newErrors.hotelAddress = 'Address is required';
      if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    }

    if (step === 2) {
      if (!formData.email.trim()) {
        newErrors.email = 'Email is required';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
        newErrors.email = 'Invalid email format';
      }
      if (!formData.password) {
        newErrors.password = 'Password is required';
      } else if (formData.password.length < 6) {
        newErrors.password = 'Password must be at least 6 characters';
      }
      if (formData.password !== formData.confirmPassword) {
        newErrors.confirmPassword = 'Passwords do not match';
      }
    }

    if (step === 3) {
      if (!formData.subscription) {
        newErrors.subscription = 'Please select a subscription plan';
      }
    }

    if (step === 4) {
      if (!formData.acceptTerms) {
        newErrors.acceptTerms = 'You must accept the terms and conditions';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, totalSteps));
    }
  };

  const handlePrevious = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Form submitted', { currentStep, formData });
    
    // Validate all steps before submitting
    const step1Valid = validateStep(1);
    const step2Valid = validateStep(2);
    const step3Valid = validateStep(3);
    const step4Valid = validateStep(4);
    
    if (!step1Valid || !step2Valid || !step3Valid || !step4Valid) {
      console.log('Validation failed', { step1Valid, step2Valid, step3Valid, step4Valid, errors });
      // Scroll to first error
      const firstErrorField = Object.keys(errors)[0];
      if (firstErrorField) {
        const errorElement = document.querySelector(`[name="${firstErrorField}"], .error-message`);
        errorElement?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }

    setLoading(true);
    setErrors({}); // Clear previous errors

    try {
      console.log('Calling register API...');
      const success = await register({
        name: formData.hotelName,
        email: formData.email,
        password: formData.password,
        subscription: formData.subscription,
        address: formData.hotelAddress,
        phone: formData.phone,
        website: formData.website || undefined
      });
      
      console.log('Register response:', success);
      
      if (success) {
        // Get the hotel ID from the auth context or localStorage
        const authStr = localStorage.getItem('auth');
        if (authStr) {
          const auth = JSON.parse(authStr);
          const hotelId = auth?.hotel?.id;
          
          if (hotelId && selectedImages.length > 0) {
            // Upload images after successful registration
            const uploadSuccess = await uploadImages(parseInt(hotelId));
            if (!uploadSuccess) {
              console.warn('Hotel created but images failed to upload');
            }
          }
        }
        
        navigate('/dashboard');
      } else {
        setErrors({ email: 'Registration failed. Please try again.' });
        setLoading(false);
      }
    } catch (err: any) {
      console.error('Registration error:', err);
      const errorMessage = err.message || 'Registration failed. Please try again.';
      setErrors({ email: errorMessage });
      setLoading(false);
    }
  };

  const updateField = (field: keyof FormData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: undefined }));
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // Limit to 7 images total
    const totalImages = selectedImages.length + files.length;
    if (totalImages > 7) {
      setErrors(prev => ({ ...prev, hotelName: 'Maximum 7 images allowed' }));
      return;
    }
    
    // Validate file types and sizes
    const validFiles: File[] = [];
    files.forEach(file => {
      if (!file.type.startsWith('image/')) {
        setErrors(prev => ({ ...prev, hotelName: `${file.name} is not a valid image file` }));
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setErrors(prev => ({ ...prev, hotelName: `${file.name} exceeds 5MB limit` }));
        return;
      }
      validFiles.push(file);
    });
    
    setSelectedImages([...selectedImages, ...validFiles]);
    setErrors(prev => ({ ...prev, hotelName: undefined }));
    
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

  const uploadImages = async (hotelId: number): Promise<boolean> => {
    if (selectedImages.length === 0) {
      return true; // No images to upload
    }

    try {
      setUploadingImages(true);
      const formDataUpload = new FormData();
      formDataUpload.append('hotel_id', hotelId.toString());
      
      selectedImages.forEach((file) => {
        formDataUpload.append('images[]', file);
      });

      const authStr = localStorage.getItem('auth');
      const token = authStr ? JSON.parse(authStr).token : null;

      const response = await fetch('/api/hotels/upload.php', {
        method: 'POST',
        headers: token ? {
          'Authorization': `Bearer ${token}`
        } : {},
        body: formDataUpload,
      });

      const data = await response.json();
      
      if (data.success) {
        return true;
      } else {
        console.error('Failed to upload images:', data.message);
        return false;
      }
    } catch (err: any) {
      console.error('Failed to upload images:', err);
      return false;
    } finally {
      setUploadingImages(false);
    }
  };

  const plans = [
    {
      id: 'basic',
      name: 'Basic',
      price: 49,
      features: [
        'Up to 50 rooms',
        'Basic booking management',
        'Email support',
        'Standard reports',
        'Mobile app access'
      ]
    },
    {
      id: 'premium',
      name: 'Premium',
      price: 99,
      popular: true,
      features: [
        'Up to 200 rooms',
        'Advanced booking system',
        'Priority support',
        'Advanced analytics',
        'API access',
        'Custom integrations'
      ]
    },
    {
      id: 'enterprise',
      name: 'Enterprise',
      price: 299,
      features: [
        'Unlimited rooms',
        'Custom integrations',
        '24/7 dedicated support',
        'Custom reports & analytics',
        'White-label options',
        'On-site training'
      ]
    }
  ];

  return (
    <div className="register-page">
      <div className="register-toggle-container">
        <ThemeToggle />
      </div>
      
      <div className="register-container">
        <div className="register-header">
          <div className="register-logo">
            <Hotel className="logo-icon" />
            <span>HotelManager Pro</span>
          </div>
          <h1>Create Your Account</h1>
          <p>Get started in just a few simple steps</p>
        </div>

        {/* Progress Steps */}
        <div className="steps-indicator">
          {[1, 2, 3, 4].map((step) => (
            <div key={step} className="step-item">
              <div className={`step-number ${currentStep >= step ? 'active' : ''} ${currentStep > step ? 'completed' : ''}`}>
                {currentStep > step ? <Check size={18} /> : step}
              </div>
              <div className={`step-label ${currentStep >= step ? 'active' : ''}`}>
                {step === 1 && 'Hotel Info'}
                {step === 2 && 'Account'}
                {step === 3 && 'Plan'}
                {step === 4 && 'Review'}
              </div>
              {step < totalSteps && <div className={`step-line ${currentStep > step ? 'completed' : ''}`} />}
            </div>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="register-form">
          {/* Display general error message */}
          {errors.email && currentStep === 4 && typeof errors.email === 'string' && (
            <div className="error-message" style={{ marginBottom: '1rem', padding: '1rem', background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.3)', borderRadius: '8px', color: '#ef4444' }}>
              {errors.email}
            </div>
          )}
          
          {/* Step 1: Hotel Information */}
          {currentStep === 1 && (
            <div className="form-step">
              <div className="step-header">
                <h2>Hotel Information</h2>
                <p>Tell us about your hotel</p>
              </div>
              
              <div className="form-fields">
                <div className="form-group">
                  <label>
                    <Building2 size={18} className="input-icon" />
                    Hotel Name *
                  </label>
                  <input
                    type="text"
                    value={formData.hotelName}
                    onChange={(e) => updateField('hotelName', e.target.value)}
                    placeholder="Grand Hotel"
                    className={errors.hotelName ? 'error' : ''}
                  />
                  {errors.hotelName && <span className="error-message">{errors.hotelName}</span>}
                </div>

                <div className="form-group">
                  <label>
                    <Building2 size={18} className="input-icon" />
                    Hotel Address *
                  </label>
                  <input
                    type="text"
                    value={formData.hotelAddress}
                    onChange={(e) => updateField('hotelAddress', e.target.value)}
                    placeholder="123 Main Street, City, Country"
                    className={errors.hotelAddress ? 'error' : ''}
                  />
                  {errors.hotelAddress && <span className="error-message">{errors.hotelAddress}</span>}
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => updateField('phone', e.target.value)}
                      placeholder="+1 234-567-8900"
                      className={errors.phone ? 'error' : ''}
                    />
                    {errors.phone && <span className="error-message">{errors.phone}</span>}
                  </div>

                  <div className="form-group">
                    <label>
                      Website (Optional)
                    </label>
                    <input
                      type="url"
                      value={formData.website}
                      onChange={(e) => updateField('website', e.target.value)}
                      placeholder="www.example.com"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>
                    Hotel Images (up to 7 images, optional)
                  </label>
                  <div className="image-upload-container">
                    <input
                      type="file"
                      id="hotel-images-register"
                      accept="image/*"
                      multiple
                      onChange={handleImageSelect}
                      style={{ display: 'none' }}
                    />
                    <label htmlFor="hotel-images-register" className="image-upload-button">
                      <Plus size={20} />
                      <span>Select Images</span>
                    </label>
                    <small style={{ color: 'var(--text-tertiary)', fontSize: '0.75rem', marginTop: '0.5rem', display: 'block' }}>
                      {selectedImages.length}/7 images selected. Max 5MB per image.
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
              </div>
            </div>
          )}

          {/* Step 2: Account Details */}
          {currentStep === 2 && (
            <div className="form-step">
              <div className="step-header">
                <h2>Account Details</h2>
                <p>Create your login credentials</p>
              </div>
              
              <div className="form-fields">
                <div className="form-group">
                  <label>
                    <Mail size={18} className="input-icon" />
                    Email Address *
                  </label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => updateField('email', e.target.value)}
                    placeholder="hotel@example.com"
                    className={errors.email ? 'error' : ''}
                  />
                  {errors.email && <span className="error-message">{errors.email}</span>}
                </div>

                <div className="form-group">
                  <label>
                    <Lock size={18} className="input-icon" />
                    Password *
                  </label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => updateField('password', e.target.value)}
                    placeholder="At least 6 characters"
                    className={errors.password ? 'error' : ''}
                  />
                  {errors.password && <span className="error-message">{errors.password}</span>}
                  <div className="password-hint">
                    Password must be at least 6 characters long
                  </div>
                </div>

                <div className="form-group">
                  <label>
                    <Lock size={18} className="input-icon" />
                    Confirm Password *
                  </label>
                  <input
                    type="password"
                    value={formData.confirmPassword}
                    onChange={(e) => updateField('confirmPassword', e.target.value)}
                    placeholder="Re-enter your password"
                    className={errors.confirmPassword ? 'error' : ''}
                  />
                  {errors.confirmPassword && <span className="error-message">{errors.confirmPassword}</span>}
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Subscription Plan */}
          {currentStep === 3 && (
            <div className="form-step">
              <div className="step-header">
                <h2>Choose Your Plan</h2>
                <p>Select the subscription that fits your needs</p>
              </div>
              
              <div className="plans-grid">
                {plans.map((plan) => (
                  <div
                    key={plan.id}
                    className={`plan-card ${formData.subscription === plan.id ? 'selected' : ''} ${plan.popular ? 'popular' : ''}`}
                    onClick={() => updateField('subscription', plan.id)}
                  >
                    {plan.popular && <div className="popular-badge">Most Popular</div>}
                    <div className="plan-header">
                      <h3>{plan.name}</h3>
                      <div className="plan-price">
                        <span className="currency">$</span>
                        <span className="amount">{plan.price}</span>
                        <span className="period">/month</span>
                      </div>
                    </div>
                    <ul className="plan-features">
                      {plan.features.map((feature, idx) => (
                        <li key={idx}>
                          <CheckCircle size={16} />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="plan-select">
                      {formData.subscription === plan.id && (
                        <CheckCircle size={20} className="selected-icon" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
              {errors.subscription && <span className="error-message center">{errors.subscription}</span>}
            </div>
          )}

          {/* Step 4: Review & Terms */}
          {currentStep === 4 && (
            <div className="form-step">
              <div className="step-header">
                <h2>Review & Confirm</h2>
                <p>Review your information and accept terms</p>
              </div>
              
              <div className="review-section">
                <div className="review-card">
                  <h3>Hotel Information</h3>
                  <div className="review-item">
                    <span className="review-label">Hotel Name:</span>
                    <span className="review-value">{formData.hotelName}</span>
                  </div>
                  <div className="review-item">
                    <span className="review-label">Address:</span>
                    <span className="review-value">{formData.hotelAddress}</span>
                  </div>
                  <div className="review-item">
                    <span className="review-label">Phone:</span>
                    <span className="review-value">{formData.phone}</span>
                  </div>
                  {formData.website && (
                    <div className="review-item">
                      <span className="review-label">Website:</span>
                      <span className="review-value">{formData.website}</span>
                    </div>
                  )}
                </div>

                <div className="review-card">
                  <h3>Account Details</h3>
                  <div className="review-item">
                    <span className="review-label">Email:</span>
                    <span className="review-value">{formData.email}</span>
                  </div>
                </div>

                <div className="review-card">
                  <h3>Subscription Plan</h3>
                  <div className="review-item">
                    <span className="review-label">Selected Plan:</span>
                    <span className="review-value plan-name">
                      {plans.find(p => p.id === formData.subscription)?.name} - 
                      ${plans.find(p => p.id === formData.subscription)?.price}/month
                    </span>
                  </div>
                </div>
              </div>

              <div className="terms-section">
                <label className="terms-checkbox">
                  <input
                    type="checkbox"
                    checked={formData.acceptTerms}
                    onChange={(e) => updateField('acceptTerms', e.target.checked)}
                    className={errors.acceptTerms ? 'error' : ''}
                  />
                  <span>
                    I agree to the <Link to="/terms">Terms of Service</Link> and{' '}
                    <Link to="/privacy">Privacy Policy</Link> *
                  </span>
                </label>
                {errors.acceptTerms && <span className="error-message">{errors.acceptTerms}</span>}
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="form-navigation">
            {currentStep > 1 && (
              <button
                type="button"
                onClick={handlePrevious}
                className="btn-secondary"
              >
                <ArrowLeft size={18} />
                Previous
              </button>
            )}
            <div className="nav-spacer" />
            {currentStep < totalSteps ? (
              <button
                type="button"
                onClick={handleNext}
                className="btn-primary"
              >
                Next
                <ArrowRight size={18} />
              </button>
            ) : (
              <button
                type="submit"
                className="btn-primary"
                disabled={loading}
              >
                {loading ? 'Creating Account...' : (
                  <>
                    <Shield size={18} />
                    Create Account
                  </>
                )}
              </button>
            )}
          </div>
        </form>

        <div className="register-footer">
          <p>
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
          <Link to="/" className="back-link">← Back to home</Link>
        </div>
      </div>
    </div>
  );
}
