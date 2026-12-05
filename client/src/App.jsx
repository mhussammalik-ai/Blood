import { useEffect, useState } from 'react'
import {
  ArrowRight,
  HeartPulse,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Clock3,
  UserRound,
  Droplets,
  Building2,
  Share2,
  LogOut,
  Check,
  AlertCircle,
  Camera,
} from 'lucide-react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || ''
const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
const AREAS = [
  'Gulshan-e-Iqbal',
  'Gulistan-e-Johar',
  'Gulshan-e-Maymar',
  'North Nazimabad',
  'Nazimabad',
  'Liaquatabad',
  'Federal B Area',
  'Saddar',
  'Clifton',
  'DHA',
  'Malir',
  'Korangi',
  'Landhi',
  'Shah Faisal Colony',
  'Orangi Town',
  'Baldia Town',
  'SITE Area',
  'Lyari',
  'PECHS',
  'Tariq Road',
  'Bahadurabad',
  'Scheme 33',
  'Surjani Town',
  'New Karachi',
  'North Karachi',
  'Gadap Town',
  'Bin Qasim',
  'Model Colony',
  'Gizri',
  'Keamari',
  'Garden',
  'Other Karachi Area',
]

function timeAgo(value) {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000)
  if (minutes < 1) return 'Just updated'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function isStale(value) {
  return Date.now() - new Date(value).getTime() > 7 * 24 * 60 * 60 * 1000
}

function normalizePakistanPhone(value) {
  const digits = String(value || '').replace(/\D/g, '')
  let local = digits
  if (digits.startsWith('0092')) local = `0${digits.slice(4)}`
  else if (digits.startsWith('92')) local = `0${digits.slice(2)}`
  return /^03\d{9}$/.test(local) ? local : null
}

function App() {
  const [page, setPage] = useState('home')
  const [bloodGroup, setBloodGroup] = useState('O+')
  const [area, setArea] = useState('Gulshan-e-Iqbal')
  const [searchText, setSearchText] = useState('')
  const [donors, setDonors] = useState([])
  const [availableOnly, setAvailableOnly] = useState(true)
  const [searchError, setSearchError] = useState('')
  const [searched, setSearched] = useState(false)
  const [loading, setLoading] = useState(false)
  const [toast, setToast] = useState('')
  const [token, setToken] = useState(() => localStorage.getItem('onebagToken') || '')
  const [donor, setDonor] = useState(null)
  const [authMode, setAuthMode] = useState('login')

  useEffect(() => {
    if (token) {
      fetch(`${API_URL}/api/donors/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((response) => response.ok ? response.json() : null)
        .then((data) => data && setDonor(data))
        .catch(() => {})
    }
  }, [token])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  const visibleDonors = donors.filter((item) => {
    const query = searchText.trim().toLowerCase()
    const phoneQuery = query.replace(/\D/g, '')
    return !query || item.name.toLowerCase().includes(query) || (phoneQuery && item.phone.includes(phoneQuery))
  })

  async function searchDonors(event) {
    event?.preventDefault()
    setLoading(true)
    setSearchError('')
    setSearched(true)
    try {
      const params = new URLSearchParams({
        bloodGroup,
        area,
        available: String(availableOnly),
      })
      const response = await fetch(`${API_URL}/api/donors?${params}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Search failed.')
      setDonors(data.donors)
    } catch (error) {
      setSearchError(error.message)
      setDonors([])
    } finally {
      setLoading(false)
    }
  }

  function whatsappNumber(phone) {
    return phone.startsWith('0') ? `92${phone.slice(1)}` : phone
  }

  async function reportDonor(id, reason) {
    try {
      const response = await fetch(`${API_URL}/api/donors/${id}/report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      setToast('Report submitted. Thank you.')
      return true
    } catch (error) {
      setToast(error.message || 'Could not submit report.')
      return false
    }
  }

  function navigate(next) {
    setPage(next)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app">
      <header className="header">
        <button className="brand" onClick={() => navigate('home')} aria-label="ONEBAG home">
          <span className="brand-mark"><Droplets size={22} fill="currentColor" /></span>
          <span>ONEBAG</span>
        </button>
        <nav className="desktop-nav" aria-label="Main navigation">
          <button className={page === 'home' ? 'active' : ''} onClick={() => navigate('home')}>Home</button>
          <button className={page === 'search' ? 'active' : ''} onClick={() => navigate('search')}>Find Blood</button>
          <button className={page === 'request' ? 'active' : ''} onClick={() => navigate('request')}>Emergency Request</button>
          <button className={page === 'bag-check' ? 'active' : ''} onClick={() => navigate('bag-check')}>Check Image</button>
        </nav>
        <button className="header-donor" onClick={() => navigate(donor ? 'dashboard' : 'donor')}>
          {donor ? <><UserRound size={17} /> {donor.name.split(' ')[0]}</> : 'Become a Donor'}
        </button>
      </header>

      <main>
        {page === 'home' && (
          <Home
            bloodGroup={bloodGroup}
            setBloodGroup={setBloodGroup}
            area={area}
            setArea={setArea}
            onSearch={() => { navigate('search'); setTimeout(() => searchDonors(), 0) }}
            onRequest={() => navigate('request')}
            onDonor={() => navigate(donor ? 'dashboard' : 'donor')}
          />
        )}
        {page === 'search' && (
          <section className="search-page page-shell">
            <div className="page-heading">
              <div>
                <span className="eyebrow">DONOR DISCOVERY</span>
                <h1>Find a blood donor</h1>
              </div>
              <p>Search for available donors near you.</p>
            </div>
            <form className="search-panel" onSubmit={searchDonors}>
              <label>
                <span>Blood group needed</span>
                <select value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value)}>
                  {BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}
                </select>
              </label>
              <label>
                <span>Area / neighbourhood</span>
                <div className="input-icon">
                  <MapPin size={18} />
                  <input list="karachi-areas" value={area} onChange={(event) => setArea(event.target.value)} placeholder="Enter Karachi area" />
                  <datalist id="karachi-areas">
                    {AREAS.map((item) => <option key={item} value={item} />)}
                  </datalist>
                </div>
              </label>
              <label>
                <span>Optional name or phone search</span>
                <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Filter matching donors" />
              </label>
              <label className="available-filter">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(event) => setAvailableOnly(event.target.checked)}
                />
                <span>Show only donors marked available</span>
              </label>
              <button className="primary-button search-button" type="submit" disabled={loading}>
                <Search size={18} /> {loading ? 'Searching...' : 'Search donors'}
              </button>
            </form>

            {searchError && <div className="error-banner"><AlertCircle size={18} /> {searchError}</div>}
            {searched && !loading && !searchError && (
              <div className="results-header">
                <div>
                  <h2>{visibleDonors.length} potential donor{visibleDonors.length === 1 ? '' : 's'} found</h2>
                  <p>{bloodGroup} · {area || 'All Karachi areas'}</p>
                </div>
                <span className="available-key"><i /> Availability is self-reported</span>
              </div>
            )}
            <div className="donor-grid">
              {visibleDonors.map((item) => (
                <article className="donor-card" key={item.id}>
                  {area && item.area.toLowerCase() === area.trim().toLowerCase() && (
                    <span className="nearby-badge">Nearest match</span>
                  )}
                  <div className="donor-card-top">
                    <div className="avatar">{item.name.charAt(0)}</div>
                    <div>
                      <h3>{item.name}</h3>
                      <span className={item.isAvailable ? 'availability' : 'availability unavailable'}>
                        <i /> {item.isAvailable ? 'Available' : 'Unavailable'}
                      </span>
                    </div>
                    <strong className="blood-chip">{item.bloodGroup}</strong>
                  </div>
                  <div className="donor-meta">
                    <span><MapPin size={16} /> {item.area}</span>
                    <span><Clock3 size={16} /> Updated {timeAgo(item.updatedAt)}</span>
                  </div>
                  {isStale(item.updatedAt) && (
                    <p className="stale-warning">Availability last updated over 7 days ago. Please confirm directly.</p>
                  )}
                  <div className="donor-actions">
                    <a className="call-button" href={`tel:+92${item.phone.replace(/^0/, '')}`}>
                      <Phone size={17} /> Call
                    </a>
                    <a
                      className="whatsapp-button"
                      href={`https://wa.me/${whatsappNumber(item.phone)}?text=${encodeURIComponent(`Hi ${item.name}, I need ${bloodGroup} blood in ${area}. Is one bag donation available? Please confirm suitability with the hospital/blood bank.`)}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      WhatsApp
                    </a>
                  </div>
                  <ReportDonorForm donorId={item.id} onReport={reportDonor} />
                </article>
              ))}
            </div>
            {searched && !loading && visibleDonors.length === 0 && !searchError && (
              <div className="empty-state">
                <HeartPulse size={36} />
                <h3>No matching listed donors found</h3>
                <p>Try another area, include unavailable donors, or submit an emergency request.</p>
                <button className="primary-button" onClick={() => navigate('request')}>Create emergency request</button>
              </div>
            )}
          </section>
        )}
        {page === 'request' && <EmergencyRequest setToast={setToast} />}
        {page === 'bag-check' && <BloodBagCheck />}
        {page === 'donor' && (
          <DonorAuth
            mode={authMode}
            setMode={setAuthMode}
            onSuccess={(nextToken, nextDonor) => {
              localStorage.setItem('onebagToken', nextToken)
              setToken(nextToken)
              setDonor(nextDonor)
              navigate('dashboard')
            }}
            setToast={setToast}
          />
        )}
        {page === 'dashboard' && donor && (
          <DonorDashboard
            donor={donor}
            token={token}
            onUpdate={setDonor}
            onLogout={() => {
              localStorage.removeItem('onebagToken')
              setToken('')
              setDonor(null)
              navigate('home')
            }}
            setToast={setToast}
          />
        )}
      </main>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        <button className={page === 'home' ? 'active' : ''} onClick={() => navigate('home')}><HeartPulse size={20} /><span>Home</span></button>
        <button className={page === 'search' ? 'active' : ''} onClick={() => navigate('search')}><Search size={20} /><span>Find</span></button>
        <button className={page === 'request' ? 'active' : ''} onClick={() => navigate('request')}><Droplets size={20} /><span>Request</span></button>
        <button className={page === 'bag-check' ? 'active' : ''} onClick={() => navigate('bag-check')}><Camera size={20} /><span>Check</span></button>
        <button className={donor && page === 'dashboard' ? 'active' : ''} onClick={() => navigate(donor ? 'dashboard' : 'donor')}><UserRound size={20} /><span>Donor</span></button>
      </nav>

      {toast && <div className="toast"><Check size={18} /> {toast}</div>}
    </div>
  )
}

function Home({ bloodGroup, setBloodGroup, area, setArea, onSearch, onRequest, onDonor }) {
  return (
    <>
      <section className="hero-section">
        <div className="hero-copy">
          <span className="status-pill"><span /> 24/7 emergency blood network</span>
          <h1>One bag can <em>save a life.</em></h1>
          <p>Find available blood donors near you in Karachi, or join as a donor and make a difference.</p>
          <div className="hero-actions">
            <button className="primary-button" onClick={onSearch}>Find Blood <ArrowRight size={18} /></button>
            <button className="secondary-button" onClick={onDonor}>Become a Donor</button>
          </div>
          <div className="trust-row">
            <span><ShieldCheck size={18} /> Direct donor contact</span>
            <span><Clock3 size={18} /> Live availability</span>
            <span><MapPin size={18} /> Karachi-wide</span>
          </div>
        </div>
        <div className="hero-visual" aria-label="Blood donation illustration">
          <div className="blood-drop"><Droplets size={80} fill="currentColor" /></div>
          <div className="pulse-card pulse-one"><span>Available</span><strong>12 donors nearby</strong></div>
          <div className="pulse-card pulse-two"><strong>O+</strong><span>Most requested</span></div>
        </div>
      </section>
      <section className="quick-search page-shell">
        <div className="quick-heading">
          <div>
            <span className="eyebrow">QUICK SEARCH</span>
            <h2>Find your match</h2>
          </div>
          <button onClick={onRequest}>Need urgent help? <ArrowRight size={16} /></button>
        </div>
        <div className="quick-form">
          <label>
            <span>Blood group</span>
            <select value={bloodGroup} onChange={(event) => setBloodGroup(event.target.value)}>
              {BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}
            </select>
          </label>
          <label>
            <span>Area</span>
            <div className="input-icon">
              <MapPin size={18} />
              <input list="home-areas" value={area} onChange={(event) => setArea(event.target.value)} placeholder="Your area" />
              <datalist id="home-areas">
                {AREAS.map((item) => <option key={item} value={item} />)}
              </datalist>
            </div>
          </label>
          <button className="primary-button" onClick={onSearch}><Search size={18} /> Search Now</button>
        </div>
      </section>
      <section className="how-section page-shell">
        <span className="eyebrow">HOW IT WORKS</span>
        <h2>Help arrives faster when everyone is connected.</h2>
        <div className="steps">
          <div className="step"><span>01</span><Search size={26} /><h3>Search</h3><p>Choose the required blood group and your Karachi area.</p></div>
          <div className="step"><span>02</span><Phone size={26} /><h3>Connect</h3><p>Call or WhatsApp a potential donor directly.</p></div>
          <div className="step"><span>03</span><Building2 size={26} /><h3>Confirm</h3><p>Let the hospital confirm eligibility and crossmatching.</p></div>
        </div>
      </section>
    </>
  )
}

function BloodBagCheck() {
  const [preview, setPreview] = useState('')
  const [fileName, setFileName] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function selectImage(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Choose a PNG, JPG, or WebP image.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be smaller than 10 MB.')
      return
    }
    setError('')
    setResult(null)
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = () => setPreview(String(reader.result))
    reader.readAsDataURL(file)
  }

  async function checkImage() {
    if (!preview) {
      setError('Select an image first.')
      return
    }
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const response = await fetch(`${API_URL}/api/infer/blood-bag`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: preview }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      setResult(data)
    } catch (inferError) {
      setError(inferError.message)
    } finally {
      setLoading(false)
    }
  }

  const predictions = Array.isArray(result?.predictions) ? result.predictions : []

  return (
    <section className="bag-check-page page-shell">
      <div className="page-heading">
        <div>
          <span className="eyebrow">IMAGE ASSISTANT</span>
          <h1>Check a blood-bag image</h1>
        </div>
        <p>Experimental detection powered by Roboflow.</p>
      </div>
      <div className="bag-check-layout">
        <div className="form-card upload-card">
          {preview ? (
            <img className="image-preview" src={preview} alt="Selected blood-bag preview" />
          ) : (
            <label className="upload-zone">
              <Camera size={34} />
              <strong>Upload a blood-bag image</strong>
              <span>PNG, JPG or WebP · Maximum 10 MB</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={selectImage} />
            </label>
          )}
          {preview && (
            <div className="upload-actions">
              <label className="secondary-button">
                Change image
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={selectImage} />
              </label>
              <button className="primary-button" type="button" onClick={checkImage} disabled={loading}>
                {loading ? 'Checking...' : 'Run image check'}
              </button>
            </div>
          )}
          {fileName && <p className="file-name">{fileName}</p>}
          {error && <div className="error-banner"><AlertCircle size={18} /> {error}</div>}
        </div>
        <aside className="bag-result-card">
          <ShieldCheck size={26} />
          <h3>Detection result</h3>
          {!result && <p>Results will appear here after the image is analyzed.</p>}
          {result && predictions.length === 0 && (
            <p>No model predictions were returned for this image.</p>
          )}
          {predictions.length > 0 && (
            <div className="prediction-list">
              {predictions.map((prediction, index) => (
                <div className="prediction" key={`${prediction.class || 'prediction'}-${index}`}>
                  <strong>{prediction.class || 'Detected item'}</strong>
                  <span>{prediction.confidence ? `${Math.round(prediction.confidence * 100)}% confidence` : 'Prediction'}</span>
                </div>
              ))}
            </div>
          )}
          <p className="medical-warning">
            Detection can be inaccurate. Do not use it as proof of blood group or donation suitability.
          </p>
        </aside>
      </div>
    </section>
  )
}

function ReportDonorForm({ donorId, onReport }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    const submitted = await onReport(donorId, reason)
    if (submitted) {
      setReason('')
      setError('')
      setOpen(false)
    } else {
      setError('Please enter a clear reason and try again.')
    }
  }

  return (
    <div className="report-control">
      <button className="report-button" type="button" onClick={() => setOpen((value) => !value)}>
        Report a problem
      </button>
      {open && (
        <form className="report-form" onSubmit={submit}>
          <label>
            <span>What needs attention?</span>
            <input
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="e.g. phone number is incorrect"
              maxLength={200}
              required
            />
          </label>
          {error && <span className="report-error">{error}</span>}
          <button className="secondary-button" type="submit">Send report</button>
        </form>
      )}
    </div>
  )
}

function EmergencyRequest({ setToast }) {
  const [form, setForm] = useState({
    contactName: '',
    contactPhone: '',
    bloodGroup: 'O+',
    hospitalName: '',
    area: 'Gulshan-e-Iqbal',
    unitsRequired: 1,
    urgency: 'Urgent',
    additionalInfo: '',
  })
  const [confirmation, setConfirmation] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    const contactPhone = normalizePakistanPhone(form.contactPhone)
    if (!contactPhone) {
      setError('Enter a Pakistan mobile as 03XXXXXXXXX or +92 3XX XXXXXXX.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch(`${API_URL}/api/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, contactPhone, unitsRequired: Number(form.unitsRequired) }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      setConfirmation(data)
      setToast('Emergency request submitted.')
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setSubmitting(false)
    }
  }

  function requestMessage() {
    return `🩸 BLOOD NEEDED (${form.urgency.toUpperCase()})
Blood: ${form.bloodGroup}
Hospital: ${form.hospitalName}
Area: ${form.area}
Units needed: ${form.unitsRequired}
Contact: ${form.contactName}, ${form.contactPhone}
${confirmation ? `Reference: ${confirmation.confirmationCode}\n` : ''}
${form.additionalInfo ? `Note: ${form.additionalInfo}\n` : ''}
Please confirm suitability and eligibility with the hospital/blood bank.`
  }

  async function shareMessage() {
    const text = requestMessage()
    if (navigator.share) navigator.share({ title: 'Emergency Blood Request', text })
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
  }

  async function copyRequest() {
    try {
      await navigator.clipboard.writeText(requestMessage())
      setToast('Request message copied.')
    } catch {
      setToast('Could not copy the request message. Use Share request instead.')
    }
  }

  if (confirmation) {
    return (
      <section className="auth-page page-shell">
        <div className="confirmation-card">
          <div className="confirmation-icon"><Check size={32} /></div>
          <span className="eyebrow">REQUEST CONFIRMED</span>
          <h1>Your emergency request is ready</h1>
          <p>Share it with family, friends and blood donor groups.</p>
          <div className="request-code">{confirmation.confirmationCode}</div>
          <div className="confirmation-summary">
            <span><strong>{form.bloodGroup}</strong> Blood group</span>
            <span><strong>{form.unitsRequired}</strong> Unit(s)</span>
            <span><strong>{form.urgency}</strong> Urgency</span>
          </div>
          <button className="primary-button" onClick={shareMessage}><Share2 size={18} /> Share request</button>
          <button className="secondary-button copy-request" onClick={copyRequest}>Copy request message</button>
          <button className="text-button" onClick={() => setConfirmation(null)}>Create another request</button>
        </div>
      </section>
    )
  }

  return (
    <section className="request-page page-shell">
      <div className="page-heading">
        <div>
          <span className="eyebrow emergency">EMERGENCY REQUEST</span>
          <h1>Tell us what you need</h1>
        </div>
        <p>For faster help, share accurate hospital and contact details.</p>
      </div>
      <form className="request-layout" onSubmit={submit}>
        <div className="form-card">
          {error && <div className="error-banner"><AlertCircle size={18} /> {error}</div>}
          <div className="form-grid">
            <label><span>Required blood group</span><select name="bloodGroup" value={form.bloodGroup} onChange={update}>{BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}</select></label>
            <label><span>Urgency level</span><select name="urgency" value={form.urgency} onChange={update}><option value="Critical">Critical (within hours)</option><option value="Urgent">Urgent (within a day)</option><option value="Normal">Normal (planned)</option></select></label>
            <label className="full-field"><span>Hospital name</span><input name="hospitalName" value={form.hospitalName} onChange={update} placeholder="e.g. Aga Khan University Hospital" required /></label>
            <label><span>Karachi area</span><input name="area" list="request-areas" value={form.area} onChange={update} required /><datalist id="request-areas">{AREAS.map((item) => <option key={item} value={item} />)}</datalist></label>
            <label><span>Units required</span><input name="unitsRequired" type="number" min="1" max="20" value={form.unitsRequired} onChange={update} required /></label>
            <label><span>Contact person</span><input name="contactName" value={form.contactName} onChange={update} placeholder="Full name" required /></label>
            <label><span>Contact number</span><input name="contactPhone" type="tel" inputMode="tel" autoComplete="tel" value={form.contactPhone} onChange={update} placeholder="03XXXXXXXXX or +92 3XX XXXXXXX" required /></label>
            <label className="full-field"><span>Additional information <small>(optional)</small></span><textarea name="additionalInfo" value={form.additionalInfo} onChange={update} placeholder="Any important details for potential donors. Do not include patient medical details." maxLength={300} rows="4" /></label>
          </div>
          <button className="primary-button full-button" type="submit" disabled={submitting}>{submitting ? 'Submitting...' : 'Submit emergency request'}</button>
        </div>
        <aside className="safety-card">
          <ShieldCheck size={26} />
          <h3>Safety reminder</h3>
          <p>Availability does not guarantee medical eligibility. The hospital or blood bank must confirm blood group compatibility, donor eligibility and crossmatching.</p>
        </aside>
      </form>
    </section>
  )
}

function DonorAuth({ mode, setMode, onSuccess, setToast }) {
  const [form, setForm] = useState({
    name: '', phone: '', bloodGroup: 'A+', area: 'Gulshan-e-Iqbal', password: '', consent: false,
  })
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  function update(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }))
  }

  async function submit(event) {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const endpoint = mode === 'register' ? '/api/donors/register' : '/api/donors/login'
      const response = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      setToast(mode === 'register' ? 'Donor account created.' : 'Welcome back.')
      onSuccess(data.token, data.donor)
    } catch (authError) {
      setError(authError.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="auth-page page-shell">
      <div className="auth-card">
        <div className="auth-heading">
          <span className="brand-mark"><Droplets size={22} fill="currentColor" /></span>
          <div>
            <span className="eyebrow">DONOR NETWORK</span>
            <h1>{mode === 'register' ? 'Become a donor' : 'Donor login'}</h1>
          </div>
        </div>
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError('') }}>Log in</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError('') }}>Register</button>
        </div>
        <form onSubmit={submit}>
          {error && <div className="error-banner"><AlertCircle size={18} /> {error}</div>}
          {mode === 'register' && (
            <label><span>Full name</span><input name="name" value={form.name} onChange={update} placeholder="Your name" required /></label>
          )}
          <label><span>Mobile number</span><input name="phone" value={form.phone} onChange={update} placeholder="03XXXXXXXXX" required /></label>
          {mode === 'register' && (
            <>
              <div className="auth-grid">
                <label><span>Blood group</span><select name="bloodGroup" value={form.bloodGroup} onChange={update}>{BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}</select></label>
                <label><span>Area</span><input name="area" list="auth-areas" value={form.area} onChange={update} required /><datalist id="auth-areas">{AREAS.map((item) => <option key={item} value={item} />)}</datalist></label>
              </div>
            </>
          )}
          <label><span>Password</span><input name="password" type="password" value={form.password} onChange={update} placeholder="At least 8 characters" minLength={8} required /></label>
          {mode === 'register' && (
            <label className="consent-label">
              <input
                type="checkbox"
                name="consent"
                checked={form.consent}
                onChange={(event) => setForm((current) => ({ ...current, consent: event.target.checked }))}
                required
              />
              <span>I agree to show my name, area, blood group, and phone number to people searching for donors. I can hide my profile later.</span>
            </label>
          )}
          <button className="primary-button full-button" type="submit" disabled={submitting}>
            {submitting ? 'Please wait...' : mode === 'register' ? 'Create donor account' : 'Log in'}
          </button>
        </form>
      </div>
    </section>
  )
}

function DonorDashboard({ donor, token, onUpdate, onLogout, setToast }) {
  const [saving, setSaving] = useState(false)
  const [area, setArea] = useState(donor.area)
  const [isListed, setIsListed] = useState(donor.isListed)

  async function updateAvailability(isAvailable) {
    setSaving(true)
    try {
      const response = await fetch(`${API_URL}/api/donors/me/availability`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isAvailable }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      onUpdate((current) => ({ ...current, isAvailable: data.isAvailable, updatedAt: data.updatedAt }))
      setToast(isAvailable ? 'You are marked available.' : 'You are marked unavailable.')
    } catch (error) {
      setToast(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function saveProfile(event) {
    event.preventDefault()
    setSaving(true)
    try {
      const response = await fetch(`${API_URL}/api/donors/me/profile`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ area, isListed }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.message)
      onUpdate((current) => ({ ...current, ...data }))
      setToast('Profile saved.')
    } catch (error) {
      setToast(error.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="dashboard-page page-shell">
      <div className="dashboard-heading">
        <div>
          <span className="eyebrow">DONOR DASHBOARD</span>
          <h1>Welcome, {donor.name}</h1>
        </div>
        <button className="logout-button" onClick={onLogout}><LogOut size={17} /> Log out</button>
      </div>
      <div className="dashboard-layout">
        <div className="profile-card">
          <div className="profile-top">
            <div className="avatar large">{donor.name.charAt(0)}</div>
            <div><h2>{donor.name}</h2><p>{donor.phone}</p></div>
            <strong className="blood-chip">{donor.bloodGroup}</strong>
          </div>
          <div className="profile-details">
            <span><MapPin size={18} /><div><small>Area</small><strong>{donor.area}</strong></div></span>
            <span><Clock3 size={18} /><div><small>Last updated</small><strong>{timeAgo(donor.updatedAt)}</strong></div></span>
          </div>
        </div>
        <div className="availability-card">
          <div>
            <span className="eyebrow">CURRENT AVAILABILITY</span>
            <h2>{donor.isAvailable ? 'Available to help' : 'Currently unavailable'}</h2>
            <p>Update this status whenever your availability changes.</p>
          </div>
          <div className="availability-controls">
            <button className={donor.isAvailable ? 'active available' : ''} disabled={saving} onClick={() => updateAvailability(true)}>
              <i /> Available
            </button>
            <button className={!donor.isAvailable ? 'active unavailable' : ''} disabled={saving} onClick={() => updateAvailability(false)}>
              <i /> Unavailable
            </button>
          </div>
          {donor.isAvailable && (
            <button className="confirm-availability" disabled={saving} onClick={() => updateAvailability(true)}>
              Confirm I’m still available
            </button>
          )}
        </div>
      </div>
      <form className="profile-edit-card" onSubmit={saveProfile}>
        <div>
          <span className="eyebrow">PROFILE & PRIVACY</span>
          <h2>Manage your donor listing</h2>
          <p>Only listed profiles appear in donor search. You can hide yours whenever you want.</p>
        </div>
        <label>
          <span>Karachi area</span>
          <input list="profile-areas" value={area} onChange={(event) => setArea(event.target.value)} required />
          <datalist id="profile-areas">{AREAS.map((item) => <option key={item} value={item} />)}</datalist>
        </label>
        <label className="consent-label">
          <input type="checkbox" checked={isListed} onChange={(event) => setIsListed(event.target.checked)} />
          <span>Show my name, blood group, area, and phone number to people searching for donors.</span>
        </label>
        <button className="primary-button" type="submit" disabled={saving}>Save profile</button>
      </form>
    </section>
  )
}

export default App
