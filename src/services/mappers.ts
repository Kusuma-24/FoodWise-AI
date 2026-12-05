import type { FoodRequest, InventoryItem, Listing, Organization } from '../App';

/**
 * All backend field names and enum values live in this file only.
 * Written against server/controllers/*.mjs and schema.sql.
 */

type Raw = Record<string, unknown>;

export interface InventoryDraft {
  orgId: string;
  itemName: string;
  category: InventoryItem['category'];
  producedQty: number;
  expectedDemand: number;
  predictedSurplus: number;
  actualSurplus: number;
  unit: string;
  prepTime: string;
  expiryTime: string;
  storage: string;
  qualityStatus: InventoryItem['qualityStatus'];
  notes: string;
}

export interface ListingDraft {
  inventoryId: string;
  orgId: string;
  orgName: string;
  itemName: string;
  category: Listing['category'];
  totalAvailableQty: number;
  remainingQty: number;
  unit: string;
  expiryTime: string;
  storageReq: string;
  qualityCertified: boolean;
  pickupLocation: string;
  pickupWindow: string;
  collectionInstructions: string;
  status: Listing['status'];
}

export interface RequestDraft {
  listingId: string;
  orgId: string;
  charityId: string;
  charityName: string;
  itemName: string;
  quantityRequested: number;
  unit: string;
  submittedAt: string;
  requestedPickupTime: string;
}

/** inventory_id -> kitchen org + unit. Lets listings and requests find their kitchen without backend changes. */
export type InventoryIndex = Map<string, { orgId: string; unit: string }>;

const CATEGORIES: readonly InventoryItem['category'][] = ['Cooked Meals', 'Bakery', 'Dairy', 'Raw Produce'];
const QUALITY: readonly InventoryItem['qualityStatus'][] = ['Passed', 'Requires Attention', 'Pending inspection'];

const ORG_TYPE: Record<string, Organization['type']> = {
  PROCESSING_UNIT: 'Processing Unit',
  NGO: 'NGO / Charity',
};
const ORG_STATUS: Record<string, Organization['status']> = {
  PENDING: 'Pending Verification',
  VERIFIED: 'Verified',
  SUSPENDED: 'Suspended',
  REJECTED: 'Rejected',
};
const LISTING_STATUS: Record<string, Listing['status']> = {
  ACTIVE: 'Active',
  COMPLETED: 'Completed',
  EXPIRED: 'Expired',
};

const DEFAULT_COLLECTION_NOTE = 'Present your pickup code to kitchen security on arrival.';

const str = (v: unknown): string => (v == null ? '' : String(v));
const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const bool = (v: unknown): boolean => v === true || v === 1 || v === '1';

function rec(raw: unknown, label: string): Raw {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Raw;
  throw new Error(`Unexpected ${label} data received from the server.`);
}

function pick<T extends string>(map: Record<string, T>, value: unknown, label: string): T {
  const key = str(value);
  const mapped = map[key];
  if (!mapped) throw new Error(`Unexpected ${label} "${key}" received from the server.`);
  return mapped;
}

/** DB DATETIME -> value for <input type="datetime-local"> (YYYY-MM-DDTHH:mm). */
function toLocalInput(v: unknown): string {
  if (v == null || v === '') return '';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(s) && !/(Z|[+-]\d{2}:?\d{2})$/.test(s)) {
    return s.slice(0, 16).replace(' ', 'T');
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return s;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Form value -> MySQL DATETIME string, or null when it is not a real date/time. */
function toDbDateTime(v: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(v)) return null;
  return `${v.slice(0, 10)} ${v.slice(11, 16)}:00`;
}

function readList(payload: unknown, resource: string): unknown[] {
  if (Array.isArray(payload)) return payload;
  throw new Error(`Unexpected ${resource} response from the server.`);
}

export function readErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === 'string' && payload.trim()) return payload.trim();
  if (payload && typeof payload === 'object') {
    const message = (payload as Raw).message;
    if (typeof message === 'string' && message.trim()) return message.trim();
  }
  return `Request failed (${status})`;
}

/* ------------------------------ organizations ------------------------------ */

export function mapOrganization(raw: unknown): Organization {
  const r = rec(raw, 'organization');
  return {
    id: str(r.organization_id),
    name: str(r.name),
    type: pick(ORG_TYPE, r.type, 'organization type'),
    location: str(r.location),
    status: pick(ORG_STATUS, r.status, 'organization status'),
    contactPerson: str(r.contact_person),
    email: str(r.email),
    phone: str(r.phone) || undefined,
    joinedDate: str(r.joined_at).slice(0, 10),
    capacity: undefined,
  };
}

export function mapOrganizationList(payload: unknown): Organization[] {
  return readList(payload, 'organizations').map(mapOrganization);
}

export function toOrganizationBody(org: Omit<Organization, 'id'>): Record<string, unknown> {
  const type = org.type === 'Processing Unit' ? 'PROCESSING_UNIT' : 'NGO';
  return {
    name: org.name,
    type,
    location: org.location,
    contact_person: org.contactPerson,
    email: org.email,
    phone: org.phone ?? '',
  };
}

export function toOrganizationStatusBody(status: Organization['status']): Record<string, unknown> {
  if (status === 'Verified') return { status: 'VERIFIED' };
  if (status === 'Suspended') return { status: 'SUSPENDED' };
  if (status === 'Rejected') return { status: 'REJECTED' };
  throw new Error('Pending verification is not a valid organization status update.');
}

/* -------------------------------- inventory -------------------------------- */

export function buildInventoryIndex(payload: unknown): InventoryIndex {
  const index: InventoryIndex = new Map();
  for (const item of readList(payload, 'inventory')) {
    const r = rec(item, 'inventory');
    index.set(str(r.inventory_id), { orgId: str(r.organization_id), unit: str(r.unit) });
  }
  return index;
}

/** The inventory API has no "published" flag, so it is derived from active listings. */
export function buildPublishedIds(listingsPayload: unknown): Set<string> {
  const ids = new Set<string>();
  for (const item of readList(listingsPayload, 'listings')) {
    ids.add(str(rec(item, 'listing').inventory_id));
  }
  return ids;
}

export function mapInventory(raw: unknown, publishedIds: Set<string>): InventoryItem {
  const r = rec(raw, 'inventory');
  const id = str(r.inventory_id);
  const category = CATEGORIES.find(c => c === r.category) ?? 'Cooked Meals';
  const qualityStatus = QUALITY.find(q => q === r.quality_status) ?? 'Pending inspection';
  const isPublished = publishedIds.has(id);
  const predictedSurplus = num(r.predicted_surplus);
  return {
    id,
    orgId: str(r.organization_id),
    itemName: str(r.item_name),
    category,
    producedQty: num(r.produced_qty),
    expectedDemand: num(r.expected_demand),
    predictedSurplus,
    // The backend does not store actual surplus yet; fall back to the predicted value.
    actualSurplus: r.actual_surplus == null ? predictedSurplus : num(r.actual_surplus),
    unit: str(r.unit),
    prepTime: toLocalInput(r.prep_time),
    expiryTime: toLocalInput(r.expiry_time),
    storage: str(r.storage),
    qualityStatus,
    redistributionStatus: isPublished ? 'Published' : qualityStatus === 'Passed' ? 'Eligible' : 'Ineligible',
    isPublished,
    notes: str(r.notes),
  };
}

export function mapInventoryList(payload: unknown, listingsPayload: unknown): InventoryItem[] {
  const published = buildPublishedIds(listingsPayload);
  return readList(payload, 'inventory').map(item => mapInventory(item, published));
}

export function toInventoryBody(draft: InventoryDraft): Record<string, unknown> {
  return {
    organization_id: Number(draft.orgId),
    item_name: draft.itemName,
    category: draft.category,
    produced_qty: draft.producedQty,
    expected_demand: draft.expectedDemand,
    unit: draft.unit,
    prep_time: toDbDateTime(draft.prepTime),
    expiry_time: toDbDateTime(draft.expiryTime),
    storage: draft.storage,
    quality_status: draft.qualityStatus,
    notes: draft.notes,
  };
}

/* -------------------------------- listings --------------------------------- */

export function mapListing(raw: unknown, index: InventoryIndex): Listing {
  const r = rec(raw, 'listing');
  const inventoryId = str(r.inventory_id);
  const category = CATEGORIES.find(c => c === r.category) ?? 'Cooked Meals';
  return {
    id: str(r.listing_id),
    inventoryId,
    orgId: index.get(inventoryId)?.orgId ?? '',
    orgName: str(r.organization_name),
    itemName: str(r.item_name),
    category,
    totalAvailableQty: num(r.total_qty),
    remainingQty: num(r.available_qty),
    unit: str(r.unit),
    expiryTime: toLocalInput(r.expiry_time),
    storageReq: str(r.storage_requirement),
    qualityCertified: true,
    pickupLocation: str(r.pickup_location),
    pickupWindow: str(r.pickup_window),
    collectionInstructions: DEFAULT_COLLECTION_NOTE,
    status: pick(LISTING_STATUS, r.status, 'listing status'),
  };
}

export function mapListingList(payload: unknown, inventoryPayload: unknown): Listing[] {
  const index = buildInventoryIndex(inventoryPayload);
  return readList(payload, 'listings').map(item => mapListing(item, index));
}

export function toListingBody(draft: ListingDraft): Record<string, unknown> {
  return {
    inventory_id: Number(draft.inventoryId),
    total_qty: draft.totalAvailableQty,
    unit: draft.unit,
    expiry_time: toDbDateTime(draft.expiryTime),
    storage_requirement: draft.storageReq,
    pickup_location: draft.pickupLocation,
    pickup_window: draft.pickupWindow,
  };
}

/* -------------------------------- requests --------------------------------- */

function mapRequestStatus(r: Raw): FoodRequest['status'] {
  switch (str(r.status)) {
    case 'PENDING':
      return 'Pending';
    case 'REJECTED':
      return 'Rejected';
    case 'COLLECTED':
      return 'Collected';
    case 'APPROVED':
      // Kitchen confirmed handover but the NGO has not confirmed receipt yet.
      return bool(r.confirmed_by_unit) && !bool(r.confirmed_by_charity) ? 'Handed Over' : 'Approved';
    default:
      throw new Error(`Unexpected request status "${str(r.status)}" received from the server.`);
  }
}

export function mapRequest(raw: unknown, index: InventoryIndex): FoodRequest {
  const r = rec(raw, 'request');
  const inv = index.get(str(r.inventory_id));
  return {
    id: str(r.request_id),
    listingId: str(r.listing_id),
    orgId: inv?.orgId ?? '',
    charityId: str(r.charity_org_id),
    charityName: str(r.ngo_name),
    itemName: str(r.item_name),
    quantityRequested: num(r.quantity_requested),
    unit: inv?.unit ?? '',
    submittedAt: str(r.created_at),
    requestedPickupTime: toLocalInput(r.pickup_time),
    status: mapRequestStatus(r),
    pickupCode: str(r.pickup_code) || null,
    confirmedByUnit: bool(r.confirmed_by_unit),
    confirmedByCharity: bool(r.confirmed_by_charity),
  };
}

export function mapRequestList(payload: unknown, inventoryPayload: unknown): FoodRequest[] {
  const index = buildInventoryIndex(inventoryPayload);
  return readList(payload, 'requests').map(item => mapRequest(item, index));
}

export function canConfirmReceipt(request: FoodRequest): boolean {
  return request.status === 'Handed Over' && !request.confirmedByCharity;
}

export function toRequestBody(draft: RequestDraft): Record<string, unknown> {
  return {
    listing_id: Number(draft.listingId),
    charity_org_id: Number(draft.charityId),
    quantity_requested: draft.quantityRequested,
    pickup_time: toDbDateTime(draft.requestedPickupTime),
  };
}

export function toRequestStatusBody(status: 'Approved' | 'Rejected'): Record<string, unknown> {
  return { status: status === 'Approved' ? 'APPROVED' : 'REJECTED' };
}