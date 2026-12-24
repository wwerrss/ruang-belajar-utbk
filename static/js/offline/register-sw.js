export function initOfflineSupport() {
  const pill = document.getElementById('network-status');
  const updateStatus = () => {
    if (!pill) return;
    const offline = !navigator.onLine;
    pill.classList.toggle('is-offline', offline);
    const label = pill.querySelector('span:last-child');
    if (label) label.textContent = offline ? 'Offline (lokal)' : 'Online';
  };
  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
  updateStatus();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Service Worker opsional jika dijalankan pada environment yang membatasi SW
    });
  }
}
