import { useState, useEffect, useCallback, useRef } from 'react';
import './App.css';
import AskFundiAI from './AskFundiAI';
import { AboutPage, ContactPage } from './InfoPages';

const API = 'http://localhost:8000/api';

const NAIROBI_SUBCOUNTIES = [
  'Westlands', 'Dagoretti North', 'Dagoretti South', "Lang'ata", 'Kibra',
  'Roysambu', 'Kasarani', 'Ruaraka', 'Embakasi South', 'Embakasi North',
  'Embakasi Central', 'Embakasi East', 'Embakasi West', 'Makadara',
  'Kamukunji', 'Starehe', 'Mathare'
];

const EMPTY_AUTH_FORM = {
  full_name: '', email: '', phone: '', password: '', role: 'CLIENT',
  estate: 'Makadara', category: 'Plumbing', bio: '',
  inspection_fee: 500, service_rate: 'KES 1,500 / job'
};

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user')) || null);
  const [token, setToken] = useState(() => localStorage.getItem('token') || '');
  const [view, setView] = useState('ABOUT');

  const [fundis, setFundis] = useState([]);
  const [allFundis, setAllFundis] = useState([]);
  const [estateFilter, setEstateFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  const [selectedFundi, setSelectedFundi] = useState(null);
  const [mpesaStep, setMpesaStep] = useState('FORM');
  const [issueDesc, setIssueDesc] = useState('');
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [mpesaPin, setMpesaPin] = useState('');
  const [bookingReceipt, setBookingReceipt] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [imagePreviews, setImagePreviews] = useState([]);

  const [bookings, setBookings] = useState([]);
  const [registrationSuccess, setRegistrationSuccess] = useState(false);
  const [registrationError, setRegistrationError] = useState('');
  const [appMessage, setAppMessage] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState(null);
  const previousView = useRef(view);

  const [authForm, setAuthForm] = useState({ ...EMPTY_AUTH_FORM });

  const fetchFundis = useCallback(async () => {
    const params = new URLSearchParams();
    if (estateFilter) params.append('estate', estateFilter);
    if (categoryFilter) params.append('category', categoryFilter);
    const res = await fetch(`${API}/fundis?${params.toString()}`);
    if (res.ok) setFundis(await res.json());

    const allRes = await fetch(`${API}/fundis`);
    if (allRes.ok) {
      const allFundisData = await allRes.json();
      setAllFundis(allFundisData);
      if (user?.role === 'FUNDI') {
        const ownProfile = allFundisData.find((fundi) => fundi.user_id === user.id);
        setAvailabilityStatus(ownProfile?.is_available ?? null);
      }
    }
  }, [estateFilter, categoryFilter, user]);

  useEffect(() => {
    const fetchTimer = setTimeout(fetchFundis, 0);
    return () => clearTimeout(fetchTimer);
  }, [fetchFundis]);

  const fetchBookings = useCallback(async () => {
    if (!token) return;
    const res = await fetch(`${API}/bookings`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) setBookings(await res.json());
  }, [token]);

  useEffect(() => {
    if (view !== 'DASHBOARD') return;
    const fetchTimer = setTimeout(fetchBookings, 0);
    return () => clearTimeout(fetchTimer);
  }, [view, fetchBookings]);

  useEffect(() => {
    if (previousView.current === 'LOGIN' && view !== 'LOGIN') {
      const clearLoginTimer = setTimeout(() => {
        setAuthForm((current) => ({ ...current, email: '', password: '' }));
      }, 0);
      previousView.current = view;
      return () => clearTimeout(clearLoginTimer);
    }
    previousView.current = view;
  }, [view]);

  useEffect(() => {
    if (!token) return;
    const profileTimer = setTimeout(async () => {
      const res = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) return;
      const profile = await res.json();
      setUser(profile);
      setMpesaPhone(profile.phone || '');
      localStorage.setItem('user', JSON.stringify(profile));
    }, 0);
    return () => clearTimeout(profileTimer);
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: authForm.email, password: authForm.password })
    });
    const data = await res.json();
    if (!res.ok) return setAppMessage(data.error || 'Login failed.');
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    setMpesaPhone(data.user.phone || '');
    setView('DIRECTORY');
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setRegistrationError('');
    try {
      const res = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(authForm)
      });
      const data = await res.json();
      if (!res.ok) return setRegistrationError(data.error || 'Registration failed.');
      setAuthForm({ ...EMPTY_AUTH_FORM });
      setRegistrationSuccess(true);
      fetchFundis();
    } catch {
      setRegistrationError('Could not connect to the backend server. Please start Django on port 8000.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setAuthForm({ ...EMPTY_AUTH_FORM });
    setMpesaPhone('');
    setAppMessage('');
    setView('DIRECTORY');
  };

  const handleOpenLogin = () => {
    setAuthForm({ ...EMPTY_AUTH_FORM });
    setAppMessage('');
    setView('LOGIN');
  };

  const handleConfirmPin = async (e) => {
    e.preventDefault();
    if (mpesaPin.length < 4) return setAppMessage('Enter any 4-digit demo PIN (e.g. 1234).');
    setBookingLoading(true);
    try {
      const res = await fetch(`${API}/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ fundi_id: selectedFundi.id, issue_description: issueDesc, amount: selectedFundi.inspection_fee })
      });
      const data = await res.json();
      if (!res.ok) return setAppMessage(data.error || 'Payment could not be completed.');
      setBookingReceipt(data.mpesa_code);
      setMpesaStep('SUCCESS');
    } catch {
      setAppMessage('Could not connect to the backend server.');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleVerifyFundi = async (fundiId) => {
    const res = await fetch(`${API}/admin/verify/${fundiId}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) { setAppMessage('Fundi verified successfully.'); fetchFundis(); }
    else setAppMessage('The fundi could not be verified.');
  };

  const handleToggleAvailability = async () => {
    const res = await fetch(`${API}/fundis/availability`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      const data = await res.json();
      setAvailabilityStatus(data.is_available);
      setAppMessage(`Your status is now ${data.is_available ? 'Available' : 'Not available'}.`);
      fetchFundis();
    } else setAppMessage('Your availability could not be updated.');
  };

  const handleIssueImages = (e) => {
    const files = Array.from(e.target.files || []).filter((file) => file.type.startsWith('image/'));
    setImagePreviews(files.map((file) => ({ name: file.name, url: URL.createObjectURL(file) })));
  };

  const clearIssueImages = () => {
    imagePreviews.forEach((image) => URL.revokeObjectURL(image.url));
    setImagePreviews([]);
  };
  return (
    <div>
      <nav className="navbar">
        <h1 onClick={() => setView('DIRECTORY')}>
          JuaFundi
        </h1>
        <div className="nav-links">
          <button className={`btn btn-outline ${view === 'DIRECTORY' ? 'active' : ''}`} onClick={() => setView('DIRECTORY')}>Find a Fundi</button>
          <button className={`btn btn-outline ${view === 'ABOUT' ? 'active' : ''}`} onClick={() => setView('ABOUT')}>About Us</button>
          <button className={`btn btn-outline ${view === 'CONTACT' ? 'active' : ''}`} onClick={() => setView('CONTACT')}>Contact Us</button>
          {user ? (
            <>
              <button className="btn btn-accent" onClick={() => setView('DASHBOARD')}>
                {user.role === 'ADMIN' ? 'Admin Panel' : 'Dashboard'} ({user.full_name.split(' ')[0]})
              </button>
              <button className="btn btn-danger" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <button className={`btn btn-outline ${view === 'LOGIN' ? 'active' : ''}`} onClick={handleOpenLogin}>Login</button>
              <button className={`btn btn-outline ${view === 'REGISTER' ? 'active' : ''}`} onClick={() => { setAuthForm({ ...EMPTY_AUTH_FORM }); setRegistrationError(''); setRegistrationSuccess(false); setView('REGISTER'); }}>Join / Register Worker</button>
            </>
          )}
        </div>
      </nav>

      <div className="container">
        {appMessage && (
          <div role="status" style={{ background: '#ecfdf5', color: '#166534', padding: '12px 16px', borderRadius: '8px', marginBottom: '16px', border: '1px solid #bbf7d0' }}>
            {appMessage}
            <button type="button" onClick={() => setAppMessage('')} style={{ float: 'right', border: 0, background: 'transparent', color: 'inherit', cursor: 'pointer', fontSize: '18px' }} aria-label="Dismiss message">×</button>
          </div>
        )}
        {view === 'ABOUT' && <AboutPage onNavigate={setView} />}
        {view === 'CONTACT' && <ContactPage />}

        {view === 'LOGIN' && (
          <div className="card fade-in" style={{ maxWidth: '420px', margin: '40px auto' }}>
            <h2>Welcome Back</h2>
            <p style={{ fontSize: '13px', color: '#57534e', marginBottom: '16px' }}>Demo password: <strong>password123</strong></p>
            <form onSubmit={handleLogin} autoComplete="off">
              <label>Email</label>
              <input name="login-email" type="email" autoComplete="off" required value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="wanjiku@gmail.com" />
              <label>Password</label>
              <input name="login-password" type="password" autoComplete="new-password" required value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Login</button>
            </form>
          </div>
        )}

        {view === 'REGISTER' && (
          <div className="card fade-in" style={{ maxWidth: '500px', margin: '30px auto' }}>
            {registrationSuccess ? (
              <div style={{ textAlign: 'center', padding: '24px 10px' }}>
                <div style={{ fontSize: '48px', color: '#16a34a', marginBottom: '10px' }}>✓</div>
                <h2 style={{ color: '#166534', marginBottom: '10px' }}>Registration Successful!</h2>
                <p style={{ color: '#475569', lineHeight: '1.6', marginBottom: '20px' }}>
                  Your worker account has been created successfully. You can now log in to continue.
                </p>
                <button className="btn btn-primary" onClick={() => { setRegistrationSuccess(false); handleOpenLogin(); }}>
                  Go to Login
                </button>
              </div>
            ) : (
              <>
                <h2>Create a JuaFundi Account</h2>
                <p style={{ fontSize: '13px', color: '#57534e', marginBottom: '14px' }}>
                  Sign up as a Homeowner or register a new Technician across any of Nairobi's 17 sub-counties.
                </p>
                {registrationError && (
                  <p role="alert" style={{ color: '#b91c1c', background: '#fef2f2', padding: '10px', borderRadius: '6px', marginBottom: '14px' }}>
                    {registrationError}
                  </p>
                )}
                <form onSubmit={handleRegister} autoComplete="off">
              <label>Account Role</label>
              <select value={authForm.role} onChange={(e) => setAuthForm({ ...authForm, role: e.target.value })}>
                <option value="CLIENT">Homeowner / Client</option>
                <option value="FUNDI">Fundi / Technician</option>
              </select>
              <label>Full Name</label>
              <input autoComplete="off" required placeholder="e.g. David Mwangi" value={authForm.full_name} onChange={(e) => setAuthForm({ ...authForm, full_name: e.target.value })} />
              <label>Email</label>
              <input type="email" autoComplete="off" required placeholder="david@gmail.com" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} />
              <label>Phone (M-Pesa)</label>
              <input type="tel" autoComplete="off" required placeholder="07XX..." value={authForm.phone} onChange={(e) => setAuthForm({ ...authForm, phone: e.target.value })} />
              <label>Nairobi Sub-County</label>
              <select autoComplete="off" value={authForm.estate} onChange={(e) => setAuthForm({ ...authForm, estate: e.target.value })}>
                {NAIROBI_SUBCOUNTIES.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
              {authForm.role === 'FUNDI' && (
                <>
                  <label>Trade Category</label>
                  <select value={authForm.category} onChange={(e) => setAuthForm({ ...authForm, category: e.target.value })}>
                    <option value="Plumbing">Plumbing</option>
                    <option value="Electrical">Electrical</option>
                    <option value="Painting">Painting</option>
                    <option value="Welding">Welding</option>
                    <option value="Carpentry">Carpentry</option>
                  </select>
                  <label>Service Charge Rate (Per Service)</label>
                  <input required placeholder="e.g. KES 1,500 / pipe repair" value={authForm.service_rate} onChange={(e) => setAuthForm({ ...authForm, service_rate: e.target.value })} />
                  <label>Inspection / Call-Out Fee (KES)</label>
                  <input type="number" required value={authForm.inspection_fee} onChange={(e) => setAuthForm({ ...authForm, inspection_fee: e.target.value })} />
                  <label>Short Bio &amp; Experience</label>
                  <textarea rows="2" placeholder="Describe your skills..." value={authForm.bio} onChange={(e) => setAuthForm({ ...authForm, bio: e.target.value })} />
                </>
              )}
              <label>Password</label>
              <input type="password" autoComplete="new-password" required value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} />
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Create Account</button>
                </form>
              </>
            )}
          </div>
        )}
        {view === 'DIRECTORY' && (
          <div className="fade-in">
            <div className="hero">
              <h2>Verified Artisans Across All 17 Nairobi Sub-Counties</h2>
              <p>
                Connect with ID-verified plumbers, electricians, painters, welders, and carpenters near you—with transparent per-service rates and M-Pesa escrow.
              </p>
            </div>

            <div className="radar-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <h3 style={{ color: '#fbbf24', fontSize: '20px' }}>Live Nairobi Sub-County Radar</h3>
                  <p style={{ fontSize: '13px', color: '#cbd5e1', marginTop: '2px' }}>
                    Tap any active sub-county pin to see fundis currently available near that area
                  </p>
                </div>
                {estateFilter && (
                  <button className="btn btn-light" style={{ padding: '6px 12px', fontSize: '12px' }} onClick={() => setEstateFilter('')}>
                    Show All Sub-Counties ({allFundis.length})
                  </button>
                )}
              </div>
              <div className="radar-pills">
                {NAIROBI_SUBCOUNTIES.map((sub) => {
                  const count = allFundis.filter((f) => f.estate === sub).length;
                  return (
                    <button
                      key={sub}
                      className={`radar-pill ${estateFilter === sub ? 'active' : ''}`}
                      onClick={() => setEstateFilter(estateFilter === sub ? '' : sub)}
                    >
                      {count > 0 && <span className="live-dot"></span>}
                      <span>{sub}</span>
                      <span style={{ opacity: 0.75, fontSize: '11px' }}>({count})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <AskFundiAI />

            <div className="card">
              <h3 style={{ marginBottom: '12px' }}>Filter Verified Artisans</h3>
              <div className="filters">
                <select value={estateFilter} onChange={(e) => setEstateFilter(e.target.value)}>
                  <option value="">All 17 Nairobi Sub-Counties</option>
                  {NAIROBI_SUBCOUNTIES.map((sub) => (
                    <option key={sub} value={sub}>{sub}</option>
                  ))}
                </select>
                <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                  <option value="">All Trade Categories</option>
                  <option value="Plumbing">Plumbing</option>
                  <option value="Electrical">Electrical</option>
                  <option value="Painting">Painting</option>
                  <option value="Welding">Welding</option>
                  <option value="Carpentry">Carpentry</option>
                </select>
              </div>
            </div>

            {fundis.length === 0 ? (
              <div className="card" style={{ textAlign: 'center', padding: '36px' }}>
                <h3>No fundis listed in {estateFilter} yet</h3>
                <p style={{ color: '#57534e', margin: '8px 0 16px' }}>
                  Want to register a worker in {estateFilter}? Click below to add one!
                </p>
                <button className="btn btn-primary" onClick={() => {
                  setAuthForm({ ...authForm, role: 'FUNDI', estate: estateFilter || 'Makadara' });
                  setView('REGISTER');
                }}>
                  + Register a Fundi in {estateFilter || 'Nairobi'}
                </button>
              </div>
            ) : (
              <div className="grid">
                {fundis.map((f) => (
                  <div className="card fundi-card" key={f.id}>
                    <div style={{ marginBottom: '10px' }}>
                      <span className={`badge ${f.is_verified ? 'badge-verified' : 'badge-unverified'}`}>
                        {f.is_verified ? '✓ ID Verified' : 'Pending Verification'}
                      </span>
                      <span className={`badge ${f.is_available ? 'badge-avail' : 'badge-busy'}`}>
                        {f.is_available ? 'Available Today' : 'Booked'}
                      </span>
                    </div>
                    <h3>{f.full_name}</h3>
                    <p style={{ color: '#065f46', fontWeight: '700', margin: '4px 0' }}>
                      {f.category} • {f.estate}
                    </p>
                    <p style={{ fontSize: '14px', color: '#57534e', margin: '10px 0', lineHeight: '1.5' }}>{f.bio}</p>

                    <div className="rate-tag">
                      <span>Service Rate:</span>
                      <span>{f.service_rate || 'KES 1,500 / job'}</span>
                    </div>
                    <p style={{ fontSize: '13px', fontWeight: '600', marginBottom: '14px', color: '#44403c' }}>
                      Inspection / Call-Out Fee: <strong>KES {f.inspection_fee}</strong>
                    </p>

                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        className="btn btn-primary"
                        disabled={!f.is_available}
                        onClick={() => {
                          if (!user) return setView('LOGIN');
                          setSelectedFundi(f);
                          setMpesaStep('FORM');
                          setMpesaPin('');
                          setIssueDesc('');
                          setMpesaPhone(user.phone || '');
                          clearIssueImages();
                        }}
                      >
                        {f.is_available ? 'Book & Pay M-Pesa' : 'Unavailable'}
                      </button>
                      <a
                        className="btn btn-success"
                        href={`https://wa.me/${f.phone.slice(1)}?text=${encodeURIComponent(`Habari ${f.full_name}, I found your profile on JuaFundi.`)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        WhatsApp
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
        {view === 'DASHBOARD' && user && (
          <div className="fade-in">
            <div className="card">
              <h2>Welcome, {user.full_name} ({user.role})</h2>
              <p style={{ color: '#57534e' }}>Sub-County: {user.estate}</p>
              {user.role === 'FUNDI' && (
                <>
                  <p style={{ marginTop: '10px', fontWeight: '700', color: availabilityStatus ? '#166534' : '#b91c1c' }}>
                    Availability status: {availabilityStatus === null ? 'Loading...' : availabilityStatus ? 'Available' : 'Not available'}
                  </p>
                  <button className="btn btn-primary" style={{ marginTop: '12px' }} onClick={handleToggleAvailability}>
                    {availabilityStatus ? 'Set as Not available' : 'Set as Available'}
                  </button>
                </>
              )}
            </div>

            {user.role === 'ADMIN' && (
              <div className="card">
                <h3>Admin Verification Queue</h3>
                {fundis.filter((f) => !f.is_verified).length === 0 ? (
                  <p style={{ marginTop: '8px', color: '#57534e' }}>All registered fundis are verified!</p>
                ) : (
                  fundis.filter((f) => !f.is_verified).map((f) => (
                    <div key={f.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 0', borderBottom: '1px solid #e7e5e4' }}>
                      <span><strong>{f.full_name}</strong> — {f.category} ({f.estate})</span>
                      <button className="btn btn-success" onClick={() => handleVerifyFundi(f.id)}>
                        Approve &amp; Verify
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="card">
              <h3>{user.role === 'CLIENT' ? 'My Bookings & M-Pesa Receipts' : 'Job Bookings'}</h3>
              {bookings.length === 0 ? (
                <p style={{ marginTop: '8px', color: '#57534e' }}>No bookings yet.</p>
              ) : (
                bookings.map((b) => (
                  <div key={b.id} style={{ padding: '14px 0', borderBottom: '1px solid #e7e5e4' }}>
                    {user.role === 'FUNDI' ? (
                      <>
                        <h4 style={{ marginBottom: '8px', color: '#166534' }}>New booking from {b.client_name}</h4>
                        <p style={{ margin: '4px 0' }}><strong>Client location:</strong> {b.client_estate || 'Not provided'}</p>
                        <p style={{ margin: '4px 0' }}>
                          <strong>Client phone:</strong>{' '}
                          {b.client_phone ? <a href={`tel:${b.client_phone}`}>{b.client_phone}</a> : 'Not provided'}
                        </p>
                        <p style={{ margin: '8px 0 4px' }}><strong>Job description:</strong> {b.issue_description}</p>
                        <p style={{ color: '#15803d', fontWeight: '600' }}>Paid: KES {b.amount} • M-Pesa Ref: {b.mpesa_code}</p>
                      </>
                    ) : (
                      <>
                        <p><strong>Fundi:</strong> {b.fundi_name} ({b.category}) | <strong>Client:</strong> {b.client_name} ({b.client_estate})</p>
                        <p style={{ margin: '4px 0' }}><strong>Issue:</strong> {b.issue_description}</p>
                        <p style={{ color: '#15803d', fontWeight: '600' }}>Paid: KES {b.amount} • M-Pesa Ref: {b.mpesa_code}</p>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      <footer className="footer">
        <p><strong>JuaFundi</strong> — Connecting All Nairobi With Verified Local Artisans.</p>
      
      </footer>

      {selectedFundi && (
        <div className="modal-overlay">
          <div className="modal">
            {mpesaStep === 'FORM' && (
              <form onSubmit={(e) => { e.preventDefault(); setMpesaStep('STK_PROMPT'); }}>
                <h3>Book {selectedFundi.full_name}</h3>
                <p style={{ margin: '6px 0 14px', color: '#57534e' }}>
                  Inspection Fee: <strong>KES {selectedFundi.inspection_fee}</strong> • Rate: <strong>{selectedFundi.service_rate}</strong>
                </p>
                <label>Describe Your Issue</label>
                <textarea rows="3" required placeholder="e.g., Kitchen sink pipe is leaking..." value={issueDesc} onChange={(e) => setIssueDesc(e.target.value)} />
                <div className="booking-field-group">
                  <label>Attach Photos <span style={{ fontWeight: '400', color: '#78716c' }}>(optional)</span></label>
                  <label className="upload-box" htmlFor="issue-photo-upload">
                    <span className="upload-icon">📷</span>
                    <span><strong>Choose photos</strong> or tap here to upload</span>
                    <small>PNG, JPG or WEBP · You can select multiple photos</small>
                  </label>
                  <input
                    id="issue-photo-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    multiple
                    onChange={handleIssueImages}
                    style={{ display: 'none' }}
                  />
                  {imagePreviews.length > 0 && (
                    <div className="image-preview-grid">
                      {imagePreviews.map((image) => (
                        <img key={image.url} src={image.url} alt={`Issue preview: ${image.name}`} />
                      ))}
                      <button type="button" className="btn btn-light clear-images" onClick={clearIssueImages}>
                        Remove photos
                      </button>
                    </div>
                  )}
                </div>
                <div className="booking-field-group">
                  <label htmlFor="mpesa-phone">Safaricom M-Pesa Number</label>
                  <div id="mpesa-phone" className="readonly-phone">{mpesaPhone}</div>
                </div>
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                  <button type="button" className="btn" onClick={() => setSelectedFundi(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary">Trigger M-Pesa Prompt</button>
                </div>
              </form>
            )}

            {mpesaStep === 'STK_PROMPT' && (
              <form onSubmit={handleConfirmPin} style={{ background: '#111827', color: 'white', padding: '20px', borderRadius: '12px' }}>
                <p style={{ color: '#4ade80', fontWeight: 'bold', fontSize: '13px', marginBottom: '8px' }}>
                  SAFARICOM M-PESA STK PUSH ({mpesaPhone})
                </p>
                <p style={{ fontSize: '14px', lineHeight: '1.5', marginBottom: '14px' }}>
                  Pay <strong>KES {selectedFundi.inspection_fee}.00</strong> to <strong>JUAFUNDI ESCROW</strong> for {selectedFundi.full_name}?
                </p>
                <label style={{ fontSize: '13px', color: '#cbd5e1' }}>Enter Demo M-Pesa PIN (any 4 digits):</label>
                <input type="password" maxLength="4" required placeholder="****" value={mpesaPin} onChange={(e) => setMpesaPin(e.target.value)} style={{ textAlign: 'center', fontSize: '18px', letterSpacing: '6px' }} />
                <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
                  <button type="button" className="btn" onClick={() => setSelectedFundi(null)}>Cancel</button>
                  <button type="submit" className="btn btn-success" disabled={bookingLoading}>
                    {bookingLoading ? 'Processing...' : 'Send PIN'}
                  </button>
                </div>
              </form>
            )}

            {mpesaStep === 'SUCCESS' && (
              <div style={{ textAlign: 'center' }}>
                <h2 style={{ color: '#16a34a' }}>✓ M-Pesa Payment Confirmed!</h2>
                <p style={{ margin: '14px 0', lineHeight: '1.6' }}>
                  Receipt Code: <strong>{bookingReceipt}</strong><br />
                  {selectedFundi.full_name} has been notified.
                </p>
                <button className="btn btn-primary" onClick={() => setSelectedFundi(null)}>Done</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
