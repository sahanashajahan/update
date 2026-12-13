// ============================================================================
// STITCHORA V1 — UTILITY HELPERS
// ============================================================================

const Utils = {
  formatCurrency(amount, symbol = '₹') {
    const num = Number(amount || 0);
    return `${symbol}${num.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  },

  formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },

  isOverdue(dateStr, status) {
    if (!dateStr || ['Completed', 'Cancelled'].includes(status)) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(dateStr);
    return due < today;
  },

  isUpcoming(dateStr, status) {
    if (!dateStr || ['Completed', 'Cancelled'].includes(status)) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const next3Days = new Date(today);
    next3Days.setDate(today.getDate() + 3);
    const due = new Date(dateStr);
    return due >= today && due <= next3Days;
  },

  getStatusBadgeClass(status) {
    const map = {
      'Pending': 'badge-pending',
      'Stitching': 'badge-stitching',
      'Trial': 'badge-trial',
      'Ready for Delivery': 'badge-ready',
      'Completed': 'badge-completed',
      'Cancelled': 'badge-cancelled'
    };
    return map[status] || 'badge-pending';
  },

  cleanPhoneForWhatsApp(phone) {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
    if (digits.length === 10) digits = `91${digits}`;
    return digits.length >= 8 && digits.length <= 15 ? digits : '';
  },

  buildWhatsAppUrl(phone, message) {
    const cleanPhone = this.cleanPhoneForWhatsApp(phone);
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
  },

  generateSlug(title) {
    const base = (title || 'collection')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const rand = Math.random().toString(36).substring(2, 7);
    return `${base}-${rand}`;
  },

  toast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  },

  setButtonLoading(button, isLoading, loadingText = 'Saving...') {
    if (!button) return;

    if (isLoading) {
      if (!button.classList.contains('is-loading')) {
        button.dataset.originalText = button.textContent;
        button.dataset.wasDisabled = String(button.disabled);
      }
      button.disabled = true;
      button.textContent = loadingText;
      button.classList.add('is-loading');
      button.setAttribute('aria-busy', 'true');
      return;
    }

    if (button.dataset.originalText !== undefined) {
      button.textContent = button.dataset.originalText;
      button.disabled = button.dataset.wasDisabled === 'true';
      delete button.dataset.originalText;
      delete button.dataset.wasDisabled;
    }
    button.classList.remove('is-loading');
    button.removeAttribute('aria-busy');
  },

  // Client-side image compression before uploading to Supabase Storage
  async compressImage(file, maxWidth = 1200, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              if (!blob) return reject(new Error('Image compression failed'));
              resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.webp'), { type: 'image/webp' }));
            },
            'image/webp',
            quality
          );
        };
        img.onerror = reject;
      };
      reader.onerror = reject;
    });
  }
};