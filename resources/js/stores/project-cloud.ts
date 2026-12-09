import type { ProjectData } from './project-data';

// Thin fetch wrappers for the project API in routes/web.php. All calls send
// the Laravel CSRF token from the XSRF-TOKEN cookie and ask for JSON, so
// validation failures come back as JSON instead of a redirect.
export type CloudProject = { id: number; title: string; data: unknown; updated_at: string };

function csrfToken(): string | undefined {
    const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]*)/);
    return match ? decodeURIComponent(match[1]) : undefined;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    const token = csrfToken();
    if (token) headers.set('X-XSRF-TOKEN', token);
    if (init.body && !(init.body instanceof FormData)) headers.set('Content-Type', 'application/json');
    const response = await fetch(path, { ...init, headers, credentials: 'same-origin' });
    const payload = await response.json().catch(() => null) as { message?: string } | null;
    if (!response.ok) throw new Error(payload?.message ?? `Request failed (${response.status}).`);
    return payload as T;
}

export async function fetchLatestProject(): Promise<CloudProject | null> {
    const { project } = await request<{ project: CloudProject | null }>('/studio/projects/latest');
    return project;
}

export async function createCloudProject(data: ProjectData): Promise<CloudProject> {
    const { project } = await request<{ project: CloudProject }>('/studio/projects', {
        method: 'POST',
        body: JSON.stringify({ title: data.title, data }),
    });
    return project;
}

export async function updateCloudProject(id: number, data: ProjectData): Promise<CloudProject> {
    const { project } = await request<{ project: CloudProject }>(`/studio/projects/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ title: data.title, data }),
    });
    return project;
}

export async function uploadCloudNarration(id: number, file: File): Promise<{ url: string }> {
    const form = new FormData();
    form.append('audio', file);
    const headers = new Headers();
    headers.set('Accept', 'application/json');
    const token = csrfToken();
    if (token) headers.set('X-XSRF-TOKEN', token);
    const response = await fetch(`/studio/projects/${id}/narration`, {
        method: 'POST', body: form, headers, credentials: 'same-origin',
    });
    const payload = await response.json().catch(() => null) as { url?: string; message?: string } | null;
    if (!response.ok || !payload?.url) throw new Error(payload?.message ?? 'The narration could not be uploaded.');
    return { url: payload.url };
}
