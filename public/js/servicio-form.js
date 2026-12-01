(() => {
  const empresa = document.getElementById('empresa_id');
  const planta = document.getElementById('planta_id');
  const canvas = document.getElementById('signature-pad');
  const firmaInput = document.getElementById('firma_data_url');
  const clearBtn = document.getElementById('clear-signature');
  const form = document.getElementById('service-form');
  const submitBtn = document.getElementById('submit-service');
  let isSubmitting = false;
  const catalogKey = 'recyind-catalogo-plantas-v1';
  const saveCatalog = (items) => {
    if (items?.length) localStorage.setItem(catalogKey, JSON.stringify(items));
  };
  const readCatalog = () => {
    try { return JSON.parse(localStorage.getItem(catalogKey) || '[]'); } catch (_) { return []; }
  };
  saveCatalog(Array.isArray(window.catalogoPlantasInicial) ? window.catalogoPlantasInicial : []);

  const resizeCanvas = () => {
    if (!canvas) return;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * ratio;
    canvas.height = 220 * ratio;
    canvas.getContext('2d').scale(ratio, ratio);
    window.signaturePad?.clear();
  };

  if (canvas && window.SignaturePad) {
    window.signaturePad = new SignaturePad(canvas, {
      minWidth: 1,
      maxWidth: 2.5,
      penColor: '#0b3b73',
      backgroundColor: 'rgba(255,255,255,1)',
    });
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    clearBtn?.addEventListener('click', () => window.signaturePad.clear());
  }

  empresa?.addEventListener('change', async () => {
    planta.innerHTML = '<option value="">Sin planta / ubicación específica</option>';
    if (!empresa.value) return;
    let items = [];
    if (navigator.onLine) {
      try {
        const res = await fetch(`/api/plantas?empresa_id=${encodeURIComponent(empresa.value)}`);
        if (res.ok) items = await res.json();
      } catch (_) { /* usa el catálogo local */ }
    }
    if (!items.length) items = readCatalog().filter((item) => String(item.empresa_id) === String(empresa.value));
    for (const p of items) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.nombre;
      planta.appendChild(opt);
    }
  });

  form?.addEventListener('submit', (e) => {
    if (isSubmitting) {
      e.preventDefault();
      return;
    }
    if (!window.signaturePad || window.signaturePad.isEmpty()) {
      e.preventDefault();
      Swal.fire({
        icon: 'warning',
        iconColor: '#2fa36b',
        title: 'Firma pendiente',
        text: 'Solicita la firma de quien recibe antes de finalizar el servicio.',
        confirmButtonText: 'Entendido',
        confirmButtonColor: '#0b3b73',
      });
      return;
    }
    firmaInput.value = window.signaturePad.toDataURL('image/png');
    isSubmitting = true;
    e.preventDefault();
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('opacity-75', 'cursor-wait');
      submitBtn.innerHTML = '<i class="bi bi-arrow-repeat animate-spin"></i> Guardando servicio...';
    }
    if (navigator.onLine) {
      requestAnimationFrame(() => window.setTimeout(() => form.submit(), 80));
    }
  });
})();
