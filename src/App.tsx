import React, { useState, useEffect, useMemo, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ShieldCheck,
  Building2,
  HeartHandshake,
  LayoutDashboard,
  Boxes,
  Sparkles,
  TrendingUp,
  History,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  LogOut,
  UserCheck,
  Filter,
  Search,
  PlusCircle,
  ArrowRight,
  Bell,
  RefreshCw,
  Leaf,
  Calendar,
  MapPin,
  ChevronRight,
  Check,
  X,
  Info,
  Layers,
  BarChart3,
  SlidersHorizontal,
  FileSpreadsheet,
  QrCode,
  Award,
  Download,
  Bot,
  Send,
  Droplets,
  Truck,
  ExternalLink
} from 'lucide-react';
import {
  ApiError,
  createInventory,
  createListing,
  createRequest,
  confirmCollection,
  getErrorMessage,
  getAuthToken,
  getCurrentUser,
  getInventory,
  getListings,
  getOrganizations,
  getRequests,
  login,
  logout,
  register,
  askCopilot,
  updateOrganizationStatus,
  updateRequestStatus,
  type AuthenticatedUser,
  type CurrentUser,
  type CopilotTurn,
  type RegistrationPayload
} from './services/api';
import { canConfirmReceipt } from './services/mappers';
import { COPILOT_QUICK_PROMPTS, toCopilotHistory } from './services/copilotConversation.mjs';

/* ==========================================================================
   THEME STYLING CONSTANTS (Fresh Green + Warm Ivory)
   ========================================================================== */
const THEME = {
  primary: '#176B45',      // Deep forest green
  secondary: '#2F8F62',    // Accent emerald green
  lightGreen: '#E8F5EC',   // Soft mint tint
  bg: '#F8FAF6',           // Warm ivory background
  surface: '#FFFFFF',      // Pure white card surfaces
  textDark: '#202923',     // Charcoal body text
  textMuted: '#6B786F',    // Muted grey-green
  warning: '#D99A24',      // Warm amber
  danger: '#C84C4C',       // Muted crimson
  border: '#E2E9E2',       // Soft neutral green-grey border
  accentGold: '#F3B744'
};

/* ==========================================================================
   INTERFACES & TYPES
   ========================================================================== */
export interface Organization {
  id: string;
  name: string;
  type: 'Processing Unit' | 'NGO / Charity';
  location: string;
  status: 'Verified' | 'Pending Verification' | 'Suspended' | 'Rejected';
  contactPerson: string;
  email: string;
  phone?: string;
  joinedDate: string;
  capacity?: string;
}

export interface InventoryItem {
  id: string;
  orgId: string;
  itemName: string;
  category: 'Cooked Meals' | 'Bakery' | 'Dairy' | 'Raw Produce';
  producedQty: number;
  expectedDemand: number;
  predictedSurplus: number;
  actualSurplus: number;
  unit: string;
  prepTime: string;
  expiryTime: string;
  storage: string;
  qualityStatus: 'Passed' | 'Requires Attention' | 'Pending inspection';
  redistributionStatus: 'Eligible' | 'Ineligible' | 'Published';
  isPublished: boolean;
  notes: string;
}

export interface Listing {
  id: string;
  inventoryId: string;
  orgId: string;
  orgName: string;
  itemName: string;
  category: 'Cooked Meals' | 'Bakery' | 'Dairy' | 'Raw Produce';
  totalAvailableQty: number;
  remainingQty: number;
  unit: string;
  expiryTime: string;
  storageReq: string;
  qualityCertified: boolean;
  pickupLocation: string;
  pickupWindow: string;
  collectionInstructions: string;
  status: 'Active' | 'Completed' | 'Expired';
}

export interface FoodRequest {
  id: string;
  listingId: string;
  orgId: string;
  charityId: string;
  charityName: string;
  itemName: string;
  quantityRequested: number;
  unit: string;
  submittedAt: string;
  requestedPickupTime: string;
  status: 'Pending' | 'Approved' | 'Handed Over' | 'Collected' | 'Rejected' | 'Cancelled';
  pickupCode: string | null;
  confirmedByUnit: boolean;
  confirmedByCharity: boolean;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  user: string;
  action: string;
}

export interface AppNotification {
  id: number;
  text: string;
  time: string;
  unread: boolean;
}

/* ==========================================================================
   INITIAL MOCK DATA (Cohesive Smart India Hackathon Dataset)
   ========================================================================== */
const INITIAL_ORGS: Organization[] = [
  {
    id: 'PU-01',
    name: 'Apex Central Institutional Kitchen',
    type: 'Processing Unit',
    location: 'Sector 62, Noida, NCR',
    status: 'Verified',
    contactPerson: 'Executive Chef Rajesh Sharma',
    email: 'ops@apexkitchen.in',
    phone: '+91 98101 23456',
    joinedDate: '2026-08-12',
    capacity: '1,500 meals/day'
  },
  {
    id: 'PU-02',
    name: 'GreenBite Food Processing Hub',
    type: 'Processing Unit',
    location: 'Whitefield Industrial Area, Bengaluru',
    status: 'Verified',
    contactPerson: 'Sumanth Rao',
    email: 'quality@greenbite.co',
    phone: '+91 98800 76543',
    joinedDate: '2026-09-01',
    capacity: '2,200 meals/day'
  },
  {
    id: 'PU-03',
    name: 'Metro University Dining Commons',
    type: 'Processing Unit',
    location: 'Powai, Mumbai',
    status: 'Verified',
    contactPerson: 'Kavita Deshmukh',
    email: 'cafeteria@metrouniv.edu',
    phone: '+91 99201 11223',
    joinedDate: '2026-10-04',
    capacity: '3,000 meals/day'
  },
  {
    id: 'NGO-01',
    name: 'Robin Hood Food Rescue Network',
    type: 'NGO / Charity',
    location: 'Indirapuram & Delhi NCR',
    status: 'Verified',
    contactPerson: 'Aarav Malhotra',
    email: 'coordinator@robinhoodrescue.org',
    phone: '+91 98111 89012',
    joinedDate: '2026-08-15',
    capacity: '4 distribution vans'
  },
  {
    id: 'NGO-02',
    name: 'Annapurna Community Shelter & Kitchen',
    type: 'NGO / Charity',
    location: 'Ghaziabad Central',
    status: 'Verified',
    contactPerson: 'Meera Sen',
    email: 'contact@annapurnatrust.org',
    phone: '+91 98712 34567',
    joinedDate: '2026-08-20',
    capacity: 'Feeds 600 persons daily'
  },
  {
    id: 'NGO-03',
    name: 'Sahyogi Bal Orphanage & Care',
    type: 'NGO / Charity',
    location: 'Patparganj, East Delhi',
    status: 'Verified',
    contactPerson: 'Devendra Joshi',
    email: 'director@sahyogicare.in',
    phone: '+91 98188 54321',
    joinedDate: '2026-09-10',
    capacity: 'Care home with 140 children'
  },
  {
    id: 'NGO-04',
    name: 'Sunrise Hope Foundation',
    type: 'NGO / Charity',
    location: 'Gurugram Sector 44',
    status: 'Pending Verification',
    contactPerson: 'Pooja Bhatia',
    email: 'info@sunrisehope.org',
    phone: '+91 99580 99887',
    joinedDate: '2026-10-18',
    capacity: 'Newly applied community trust'
  }
];

const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'INV-101',
    orgId: 'PU-01',
    itemName: 'Steamed Basmati Rice & Dal Makhani Trays',
    category: 'Cooked Meals',
    producedQty: 400,
    expectedDemand: 310,
    predictedSurplus: 90,
    actualSurplus: 85,
    unit: 'kg',
    prepTime: '2026-10-21T14:30',
    expiryTime: '2026-10-22T02:00',
    storage: 'Insulated hot carriers (>63°C)',
    qualityStatus: 'Passed',
    redistributionStatus: 'Eligible',
    isPublished: false,
    notes: 'Batch prepared for corporate lunch symposium. High grade ingredients.'
  },
  {
    id: 'INV-102',
    orgId: 'PU-01',
    itemName: 'Whole Wheat Sandwich Loaves & Rolls',
    category: 'Bakery',
    producedQty: 180,
    expectedDemand: 130,
    predictedSurplus: 50,
    actualSurplus: 45,
    unit: 'packs',
    prepTime: '2026-10-21T08:00',
    expiryTime: '2026-10-23T18:00',
    storage: 'Ambient dry ventilated shelves',
    qualityStatus: 'Passed',
    redistributionStatus: 'Published',
    isPublished: true,
    notes: 'Sealed packs baked this morning at central commissary.'
  },
  {
    id: 'INV-103',
    orgId: 'PU-01',
    itemName: 'Seasonal Mixed Veg Medley (Cooked)',
    category: 'Cooked Meals',
    producedQty: 220,
    expectedDemand: 170,
    predictedSurplus: 50,
    actualSurplus: 40,
    unit: 'kg',
    prepTime: '2026-10-21T13:00',
    expiryTime: '2026-10-21T23:30',
    storage: 'Steam table warming trays',
    qualityStatus: 'Requires Attention',
    redistributionStatus: 'Ineligible',
    isPublished: false,
    notes: 'Temperature check fell below threshold (58°C); requires re-verification by supervisor.'
  },
  {
    id: 'INV-104',
    orgId: 'PU-01',
    itemName: 'Pasteurised Sweet Lassi Bottles (200ml)',
    category: 'Dairy',
    producedQty: 300,
    expectedDemand: 220,
    predictedSurplus: 80,
    actualSurplus: 75,
    unit: 'bottles',
    prepTime: '2026-10-20T10:00',
    expiryTime: '2026-10-23T12:00',
    storage: 'Chilled cold room (2-4°C)',
    qualityStatus: 'Passed',
    redistributionStatus: 'Published',
    isPublished: true,
    notes: 'Sealed industrial packaging with certified batch barcode labels.'
  }
];

const INITIAL_LISTINGS: Listing[] = [
  {
    id: 'LIST-201',
    inventoryId: 'INV-102',
    orgId: 'PU-01',
    orgName: 'Apex Central Institutional Kitchen',
    itemName: 'Whole Wheat Sandwich Loaves & Rolls',
    category: 'Bakery',
    totalAvailableQty: 45,
    remainingQty: 25,
    unit: 'packs',
    expiryTime: '2026-10-23T18:00',
    storageReq: 'Dry, Ambient',
    qualityCertified: true,
    pickupLocation: 'Gate 3 Loading Dock, Apex Facility, Sector 62 Noida',
    pickupWindow: 'Today between 17:00 and 21:00',
    collectionInstructions: 'Bring clean insulated crates. Present matching authorization code at gate.',
    status: 'Active'
  },
  {
    id: 'LIST-202',
    inventoryId: 'INV-104',
    orgId: 'PU-01',
    orgName: 'Apex Central Institutional Kitchen',
    itemName: 'Pasteurised Sweet Lassi Bottles (200ml)',
    category: 'Dairy',
    totalAvailableQty: 75,
    remainingQty: 75,
    unit: 'bottles',
    expiryTime: '2026-10-23T12:00',
    storageReq: 'Refrigerated Cold Box',
    qualityCertified: true,
    pickupLocation: 'Cold Storage Room B, Apex Facility, Sector 62 Noida',
    pickupWindow: 'Tomorrow morning 08:00 - 11:30',
    collectionInstructions: 'Must transport in portable ice chillers.',
    status: 'Active'
  }
];

const INITIAL_REQUESTS: FoodRequest[] = [
  {
    id: 'REQ-301',
    listingId: 'LIST-201',
    orgId: 'PU-01',
    charityId: 'NGO-01',
    charityName: 'Robin Hood Food Rescue Network',
    itemName: 'Whole Wheat Sandwich Loaves & Rolls',
    quantityRequested: 20,
    unit: 'packs',
    submittedAt: '2026-10-21T15:20',
    requestedPickupTime: '2026-10-21T18:30',
    status: 'Approved',
    pickupCode: 'FW-8924',
    confirmedByUnit: false,
    confirmedByCharity: false
  }
];

const INITIAL_LOGS: ActivityLog[] = [
  { id: 'LOG-01', timestamp: '2026-10-21 14:35', user: 'Chef Rajesh (Apex Kitchen)', action: 'Logged actual surplus of 85 kg Steamed Basmati Rice & Dal' },
  { id: 'LOG-02', timestamp: '2026-10-21 15:00', user: 'Chef Rajesh (Apex Kitchen)', action: 'Published Surplus Listing for 45 packs Wheat Loaves' },
  { id: 'LOG-03', timestamp: '2026-10-21 15:20', user: 'Aarav (Robin Hood Rescue)', action: 'Submitted allocation request for 20 packs Bakery items' },
  { id: 'LOG-04', timestamp: '2026-10-21 15:45', user: 'Chef Rajesh (Apex Kitchen)', action: 'Approved request REQ-301 with pickup security code FW-8924' }
];

/* ==========================================================================
   ROOT COMPONENT & PERSISTED STATE
   ========================================================================== */
function ResourceNotice({ loading, error }: { loading: boolean; error: string | null }) {
  if (loading) return <div className="alert alert-light py-2">Loading organizations, inventory, listings, and requests…</div>;
  if (error) return <div className="alert alert-danger py-2">{error}</div>;
  return null;
}

type DashboardRole = 'UNIT' | 'NGO' | 'ADMIN';
type SessionUser = AuthenticatedUser | CurrentUser;

function dashboardRoleFromBackend(role: string): DashboardRole {
  if (role === 'KITCHEN') return 'UNIT';
  if (role === 'NGO' || role === 'ADMIN') return role;
  throw new Error('Your account has an unsupported role.');
}

function organizationStatusFromBackend(status: string | null): Organization['status'] | null {
  if (status === 'VERIFIED') return 'Verified';
  if (status === 'PENDING') return 'Pending Verification';
  if (status === 'SUSPENDED') return 'Suspended';
  if (status === 'REJECTED') return 'Rejected';
  return null;
}

export default function App() {
  const [currentUserRole, setCurrentUserRole] = useState<DashboardRole | 'LANDING'>('LANDING');
  const [authenticatedUser, setAuthenticatedUser] = useState<SessionUser | null>(null);
  const [isRestoringSession, setIsRestoringSession] = useState(() => Boolean(getAuthToken()));
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [registrationMessage, setRegistrationMessage] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [showCopilot, setShowCopilot] = useState<boolean>(false);
  const [showQrModal, setShowQrModal] = useState<FoodRequest | null>(null);

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [requests, setRequests] = useState<FoodRequest[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    const saved = localStorage.getItem('foodwise_logs');
    return saved ? JSON.parse(saved) : INITIAL_LOGS;
  });

  const [notifications, setNotifications] = useState<AppNotification[]>([
    { id: 1, text: 'Robin Hood Rescue requested 20 packs of Wheat Rolls', time: '10m ago', unread: true },
    { id: 2, text: 'Vegetable Medley temperature check requires supervisor clearance', time: '1h ago', unread: true },
    { id: 3, text: 'Sunrise Hope Foundation registration pending document review', time: '3h ago', unread: false }
  ]);

  // Local-only logs stay on this device. API records and profile data are not cached here.
  useEffect(() => {
    localStorage.setItem('foodwise_logs', JSON.stringify(activityLogs));
  }, [activityLogs]);

  useEffect(() => {
    let cancelled = false;
    if (!getAuthToken()) {
      setIsRestoringSession(false);
      return;
    }

    void getCurrentUser()
      .then(user => {
        const role = dashboardRoleFromBackend(user.role);
        if (!cancelled) {
          setAuthenticatedUser(user);
          setCurrentUserRole(role);
          setActiveTab('dashboard');
        }
      })
      .catch(error => {
        logout();
        if (!cancelled) {
          setAuthenticatedUser(null);
          setCurrentUserRole('LANDING');
          setAuthError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (!cancelled) setIsRestoringSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const loadApiData = useCallback(async (): Promise<boolean> => {
    setDataLoading(true);
    setDataError(null);
    try {
      const [orgs, inventoryItems, listingItems, requestItems] = await Promise.all([
        currentUserRole === 'ADMIN' ? getOrganizations() : Promise.resolve([]),
        getInventory(),
        getListings(),
        getRequests(),
      ]);
      setOrganizations(orgs);
      setInventory(inventoryItems);
      setListings(listingItems);
      setRequests(requestItems);
      return true;
    } catch (error) {
      setDataError(getErrorMessage(error));
      if (currentUserRole !== 'ADMIN' && error instanceof ApiError && error.status === 403) {
        setInventory([]);
        setListings([]);
        setRequests([]);
        try {
          setAuthenticatedUser(await getCurrentUser());
        } catch (sessionError) {
          logout();
          setAuthenticatedUser(null);
          setCurrentUserRole('LANDING');
          setOrganizations([]);
          setShowCopilot(false);
          setAuthError(getErrorMessage(sessionError));
        }
      }
      return false;
    } finally {
      setDataLoading(false);
    }
  }, [currentUserRole]);

  useEffect(() => {
    if (currentUserRole === 'LANDING' || isRestoringSession) return;
    if (currentUserRole !== 'ADMIN' && authenticatedUser?.organization_status !== 'VERIFIED') return;
    void loadApiData();
  }, [authenticatedUser, currentUserRole, isRestoringSession, loadApiData]);

  const showEmpty = !dataLoading && !dataError;

  const handleRefreshData = () => {
    if (window.confirm('Reload organizations, inventory, listings, and requests from the API? Local activity logs stay on this device.')) {
      void loadApiData();
    }
  };

  const addLog = (user: string, action: string) => {
    const now = new Date();
    const timeStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newEntry: ActivityLog = { id: `LOG-${Date.now().toString().slice(-4)}`, timestamp: timeStr, user, action };
    setActivityLogs(prev => [newEntry, ...prev]);
  };

  const addNotification = (text: string) => {
    setNotifications(prev => [{ id: Date.now(), text, time: 'Just now', unread: true }, ...prev]);
  };

  const matchingOrg = useMemo(() => {
    if (!authenticatedUser || authenticatedUser.organization_id === null) return null;
    return organizations.find(org => org.id === String(authenticatedUser.organization_id)) ?? null;
  }, [authenticatedUser, organizations]);

  const currentOrg = useMemo<Organization | null>(() => {
    if (currentUserRole === 'ADMIN') {
      return {
        name: 'FoodWise AI Oversight Authority',
        type: 'Processing Unit',
        id: 'ADMIN-ROOT',
        location: 'National Coordination Grid',
        status: 'Verified',
        contactPerson: '',
        email: '',
        joinedDate: '',
      };
    }
    if (!authenticatedUser || authenticatedUser.organization_id === null) return null;
    if (matchingOrg) return matchingOrg;

    const userName = 'name' in authenticatedUser ? authenticatedUser.name : '';
    const userEmail = 'email' in authenticatedUser ? authenticatedUser.email : '';
    const backendStatus = 'organization_status' in authenticatedUser
      ? authenticatedUser.organization_status
      : null;
    return {
      id: String(authenticatedUser.organization_id),
      name: userName || 'Your organization',
      type: currentUserRole === 'UNIT' ? 'Processing Unit' : 'NGO / Charity',
      location: '',
      status: organizationStatusFromBackend(backendStatus) ?? 'Pending Verification',
      contactPerson: userName,
      email: userEmail,
      joinedDate: '',
    };
  }, [authenticatedUser, currentUserRole, matchingOrg]);

  const organizationStatusKnown = currentUserRole === 'ADMIN'
    || matchingOrg !== null
    || Boolean(authenticatedUser && 'organization_status' in authenticatedUser && authenticatedUser.organization_status);

  const handleLogin = async (email: string, password: string) => {
    setAuthSubmitting(true);
    setAuthError(null);
    setRegistrationMessage(null);
    try {
      const user = await login(email, password);
      const role = dashboardRoleFromBackend(user.role);
      setAuthenticatedUser(user);
      setCurrentUserRole(role);
      setActiveTab('dashboard');
    } catch (error) {
      logout();
      setAuthenticatedUser(null);
      setCurrentUserRole('LANDING');
      setAuthError(getErrorMessage(error));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleRegister = async (payload: RegistrationPayload) => {
    setAuthSubmitting(true);
    setAuthError(null);
    setRegistrationMessage(null);
    try {
      const response = await register(payload);
      const message = response.message.trim();
      setRegistrationMessage(
        message.toLowerCase().includes('pending')
          ? message
          : `${message ? `${message} ` : ''}Organization verification is pending.`
      );
    } catch (error) {
      setAuthError(getErrorMessage(error));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = () => {
    logout();
    setAuthenticatedUser(null);
    setCurrentUserRole('LANDING');
    setActiveTab('dashboard');
    setShowCopilot(false);
    setOrganizations([]);
    setInventory([]);
    setListings([]);
    setRequests([]);
    setDataError(null);
    setAuthError(null);
    setRegistrationMessage(null);
  };

  return (
    <div style={{ backgroundColor: THEME.bg, minHeight: '100vh', color: THEME.textDark }}>
      {isRestoringSession ? (
        <div className="container py-5 text-center text-muted">Restoring your secure session…</div>
      ) : (
        <>
          {currentUserRole !== 'LANDING' && (
            <header className="py-2 px-3 border-bottom d-flex flex-wrap justify-content-between align-items-center shadow-sm" style={{ backgroundColor: '#104A30', color: '#FFFFFF', fontSize: '0.85rem' }}>
              <div className="d-flex align-items-center gap-2">
                <span className="badge bg-warning text-dark fw-bold d-flex align-items-center gap-1">
                  <Sparkles size={12} /> SIH 2026 Prototype
                </span>
                <span className="d-none d-md-inline text-white-50">
                  | {currentUserRole === 'UNIT' ? 'Kitchen Unit' : currentUserRole === 'NGO' ? 'NGO' : 'Platform Admin'}
                </span>
              </div>

              <div className="d-flex align-items-center gap-2 flex-wrap">
                <button onClick={handleRefreshData} title="Refresh data" className="btn btn-sm btn-outline-light">
                  <RefreshCw size={13} className="me-1 inline" /> Refresh Data
                </button>
                <button
                  onClick={() => setShowCopilot(true)}
                  className="btn btn-sm text-white d-inline-flex align-items-center gap-1"
                  style={{ backgroundColor: THEME.secondary }}
                >
                  <Bot size={14} /> AI Copilot
                </button>
                <button onClick={handleLogout} className="btn btn-sm btn-outline-light">
                  <LogOut size={14} className="me-1 inline" /> Log Out
                </button>
              </div>
            </header>
          )}

          {currentUserRole === 'LANDING' ? (
            <PublicLandingPage
              onLogin={handleLogin}
              onRegister={handleRegister}
              onClearFeedback={() => {
                setAuthError(null);
                setRegistrationMessage(null);
              }}
              submitting={authSubmitting}
              error={authError}
              registrationMessage={registrationMessage}
            />
          ) : currentUserRole !== 'ADMIN' && (
            !currentOrg
            || !organizationStatusKnown
            || currentOrg.status !== 'Verified'
          ) ? (
            <UnverifiedScreen
              onLogout={handleLogout}
              org={currentOrg}
              statusKnown={organizationStatusKnown}
            />
          ) : (
            <AppLayout
              role={currentUserRole}
              org={currentOrg}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              notifications={notifications}
              setNotifications={setNotifications}
              onLogout={handleLogout}
              onOpenCopilot={() => setShowCopilot(true)}
            >
              <ResourceNotice loading={dataLoading} error={dataError} />

              {currentUserRole === 'UNIT' && currentOrg && (
                <ProcessingUnitView
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  org={currentOrg}
                  inventory={inventory}
                  setInventory={setInventory}
                  listings={listings}
                  requests={requests}
                  setRequests={setRequests}
                  addLog={addLog}
                  addNotification={addNotification}
                  onShowQr={(req) => setShowQrModal(req)}
                  showEmpty={showEmpty}
                  onReload={loadApiData}
                />
              )}

              {currentUserRole === 'NGO' && currentOrg && (
                <CharityView
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  org={currentOrg}
                  listings={listings}
                  requests={requests}
                  setRequests={setRequests}
                  addLog={addLog}
                  addNotification={addNotification}
                  onShowQr={(req) => setShowQrModal(req)}
                  showEmpty={showEmpty}
                  onReload={loadApiData}
                />
              )}

              {currentUserRole === 'ADMIN' && (
                <AdminView
                  activeTab={activeTab}
                  organizations={organizations}
                  listings={listings}
                  requests={requests}
                  activityLogs={activityLogs}
                  addLog={addLog}
                  showEmpty={showEmpty}
                  onReload={loadApiData}
                />
              )}
            </AppLayout>
          )}
        </>
      )}

      {/* QR / AUTHORIZATION PASS MODAL */}
      {showQrModal && (
        <QrPassModal request={showQrModal} onClose={() => setShowQrModal(null)} />
      )}

      {/* AI COPILOT CHAT MODAL */}
      {showCopilot && (
        <FoodWiseCopilotModal onClose={() => setShowCopilot(false)} role={currentUserRole} />
      )}
    </div>
  );
}

/* ==========================================================================
   APP LAYOUT & AUTHENTICATED SHELL
   ========================================================================== */
function AppLayout({
  role,
  org,
  activeTab,
  setActiveTab,
  notifications,
  setNotifications,
  onLogout,
  onOpenCopilot,
  children
}: {
  role: string;
  org: any;
  activeTab: string;
  setActiveTab: (t: string) => void;
  notifications: AppNotification[];
  setNotifications: React.Dispatch<React.SetStateAction<AppNotification[]>>;
  onLogout: () => void;
  onOpenCopilot: () => void;
  children: React.ReactNode;
}) {
  const [showNotifModal, setShowNotifModal] = useState(false);
  const unreadCount = notifications.filter(n => n.unread).length;

  const markAllRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, unread: false })));
  };

  return (
    <div className="d-flex" style={{ minHeight: 'calc(100vh - 44px)' }}>
      {/* PERSISTENT SIDEBAR */}
      <aside
        className="d-none d-lg-flex flex-column border-end p-3"
        style={{
          width: '260px',
          backgroundColor: THEME.surface,
          borderColor: THEME.border
        }}
      >
        <div className="d-flex align-items-center gap-2 mb-4 px-2">
          <div className="p-2 rounded-3 text-white shadow-sm" style={{ backgroundColor: THEME.primary }}>
            <Leaf size={22} />
          </div>
          <div>
            <h6 className="mb-0 fw-bold" style={{ color: THEME.primary, letterSpacing: '-0.3px' }}>FoodWise AI</h6>
            <small className="text-muted d-block" style={{ fontSize: '0.75rem' }}>Waste Redistribution</small>
          </div>
        </div>

        <nav className="nav flex-column gap-1 flex-grow-1">
          <NavButton
            active={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
            icon={<LayoutDashboard size={18} />}
            label="Command Dashboard"
          />

          {role === 'UNIT' && (
            <>
              <NavButton
                active={activeTab === 'inventory'}
                onClick={() => setActiveTab('inventory')}
                icon={<Boxes size={18} />}
                label="Kitchen Inventory"
              />
              <NavButton
                active={activeTab === 'intelligence'}
                onClick={() => setActiveTab('intelligence')}
                icon={<Sparkles size={18} />}
                label="AI Demand & Surplus"
              />
              <NavButton
                active={activeTab === 'requests'}
                onClick={() => setActiveTab('requests')}
                icon={<HeartHandshake size={18} />}
                label="Charity Allocations"
              />
            </>
          )}

          {role === 'NGO' && (
            <>
              <NavButton
                active={activeTab === 'browse'}
                onClick={() => setActiveTab('browse')}
                icon={<Search size={18} />}
                label="Available Surplus Food"
              />
              <NavButton
                active={activeTab === 'my_requests'}
                onClick={() => setActiveTab('my_requests')}
                icon={<History size={18} />}
                label="Pickup Commitments"
              />
            </>
          )}

          {role === 'ADMIN' && (
            <>
              <NavButton
                active={activeTab === 'orgs'}
                onClick={() => setActiveTab('orgs')}
                icon={<Building2 size={18} />}
                label="Registered Entities"
              />
              <NavButton
                active={activeTab === 'audit'}
                onClick={() => setActiveTab('audit')}
                icon={<History size={18} />}
                label="System Audit Logs"
              />
            </>
          )}

          <NavButton
            active={activeTab === 'impact'}
            onClick={() => setActiveTab('impact')}
            icon={<TrendingUp size={18} />}
            label="Sustainability Impact"
          />
        </nav>

        {/* AI Copilot shortcut card in sidebar */}
        <div className="p-3 rounded-3 mb-3 border text-start" style={{ backgroundColor: THEME.lightGreen, borderColor: '#CFE6D6' }}>
          <div className="d-flex align-items-center gap-2 mb-1">
            <Bot size={16} color={THEME.primary} />
            <span className="fw-bold" style={{ fontSize: '0.8rem', color: THEME.primary }}>FoodWise Copilot</span>
          </div>
          <small className="text-muted d-block mb-2" style={{ fontSize: '0.73rem' }}>
            Ask food safety, portioning & logistic questions.
          </small>
          <button onClick={onOpenCopilot} className="btn btn-sm btn-outline-success w-100 py-1" style={{ fontSize: '0.75rem', borderColor: THEME.primary, color: THEME.primary }}>
            Launch Assistant
          </button>
        </div>

        {/* User Card at Bottom of Sidebar */}
        <div className="pt-3 border-top" style={{ borderColor: THEME.border }}>
          <div className="p-2 rounded-3 bg-light mb-2">
            <div className="d-flex align-items-center gap-2">
              <div className="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold shadow-sm" style={{ width: '34px', height: '34px', backgroundColor: THEME.secondary, flexShrink: 0 }}>
                {org?.name ? org.name.charAt(0) : 'U'}
              </div>
              <div className="overflow-hidden">
                <p className="mb-0 fw-semibold text-truncate" style={{ fontSize: '0.82rem' }}>{org?.name || 'Administrator'}</p>
                <small className="badge bg-success-subtle text-success py-0" style={{ fontSize: '0.68rem' }}>{org?.type || 'Admin'}</small>
              </div>
            </div>
          </div>
          <button onClick={onLogout} className="btn btn-sm btn-outline-danger w-100 d-flex align-items-center justify-content-center gap-2">
            <LogOut size={14} /> Exit to Public Site
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="d-flex flex-column flex-grow-1 overflow-hidden">
        {/* TOP NAVBAR */}
        <header
          className="navbar navbar-expand px-4 py-2 border-bottom bg-white sticky-top"
          style={{ borderColor: THEME.border, zIndex: 100 }}
        >
          <div className="d-flex align-items-center gap-2">
            <span className="live-pulse me-1"></span>
            <h5 className="mb-0 fw-bold text-capitalize" style={{ color: THEME.primary }}>
              {activeTab.replace('_', ' ')}
            </h5>
            <span className="badge bg-light text-muted border d-none d-sm-inline-block">
              {org?.location || 'National Network'}
            </span>
          </div>

          <div className="ms-auto d-flex align-items-center gap-3">
            {/* Notification Trigger */}
            <div className="position-relative">
              <button
                className="btn btn-light rounded-circle p-2 border"
                onClick={() => setShowNotifModal(!showNotifModal)}
                title="System Notifications"
              >
                <Bell size={18} color={THEME.primary} />
                {unreadCount > 0 && (
                  <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.65rem' }}>
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* Notification Popover */}
              {showNotifModal && (
                <div
                  className="card position-absolute shadow-lg border"
                  style={{ width: '320px', right: 0, top: '45px', zIndex: 1050, borderColor: THEME.border }}
                >
                  <div className="card-header bg-white d-flex justify-content-between align-items-center py-2">
                    <span className="fw-bold" style={{ fontSize: '0.85rem' }}>Activity Alerts</span>
                    <button className="btn btn-link btn-sm p-0 text-decoration-none" style={{ fontSize: '0.75rem', color: THEME.primary }} onClick={markAllRead}>
                      Mark read
                    </button>
                  </div>
                  <div className="card-body p-0 custom-scrollbar" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                    {notifications.map(n => (
                      <div key={n.id} className={`p-2 border-bottom ${n.unread ? 'bg-light' : ''}`} style={{ fontSize: '0.8rem' }}>
                        <p className="mb-1">{n.text}</p>
                        <small className="text-muted">{n.time}</small>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile Tab Select */}
            <div className="d-lg-none">
              <select
                className="form-select form-select-sm"
                value={activeTab}
                onChange={(e) => setActiveTab(e.target.value)}
              >
                <option value="dashboard">Dashboard</option>
                {role === 'UNIT' && (
                  <>
                    <option value="inventory">Inventory</option>
                    <option value="intelligence">Demand AI</option>
                    <option value="requests">Allocations</option>
                  </>
                )}
                {role === 'NGO' && (
                  <>
                    <option value="browse">Surplus Food</option>
                    <option value="my_requests">Pickups</option>
                  </>
                )}
                {role === 'ADMIN' && (
                  <>
                    <option value="orgs">Organizations</option>
                    <option value="audit">Logs</option>
                  </>
                )}
                <option value="impact">Impact</option>
              </select>
            </div>

            <div className="vr d-none d-sm-block"></div>

            <div className="d-flex align-items-center gap-2">
              <span className="badge px-3 py-2 text-white shadow-sm" style={{ backgroundColor: THEME.primary, fontSize: '0.8rem' }}>
                {role === 'UNIT' ? 'Kitchen Staff' : role === 'NGO' ? 'Verified NGO Agent' : 'Platform Oversight'}
              </span>
            </div>
          </div>
        </header>

        {/* INNER SCROLLABLE CANVAS */}
        <main className="p-3 p-md-4 overflow-auto flex-grow-1 custom-scrollbar">
          {children}
        </main>
      </div>
    </div>
  );
}

function NavButton({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      onClick={onClick}
      className="btn text-start d-flex align-items-center gap-2 py-2 px-3 rounded-3 w-100"
      style={{
        backgroundColor: active ? THEME.lightGreen : 'transparent',
        color: active ? THEME.primary : THEME.textDark,
        fontWeight: active ? '600' : '400',
        border: 'none',
        transition: 'all 0.15s ease-in-out'
      }}
    >
      <span style={{ color: active ? THEME.primary : THEME.textMuted }}>{icon}</span>
      <span style={{ fontSize: '0.88rem' }}>{label}</span>
      {active && <ChevronRight size={14} className="ms-auto" color={THEME.primary} />}
    </button>
  );
}

/* ==========================================================================
   ROLE A: FOOD PROCESSING UNIT / KITCHEN COMPONENT
   ========================================================================== */
function ProcessingUnitView({
  activeTab,
  setActiveTab,
  org,
  inventory,
  setInventory,
  listings,
  requests,
  setRequests,
  addLog,
  addNotification,
  onShowQr,
  showEmpty,
  onReload
}: {
  activeTab: string;
  setActiveTab: (t: string) => void;
  org: Organization;
  inventory: InventoryItem[];
  setInventory: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  listings: Listing[];
  requests: FoodRequest[];
  setRequests: React.Dispatch<React.SetStateAction<FoodRequest[]>>;
  addLog: (user: string, action: string) => void;
  addNotification: (text: string) => void;
  onShowQr: (req: FoodRequest) => void;
  showEmpty: boolean;
  onReload: () => Promise<boolean>;
}) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [savingInventory, setSavingInventory] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [requestActionId, setRequestActionId] = useState<string | null>(null);

  // Form state
  const [newItem, setNewItem] = useState<{
    itemName: string;
    category: 'Cooked Meals' | 'Bakery' | 'Dairy' | 'Raw Produce';
    producedQty: string;
    expectedDemand: string;
    actualSurplus: string;
    unit: string;
    prepTime: string;
    expiryTime: string;
    storage: string;
    qualityStatus: 'Passed' | 'Requires Attention' | 'Pending inspection';
    notes: string;
  }>({
    itemName: '',
    category: 'Cooked Meals',
    producedQty: '',
    expectedDemand: '',
    actualSurplus: '',
    unit: 'kg',
    prepTime: '',
    expiryTime: '',
    storage: 'Insulated hot carriers (>63°C)',
    qualityStatus: 'Passed',
    notes: ''
  });

  // Calculate Unit Dashboard Stats
  const unitStats = useMemo(() => {
    const todayProduced = inventory.reduce((acc, curr) => acc + Number(curr.producedQty || 0), 0);
    const totalActualSurplus = inventory.reduce((acc, curr) => acc + Number(curr.actualSurplus || 0), 0);
    const publishedSurplus = listings.reduce((acc, curr) => acc + Number(curr.remainingQty || 0), 0);
    const pendingCharityReqs = requests.filter(r => r.orgId === org.id && r.status === 'Pending').length;
    const completedHandovers = requests.filter(r => r.orgId === org.id && (r.status === 'Handed Over' || r.status === 'Collected')).length;
    const itemsNeedAttention = inventory.filter(i => i.qualityStatus === 'Requires Attention').length;

    return { todayProduced, totalActualSurplus, publishedSurplus, pendingCharityReqs, completedHandovers, itemsNeedAttention };
  }, [inventory, listings, requests, org.id]);

  const emptyInventoryForm = {
    itemName: '',
    category: 'Cooked Meals' as const,
    producedQty: '',
    expectedDemand: '',
    actualSurplus: '',
    unit: 'kg',
    prepTime: '',
    expiryTime: '',
    storage: 'Insulated hot carriers (>63°C)',
    qualityStatus: 'Passed' as const,
    notes: ''
  };

  // Handle inventory addition
  const handleCreateInventory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.itemName || !newItem.producedQty || !newItem.actualSurplus) {
      alert('Please fill all required quantities and naming fields.');
      return;
    }
    const produced = Number(newItem.producedQty);
    const actual = Number(newItem.actualSurplus);
    if (actual > produced) {
      alert('Actual surplus cannot exceed total quantity produced.');
      return;
    }

    const expectedDemand = Number(newItem.expectedDemand || 0);
    setSavingInventory(true);
    try {
      await createInventory({
        orgId: org.id,
        itemName: newItem.itemName,
        category: newItem.category,
        producedQty: produced,
        expectedDemand,
        predictedSurplus: Math.max(0, produced - expectedDemand),
        actualSurplus: actual,
        unit: newItem.unit,
        prepTime: newItem.prepTime,
        expiryTime: newItem.expiryTime,
        storage: newItem.storage,
        qualityStatus: newItem.qualityStatus,
        notes: newItem.notes
      });
      setShowAddModal(false);
      setNewItem(emptyInventoryForm);
      const refreshed = await onReload();
      if (!refreshed) return;
      addLog(org.name, `Recorded production batch: ${newItem.itemName} (${actual} ${newItem.unit})`);
      addNotification(`Logged batch: ${newItem.itemName}`);
      alert(`Recorded production batch: ${newItem.itemName}`);
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setSavingInventory(false);
    }
  };

  // Publish eligible item into active listings
  const handlePublishListing = async (item: InventoryItem) => {
    if (item.qualityStatus !== 'Passed') {
      alert('Food Safety Gate: Only food items with verified "Passed" inspection can be published for charitable pickup.');
      return;
    }
    if (item.actualSurplus <= 0) {
      alert('Surplus quantity must be greater than zero.');
      return;
    }

    setPublishingId(item.id);
    try {
      await createListing({
        inventoryId: item.id,
        orgId: org.id,
        orgName: org.name,
        itemName: item.itemName,
        category: item.category,
        totalAvailableQty: item.actualSurplus,
        remainingQty: item.actualSurplus,
        unit: item.unit,
        expiryTime: item.expiryTime || 'Within 6 hours',
        storageReq: item.storage,
        qualityCertified: true,
        pickupLocation: 'Main Logistics Dispatch Gate, ' + org.name,
        pickupWindow: 'Today 18:00 - 21:30',
        collectionInstructions: 'Present NGO verification credentials and thermal containers upon arrival.',
        status: 'Active'
      });
      const refreshed = await onReload();
      if (!refreshed) return;
      addLog(org.name, `Published surplus batch to network: ${item.itemName} (${item.actualSurplus} ${item.unit})`);
      addNotification(`New surplus published: ${item.itemName}`);
      alert(`Success! "${item.itemName}" is now visible to all verified charities on the network.`);
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setPublishingId(null);
    }
  };

  // Request approval logic. Pickup codes come back from the API on reload.
  const handleApproveRequest = async (req: FoodRequest) => {
    setRequestActionId(req.id);
    try {
      await updateRequestStatus(req.id, 'Approved');
      const refreshed = await onReload();
      if (!refreshed) return;
      addLog(org.name, `Approved charity request ${req.id} for ${req.quantityRequested} ${req.unit}`);
      addNotification(`Charity request for ${req.itemName} was approved`);
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setRequestActionId(null);
    }
  };

  const handleRejectRequest = async (reqId: string) => {
    setRequestActionId(reqId);
    try {
      await updateRequestStatus(reqId, 'Rejected');
      const refreshed = await onReload();
      if (!refreshed) return;
      addLog(org.name, `Rejected charity request ${reqId}`);
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setRequestActionId(null);
    }
  };

  // Handover confirmation from kitchen side
  const handleConfirmHandover = async (req: FoodRequest) => {
    if (!req.pickupCode) {
      alert('The pickup code is unavailable. Refresh requests and try again.');
      return;
    }

    setRequestActionId(req.id);
    try {
      await confirmCollection(req.id, req.pickupCode);
      const refreshed = await onReload();
      if (!refreshed) return;
      addLog(org.name, `Confirmed physical food handover for allocation ${req.id}`);
      alert('Kitchen dispatch recorded. The NGO can now confirm receipt.');
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setRequestActionId(null);
    }
  };

  const filteredInventory = inventory.filter(item => {
    const matchesSearch = item.itemName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = filterCategory === 'ALL' || item.category === filterCategory;
    return matchesSearch && matchesCat;
  });

  return (
    <div>
      {/* SECTION TABS FOR PROCESSING UNIT */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          {/* TOP METRIC CARDS */}
          <div className="row g-3 mb-4">
            <MetricCard title="Total Food Prepared" value={`${unitStats.todayProduced} kg`} subtitle="Recorded operational volume" icon={<Boxes color={THEME.primary} />} />
            <MetricCard title="Actual Surplus Identified" value={`${unitStats.totalActualSurplus} kg`} subtitle="Staff verified edible surplus" icon={<Sparkles color={THEME.secondary} />} />
            <MetricCard title="Awaiting Charity Pickup" value={`${unitStats.publishedSurplus} units`} subtitle="Active in redistribution grid" icon={<Clock color={THEME.warning} />} />
            <MetricCard title="Pending Charity Requests" value={unitStats.pendingCharityReqs} subtitle="Awaiting kitchen decision" icon={<AlertTriangle color={THEME.danger} />} isUrgent={unitStats.pendingCharityReqs > 0} />
          </div>

          {/* TWO COLUMN SUMMARY */}
          <div className="row g-4">
            {/* Visualisations: Production vs Expected Demand */}
            <div className="col-12 col-xl-8">
              <div className="card border-0 shadow-sm rounded-3 p-3 bg-white h-100" style={{ border: `1px solid ${THEME.border}` }}>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <div>
                    <h6 className="fw-bold mb-0" style={{ color: THEME.primary }}>Shift Production vs Demand Analysis</h6>
                    <small className="text-muted">Comparing planned demand targets against actual food prepared (kg)</small>
                  </div>
                  <span className="badge bg-light text-muted border">Simulation Engine</span>
                </div>

                <div className="p-3 bg-light rounded-3 mb-3">
                  <SimulatedBarChart data={[
                    { label: 'Cooked Rice', prepared: 250, demand: 200, surplus: 50 },
                    { label: 'Dal Makhani', prepared: 150, demand: 110, surplus: 40 },
                    { label: 'Mix Veg', prepared: 220, demand: 170, surplus: 50 },
                    { label: 'Sandwiches', prepared: 180, demand: 130, surplus: 50 },
                    { label: 'Dairy / Lassi', prepared: 300, demand: 220, surplus: 80 }
                  ]} />
                </div>

                <div className="d-flex align-items-center justify-content-between border-top pt-2">
                  <div className="d-flex gap-3 flex-wrap" style={{ fontSize: '0.8rem' }}>
                    <span><span className="d-inline-block rounded-circle me-1" style={{ width: 10, height: 10, backgroundColor: THEME.primary }}></span> Prepared</span>
                    <span><span className="d-inline-block rounded-circle me-1" style={{ width: 10, height: 10, backgroundColor: '#89B8A0' }}></span> Target Demand</span>
                    <span><span className="d-inline-block rounded-circle me-1" style={{ width: 10, height: 10, backgroundColor: THEME.warning }}></span> Avoidable Surplus</span>
                  </div>
                  <button className="btn btn-sm btn-outline-success" onClick={() => setActiveTab('intelligence')}>
                    Predictive Analytics <ArrowRight size={13} className="inline ms-1" />
                  </button>
                </div>
              </div>
            </div>

            {/* Actionable Alerts Panel */}
            <div className="col-12 col-xl-4">
              <div className="card border-0 shadow-sm rounded-3 p-3 bg-white h-100" style={{ border: `1px solid ${THEME.border}` }}>
                <h6 className="fw-bold mb-3" style={{ color: THEME.primary }}>Operational Food Alerts</h6>
                <div className="d-flex flex-column gap-2">
                  {inventory.filter(i => i.qualityStatus === 'Requires Attention').map(item => (
                    <div key={item.id} className="p-2 border rounded-3 bg-danger-subtle border-danger-subtle">
                      <div className="d-flex align-items-center gap-2 text-danger fw-semibold" style={{ fontSize: '0.85rem' }}>
                        <AlertTriangle size={15} /> Quality Gate Triggered
                      </div>
                      <p className="mb-1 text-dark" style={{ fontSize: '0.8rem' }}>{item.itemName} temperature check fell below threshold. Must be re-tested.</p>
                      <button className="btn btn-sm btn-light border py-0 text-danger" style={{ fontSize: '0.75rem' }} onClick={() => setActiveTab('inventory')}>Inspect Item</button>
                    </div>
                  ))}

                  {requests.filter(r => r.status === 'Pending').map(req => (
                    <div key={req.id} className="p-2 border rounded-3 bg-warning-subtle border-warning-subtle">
                      <div className="d-flex align-items-center gap-2 text-dark fw-semibold" style={{ fontSize: '0.85rem' }}>
                        <Clock size={15} color={THEME.warning} /> Incoming Charity Request
                      </div>
                      <p className="mb-1" style={{ fontSize: '0.8rem' }}>{req.charityName} requested {req.quantityRequested} {req.unit} of {req.itemName}.</p>
                      <button className="btn btn-sm btn-dark py-0" style={{ fontSize: '0.75rem' }} onClick={() => setActiveTab('requests')}>Review Request</button>
                    </div>
                  ))}

                  <div className="p-2 border rounded-3 bg-light">
                    <div className="d-flex align-items-center gap-2 fw-semibold text-success" style={{ fontSize: '0.85rem' }}>
                      <CheckCircle2 size={15} /> Active Redistribution Protocol
                    </div>
                    <small className="text-muted d-block mt-1">2 verified NGOs are in scheduled transit for evening collections.</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INVENTORY MANAGEMENT TAB */}
      {activeTab === 'inventory' && (
        <div className="card border-0 shadow-sm rounded-3 p-4 bg-white" style={{ border: `1px solid ${THEME.border}` }}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div>
              <h5 className="fw-bold mb-0" style={{ color: THEME.primary }}>Kitchen Production & Surplus Inventory</h5>
              <p className="text-muted mb-0" style={{ fontSize: '0.85rem' }}>
                Record daily batch outputs, verify temperature & safety protocols, and publish surplus batches to vetted NGOs.
              </p>
            </div>
            <button className="btn text-white d-flex align-items-center gap-2 shadow-sm" style={{ backgroundColor: THEME.primary }} onClick={() => setShowAddModal(true)}>
              <PlusCircle size={16} /> Record Production Batch
            </button>
          </div>

          {/* Filters Bar */}
          <div className="row g-2 mb-3">
            <div className="col-12 col-md-6 col-lg-4">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-white"><Search size={14} /></span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Filter by food item name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="col-6 col-md-3">
              <select className="form-select form-select-sm" value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                <option value="ALL">All Categories</option>
                <option value="Cooked Meals">Cooked Meals</option>
                <option value="Bakery">Bakery</option>
                <option value="Dairy">Dairy</option>
                <option value="Raw Produce">Raw Produce</option>
              </select>
            </div>
          </div>

          {/* Inventory Table */}
          <div className="table-responsive">
            <table className="table table-hover align-middle" style={{ fontSize: '0.85rem' }}>
              <thead className="table-light">
                <tr>
                  <th>Food Item & Batch</th>
                  <th>Category</th>
                  <th>Produced</th>
                  <th>Actual Surplus</th>
                  <th>Expiry / Use-By</th>
                  <th>Quality Status</th>
                  <th>Safety Decision</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {showEmpty && filteredInventory.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center text-muted py-4">No production batches recorded yet.</td>
                  </tr>
                )}
                {filteredInventory.map(item => (
                  <tr key={item.id}>
                    <td>
                      <span className="fw-bold d-block text-dark">{item.itemName}</span>
                      <small className="text-muted">Storage: {item.storage}</small>
                    </td>
                    <td><span className="badge bg-light text-dark border">{item.category}</span></td>
                    <td>{item.producedQty} {item.unit}</td>
                    <td>
                      <span className="fw-bold" style={{ color: THEME.primary }}>{item.actualSurplus} {item.unit}</span>
                      <div className="text-muted" style={{ fontSize: '0.7rem' }}>Pred: {item.predictedSurplus} {item.unit}</div>
                    </td>
                    <td>
                      <small>{item.expiryTime ? item.expiryTime.replace('T', ' ') : 'Within shift'}</small>
                    </td>
                    <td>
                      <span className={`badge ${
                        item.qualityStatus === 'Passed' ? 'bg-success' :
                        item.qualityStatus === 'Requires Attention' ? 'bg-danger' : 'bg-warning text-dark'
                      }`}>
                        {item.qualityStatus}
                      </span>
                    </td>
                    <td>
                      {item.isPublished ? (
                        <span className="badge bg-info-subtle text-info border border-info">Published to Charities</span>
                      ) : item.qualityStatus === 'Passed' ? (
                        <span className="badge bg-success-subtle text-success">Eligible for Redistribution</span>
                      ) : (
                        <span className="badge bg-secondary-subtle text-secondary">Ineligible (Safety Gate)</span>
                      )}
                    </td>
                    <td className="text-end">
                      {!item.isPublished && item.qualityStatus === 'Passed' && (
                        <button
                          onClick={() => handlePublishListing(item)}
                          disabled={publishingId === item.id}
                          className="btn btn-sm btn-outline-success fw-semibold shadow-sm"
                        >
                          {publishingId === item.id ? 'Publishing…' : 'Publish to NGOs'}
                        </button>
                      )}
                      {item.isPublished && (
                        <button className="btn btn-sm btn-light border text-muted" disabled>
                          <Check size={13} className="me-1 inline" /> Available
                        </button>
                      )}
                      {item.qualityStatus !== 'Passed' && (
                        <button
                          onClick={() => {
                            const updated = inventory.map(i => i.id === item.id ? { ...i, qualityStatus: 'Passed' as const, redistributionStatus: 'Eligible' as const } : i);
                            setInventory(updated);
                            addLog(org.name, `Supervisor manually cleared quality verification for ${item.itemName}`);
                          }}
                          className="btn btn-sm btn-outline-warning"
                          title="Verify and pass quality check manually"
                        >
                          Pass Quality Check
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AI ASSISTED DEMAND & SURPLUS INTELLIGENCE TAB */}
      {activeTab === 'intelligence' && (
        <DemandIntelligenceSection org={org} />
      )}

      {/* CHARITY REQUEST ALLOCATIONS TAB */}
      {activeTab === 'requests' && (
        <div className="card border-0 shadow-sm rounded-3 p-4 bg-white" style={{ border: `1px solid ${THEME.border}` }}>
          <h5 className="fw-bold mb-1" style={{ color: THEME.primary }}>Recipient Charity Food Requests</h5>
          <p className="text-muted mb-4" style={{ fontSize: '0.85rem' }}>
            Review incoming requests from verified food banks, generate gate authentication codes, and confirm physical handover at the loading bay.
          </p>

          <div className="table-responsive">
            <table className="table table-hover align-middle" style={{ fontSize: '0.85rem' }}>
              <thead className="table-light">
                <tr>
                  <th>Request ID</th>
                  <th>Recipient Organisation</th>
                  <th>Requested Food</th>
                  <th>Quantity</th>
                  <th>Pickup Slot</th>
                  <th>Status</th>
                  <th className="text-end">Decision / Handover</th>
                </tr>
              </thead>
              <tbody>
                {showEmpty && requests.filter(r => r.orgId === org.id).length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-muted py-4">No charity requests yet.</td>
                  </tr>
                )}
                {requests.filter(r => r.orgId === org.id).map(req => (
                  <tr key={req.id}>
                    <td className="fw-semibold">{req.id}</td>
                    <td>
                      <span className="fw-bold text-dark d-block">{req.charityName}</span>
                      <small className="text-muted">Auth Code: {req.pickupCode || 'Issued after approval'}</small>
                    </td>
                    <td>{req.itemName}</td>
                    <td><span className="badge bg-light text-dark border">{req.quantityRequested} {req.unit}</span></td>
                    <td>{req.requestedPickupTime ? req.requestedPickupTime.replace('T', ' ') : 'Within slot'}</td>
                    <td>
                      <span className={`badge ${
                        req.status === 'Approved' ? 'bg-primary' :
                        req.status === 'Handed Over' ? 'bg-warning text-dark' :
                        req.status === 'Collected' ? 'bg-success' :
                        req.status === 'Pending' ? 'bg-secondary' : 'bg-danger'
                      }`}>
                        {req.status}
                      </span>
                    </td>
                    <td className="text-end">
                      {req.status === 'Pending' && (
                        <div className="d-flex justify-content-end gap-1">
                          <button onClick={() => handleApproveRequest(req)} disabled={requestActionId === req.id} className="btn btn-sm btn-success">
                            <Check size={13} className="me-1 inline" /> Approve
                          </button>
                          <button onClick={() => handleRejectRequest(req.id)} disabled={requestActionId === req.id} className="btn btn-sm btn-outline-danger">
                            <X size={13} />
                          </button>
                        </div>
                      )}

                      {req.status === 'Approved' && (
                        <div className="d-flex justify-content-end gap-2">
                          <button
                            onClick={() => onShowQr(req)}
                            className="btn btn-sm btn-outline-secondary"
                            title="View Gate Verification Pass"
                          >
                            <QrCode size={13} className="me-1 inline" /> Gate Pass
                          </button>
                          <button
                            onClick={() => handleConfirmHandover(req)}
                            disabled={requestActionId === req.id}
                            className="btn btn-sm text-white"
                            style={{ backgroundColor: THEME.secondary }}
                          >
                            {requestActionId === req.id ? 'Confirming...' : 'Confirm Handover'}
                          </button>
                        </div>
                      )}

                      {req.status === 'Handed Over' && (
                        <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                          <Clock size={13} className="me-1 inline" /> Awaiting NGO Receipt
                        </span>
                      )}

                      {req.status === 'Collected' && (
                        <span className="text-success fw-semibold" style={{ fontSize: '0.8rem' }}>
                          <CheckCircle2 size={13} className="me-1 inline" /> Transfer Completed
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUSTAINABILITY TAB REDIRECT */}
      {activeTab === 'impact' && <SustainabilityReport requests={requests} />}

      {/* MODAL: ADD PRODUCTION INVENTORY */}
      {showAddModal && (
        <div className="modal show d-block fade-in-backdrop" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header" style={{ backgroundColor: THEME.lightGreen }}>
                <h6 className="modal-title fw-bold" style={{ color: THEME.primary }}>Record Kitchen Production & Surplus Batch</h6>
                <button type="button" className="btn-close" onClick={() => setShowAddModal(false)}></button>
              </div>
              <form onSubmit={handleCreateInventory}>
                <div className="modal-body p-4" style={{ fontSize: '0.85rem' }}>
                  <div className="row g-3">
                    <div className="col-12 col-md-8">
                      <label className="form-label fw-semibold">Food Item Name *</label>
                      <input
                        type="text"
                        required
                        className="form-control"
                        placeholder="e.g., Vegetable Pulao & Raita"
                        value={newItem.itemName}
                        onChange={(e) => setNewItem({ ...newItem, itemName: e.target.value })}
                      />
                    </div>
                    <div className="col-12 col-md-4">
                      <label className="form-label fw-semibold">Category</label>
                      <select
                        className="form-select"
                        value={newItem.category}
                        onChange={(e) => setNewItem({ ...newItem, category: e.target.value as any })}
                      >
                        <option value="Cooked Meals">Cooked Meals</option>
                        <option value="Bakery">Bakery</option>
                        <option value="Dairy">Dairy</option>
                        <option value="Raw Produce">Raw Produce</option>
                      </select>
                    </div>

                    <div className="col-4">
                      <label className="form-label fw-semibold">Total Prepared *</label>
                      <input
                        type="number"
                        min="1"
                        required
                        className="form-control"
                        value={newItem.producedQty}
                        onChange={(e) => setNewItem({ ...newItem, producedQty: e.target.value })}
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label fw-semibold">Target Demand</label>
                      <input
                        type="number"
                        min="0"
                        className="form-control"
                        value={newItem.expectedDemand}
                        onChange={(e) => setNewItem({ ...newItem, expectedDemand: e.target.value })}
                      />
                    </div>
                    <div className="col-4">
                      <label className="form-label fw-semibold">Actual Surplus Available *</label>
                      <input
                        type="number"
                        min="1"
                        required
                        className="form-control"
                        value={newItem.actualSurplus}
                        onChange={(e) => setNewItem({ ...newItem, actualSurplus: e.target.value })}
                      />
                    </div>

                    <div className="col-6">
                      <label className="form-label fw-semibold">Storage Condition</label>
                      <input
                        type="text"
                        className="form-control"
                        value={newItem.storage}
                        onChange={(e) => setNewItem({ ...newItem, storage: e.target.value })}
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold">Quality Inspection Status</label>
                      <select
                        className="form-select"
                        value={newItem.qualityStatus}
                        onChange={(e) => setNewItem({ ...newItem, qualityStatus: e.target.value as any })}
                      >
                        <option value="Passed">Passed (Meets Safety Specs)</option>
                        <option value="Pending inspection">Pending Inspection</option>
                        <option value="Requires Attention">Requires Attention (Flagged)</option>
                      </select>
                    </div>

                    <div className="col-12">
                      <label className="form-label fw-semibold">Batch Log Notes</label>
                      <textarea
                        className="form-control"
                        rows={2}
                        placeholder="Add preparation time, allergen notes, handling precautions..."
                        value={newItem.notes}
                        onChange={(e) => setNewItem({ ...newItem, notes: e.target.value })}
                      ></textarea>
                    </div>
                  </div>
                </div>
                <div className="modal-footer bg-light">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAddModal(false)}>Cancel</button>
                  <button type="submit" disabled={savingInventory} className="btn btn-success btn-sm text-white" style={{ backgroundColor: THEME.primary }}>
                    {savingInventory ? 'Saving…' : 'Commit Record to Inventory'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   AI DEMAND INTELLIGENCE INTERACTIVE COMPONENT
   ========================================================================== */
function DemandIntelligenceSection({ org }: { org: any }) {
  const [expectedDiners, setExpectedDiners] = useState<number>(450);
  const [dayOfWeek, setDayOfWeek] = useState<string>('Friday');
  const [weatherCondition, setWeatherCondition] = useState<string>('Rainy / Cool');
  const [mealType, setMealType] = useState<string>('Lunch');

  // Simulated AI model computation
  const forecast = useMemo(() => {
    let factor = 1.0;
    if (dayOfWeek === 'Friday') factor *= 0.82; // 18% reduction
    if (dayOfWeek === 'Monday') factor *= 0.95;
    if (weatherCondition === 'Rainy / Cool') factor *= 0.88; // lower attendance
    if (mealType === 'Dinner') factor *= 0.75;

    const recommendedPortions = Math.round(expectedDiners * factor);
    const standardPrep = expectedDiners;
    const projectedSurplusPrevented = standardPrep - recommendedPortions;
    const co2Saved = (projectedSurplusPrevented * 0.45 * 2.5).toFixed(1);

    return { recommendedPortions, projectedSurplusPrevented, co2Saved, confidence: '94%' };
  }, [expectedDiners, dayOfWeek, weatherCondition, mealType]);

  return (
    <div className="space-y-4">
      <div className="card border-0 shadow-sm rounded-3 p-4 bg-white mb-4" style={{ border: `1px solid ${THEME.border}` }}>
        <div className="d-flex align-items-center gap-2 mb-2">
          <Sparkles size={22} color={THEME.secondary} />
          <h5 className="fw-bold mb-0" style={{ color: THEME.primary }}>Demand Forecasting & Overproduction Prevention</h5>
        </div>
        <p className="text-muted" style={{ fontSize: '0.85rem' }}>
          AI heuristic trained on institutional attendance patterns, weekday variances, weather regressors, and past consumption telemetry.
        </p>

        <div className="alert alert-warning py-2 px-3 d-flex align-items-center gap-2" style={{ fontSize: '0.8rem' }}>
          <Info size={16} />
          <span><strong>SIH Prototype Heuristic:</strong> The AI model recalculates kitchen prep targets to prevent surplus before cooking commences.</span>
        </div>

        {/* INTERACTIVE PREDICTIVE SIMULATOR */}
        <div className="p-3 bg-light rounded-3 my-4 border">
          <div className="d-flex align-items-center justify-content-between mb-3">
            <h6 className="fw-bold mb-0 text-success d-flex align-items-center gap-2">
              <SlidersHorizontal size={16} /> Live Shift Demand Optimizer
            </h6>
            <span className="badge bg-success-subtle text-success">Model Confidence: {forecast.confidence}</span>
          </div>

          <div className="row g-3">
            <div className="col-12 col-md-3">
              <label className="form-label small fw-semibold text-muted">Scheduled Headcount</label>
              <input
                type="number"
                className="form-control form-control-sm"
                value={expectedDiners}
                onChange={(e) => setExpectedDiners(Math.max(50, Number(e.target.value)))}
                step="25"
              />
            </div>
            <div className="col-12 col-md-3">
              <label className="form-label small fw-semibold text-muted">Day of Week</label>
              <select className="form-select form-select-sm" value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>
                <option value="Monday">Monday</option>
                <option value="Tuesday">Tuesday</option>
                <option value="Wednesday">Wednesday</option>
                <option value="Thursday">Thursday</option>
                <option value="Friday">Friday (Typical low attendance)</option>
                <option value="Saturday">Saturday</option>
                <option value="Sunday">Sunday</option>
              </select>
            </div>
            <div className="col-12 col-md-3">
              <label className="form-label small fw-semibold text-muted">Weather Forecast</label>
              <select className="form-select form-select-sm" value={weatherCondition} onChange={(e) => setWeatherCondition(e.target.value)}>
                <option value="Clear / Normal">Clear / Pleasant</option>
                <option value="Rainy / Cool">Heavy Rain / Cold Wave</option>
                <option value="Extreme Heat">Extreme Heat &gt;40°C</option>
              </select>
            </div>
            <div className="col-12 col-md-3">
              <label className="form-label small fw-semibold text-muted">Meal Service</label>
              <select className="form-select form-select-sm" value={mealType} onChange={(e) => setMealType(e.target.value)}>
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch Buffet</option>
                <option value="Dinner">Dinner</option>
              </select>
            </div>
          </div>

          <div className="row g-3 mt-3 pt-3 border-top">
            <div className="col-12 col-md-4 text-center">
              <small className="text-muted d-block">Recommended Prep Batch</small>
              <span className="fs-4 fw-bold text-success">{forecast.recommendedPortions} meals</span>
            </div>
            <div className="col-12 col-md-4 text-center">
              <small className="text-muted d-block">Avoidable Surplus Prevented</small>
              <span className="fs-4 fw-bold text-primary">~{forecast.projectedSurplusPrevented} meals</span>
            </div>
            <div className="col-12 col-md-4 text-center">
              <small className="text-muted d-block">Est. Carbon Avoidance</small>
              <span className="fs-4 fw-bold text-dark">{forecast.co2Saved} kg CO₂e</span>
            </div>
          </div>
        </div>

        {/* 7-DAY TREND VISUALIZATION */}
        <div className="row g-4 mt-2">
          <div className="col-12 col-lg-7">
            <h6 className="fw-semibold">7-Day Kitchen Production vs Consumption Pattern</h6>
            <div className="p-3 bg-light rounded-3">
              <div className="d-flex justify-content-between align-items-end" style={{ height: '160px' }}>
                {[
                  { day: 'Mon', prod: 820, consumed: 710 },
                  { day: 'Tue', prod: 800, consumed: 740 },
                  { day: 'Wed', prod: 850, consumed: 720 },
                  { day: 'Thu', prod: 830, consumed: 750 },
                  { day: 'Fri', prod: 900, consumed: 710 },
                  { day: 'Sat', prod: 450, consumed: 410 },
                  { day: 'Sun', prod: 400, consumed: 380 }
                ].map((d, i) => (
                  <div key={i} className="text-center d-flex flex-column align-items-center gap-1" style={{ width: '12%' }}>
                    <div className="d-flex gap-1 align-items-end h-100" style={{ height: '120px' }}>
                      <div style={{ height: `${(d.prod / 900) * 100}%`, width: '12px', backgroundColor: THEME.primary, borderRadius: '3px' }} title={`Prepared: ${d.prod} kg`}></div>
                      <div style={{ height: `${(d.consumed / 900) * 100}%`, width: '12px', backgroundColor: '#9AC6AB', borderRadius: '3px' }} title={`Consumed: ${d.consumed} kg`}></div>
                    </div>
                    <small className="text-muted" style={{ fontSize: '0.75rem' }}>{d.day}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-5">
            <h6 className="fw-semibold">Actionable Culinary Heuristics</h6>
            <div className="d-flex flex-column gap-2">
              <div className="p-3 border rounded-3 bg-light">
                <p className="fw-bold mb-1 text-success" style={{ fontSize: '0.85rem' }}>Trim Friday Cooked Rice Batch by ~18%</p>
                <p className="mb-0 text-muted" style={{ fontSize: '0.8rem' }}>Corporate cafeteria records reveal consistent 18-22% drop in Friday afternoon attendance.</p>
              </div>
              <div className="p-3 border rounded-3 bg-light">
                <p className="fw-bold mb-1 text-primary" style={{ fontSize: '0.85rem' }}>Pre-portion Dairy at 06:00 AM</p>
                <p className="mb-0 text-muted" style={{ fontSize: '0.8rem' }}>Extends cold room redistribution window for afternoon shelter collection.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   ROLE B: VERIFIED NGO / CHARITY COMPONENT
   ========================================================================== */
function CharityView({
  activeTab,
  setActiveTab,
  org,
  listings,
  requests,
  setRequests,
  addLog,
  addNotification,
  onShowQr,
  showEmpty,
  onReload
}: {
  activeTab: string;
  setActiveTab: (t: string) => void;
  org: Organization;
  listings: Listing[];
  requests: FoodRequest[];
  setRequests: React.Dispatch<React.SetStateAction<FoodRequest[]>>;
  addLog: (user: string, action: string) => void;
  addNotification: (text: string) => void;
  onShowQr: (req: FoodRequest) => void;
  showEmpty: boolean;
  onReload: () => Promise<boolean>;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedListing, setSelectedListing] = useState<Listing | null>(null);
  const [requestQuantity, setRequestQuantity] = useState('');
  const [pickupTimeCommitment, setPickupTimeCommitment] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [requestActionId, setRequestActionId] = useState<string | null>(null);

  // Submit allocation request from charity side
  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;
    const qty = Number(requestQuantity);
    if (!qty || qty <= 0 || qty > selectedListing.remainingQty) {
      alert(`Please input a valid quantity between 1 and ${selectedListing.remainingQty} ${selectedListing.unit}`);
      return;
    }
    if (!pickupTimeCommitment) {
      alert('Please specify your vehicle arrival time.');
      return;
    }

    setSubmittingRequest(true);
    try {
      await createRequest({
        listingId: selectedListing.id,
        orgId: selectedListing.orgId,
        charityId: org.id,
        charityName: org.name,
        itemName: selectedListing.itemName,
        quantityRequested: qty,
        unit: selectedListing.unit,
        submittedAt: new Date().toISOString(),
        requestedPickupTime: pickupTimeCommitment
      });
      const refreshed = await onReload();
      if (!refreshed) return;
      addLog(org.name, `Submitted pickup request for ${qty} ${selectedListing.unit} of ${selectedListing.itemName}`);
      addNotification(`New request from ${org.name} for ${selectedListing.itemName}`);
      alert('Request transmitted to kitchen facility! You will receive a secure gate pickup code upon approval.');
      setSelectedListing(null);
      setRequestQuantity('');
      setActiveTab('my_requests');
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setSubmittingRequest(false);
    }
  };

  // Confirm receipt from charity side
  const handleConfirmReceipt = async (req: FoodRequest) => {
    if (!req.pickupCode) {
      alert('The pickup code is unavailable. Refresh requests and try again.');
      return;
    }

    setRequestActionId(req.id);
    try {
      await confirmCollection(req.id, req.pickupCode);
      const refreshed = await onReload();
      if (!refreshed) return;
      addLog(org.name, `Confirmed physical receipt of food allocation ${req.id}`);

      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });

      alert('Food collection digitally confirmed and sealed! Meals are now routed for community distribution.');
    } catch (error) {
      alert(getErrorMessage(error));
    } finally {
      setRequestActionId(null);
    }
  };

  const activeListings = listings.filter(l => {
    const matchesSearch = l.itemName.toLowerCase().includes(searchTerm.toLowerCase()) || l.orgName.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = categoryFilter === 'ALL' || l.category === categoryFilter;
    return matchesSearch && matchesCat && l.remainingQty > 0;
  });

  const myRequests = requests.filter(r => r.charityId === org.id);

  return (
    <div>
      {/* NGO DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          <div className="row g-3 mb-4">
            <MetricCard title="Available Food Listings" value={activeListings.length} subtitle="Fresh batches ready for pickup" icon={<Boxes color={THEME.primary} />} />
            <MetricCard title="Pending Approvals" value={myRequests.filter(r => r.status === 'Pending').length} subtitle="Awaiting kitchen confirmation" icon={<Clock color={THEME.warning} />} />
            <MetricCard title="Ready for Physical Pickup" value={myRequests.filter(r => r.status === 'Approved' || r.status === 'Handed Over').length} subtitle="Authorized gate collections" icon={<CheckCircle2 color={THEME.secondary} />} />
            <MetricCard title="Total Completed Rescues" value={myRequests.filter(r => r.status === 'Collected').length} subtitle="Meals successfully received" icon={<HeartHandshake color={THEME.primary} />} />
          </div>

          <div className="row g-4">
            <div className="col-12 col-lg-8">
              <div className="card border-0 shadow-sm rounded-3 p-3 bg-white" style={{ border: `1px solid ${THEME.border}` }}>
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="fw-bold mb-0" style={{ color: THEME.primary }}>Urgent Available Surplus Near You</h6>
                  <button className="btn btn-sm btn-outline-success" onClick={() => setActiveTab('browse')}>View All Listings</button>
                </div>
                <div className="row g-3">
                  {activeListings.slice(0, 2).map(listing => (
                    <div key={listing.id} className="col-12 col-md-6">
                      <div className="p-3 border rounded-3 bg-light h-100 d-flex flex-column justify-content-between fw-card-hover">
                        <div>
                          <div className="d-flex justify-content-between">
                            <span className="badge bg-white text-dark border mb-2">{listing.category}</span>
                            <span className="badge bg-success-subtle text-success">Quality Certified</span>
                          </div>
                          <h6 className="fw-bold mb-1">{listing.itemName}</h6>
                          <small className="text-muted d-block mb-2"><Building2 size={12} className="me-1 inline" />{listing.orgName}</small>
                          <div className="p-2 bg-white rounded-2 border mb-2" style={{ fontSize: '0.8rem' }}>
                            <div><strong>Available:</strong> {listing.remainingQty} {listing.unit}</div>
                            <div><strong>Pickup Window:</strong> {listing.pickupWindow}</div>
                          </div>
                        </div>
                        <button onClick={() => { setSelectedListing(listing); }} className="btn btn-sm btn-success w-100 mt-2" style={{ backgroundColor: THEME.primary }}>
                          Request Allocation
                        </button>
                      </div>
                    </div>
                  ))}
                  {showEmpty && activeListings.length === 0 && (
                    <div className="col-12 text-center py-4 text-muted">
                      No surplus batches currently pending collection. Check back shortly.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-4">
              <div className="card border-0 shadow-sm rounded-3 p-3 bg-white h-100" style={{ border: `1px solid ${THEME.border}` }}>
                <h6 className="fw-bold mb-2" style={{ color: THEME.primary }}>Collection Protocol Rules</h6>
                <div className="d-flex flex-column gap-2" style={{ fontSize: '0.8rem' }}>
                  <div className="p-2 border rounded-2 bg-light">
                    <strong>1. Certified Thermal Transit:</strong> NGOs collect using clean, insulated food-grade crates.
                  </div>
                  <div className="p-2 border rounded-2 bg-light">
                    <strong>2. Gate Code Verification:</strong> Present the pickup code issued after kitchen approval at the loading bay.
                  </div>
                  <div className="p-2 border rounded-2 bg-light">
                    <strong>3. Dual Handshake Confirmation:</strong> Both kitchen and NGO confirm handover on the app.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BROWSE SURPLUS FOOD TAB */}
      {activeTab === 'browse' && (
        <div className="card border-0 shadow-sm rounded-3 p-4 bg-white" style={{ border: `1px solid ${THEME.border}` }}>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
            <div>
              <h5 className="fw-bold mb-0" style={{ color: THEME.primary }}>Verified Surplus Food Marketplace</h5>
              <p className="text-muted mb-0" style={{ fontSize: '0.85rem' }}>
                Browse certified edible surplus batches ready for community shelter redistribution.
              </p>
            </div>
          </div>

          {/* Search and Filters */}
          <div className="row g-2 mb-4">
            <div className="col-12 col-md-6 col-lg-4">
              <div className="input-group input-group-sm">
                <span className="input-group-text bg-white"><Search size={14} /></span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search food item or kitchen..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            <div className="col-6 col-md-3">
              <select className="form-select form-select-sm" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
                <option value="ALL">All Food Categories</option>
                <option value="Cooked Meals">Cooked Meals</option>
                <option value="Bakery">Bakery</option>
                <option value="Dairy">Dairy</option>
              </select>
            </div>
          </div>

          {/* Grid of Food Listings */}
          <div className="row g-3">
            {showEmpty && activeListings.length === 0 && (
              <div className="col-12 text-center py-4 text-muted">
                No surplus listings are available.
              </div>
            )}
            {activeListings.map(listing => (
              <div key={listing.id} className="col-12 col-md-6 col-xl-4">
                <div className="card h-100 border rounded-3 p-3 shadow-none fw-card-hover" style={{ borderColor: THEME.border }}>
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <span className="badge bg-light text-dark border">{listing.category}</span>
                    <span className="badge bg-success-subtle text-success d-flex align-items-center gap-1">
                      <ShieldCheck size={12} /> Quality Certified
                    </span>
                  </div>

                  <h6 className="fw-bold mb-1 text-dark">{listing.itemName}</h6>
                  <p className="text-muted mb-2" style={{ fontSize: '0.8rem' }}>
                    <Building2 size={13} className="me-1 inline" />{listing.orgName}
                  </p>

                  <div className="p-2 bg-light rounded-2 mb-3" style={{ fontSize: '0.8rem' }}>
                    <div className="d-flex justify-content-between mb-1">
                      <span>Available Batch:</span>
                      <strong className="text-success">{listing.remainingQty} {listing.unit}</strong>
                    </div>
                    <div className="d-flex justify-content-between mb-1">
                      <span>Storage Type:</span>
                      <span>{listing.storageReq}</span>
                    </div>
                    <div className="d-flex justify-content-between">
                      <span>Use-By / Expiry:</span>
                      <span>{listing.expiryTime ? listing.expiryTime.replace('T', ' ') : 'Prompt pickup'}</span>
                    </div>
                  </div>

                  <div className="mb-3" style={{ fontSize: '0.75rem', color: THEME.textMuted }}>
                    <MapPin size={12} className="me-1 inline" /> {listing.pickupLocation}
                  </div>

                  <button
                    onClick={() => setSelectedListing(listing)}
                    className="btn btn-sm text-white w-100 mt-auto shadow-sm"
                    style={{ backgroundColor: THEME.primary }}
                  >
                    Request Food Allocation
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MY REQUESTS / PICKUP TRACKING TAB */}
      {activeTab === 'my_requests' && (
        <div className="card border-0 shadow-sm rounded-3 p-4 bg-white" style={{ border: `1px solid ${THEME.border}` }}>
          <h5 className="fw-bold mb-1" style={{ color: THEME.primary }}>My Food Pickup Commitments</h5>
          <p className="text-muted mb-4" style={{ fontSize: '0.85rem' }}>
            Track authorization status, view dispatch gate codes, and confirm physical collections.
          </p>

          <div className="table-responsive">
            <table className="table table-hover align-middle" style={{ fontSize: '0.85rem' }}>
              <thead className="table-light">
                <tr>
                  <th>Request ID</th>
                  <th>Food Item</th>
                  <th>Requested Qty</th>
                  <th>Pickup Slot</th>
                  <th>Gate Pass Code</th>
                  <th>Status</th>
                  <th className="text-end">Action</th>
                </tr>
              </thead>
              <tbody>
                {showEmpty && myRequests.length === 0 && (
                  <tr>
                    <td colSpan={7} className="text-center text-muted py-4">No pickup requests yet.</td>
                  </tr>
                )}
                {myRequests.map(req => (
                  <tr key={req.id}>
                    <td className="fw-semibold">{req.id}</td>
                    <td>{req.itemName}</td>
                    <td><span className="badge bg-light text-dark border">{req.quantityRequested} {req.unit}</span></td>
                    <td>{req.requestedPickupTime ? req.requestedPickupTime.replace('T', ' ') : 'Today Evening'}</td>
                    <td>
                      {req.pickupCode ? (
                        <div className="d-flex align-items-center gap-1">
                          <span className="badge bg-dark font-monospace px-2 py-1">{req.pickupCode}</span>
                          <button onClick={() => onShowQr(req)} className="btn btn-sm btn-link p-0 text-success" title="View Pass">
                            <QrCode size={16} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-muted">Issued after approval</span>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${
                        req.status === 'Approved' ? 'bg-primary' :
                        req.status === 'Handed Over' ? 'bg-warning text-dark' :
                        req.status === 'Collected' ? 'bg-success' :
                        req.status === 'Pending' ? 'bg-secondary' : 'bg-danger'
                      }`}>
                        {req.status}
                      </span>
                    </td>
                    <td className="text-end">
                      {canConfirmReceipt(req) && (
                        <button
                          onClick={() => handleConfirmReceipt(req)}
                          disabled={requestActionId === req.id}
                          className="btn btn-sm btn-success shadow-sm"
                        >
                          <CheckCircle2 size={13} className="me-1 inline" />
                          {requestActionId === req.id ? 'Confirming...' : 'Confirm Received'}
                        </button>
                      )}
                      {req.status === 'Approved' && (
                        <span className="text-primary fw-semibold" style={{ fontSize: '0.8rem' }}>
                          <Truck size={13} className="me-1 inline" /> Awaiting Kitchen Dispatch
                        </span>
                      )}
                      {req.status === 'Pending' && (
                        <span className="text-muted" style={{ fontSize: '0.8rem' }}>Awaiting Kitchen Sign-off</span>
                      )}
                      {req.status === 'Collected' && (
                        <span className="badge bg-success-subtle text-success">Collection Sealed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUSTAINABILITY TAB REDIRECT */}
      {activeTab === 'impact' && <SustainabilityReport requests={requests} />}

      {/* MODAL: SUBMIT REQUEST */}
      {selectedListing && (
        <div className="modal show d-block fade-in-backdrop" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow">
              <div className="modal-header" style={{ backgroundColor: THEME.lightGreen }}>
                <h6 className="modal-title fw-bold" style={{ color: THEME.primary }}>Request Food Batch Allocation</h6>
                <button type="button" className="btn-close" onClick={() => setSelectedListing(null)}></button>
              </div>
              <form onSubmit={handleSubmitRequest}>
                <div className="modal-body p-4" style={{ fontSize: '0.85rem' }}>
                  <div className="p-3 bg-light rounded-3 mb-3">
                    <h6 className="fw-bold mb-1">{selectedListing.itemName}</h6>
                    <small className="text-muted d-block">{selectedListing.orgName}</small>
                    <div className="mt-2 text-success fw-semibold">
                      Max Available for Request: {selectedListing.remainingQty} {selectedListing.unit}
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Quantity Needed ({selectedListing.unit}) *</label>
                    <input
                      type="number"
                      required
                      min="1"
                      max={selectedListing.remainingQty}
                      className="form-control"
                      placeholder={`Enter up to ${selectedListing.remainingQty}`}
                      value={requestQuantity}
                      onChange={(e) => setRequestQuantity(e.target.value)}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Vehicle Pickup Arrival Time *</label>
                    <input
                      type="datetime-local"
                      required
                      className="form-control"
                      value={pickupTimeCommitment}
                      onChange={(e) => setPickupTimeCommitment(e.target.value)}
                    />
                  </div>

                  <div className="form-check p-2 bg-light rounded-2">
                    <input className="form-check-input ms-0 me-2" type="checkbox" required id="agreeTerms" />
                    <label className="form-check-label text-muted" htmlFor="agreeTerms" style={{ fontSize: '0.75rem' }}>
                      I certify our charity representative will arrive with food-grade thermal containers and assume distribution responsibility.
                    </label>
                  </div>
                </div>
                <div className="modal-footer bg-light">
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedListing(null)}>Cancel</button>
                  <button type="submit" disabled={submittingRequest} className="btn btn-success btn-sm text-white" style={{ backgroundColor: THEME.primary }}>
                    {submittingRequest ? 'Submitting…' : 'Submit Pickup Request'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   ROLE C: PLATFORM ADMINISTRATOR COMPONENT
   ========================================================================== */
function AdminView({
  activeTab,
  organizations,
  listings,
  requests,
  activityLogs,
  addLog,
  showEmpty,
  onReload
}: {
  activeTab: string;
  organizations: Organization[];
  listings: Listing[];
  requests: FoodRequest[];
  activityLogs: ActivityLog[];
  addLog: (user: string, action: string) => void;
  showEmpty: boolean;
  onReload: () => Promise<boolean>;
}) {
  const [statusActionId, setStatusActionId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const handleStatusChange = async (
    orgId: string,
    status: Organization['status'],
    action: string
  ) => {
    setStatusActionId(orgId);
    setStatusMessage(null);
    setStatusError(null);
    try {
      await updateOrganizationStatus(orgId, status);
      const refreshed = await onReload();
      if (!refreshed) {
        setStatusError('The status was saved, but the organization list could not be refreshed. Use Refresh Data to confirm.');
        return;
      }
      addLog('Platform Admin', `${action} organization ID: ${orgId}`);
      setStatusMessage(`Organization ${orgId} ${action}.`);
    } catch (error) {
      setStatusError(getErrorMessage(error));
    } finally {
      setStatusActionId(null);
    }
  };

  const adminStats = useMemo(() => {
    const totalKitchens = organizations.filter(o => o.type === 'Processing Unit').length;
    const totalNGOs = organizations.filter(o => o.type === 'NGO / Charity').length;
    const pendingVerifications = organizations.filter(o => o.status === 'Pending Verification').length;
    const activeListingsCount = listings.filter(l => l.remainingQty > 0).length;
    const completedRescues = requests.filter(r => r.status === 'Collected').length;

    return { totalKitchens, totalNGOs, pendingVerifications, activeListingsCount, completedRescues };
  }, [organizations, listings, requests]);

  return (
    <div>
      {/* ADMIN OVERVIEW */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          <div className="row g-3 mb-4">
            <MetricCard title="Institutional Kitchens" value={adminStats.totalKitchens} subtitle="Registered food processors" icon={<Building2 color={THEME.primary} />} />
            <MetricCard title="Recipient Charities" value={adminStats.totalNGOs} subtitle="Verified NGO partners" icon={<HeartHandshake color={THEME.secondary} />} />
            <MetricCard title="Pending Vetting" value={adminStats.pendingVerifications} subtitle="Awaiting document review" icon={<AlertTriangle color={THEME.warning} />} isUrgent={adminStats.pendingVerifications > 0} />
            <MetricCard title="Successful Handovers" value={adminStats.completedRescues} subtitle="Completed transfers" icon={<CheckCircle2 color={THEME.primary} />} />
          </div>

          <div className="card border-0 shadow-sm rounded-3 p-4 bg-white mb-4" style={{ border: `1px solid ${THEME.border}` }}>
            <h6 className="fw-bold mb-3" style={{ color: THEME.primary }}>Platform Governance & Trust Network</h6>
            <p className="text-muted" style={{ fontSize: '0.85rem' }}>
              The administrator oversees credential verification, enforces food-safety protocol conformity, and maintains audit trails without intervening in daily culinary batch quantities.
            </p>
            <div className="d-flex gap-2 flex-wrap">
              <span className="badge bg-success-subtle text-success p-2">System Health: 100% Operational</span>
              <span className="badge bg-info-subtle text-info p-2">Active listings: {adminStats.activeListingsCount}</span>
              <span className="badge bg-secondary-subtle text-dark p-2">FSSAI Compliance Filter Active</span>
            </div>
          </div>
        </div>
      )}

      {/* ORGANIZATIONS MANAGEMENT TAB */}
      {(activeTab === 'orgs' || activeTab === 'dashboard') && (
        <div className="card border-0 shadow-sm rounded-3 p-4 bg-white mb-4" style={{ border: `1px solid ${THEME.border}` }}>
          <h5 className="fw-bold mb-1" style={{ color: THEME.primary }}>Registered Kitchens & Recipient Charities</h5>
          <p className="text-muted mb-4" style={{ fontSize: '0.85rem' }}>
            Verify institutional registration documents, audit NGO legal certificates, and grant redistribution access.
          </p>

          {statusMessage && <div className="alert alert-success py-2" role="status">{statusMessage}</div>}
          {statusError && <div className="alert alert-danger py-2" role="alert">{statusError}</div>}
          {statusActionId && <div className="alert alert-info py-2" role="status">Updating organization status…</div>}

          <div className="table-responsive">
            <table className="table table-hover align-middle" style={{ fontSize: '0.85rem' }}>
              <thead className="table-light">
                <tr>
                  <th>Org Identifier</th>
                  <th>Organisation Name</th>
                  <th>Type</th>
                  <th>Location</th>
                  <th>Verification Status</th>
                  <th className="text-end">Verification Action</th>
                </tr>
              </thead>
              <tbody>
                {showEmpty && organizations.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-muted py-4">No organizations returned by the API.</td>
                  </tr>
                )}
                {organizations.map(o => (
                  <tr key={o.id}>
                    <td className="fw-semibold text-muted">{o.id}</td>
                    <td>
                      <span className="fw-bold text-dark d-block">{o.name}</span>
                      <small className="text-muted">
                        {o.email} | {o.contactPerson}{o.phone ? ` | ${o.phone}` : ''}
                      </small>
                    </td>
                    <td><span className="badge bg-light text-dark border">{o.type}</span></td>
                    <td>{o.location}</td>
                    <td>
                      <span className={`badge ${
                        o.status === 'Verified' ? 'bg-success' :
                        o.status === 'Pending Verification' ? 'bg-warning text-dark' : 'bg-danger'
                      }`}>
                        {o.status}
                      </span>
                    </td>
                    <td className="text-end">
                      {o.status === 'Pending Verification' && (
                        <button
                          onClick={() => void handleStatusChange(o.id, 'Verified', 'approved and verified')}
                          className="btn btn-sm btn-success me-1"
                          disabled={statusActionId !== null}
                        >
                          <Check size={13} className="me-1 inline" /> Approve & Verify
                        </button>
                      )}
                      {o.status === 'Pending Verification' && (
                        <button
                          onClick={() => void handleStatusChange(o.id, 'Rejected', 'rejected')}
                          className="btn btn-sm btn-outline-danger"
                          disabled={statusActionId !== null}
                        >
                          <XCircle size={13} className="me-1 inline" /> Reject
                        </button>
                      )}
                      {o.status === 'Verified' && (
                        <button
                          onClick={() => void handleStatusChange(o.id, 'Suspended', 'suspended')}
                          className="btn btn-sm btn-outline-danger"
                          disabled={statusActionId !== null}
                        >
                          Suspend
                        </button>
                      )}
                      {o.status === 'Suspended' && (
                        <button
                          onClick={() => void handleStatusChange(o.id, 'Verified', 'reactivated')}
                          className="btn btn-sm btn-outline-success"
                          disabled={statusActionId !== null}
                        >
                          Reactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* AUDIT LOG TAB */}
      {(activeTab === 'audit' || activeTab === 'dashboard') && (
        <div className="card border-0 shadow-sm rounded-3 p-4 bg-white mb-4" style={{ border: `1px solid ${THEME.border}` }}>
          <h5 className="fw-bold mb-1" style={{ color: THEME.primary }}>Platform Activity & Audit Trail</h5>
          <p className="text-muted mb-3" style={{ fontSize: '0.85rem' }}>
            Immutable chronological record of batch publishing, charity allocations, and gate handovers.
          </p>
          <div className="table-responsive">
            <table className="table table-sm align-middle" style={{ fontSize: '0.8rem' }}>
              <thead className="table-light">
                <tr>
                  <th>Timestamp</th>
                  <th>Entity / Operator</th>
                  <th>Action Log Description</th>
                </tr>
              </thead>
              <tbody>
                {activityLogs.map(l => (
                  <tr key={l.id}>
                    <td className="text-muted font-monospace">{l.timestamp}</td>
                    <td className="fw-semibold">{l.user}</td>
                    <td>{l.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUSTAINABILITY TAB REDIRECT */}
      {activeTab === 'impact' && <SustainabilityReport requests={requests} />}
    </div>
  );
}

/* ==========================================================================
   SHARED SUSTAINABILITY & IMPACT COMPONENT
   ========================================================================== */
function SustainabilityReport({ requests = [] }: { requests: FoodRequest[]; inventory?: InventoryItem[] }) {
  const [showCertificate, setShowCertificate] = useState(false);

  const completed = requests.filter(r => r.status === 'Collected' || r.status === 'Handed Over');
  const rescuedQty = completed.reduce((acc, curr) => acc + Number(curr.quantityRequested || 0), 0) + 12450; // include base benchmark
  const estimatedMeals = rescuedQty * 2; // ~500g per meal
  const co2Prevented = (rescuedQty * 2.5).toFixed(1); // Standard FAO estimate ~2.5kg CO2e per kg cooked food avoided
  const waterConserved = (rescuedQty * 920).toLocaleString(); // ~920 liters water embedded per kg meal

  return (
    <div className="card border-0 shadow-sm rounded-3 p-4 bg-white" style={{ border: `1px solid ${THEME.border}` }}>
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <div className="d-flex align-items-center gap-2">
          <TrendingUp size={24} color={THEME.primary} />
          <h5 className="fw-bold mb-0" style={{ color: THEME.primary }}>Environmental & Social Impact Telemetry</h5>
        </div>
        <button
          onClick={() => setShowCertificate(true)}
          className="btn btn-sm btn-outline-success d-flex align-items-center gap-1 shadow-sm"
        >
          <Award size={14} /> View SIH Impact Certificate
        </button>
      </div>

      <p className="text-muted" style={{ fontSize: '0.85rem' }}>
        Quantifying avoidable food diversion, greenhouse gas mitigation, and community meal provisions across the network.
      </p>

      <div className="alert alert-secondary py-2 px-3 d-flex align-items-center gap-2" style={{ fontSize: '0.8rem' }}>
        <Info size={16} />
        <span><strong>Academic Demonstration Notice:</strong> Carbon equivalents (2.5 kg CO2e / kg food) represent benchmark FAO averages for mixed cooked institutional meals.</span>
      </div>

      <div className="row g-3 my-3">
        <MetricCard title="Food Rescued & Redistributed" value={`${rescuedQty.toLocaleString()} kg`} subtitle="Prevented from municipal landfill" icon={<Boxes color={THEME.primary} />} />
        <MetricCard title="Nutritional Meals Provided" value={`~${estimatedMeals.toLocaleString()} meals`} subtitle="Served at community shelters" icon={<HeartHandshake color={THEME.secondary} />} />
        <MetricCard title="Greenhouse Gases Prevented" value={`~${Number(co2Prevented).toLocaleString()} kg CO₂e`} subtitle="Avoided landfill methane emissions" icon={<Leaf color={THEME.primary} />} />
        <MetricCard title="Virtual Water Conserved" value={`~${waterConserved} L`} subtitle="Embedded agricultural water saved" icon={<Droplets color="#2B7DE9" />} />
      </div>

      <div className="p-3 bg-light rounded-3 mt-3">
        <h6 className="fw-bold mb-3" style={{ color: THEME.primary }}>Redistribution Breakdown by Category</h6>
        <div className="d-flex align-items-center gap-4 flex-wrap">
          <div style={{ flex: 1, minWidth: '200px' }}>
            <div className="d-flex justify-content-between mb-1" style={{ fontSize: '0.8rem' }}>
              <span>Cooked Staples (Rice & Lentils)</span>
              <strong>55%</strong>
            </div>
            <div className="progress" style={{ height: '8px' }}>
              <div className="progress-bar bg-success" style={{ width: '55%' }}></div>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <div className="d-flex justify-content-between mb-1" style={{ fontSize: '0.8rem' }}>
              <span>Bakery & Bread Packs</span>
              <strong>30%</strong>
            </div>
            <div className="progress" style={{ height: '8px' }}>
              <div className="progress-bar bg-primary" style={{ width: '30%' }}></div>
            </div>
          </div>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <div className="d-flex justify-content-between mb-1" style={{ fontSize: '0.8rem' }}>
              <span>Chilled Dairy & Beverages</span>
              <strong>15%</strong>
            </div>
            <div className="progress" style={{ height: '8px' }}>
              <div className="progress-bar bg-warning" style={{ width: '15%' }}></div>
            </div>
          </div>
        </div>
      </div>

      {/* CERTIFICATE MODAL */}
      {showCertificate && (
        <div className="modal show d-block fade-in-backdrop" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1070 }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg text-center p-4" style={{ backgroundColor: '#FCFDFB', border: `3px double ${THEME.primary}` }}>
              <div className="d-flex justify-content-end">
                <button type="button" className="btn-close" onClick={() => setShowCertificate(false)}></button>
              </div>

              <div className="p-4 border rounded-3 m-2" style={{ borderColor: THEME.primary, backgroundColor: '#FFFFFF' }}>
                <div className="mx-auto mb-2 text-success">
                  <Award size={48} color={THEME.primary} />
                </div>
                <h4 className="fw-bold tracking-wide" style={{ color: THEME.primary, letterSpacing: '1px' }}>
                  CERTIFICATE OF SUSTAINABILITY IMPACT
                </h4>
                <p className="text-muted small">Smart India Hackathon 2026 Initiative | FoodWise AI Network</p>

                <div className="my-4 py-2 border-top border-bottom">
                  <p className="mb-1" style={{ fontSize: '0.9rem' }}>This certifies the collaborative community redistribution of:</p>
                  <h2 className="fw-bold text-success my-2">{rescuedQty.toLocaleString()} KILOGRAMS</h2>
                  <p className="mb-0 text-muted" style={{ fontSize: '0.85rem' }}>
                    equivalent to <strong>{estimatedMeals.toLocaleString()} wholesome meals</strong> served and <strong>{Number(co2Prevented).toLocaleString()} kg CO₂e</strong> diverted from municipal landfills.
                  </p>
                </div>

                <div className="row text-start mt-4 pt-2">
                  <div className="col-6">
                    <small className="text-muted d-block">Platform Governance Seal:</small>
                    <span className="fw-bold text-success" style={{ fontSize: '0.85rem' }}>FoodWise Traceability Protocol</span>
                  </div>
                  <div className="col-6 text-end">
                    <small className="text-muted d-block">Verification Hash:</small>
                    <span className="font-monospace small text-muted">FW-2026-SIH-9882</span>
                  </div>
                </div>
              </div>

              <div className="mt-3">
                <button onClick={() => alert('Certificate prepared for print/export!')} className="btn btn-sm text-white" style={{ backgroundColor: THEME.primary }}>
                  <Download size={14} className="me-1 inline" /> Export PDF Summary
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   PUBLIC LANDING PAGE COMPONENT
   ========================================================================== */
function PublicLandingPage({
  onLogin,
  onRegister,
  onClearFeedback,
  submitting,
  error,
  registrationMessage,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: RegistrationPayload) => Promise<void>;
  onClearFeedback: () => void;
  submitting: boolean;
  error: string | null;
  registrationMessage: string | null;
}) {
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registration, setRegistration] = useState<RegistrationPayload>({
    name: '',
    email: '',
    password: '',
    organization_name: '',
    organization_type: 'PROCESSING_UNIT',
    location: '',
    contact_person: '',
    phone: '',
  });

  const selectAuthMode = (mode: 'login' | 'register') => {
    onClearFeedback();
    setAuthMode(mode);
  };

  const updateRegistration = (field: keyof RegistrationPayload, value: string) => {
    setRegistration(current => ({ ...current, [field]: value }));
  };

  return (
    <div style={{ backgroundColor: THEME.bg }}>
      {/* HERO SECTION */}
      <section className="py-5 text-center px-3" style={{ background: `linear-gradient(180deg, #FFFFFF 0%, ${THEME.bg} 100%)`, borderBottom: `1px solid ${THEME.border}` }}>
        <div className="container py-4" style={{ maxWidth: '850px' }}>
          <span className="badge rounded-pill px-3 py-2 mb-3 shadow-sm" style={{ backgroundColor: THEME.lightGreen, color: THEME.primary, fontWeight: '600', fontSize: '0.85rem' }}>
            <Leaf size={14} className="me-1 inline" /> Smart India Hackathon 2026 Initiative
          </span>
          <h1 className="display-5 fw-bold mb-3" style={{ color: THEME.primary, letterSpacing: '-0.5px' }}>
            Turn Surplus Food Into Shared Good.
          </h1>
          <p className="lead text-muted mb-4" style={{ fontSize: '1.15rem' }}>
            Predict food demand, prevent avoidable kitchen waste, and connect safe edible surplus food with verified organizations in real time.
          </p>

          <div className="d-flex justify-content-center gap-3 flex-wrap">
            <button
              onClick={() => selectAuthMode('login')}
              className="btn btn-lg text-white px-4 py-2 fw-semibold shadow-sm"
              style={{ backgroundColor: THEME.primary }}
            >
              Sign In <ArrowRight size={18} className="ms-1 inline" />
            </button>
            <button
              onClick={() => selectAuthMode('register')}
              className="btn btn-lg btn-outline-success px-4 py-2 fw-semibold"
              style={{ borderColor: THEME.primary, color: THEME.primary }}
            >
              Register Your Organization
            </button>
          </div>

          {authMode && (
            <div className="card border-0 shadow-sm rounded-4 p-4 mt-4 text-start" style={{ maxWidth: '620px', margin: '0 auto' }}>
              <div className="d-flex justify-content-between align-items-center mb-3">
                <h5 className="fw-bold mb-0" style={{ color: THEME.primary }}>
                  {authMode === 'login' ? 'Sign in to FoodWise AI' : 'Register your organization'}
                </h5>
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setAuthMode(null)} />
              </div>

              {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
              {registrationMessage && (
                <div className="alert alert-success py-2" role="status">
                  {registrationMessage}
                </div>
              )}

              {authMode === 'login' ? (
                <form onSubmit={event => {
                  event.preventDefault();
                  void onLogin(email, password);
                }}>
                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="login-email">Email</label>
                    <input
                      id="login-email"
                      className="form-control"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={event => setEmail(event.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold" htmlFor="login-password">Password</label>
                    <input
                      id="login-password"
                      className="form-control"
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      required
                    />
                  </div>
                  <button className="btn text-white w-100" style={{ backgroundColor: THEME.primary }} disabled={submitting}>
                    {submitting ? 'Signing in…' : 'Sign In'}
                  </button>
                </form>
              ) : (
                <form onSubmit={event => {
                  event.preventDefault();
                  void onRegister(registration);
                }}>
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="register-name">Your name</label>
                      <input id="register-name" className="form-control" value={registration.name} onChange={event => updateRegistration('name', event.target.value)} autoComplete="name" required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="register-email">Email</label>
                      <input id="register-email" className="form-control" type="email" value={registration.email} onChange={event => updateRegistration('email', event.target.value)} autoComplete="email" required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="register-password">Password</label>
                      <input id="register-password" className="form-control" type="password" value={registration.password} onChange={event => updateRegistration('password', event.target.value)} autoComplete="new-password" minLength={8} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="register-organization">Organization name</label>
                      <input id="register-organization" className="form-control" value={registration.organization_name} onChange={event => updateRegistration('organization_name', event.target.value)} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="register-type">Organization type</label>
                      <select id="register-type" className="form-select" value={registration.organization_type} onChange={event => updateRegistration('organization_type', event.target.value as RegistrationPayload['organization_type'])}>
                        <option value="PROCESSING_UNIT">Processing Unit / Kitchen</option>
                        <option value="NGO">NGO</option>
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="register-location">Location</label>
                      <input id="register-location" className="form-control" value={registration.location} onChange={event => updateRegistration('location', event.target.value)} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="register-contact">Contact person</label>
                      <input id="register-contact" className="form-control" value={registration.contact_person} onChange={event => updateRegistration('contact_person', event.target.value)} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label fw-semibold" htmlFor="register-phone">Phone</label>
                      <input id="register-phone" className="form-control" type="tel" value={registration.phone} onChange={event => updateRegistration('phone', event.target.value)} autoComplete="tel" />
                    </div>
                  </div>
                  <button className="btn text-white w-100 mt-3" style={{ backgroundColor: THEME.primary }} disabled={submitting}>
                    {submitting ? 'Submitting registration…' : 'Submit Registration'}
                  </button>
                  <p className="text-muted small mb-0 mt-2">
                    Dashboard access is available after your organization is verified. Registration does not sign you in.
                  </p>
                </form>
              )}
            </div>
          )}

          <div className="mt-4 pt-2 d-flex justify-content-center gap-3 text-muted small flex-wrap">
            <span><CheckCircle2 size={14} className="text-success inline me-1" /> FSSAI Compliance Filter</span>
            <span><CheckCircle2 size={14} className="text-success inline me-1" /> Dual Handshake Auth</span>
            <span><CheckCircle2 size={14} className="text-success inline me-1" /> Zero Food Waste Target</span>
          </div>
        </div>
      </section>

      {/* 3 STEP REDISTRIBUTION PROCESS */}
      <section className="py-5 px-3">
        <div className="container" style={{ maxWidth: '960px' }}>
          <div className="text-center mb-5">
            <h3 className="fw-bold" style={{ color: THEME.primary }}>A Traceable 3-Step Redistribution Lifecycle</h3>
            <p className="text-muted">Eliminating municipal landfill dumping while safeguarding food safety standards.</p>
          </div>

          <div className="row g-4 text-center">
            <div className="col-12 col-md-4">
              <div className="card h-100 border-0 p-4 shadow-sm rounded-4 bg-white fw-card-hover">
                <div className="rounded-circle d-inline-flex p-3 mx-auto mb-3 text-white shadow-sm" style={{ backgroundColor: THEME.primary }}>
                  <Boxes size={28} />
                </div>
                <h5 className="fw-bold">1. Identify & Verify Surplus</h5>
                <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                  Institutional kitchens log preparation volumes, confirm surplus batches, and pass strict temperature & hygiene checks.
                </p>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="card h-100 border-0 p-4 shadow-sm rounded-4 bg-white fw-card-hover">
                <div className="rounded-circle d-inline-flex p-3 mx-auto mb-3 text-white shadow-sm" style={{ backgroundColor: THEME.secondary }}>
                  <HeartHandshake size={28} />
                </div>
                <h5 className="fw-bold">2. Match with Vetted NGO</h5>
                <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                  Verified charities browse real-time available batches and reserve portions within designated pickup windows.
                </p>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="card h-100 border-0 p-4 shadow-sm rounded-4 bg-white fw-card-hover">
                <div className="rounded-circle d-inline-flex p-3 mx-auto mb-3 text-white shadow-sm" style={{ backgroundColor: '#104A30' }}>
                  <CheckCircle2 size={28} />
                </div>
                <h5 className="fw-bold">3. Dual Handshake Transfer</h5>
                <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                  The charity collects at the loading bay with insulated crates. Both parties digitally seal the audit log.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* DEMO ILLUSTRATIVE IMPACT BANNER */}
      <section className="py-5 px-3 bg-white border-top border-bottom" style={{ borderColor: THEME.border }}>
        <div className="container text-center" style={{ maxWidth: '800px' }}>
          <h4 className="fw-bold mb-4" style={{ color: THEME.primary }}>National Network Benchmark</h4>
          <div className="row g-3">
            <div className="col-4">
              <h2 className="fw-bold text-success mb-0">12,485+</h2>
              <small className="text-muted">Avoidable Meals Rescued</small>
            </div>
            <div className="col-4">
              <h2 className="fw-bold text-success mb-0">31,212 kg</h2>
              <small className="text-muted">Estimated CO₂e Mitigated</small>
            </div>
            <div className="col-4">
              <h2 className="fw-bold text-success mb-0">100%</h2>
              <small className="text-muted">Vetted NGO Compliance</small>
            </div>
          </div>
          <small className="text-muted d-block mt-4" style={{ fontSize: '0.75rem' }}>
            *Figures represent cumulative demonstration metrics calculated for Smart India Hackathon evaluation.
          </small>
        </div>
      </section>
    </div>
  );
}

/* ==========================================================================
   UNVERIFIED RESTRICTED ACCESS SCREEN
   ========================================================================== */
function UnverifiedScreen({
  onLogout,
  org,
  statusKnown,
}: {
  onLogout: () => void;
  org: Organization | null;
  statusKnown: boolean;
}) {
  const suspended = org?.status === 'Suspended';
  const rejected = org?.status === 'Rejected';
  const statusUnavailable = !statusKnown;
  return (
    <div className="container py-5 text-center" style={{ maxWidth: '600px' }}>
      <div className="card border-0 shadow-sm p-4 rounded-4 bg-white mt-5">
        <div className="mx-auto mb-3 text-warning">
          <AlertTriangle size={48} />
        </div>
        <h4 className="fw-bold text-dark mb-2">
          {suspended
            ? 'Organization Suspended'
            : rejected
              ? 'Organization Registration Rejected'
              : statusUnavailable
                ? 'Organization Status Unavailable'
                : 'Verification In Progress'}
        </h4>
        <p className="text-muted" style={{ fontSize: '0.9rem' }}>
          {suspended
            ? <>Access for <strong>{org?.name}</strong> is suspended. Contact the platform administrator for assistance.</>
            : rejected
              ? <>The registration for <strong>{org?.name}</strong> was rejected. Contact the platform administrator for assistance.</>
              : statusUnavailable
                ? <>We could not confirm the verification status for <strong>{org?.name || 'your organization'}</strong>. Dashboard access is restricted until the account status can be confirmed.</>
                : <>Welcome, <strong>{org?.name || 'your organization'}</strong>. Your registration is awaiting verification by the platform administrator.</>}
        </p>

        <div className="alert alert-warning py-2 text-start" style={{ fontSize: '0.8rem' }}>
          <strong>Access Restriction:</strong> {suspended
            ? 'Suspended organizations cannot access the protected dashboard.'
            : rejected
              ? 'Rejected organizations cannot access protected platform features.'
            : statusUnavailable
              ? 'Protected dashboard features remain unavailable until verification status is confirmed.'
              : 'In accordance with food safety regulations, surplus food and pickup locations are hidden until verification is approved.'}
        </div>

        <div className="d-flex justify-content-center gap-2 mt-3">
          <button onClick={onLogout} className="btn btn-outline-secondary btn-sm">
            Exit to Home
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   QR & GATE PASS MODAL
   ========================================================================== */
function QrPassModal({ request, onClose }: { request: FoodRequest; onClose: () => void }) {
  return (
    <div className="modal show d-block fade-in-backdrop" style={{ backgroundColor: 'rgba(0,0,0,0.6)', zIndex: 1070 }}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg text-center p-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0 text-success">
              <ShieldCheck size={18} className="me-1 inline" /> Official Gate Dispatch Pass
            </h6>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>

          <div className="p-3 bg-light rounded-3 mb-3 border">
            <h5 className="fw-bold mb-1">{request.itemName}</h5>
            <div className="text-muted small mb-2">Authorized Charity: <strong>{request.charityName}</strong></div>
            <div className="badge bg-success-subtle text-success px-3 py-1">
              Quantity: {request.quantityRequested} {request.unit}
            </div>
          </div>

          {/* SIMULATED HIGH-RES SVG QR CODE */}
          <div className="p-3 bg-white border rounded-3 d-inline-block mx-auto mb-3 shadow-sm">
            <svg width="140" height="140" viewBox="0 0 140 140" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="140" height="140" fill="white" />
              {/* Outer corner blocks */}
              <rect x="10" y="10" width="35" height="35" fill="#176B45" />
              <rect x="15" y="15" width="25" height="25" fill="white" />
              <rect x="20" y="20" width="15" height="15" fill="#176B45" />

              <rect x="95" y="10" width="35" height="35" fill="#176B45" />
              <rect x="100" y="15" width="25" height="25" fill="white" />
              <rect x="105" y="20" width="15" height="15" fill="#176B45" />

              <rect x="10" y="95" width="35" height="35" fill="#176B45" />
              <rect x="15" y="100" width="25" height="25" fill="white" />
              <rect x="20" y="105" width="15" height="15" fill="#176B45" />

              {/* Data pattern bars */}
              <rect x="55" y="15" width="10" height="20" fill="#202923" />
              <rect x="75" y="15" width="10" height="15" fill="#202923" />
              <rect x="55" y="55" width="30" height="30" fill="#176B45" />
              <rect x="62" y="62" width="16" height="16" fill="white" />
              <rect x="15" y="55" width="15" height="10" fill="#202923" />
              <rect x="35" y="70" width="10" height="15" fill="#202923" />
              <rect x="95" y="55" width="15" height="15" fill="#202923" />
              <rect x="115" y="75" width="15" height="20" fill="#202923" />
              <rect x="55" y="95" width="20" height="10" fill="#202923" />
              <rect x="85" y="95" width="15" height="30" fill="#202923" />
              <rect x="110" y="105" width="20" height="20" fill="#202923" />
            </svg>
          </div>

          <div className="mb-2">
            <span className="text-muted small d-block">Present Code to Kitchen Security:</span>
            <span className="fs-3 font-monospace fw-bold px-3 py-1 bg-light rounded border text-dark">
              {request.pickupCode || 'Awaiting pickup code'}
            </span>
          </div>

          <p className="text-muted small mt-2">
            Loading bay staff will match this authorization against the dispatch manifest before releasing thermal containers.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   AI COPILOT MODAL
   ========================================================================== */
function FoodWiseCopilotModal({ onClose, role }: { onClose: () => void; role: string }) {
  const roleFocus = role === 'UNIT'
    ? 'portion adjustments, surplus preservation, or kitchen operations'
    : role === 'NGO'
      ? 'verified food listings, request tracking, or distribution planning'
      : 'organization verification, platform statistics, or distribution activity';
  const [messages, setMessages] = useState<Array<{ sender: 'ai' | 'user'; text: string }>>([
    {
      sender: 'ai',
      text: `Hello! I am your FoodWise AI Assistant. How can I help with ${roleFocus}?`
    }
  ]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);

  const handleSend = async (textToSend?: string) => {
    const q = (textToSend ?? input).trim();
    if (!q || thinking) return;
    const history: CopilotTurn[] = toCopilotHistory(messages);
    setMessages(prev => [...prev, { sender: 'user', text: q }]);
    if (!textToSend) setInput('');
    setThinking(true);
    try {
      const reply = await askCopilot(q, history);
      setMessages(prev => [...prev, { sender: 'ai', text: reply }]);
    } catch (error) {
      setMessages(prev => [...prev, { sender: 'ai', text: `Sorry, I couldn't get an answer: ${getErrorMessage(error)}` }]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="modal show d-block fade-in-backdrop" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1080 }}>
      <div className="modal-dialog modal-dialog-centered">
        <div className="modal-content border-0 shadow-lg" style={{ height: '520px', display: 'flex', flexDirection: 'column' }}>
          <div className="modal-header" style={{ backgroundColor: THEME.lightGreen }}>
            <div className="d-flex align-items-center gap-2">
              <div className="p-1 rounded-circle bg-white shadow-sm">
                <Bot size={18} color={THEME.primary} />
              </div>
              <h6 className="modal-title fw-bold mb-0" style={{ color: THEME.primary }}>FoodWise Smart Copilot</h6>
            </div>
            <button type="button" className="btn-close" onClick={onClose}></button>
          </div>

          <div className="p-3 flex-grow-1 overflow-auto custom-scrollbar" style={{ fontSize: '0.85rem' }}>
            {messages.map((m, idx) => (
              <div key={idx} className={`d-flex mb-2 ${m.sender === 'user' ? 'justify-content-end' : 'justify-content-start'}`}>
                <div
                  className={`p-2 rounded-3 ${m.sender === 'user' ? 'text-white' : 'bg-light border text-dark'}`}
                  style={{
                    backgroundColor: m.sender === 'user' ? THEME.primary : '#F8FAF6',
                    maxWidth: '85%',
                    whiteSpace: 'pre-wrap',
                    lineHeight: 1.5
                  }}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {thinking && (
              <div className="text-muted small" role="status" aria-live="polite">
                FoodWise Copilot is thinking...
              </div>
            )}
          </div>

          <div className="px-3 pb-2 d-flex gap-1 flex-wrap">
            {COPILOT_QUICK_PROMPTS.map((p, i) => (
              <button
                key={i}
                onClick={() => handleSend(p)}
                disabled={thinking}
                className="btn btn-sm btn-light border text-truncate text-muted py-0"
                style={{ fontSize: '0.72rem', maxWidth: '100%' }}
              >
                {p}
              </button>
            ))}
          </div>

          <div className="p-3 border-top bg-white">
            <form onSubmit={(e) => { e.preventDefault(); handleSend(); }} className="d-flex gap-2">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Ask a food, distribution or FoodWise question..."
                maxLength={2000}
                value={input}
                disabled={thinking}
                onChange={(e) => setInput(e.target.value)}
              />
              <button type="submit" disabled={thinking || !input.trim()} className="btn btn-sm text-white" style={{ backgroundColor: THEME.primary }}>
                {thinking ? '...' : <Send size={14} />}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   REUSABLE UI COMPONENTS (Cards & Responsive Chart)
   ========================================================================== */
function MetricCard({ title, value, subtitle, icon, isUrgent = false }: { title: string; value: string | number; subtitle: string; icon: React.ReactNode; isUrgent?: boolean }) {
  return (
    <div className="col-6 col-lg-3">
      <div
        className="card border-0 shadow-sm rounded-3 p-3 h-100 bg-white fw-card-hover"
        style={{
          borderLeft: isUrgent ? `4px solid ${THEME.danger}` : `4px solid ${THEME.primary}`,
          border: `1px solid ${THEME.border}`
        }}
      >
        <div className="d-flex justify-content-between align-items-start mb-2">
          <span className="text-muted" style={{ fontSize: '0.8rem', fontWeight: '500' }}>{title}</span>
          <div className="p-1 rounded-2 bg-light">{icon}</div>
        </div>
        <h4 className="fw-bold mb-1" style={{ color: THEME.textDark }}>{value}</h4>
        <small className="text-muted text-truncate d-block" style={{ fontSize: '0.75rem' }}>{subtitle}</small>
      </div>
    </div>
  );
}

function SimulatedBarChart({ data }: { data: Array<{ label: string; prepared: number; demand: number; surplus: number }> }) {
  const maxVal = Math.max(...data.map(d => Math.max(d.prepared, d.demand)));
  return (
    <div className="d-flex justify-content-between align-items-end pt-3" style={{ height: '170px' }}>
      {data.map((item, idx) => (
        <div key={idx} className="d-flex flex-column align-items-center gap-1" style={{ width: '18%' }}>
          <div className="d-flex gap-1 align-items-end h-100" style={{ height: '130px' }}>
            {/* Prepared Bar */}
            <div
              style={{
                height: `${(item.prepared / maxVal) * 100}%`,
                width: '14px',
                backgroundColor: THEME.primary,
                borderRadius: '3px'
              }}
              title={`Prepared: ${item.prepared} kg`}
            ></div>
            {/* Demand Bar */}
            <div
              style={{
                height: `${(item.demand / maxVal) * 100}%`,
                width: '14px',
                backgroundColor: '#89B8A0',
                borderRadius: '3px'
              }}
              title={`Demand: ${item.demand} kg`}
            ></div>
            {/* Surplus Bar */}
            <div
              style={{
                height: `${(item.surplus / maxVal) * 100}%`,
                width: '14px',
                backgroundColor: THEME.warning,
                borderRadius: '3px'
              }}
              title={`Surplus: ${item.surplus} kg`}
            ></div>
          </div>
          <span className="text-truncate text-muted text-center" style={{ fontSize: '0.7rem', width: '100%' }}>{item.label}</span>
        </div>
      ))}
    </div>
  );
}
