const CLOUD_KEY = 'rb_cloud_session_v1';

export const cloudSync = {
  getSession() {
    try {
      const raw = localStorage.getItem(CLOUD_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  clearSession() {
    localStorage.removeItem(CLOUD_KEY);
  },

  async checkBackendAvailable() {
    try {
      const res = await fetch('./api/health', { cache: 'no-store' });
      if (!res.ok) return { available: false };
      const data = await res.json();
      return { available: data?.status === 'ok', d1_bound: Boolean(data?.d1_bound), env: data?.env || 'local' };
    } catch {
      return { available: false };
    }
  },

  async optIn() {
    const res = await fetch('./api/auth/guest-opt-in', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ consent_accepted: true, consent_version: '2026-12-v1' })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengaktifkan sinkronisasi.');
    localStorage.setItem(CLOUD_KEY, JSON.stringify({
      user_id: data.user_id,
      token: data.token,
      expires_at: data.expires_at,
      last_synced_at: null
    }));
    return data;
  },

  async pushSnapshot(storage, { force = false } = {}) {
    const session = this.getSession();
    if (!session?.token) throw new Error('Sinkronisasi belum diaktifkan.');
    const snapshot = await storage.exportBackup();
    const res = await fetch('./api/sync/push', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.token}`
      },
      body: JSON.stringify({
        client_updated_at: snapshot.exported_at,
        force,
        snapshot
      })
    });
    const data = await res.json();
    if (res.status === 409) {
      return { conflict: true, ...data };
    }
    if (!res.ok) throw new Error(data.error || 'Gagal mengirim data sinkronisasi.');
    session.last_synced_at = data.server_updated_at;
    localStorage.setItem(CLOUD_KEY, JSON.stringify(session));
    return { conflict: false, ...data };
  },

  async pullSnapshot(storage) {
    const session = this.getSession();
    if (!session?.token) throw new Error('Sinkronisasi belum diaktifkan.');
    const res = await fetch('./api/sync/pull', {
      headers: { Authorization: `Bearer ${session.token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Gagal mengambil data sinkronisasi.');
    if (data.has_snapshot && data.snapshot) {
      await storage.importBackup(data.snapshot);
      session.last_synced_at = data.server_updated_at;
      localStorage.setItem(CLOUD_KEY, JSON.stringify(session));
      return { restored: true, server_updated_at: data.server_updated_at };
    }
    return { restored: false };
  },

  async deleteCloudAccount() {
    const session = this.getSession();
    if (!session?.token) return;
    const res = await fetch('./api/account', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${session.token}` }
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Gagal menghapus data cloud.');
    }
    this.clearSession();
  }
};
