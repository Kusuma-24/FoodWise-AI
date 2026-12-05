import {
  mapInventoryList,
  mapListingList,
  mapOrganizationList,
  mapRequestList,
  readErrorMessage,
  toInventoryBody,
  toListingBody,
  toOrganizationBody,
  toOrganizationStatusBody,
  toRequestBody,
  toRequestStatusBody,
  type InventoryDraft,
  type ListingDraft,
  type RequestDraft,
} from './mappers';
import type { FoodRequest, InventoryItem, Listing, Organization } from '../App';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'Request failed';
}

function apiBaseUrl(): string {
  const base = import.meta.env.VITE_API_BASE_URL;
  if (!base) {
    throw new ApiError('VITE_API_BASE_URL is not configured.', 0);
  }
  return base.replace(/\/$/, '');
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    throw new ApiError(readErrorMessage(payload, response.status), response.status);
  }

  return payload;
}

export async function getOrganizations(): Promise<Organization[]> {
  return mapOrganizationList(await request('/api/organizations'));
}

export async function createOrganization(org: Omit<Organization, 'id'>): Promise<void> {
  await request('/api/organizations', {
    method: 'POST',
    body: JSON.stringify(toOrganizationBody(org)),
  });
}

export async function updateOrganizationStatus(id: string, status: Organization['status']): Promise<void> {
  await request(`/api/organizations/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify(toOrganizationStatusBody(status)),
  });
}

export async function getInventory(): Promise<InventoryItem[]> {
  const [inventory, listings] = await Promise.all([request('/api/inventory'), request('/api/listings')]);
  return mapInventoryList(inventory, listings);
}

export async function createInventory(draft: InventoryDraft): Promise<void> {
  await request('/api/inventory', {
    method: 'POST',
    body: JSON.stringify(toInventoryBody(draft)),
  });
}

export async function getListings(): Promise<Listing[]> {
  const [listings, inventory] = await Promise.all([request('/api/listings'), request('/api/inventory')]);
  return mapListingList(listings, inventory);
}

export async function createListing(draft: ListingDraft): Promise<void> {
  await request('/api/listings', {
    method: 'POST',
    body: JSON.stringify(toListingBody(draft)),
  });
}

export async function getRequests(): Promise<FoodRequest[]> {
  const [requests, inventory] = await Promise.all([request('/api/requests'), request('/api/inventory')]);
  return mapRequestList(requests, inventory);
}

export async function createRequest(draft: RequestDraft): Promise<void> {
  await request('/api/requests', {
    method: 'POST',
    body: JSON.stringify(toRequestBody(draft)),
  });
}

export async function updateRequestStatus(id: string, status: 'Approved' | 'Rejected'): Promise<void> {
  await request(`/api/requests/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: JSON.stringify(toRequestStatusBody(status)),
  });
}

export async function askCopilot(message: string, role: string): Promise<string> {
  const payload = await request('/api/ai/copilot', {
    method: 'POST',
    body: JSON.stringify({ message, role }),
  });
  const reply = (payload as { reply?: unknown } | null)?.reply;
  if (typeof reply !== 'string' || !reply.trim()) throw new Error('The assistant returned an empty reply.');
  return reply;
}