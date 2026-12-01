(() => {
  const DB_NAME = 'recyind-offline';
  const STORE = 'servicios-pendientes';
  const form = document.getElementById('service-form');
  if (!form || !window.indexedDB) return;

  const openDb = () => new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  const addPending = async (payload) => {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).add(payload);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  };

  const getPending = async () => {
    const db = await openDb();
    const items = await new Promise((resolve, reject) => {
      const request = db.transaction(STORE).objectStore(STORE).getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return items;
  };

  const removePending = async (id) => {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  };

  const toPayload = (formData) => ({
    fields: Object.fromEntries([...formData.entries()].filter(([, value]) => !(value instanceof File))),
    files: [...formData.entries()]
      .filter(([, value]) => value instanceof File && value.size)
      .map(([name, file]) => ({ name, file, filename: file.name, type: file.type })),
    capturedAt: new Date().toISOString(),
  });

  const toFormData = (item) => {
    const data = new FormData();
    Object.entries(item.fields).forEach(([key, value]) => data.append(key, value));
    data.set('fecha_servicio', item.capturedAt);
    item.files.forEach((entry) => data.append(entry.name, entry.file, entry.filename));
    return data;
  };

  const flush = async () => {
    if (!navigator.onLine) return;
    for (const item of await getPending()) {
      try {
        const response = await fetch('/servicios', { method: 'POST', body: toFormData(item), credentials: 'include' });
        if (response.redirected && response.url.includes('/login')) return;
        if (!response.ok) return;
        await removePending(item.id);
      } catch (_) { return; }
    }
  };

  form.addEventListener('submit', async (event) => {
    if (navigator.onLine) return;
    event.preventDefault();
    try {
      const formData = new FormData(form);
      await addPending(toPayload(formData));
      if ('serviceWorker' in navigator) navigator.serviceWorker.ready.then((registration) => registration.sync?.register('sync-services')).catch(() => {});
      await Swal.fire({ icon: 'info', iconColor: '#0b3b73', title: 'Servicio guardado sin conexión', text: 'La captura quedó guardada en este dispositivo y se enviará automáticamente al recuperar internet.', confirmButtonText: 'Entendido', confirmButtonColor: '#0b3b73' });
      form.reset();
      window.signaturePad?.clear();
    } catch (_) {
      Swal.fire({ icon: 'error', iconColor: '#b91c1c', title: 'No se pudo guardar', text: 'El navegador no permitió guardar la captura localmente.', confirmButtonText: 'Entendido', confirmButtonColor: '#0b3b73' });
    }
  });

  window.addEventListener('online', flush);
  flush();
})();
