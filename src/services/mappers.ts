import type { FoodRequest, InventoryItem, Listing, Organization } from '../App';

/**
 * Every backend JSON key belongs in this object and nowhere else.
 * Empty strings are unset TODOs. They are not guesses, and they are not read or sent.
 * When server/controllers and server/routes are available, replace each empty
 * string with the exact field name from those files.
 */
export const API_FIELDS = {
  /** TODO: wrapper key when a list response is not a bare JSON array. */
  list: '',
  /** TODO: key that carries a human-readable error string, if the API uses one. */
  errorMessage: '',
  organization: {
    id: '', // TODO
    name: '', // TODO
    type: '', // TODO
    location: '', // TODO
    status: '', // TODO
    contactPerson: '', // TODO
    email: '', // TODO
    phone: '', // TODO
    joinedDate: '', // TODO
    capacity: '', // TODO
  },
  inventory: {
    id: '', // TODO
    orgId: '', // TODO
    itemName: '', // TODO
    category: '', // TODO
    producedQty: '', // TODO
    expectedDemand: '', // TODO
    predictedSurplus: '', // TODO
    actualSurplus: '', // TODO
    unit: '', // TODO
    prepTime: '', // TODO
    expiryTime: '', // TODO
    storage: '', // TODO
    qualityStatus: '', // TODO
    redistributionStatus: '', // TODO
    isPublished: '', // TODO
    notes: '', // TODO
  },
  listing: {
    id: '', // TODO
    inventoryId: '', // TODO
    orgId: '', // TODO
    orgName: '', // TODO
    itemName: '', // TODO
    category: '', // TODO
    totalAvailableQty: '', // TODO
    remainingQty: '', // TODO
    unit: '', // TODO
    expiryTime: '', // TODO
    storageReq: '', // TODO
    qualityCertified: '', // TODO
    pickupLocation: '', // TODO
    pickupWindow: '', // TODO
    collectionInstructions: '', // TODO
    status: '', // TODO
  },
  request: {
    id: '', // TODO
    listingId: '', // TODO
    orgId: '', // TODO
    charityId: '', // TODO
    charityName: '', // TODO
    itemName: '', // TODO
    quantityRequested: '', // TODO
    unit: '', // TODO
    submittedAt: '', // TODO
    requestedPickupTime: '', // TODO
    status: '', // TODO
    pickupCode: '', // TODO — display this value; do not generate a code in the UI
    confirmedByUnit: '', // TODO
    confirmedByCharity: '', // TODO
  },
} as const;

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

const ORG_TYPES = ['Processing Unit', 'NGO / Charity'] as const;
const ORG_STATUSES = ['Verified', 'Pending Verification', 'Suspended'] as const;
const CATEGORIES = ['Cooked Meals', 'Bakery', 'Dairy', 'Raw Produce'] as const;
const QUALITY_STATUSES = ['Passed', 'Requires Attention', 'Pending inspection'] as const;
const REDISTRIBUTION_STATUSES = ['Eligible', 'Ineligible', 'Published'] as const;
const LISTING_STATUSES = ['Active', 'Completed', 'Expired'] as const;
const REQUEST_STATUSES = ['Pending', 'Approved', 'Handed Over', 'Collected', 'Rejected', 'Cancelled'] as const;

function asRecord(raw: unknown, label: string): Record<string, unknown> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    return raw as Record<string, unknown>;
  }
  throw new Error(`TODO: expected an object for ${label}. Map the response in src/services/mappers.ts.`);
}

function todoField(label: string): Error {
  return new Error(
    `TODO: backend field for ${label} is unknown. Set it in src/services/mappers.ts. No field name was guessed.`
  );
}

function readRaw(record: Record<string, unknown>, key: string, label: string): unknown {
  if (!key) throw todoField(label);
  return record[key];
}

function readString(record: Record<string, unknown>, key: string, label: string): string {
  const value = readRaw(record, key, label);
  if (value == null) return '';
  return String(value);
}

function readNumber(record: Record<string, unknown>, key: string, label: string): number {
  const value = readRaw(record, key, label);
  if (value == null || value === '') return 0;
  const numberValue = typeof value === 'number' ? value : Number(value);
  if (Number.isNaN(numberValue)) {
    throw new Error(`TODO: ${label} was not a number. Confirm the backend value in src/services/mappers.ts.`);
  }
  return numberValue;
}

function readBoolean(record: Record<string, unknown>, key: string, label: string): boolean {
  const value = readRaw(record, key, label);
  if (typeof value === 'boolean') return value;
  if (value == null) return false;
  throw new Error(`TODO: ${label} was not a boolean. Confirm the backend value in src/services/mappers.ts.`);
}

function readEnum<T extends string>(
  record: Record<string, unknown>,
  key: string,
  label: string,
  allowed: readonly T[]
): T {
  const value = readString(record, key, label);
  if ((allowed as readonly string[]).includes(value)) return value as T;
  throw new Error(
    `TODO: backend value "${value}" for ${label} does not match the frontend options (${allowed.join(', ')}). Map it in src/services/mappers.ts.`
  );
}

export function readList(payload: unknown, resource: string): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (payload && typeof payload === 'object') {
    const wrapperKey = API_FIELDS.list;
    if (!wrapperKey) {
      throw new Error(
        `TODO: GET /api/${resource} did not return a bare array. Set API_FIELDS.list in src/services/mappers.ts to the response wrapper key. No wrapper name was guessed.`
      );
    }
    const wrapped = (payload as Record<string, unknown>)[wrapperKey];
    if (Array.isArray(wrapped)) return wrapped;
    throw new Error(`TODO: API_FIELDS.list ("${wrapperKey}") was not an array on the ${resource} response.`);
  }
  throw new Error(`TODO: unexpected ${resource} response shape. Map it in src/services/mappers.ts.`);
}

export function readErrorMessage(payload: unknown, status: number): string {
  if (typeof payload === 'string' && payload.trim()) return payload.trim();
  const key = API_FIELDS.errorMessage;
  if (key && payload && typeof payload === 'object') {
    const value = (payload as Record<string, unknown>)[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return `Request failed (${status})`;
}

function buildBody(entries: Array<[string, unknown, string]>): Record<string, unknown> {
  const missing = entries.filter(([key]) => !key).map(([, , label]) => label);
  if (missing.length > 0) {
    throw new Error(
      `TODO: backend field names are unknown for: ${missing.join(', ')}. Set them in src/services/mappers.ts. The request was not sent.`
    );
  }
  const body: Record<string, unknown> = {};
  for (const [key, value] of entries) {
    body[key] = value;
  }
  return body;
}

export function mapOrganization(raw: unknown): Organization {
  const record = asRecord(raw, 'organization');
  const phone = readString(record, API_FIELDS.organization.phone, 'organization.phone');
  const capacity = readString(record, API_FIELDS.organization.capacity, 'organization.capacity');
  return {
    id: readString(record, API_FIELDS.organization.id, 'organization.id'),
    name: readString(record, API_FIELDS.organization.name, 'organization.name'),
    type: readEnum(record, API_FIELDS.organization.type, 'organization.type', ORG_TYPES),
    location: readString(record, API_FIELDS.organization.location, 'organization.location'),
    status: readEnum(record, API_FIELDS.organization.status, 'organization.status', ORG_STATUSES),
    contactPerson: readString(record, API_FIELDS.organization.contactPerson, 'organization.contactPerson'),
    email: readString(record, API_FIELDS.organization.email, 'organization.email'),
    phone: phone || undefined,
    joinedDate: readString(record, API_FIELDS.organization.joinedDate, 'organization.joinedDate'),
    capacity: capacity || undefined,
  };
}

export function mapOrganizationList(payload: unknown): Organization[] {
  return readList(payload, 'organizations').map(mapOrganization);
}

export function toOrganizationBody(org: Omit<Organization, 'id'>): Record<string, unknown> {
  return buildBody([
    [API_FIELDS.organization.name, org.name, 'organization.name'],
    [API_FIELDS.organization.type, org.type, 'organization.type'],
    [API_FIELDS.organization.location, org.location, 'organization.location'],
    [API_FIELDS.organization.status, org.status, 'organization.status'],
    [API_FIELDS.organization.contactPerson, org.contactPerson, 'organization.contactPerson'],
    [API_FIELDS.organization.email, org.email, 'organization.email'],
    [API_FIELDS.organization.phone, org.phone ?? '', 'organization.phone'],
    [API_FIELDS.organization.joinedDate, org.joinedDate, 'organization.joinedDate'],
    [API_FIELDS.organization.capacity, org.capacity ?? '', 'organization.capacity'],
  ]);
}

export function toOrganizationStatusBody(status: Organization['status']): Record<string, unknown> {
  // TODO: confirm the status strings the backend accepts. The frontend status is forwarded once the key is set.
  return buildBody([[API_FIELDS.organization.status, status, 'organization.status']]);
}

export function mapInventory(raw: unknown): InventoryItem {
  const record = asRecord(raw, 'inventory');
  return {
    id: readString(record, API_FIELDS.inventory.id, 'inventory.id'),
    orgId: readString(record, API_FIELDS.inventory.orgId, 'inventory.orgId'),
    itemName: readString(record, API_FIELDS.inventory.itemName, 'inventory.itemName'),
    category: readEnum(record, API_FIELDS.inventory.category, 'inventory.category', CATEGORIES),
    producedQty: readNumber(record, API_FIELDS.inventory.producedQty, 'inventory.producedQty'),
    expectedDemand: readNumber(record, API_FIELDS.inventory.expectedDemand, 'inventory.expectedDemand'),
    predictedSurplus: readNumber(record, API_FIELDS.inventory.predictedSurplus, 'inventory.predictedSurplus'),
    actualSurplus: readNumber(record, API_FIELDS.inventory.actualSurplus, 'inventory.actualSurplus'),
    unit: readString(record, API_FIELDS.inventory.unit, 'inventory.unit'),
    prepTime: readString(record, API_FIELDS.inventory.prepTime, 'inventory.prepTime'),
    expiryTime: readString(record, API_FIELDS.inventory.expiryTime, 'inventory.expiryTime'),
    storage: readString(record, API_FIELDS.inventory.storage, 'inventory.storage'),
    qualityStatus: readEnum(record, API_FIELDS.inventory.qualityStatus, 'inventory.qualityStatus', QUALITY_STATUSES),
    redistributionStatus: readEnum(
      record,
      API_FIELDS.inventory.redistributionStatus,
      'inventory.redistributionStatus',
      REDISTRIBUTION_STATUSES
    ),
    isPublished: readBoolean(record, API_FIELDS.inventory.isPublished, 'inventory.isPublished'),
    notes: readString(record, API_FIELDS.inventory.notes, 'inventory.notes'),
  };
}

export function mapInventoryList(payload: unknown): InventoryItem[] {
  return readList(payload, 'inventory').map(mapInventory);
}

export function toInventoryBody(draft: InventoryDraft): Record<string, unknown> {
  return buildBody([
    [API_FIELDS.inventory.orgId, draft.orgId, 'inventory.orgId'],
    [API_FIELDS.inventory.itemName, draft.itemName, 'inventory.itemName'],
    [API_FIELDS.inventory.category, draft.category, 'inventory.category'],
    [API_FIELDS.inventory.producedQty, draft.producedQty, 'inventory.producedQty'],
    [API_FIELDS.inventory.expectedDemand, draft.expectedDemand, 'inventory.expectedDemand'],
    [API_FIELDS.inventory.predictedSurplus, draft.predictedSurplus, 'inventory.predictedSurplus'],
    [API_FIELDS.inventory.actualSurplus, draft.actualSurplus, 'inventory.actualSurplus'],
    [API_FIELDS.inventory.unit, draft.unit, 'inventory.unit'],
    [API_FIELDS.inventory.prepTime, draft.prepTime, 'inventory.prepTime'],
    [API_FIELDS.inventory.expiryTime, draft.expiryTime, 'inventory.expiryTime'],
    [API_FIELDS.inventory.storage, draft.storage, 'inventory.storage'],
    [API_FIELDS.inventory.qualityStatus, draft.qualityStatus, 'inventory.qualityStatus'],
    [API_FIELDS.inventory.notes, draft.notes, 'inventory.notes'],
  ]);
}

export function mapListing(raw: unknown): Listing {
  const record = asRecord(raw, 'listing');
  return {
    id: readString(record, API_FIELDS.listing.id, 'listing.id'),
    inventoryId: readString(record, API_FIELDS.listing.inventoryId, 'listing.inventoryId'),
    orgId: readString(record, API_FIELDS.listing.orgId, 'listing.orgId'),
    orgName: readString(record, API_FIELDS.listing.orgName, 'listing.orgName'),
    itemName: readString(record, API_FIELDS.listing.itemName, 'listing.itemName'),
    category: readEnum(record, API_FIELDS.listing.category, 'listing.category', CATEGORIES),
    totalAvailableQty: readNumber(record, API_FIELDS.listing.totalAvailableQty, 'listing.totalAvailableQty'),
    remainingQty: readNumber(record, API_FIELDS.listing.remainingQty, 'listing.remainingQty'),
    unit: readString(record, API_FIELDS.listing.unit, 'listing.unit'),
    expiryTime: readString(record, API_FIELDS.listing.expiryTime, 'listing.expiryTime'),
    storageReq: readString(record, API_FIELDS.listing.storageReq, 'listing.storageReq'),
    qualityCertified: readBoolean(record, API_FIELDS.listing.qualityCertified, 'listing.qualityCertified'),
    pickupLocation: readString(record, API_FIELDS.listing.pickupLocation, 'listing.pickupLocation'),
    pickupWindow: readString(record, API_FIELDS.listing.pickupWindow, 'listing.pickupWindow'),
    collectionInstructions: readString(record, API_FIELDS.listing.collectionInstructions, 'listing.collectionInstructions'),
    status: readEnum(record, API_FIELDS.listing.status, 'listing.status', LISTING_STATUSES),
  };
}

export function mapListingList(payload: unknown): Listing[] {
  return readList(payload, 'listings').map(mapListing);
}

export function toListingBody(draft: ListingDraft): Record<string, unknown> {
  return buildBody([
    [API_FIELDS.listing.inventoryId, draft.inventoryId, 'listing.inventoryId'],
    [API_FIELDS.listing.orgId, draft.orgId, 'listing.orgId'],
    [API_FIELDS.listing.orgName, draft.orgName, 'listing.orgName'],
    [API_FIELDS.listing.itemName, draft.itemName, 'listing.itemName'],
    [API_FIELDS.listing.category, draft.category, 'listing.category'],
    [API_FIELDS.listing.totalAvailableQty, draft.totalAvailableQty, 'listing.totalAvailableQty'],
    [API_FIELDS.listing.remainingQty, draft.remainingQty, 'listing.remainingQty'],
    [API_FIELDS.listing.unit, draft.unit, 'listing.unit'],
    [API_FIELDS.listing.expiryTime, draft.expiryTime, 'listing.expiryTime'],
    [API_FIELDS.listing.storageReq, draft.storageReq, 'listing.storageReq'],
    [API_FIELDS.listing.qualityCertified, draft.qualityCertified, 'listing.qualityCertified'],
    [API_FIELDS.listing.pickupLocation, draft.pickupLocation, 'listing.pickupLocation'],
    [API_FIELDS.listing.pickupWindow, draft.pickupWindow, 'listing.pickupWindow'],
    [API_FIELDS.listing.collectionInstructions, draft.collectionInstructions, 'listing.collectionInstructions'],
    [API_FIELDS.listing.status, draft.status, 'listing.status'],
  ]);
}

export function mapRequest(raw: unknown): FoodRequest {
  const record = asRecord(raw, 'request');
  const pickupCode = readString(record, API_FIELDS.request.pickupCode, 'request.pickupCode');
  return {
    id: readString(record, API_FIELDS.request.id, 'request.id'),
    listingId: readString(record, API_FIELDS.request.listingId, 'request.listingId'),
    orgId: readString(record, API_FIELDS.request.orgId, 'request.orgId'),
    charityId: readString(record, API_FIELDS.request.charityId, 'request.charityId'),
    charityName: readString(record, API_FIELDS.request.charityName, 'request.charityName'),
    itemName: readString(record, API_FIELDS.request.itemName, 'request.itemName'),
    quantityRequested: readNumber(record, API_FIELDS.request.quantityRequested, 'request.quantityRequested'),
    unit: readString(record, API_FIELDS.request.unit, 'request.unit'),
    submittedAt: readString(record, API_FIELDS.request.submittedAt, 'request.submittedAt'),
    requestedPickupTime: readString(record, API_FIELDS.request.requestedPickupTime, 'request.requestedPickupTime'),
    status: readEnum(record, API_FIELDS.request.status, 'request.status', REQUEST_STATUSES),
    pickupCode: pickupCode || null,
    confirmedByUnit: readBoolean(record, API_FIELDS.request.confirmedByUnit, 'request.confirmedByUnit'),
    confirmedByCharity: readBoolean(record, API_FIELDS.request.confirmedByCharity, 'request.confirmedByCharity'),
  };
}

export function mapRequestList(payload: unknown): FoodRequest[] {
  return readList(payload, 'requests').map(mapRequest);
}

export function toRequestBody(draft: RequestDraft): Record<string, unknown> {
  return buildBody([
    [API_FIELDS.request.listingId, draft.listingId, 'request.listingId'],
    [API_FIELDS.request.orgId, draft.orgId, 'request.orgId'],
    [API_FIELDS.request.charityId, draft.charityId, 'request.charityId'],
    [API_FIELDS.request.charityName, draft.charityName, 'request.charityName'],
    [API_FIELDS.request.itemName, draft.itemName, 'request.itemName'],
    [API_FIELDS.request.quantityRequested, draft.quantityRequested, 'request.quantityRequested'],
    [API_FIELDS.request.unit, draft.unit, 'request.unit'],
    [API_FIELDS.request.submittedAt, draft.submittedAt, 'request.submittedAt'],
    [API_FIELDS.request.requestedPickupTime, draft.requestedPickupTime, 'request.requestedPickupTime'],
  ]);
}

export function toRequestStatusBody(status: 'Approved' | 'Rejected'): Record<string, unknown> {
  // TODO: confirm the status strings the backend accepts. The frontend status is forwarded once the key is set.
  return buildBody([[API_FIELDS.request.status, status, 'request.status']]);
}
