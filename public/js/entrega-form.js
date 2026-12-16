(() => {
  const empresa = document.getElementById('entrega_empresa_id');
  const planta = document.getElementById('entrega_planta_id');
  const canvas = document.getElementById('entrega-signature-pad');
  const firmaInput = document.getElementById('entrega_firma_data_url');
  const clearBtn = document.getElementById('clear-entrega-signature');
  const form = document.getElementById('entrega-form');
  const submitBtn = document.getElementById('submit-entrega');
  let isSubmitting = false;
  const initialPlants = Array.isArray(window.entregaPlantasInicial) ? window.entregaPlantasInicial : [];

  const resizeCanvas = () => {
    if (!canvas) return;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * ratio;
    canvas.height = 220 * ratio;
    canvas.getContext('2d').scale(ratio, ratio);
    window.entregaSignaturePad?.clear();
  };

  if (canvas && window.SignaturePad) {
    window.entregaSignaturePad = new SignaturePad(canvas, {
      minWidth: 1,
      maxWidth: 2.5,
      penColor: '#0b3b73',
      backgroundColor: 'rgba(255,255,255,1)',
    });
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    clearBtn?.addEventListener('click', () => window.entregaSignaturePad.clear());
  }

  empresa?.addEventListener('change', async () => {
    planta.innerHTML = '<option value="">Sin planta / ubicación específica</option>';
    if (!empresa.value) return;
    let items = [];
    if (navigator.onLine) {
      try {
        const response = await fetch(`/api/plantas?empresa_id=${encodeURIComponent(empresa.value)}`);
        if (response.ok) items = await response.json();
      } catch (_) { /* usa el catálogo incluido en la página */ }
    }
    if (!items.length) items = initialPlants.filter((item) => String(item.empresa_id) === String(empresa.value));
    items.forEach((item) => {
      const option = document.createElement('option');
      option.value = item.id;
      option.textContent = item.nombre;
      planta.appendChild(option);
    });
  });

  const fecha = document.getElementById('fecha_hora_ingreso');
  if (fecha && !fecha.value) {
    const now = new Date();
    fecha.value = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  form?.addEventListener('submit', (event) => {
    if (isSubmitting) { event.preventDefault(); return; }
    if (!window.entregaSignaturePad || window.entregaSignaturePad.isEmpty()) {
      event.preventDefault();
      Swal.fire({ icon: 'warning', iconColor: '#2fa36b', title: 'Firma pendiente', text: 'Solicita la firma de quien recibe antes de registrar la entrega.', confirmButtonText: 'Entendido', confirmButtonColor: '#0b3b73' });
      return;
    }
    firmaInput.value = window.entregaSignaturePad.toDataURL('image/png');
    isSubmitting = true;
    event.preventDefault();
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('opacity-75', 'cursor-wait');
      submitBtn.innerHTML = '<i class="bi bi-arrow-repeat animate-spin"></i> Guardando entrega...';
    }
    requestAnimationFrame(() => window.setTimeout(() => form.submit(), 80));
  });
})();
