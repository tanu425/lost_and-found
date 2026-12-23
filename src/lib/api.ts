import type {
  AdminItem,
  ApiResponse,
  CampusItem,
  CreateItemPayload,
  ItemStatus,
} from '../types';

const RAW_API_URL = (import.meta.env.VITE_API_URL ?? '').trim();

export function getApiUrl(): string | null {
  if (!RAW_API_URL) return null;
  try {
    const parsed = new URL(RAW_API_URL);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function isApiConfigured(): boolean {
  return getApiUrl() !== null;
}

interface PostOptions {
  signal?: AbortSignal;
}

async function postJson<T>(
  payload: Record<string, unknown>,
  options: PostOptions = {},
): Promise<ApiResponse<T>> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    return {
      ok: false,
      error: 'API URL is missing. Please set VITE_API_URL in your environment.',
    };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      error: 'You appear to be offline. Check your connection and try again.',
    };
  }

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
      },
      body: JSON.stringify(payload),
      signal: options.signal,
    });

    const text = await response.text();
    let data: ApiResponse<T>;
    try {
      data = JSON.parse(text) as ApiResponse<T>;
    } catch {
      return {
        ok: false,
        error: 'Received an unexpected response from the server. Please try again.',
      };
    }

    if (!response.ok) {
      return {
        ok: false,
        error: data?.error || `Request failed (${response.status}). Please try again.`,
      };
    }

    if (typeof data?.ok !== 'boolean') {
      return {
        ok: false,
        error: 'Invalid server response format. Please try again.',
      };
    }

    return data;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return {
        ok: false,
        error: 'You appear to be offline. Check your connection and try again.',
      };
    }
    return {
      ok: false,
      error: 'Could not reach the campus server. Please check your connection and try again.',
    };
  }
}

function normalizeItem(raw: Partial<CampusItem>): CampusItem {
  const comments = Array.isArray(raw.comments)
    ? raw.comments.map((c) => ({
        id: String(c?.id ?? ''),
        name: String(c?.name ?? 'Anonymous'),
        text: String(c?.text ?? ''),
        createdAt: String(c?.createdAt ?? ''),
      }))
    : [];

  return {
    id: String(raw.id ?? ''),
    type: raw.type === 'found' ? 'found' : 'lost',
    title: String(raw.title ?? ''),
    category: String(raw.category ?? 'Other'),
    description: String(raw.description ?? ''),
    location: String(raw.location ?? 'Other'),
    date: String(raw.date ?? ''),
    name: String(raw.name ?? ''),
    email: String(raw.email ?? ''),
    phone: String(raw.phone ?? ''),
    holding: raw.holding === 'with_me' || raw.holding === 'submitted' ? raw.holding : '',
    place: String(raw.place ?? ''),
    department: String(raw.department ?? ''),
    photo: String(raw.photo ?? ''),
    status: raw.status === 'returned' || raw.status === 'hidden' ? raw.status : 'open',
    createdAt: String(raw.createdAt ?? ''),
    likes: Number.isFinite(Number(raw.likes)) ? Number(raw.likes) : 0,
    liked: Boolean(raw.liked),
    comments,
  };
}

function normalizeAdminItem(raw: Partial<AdminItem>): AdminItem {
  const base = normalizeItem(raw);
  const comments = Array.isArray(raw.comments)
    ? raw.comments.map((c) => ({
        id: String(c?.id ?? ''),
        name: String(c?.name ?? 'Anonymous'),
        text: String(c?.text ?? ''),
        createdAt: String(c?.createdAt ?? ''),
        studentId: c?.studentId ? String(c.studentId) : '',
      }))
    : [];

  return {
    ...base,
    studentId: raw.studentId ? String(raw.studentId) : '',
    flags: Number.isFinite(Number(raw.flags)) ? Number(raw.flags) : 0,
    comments,
  };
}

export const api = {
  async login(studentId: string): Promise<ApiResponse> {
    return postJson({ action: 'login', studentId });
  },

  async list(studentId: string, options?: PostOptions): Promise<ApiResponse<CampusItem>> {
    const res = await postJson<CampusItem>({ action: 'list', studentId }, options);
    if (res.ok && Array.isArray(res.items)) {
      return { ...res, items: res.items.map(normalizeItem) };
    }
    return res;
  },

  async create(studentId: string, payload: CreateItemPayload): Promise<ApiResponse<CampusItem>> {
    return postJson<CampusItem>({
      action: 'create',
      studentId,
      code: payload.code,
      type: payload.type,
      title: payload.title,
      category: payload.category,
      description: payload.description,
      location: payload.location,
      date: payload.date,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      pin: payload.pin,
      image: payload.image,
      holding: payload.type === 'found' ? payload.holding ?? '' : '',
      place: payload.type === 'found' ? payload.place ?? '' : '',
      department: payload.type === 'found' ? payload.department ?? '' : '',
    });
  },

  async like(studentId: string, id: string): Promise<ApiResponse> {
    return postJson({ action: 'like', studentId, id });
  },

  async comment(
    studentId: string,
    id: string,
    name: string,
    text: string,
  ): Promise<ApiResponse> {
    return postJson({ action: 'comment', studentId, id, name, text });
  },

  async report(studentId: string, id: string): Promise<ApiResponse> {
    return postJson({ action: 'report', studentId, id });
  },

  async resolve(studentId: string, id: string, pin: string): Promise<ApiResponse> {
    return postJson({ action: 'resolve', studentId, id, pin });
  },

  async notify(
    studentId: string,
    id: string,
    name: string,
    email: string,
    text: string,
  ): Promise<ApiResponse> {
    return postJson({ action: 'notify', studentId, id, name, email, text });
  },

  async adminList(key: string, options?: PostOptions): Promise<ApiResponse<AdminItem>> {
    const res = await postJson<AdminItem>({ action: 'adminList', key }, options);
    if (res.ok && Array.isArray(res.items)) {
      return { ...res, items: res.items.map(normalizeAdminItem) };
    }
    return res;
  },

  async adminStatus(key: string, id: string, status: ItemStatus): Promise<ApiResponse> {
    return postJson({ action: 'adminStatus', key, id, status });
  },

  async adminDelete(key: string, id: string): Promise<ApiResponse> {
    return postJson({ action: 'adminDelete', key, id });
  },

  async adminDeleteComment(key: string, id: string): Promise<ApiResponse> {
    return postJson({ action: 'adminDeleteComment', key, id });
  },
};
