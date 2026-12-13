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
    let digits = String(phone || '').replace(/\D/g, '').replace(/^0+/, '');
    if (digits.length === 10) return `91${digits}`;
    if (digits.length === 12 && digits.startsWith('91')) return digits;
    return '';
  },

  buildWhatsAppUrl(phone, message) {
    const cleanPhone = this.cleanPhoneForWhatsApp(phone);
    if (!cleanPhone) return '';
    return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(String(message ?? ''))}`;
  },

  appendLookbookLink(message, configuredUrl) {
    const lookbookUrl = String(configuredUrl || '').trim();
    const text = String(message ?? '');
    return lookbookUrl ? `${text.trimEnd()}\n\nExplore Our Collections: ${lookbookUrl}` : text;
  },

  buildUpiPaymentUrl(balance, upiId, boutiqueName) {
    const amount = Number(balance);
    const payeeId = String(upiId || '').trim();
    if (!Number.isFinite(amount) || amount <= 0 || !payeeId) return '';

    const payeeName = String(boutiqueName || '').trim() || 'Boutique';
    const params = new URLSearchParams({
      pa: payeeId,
      pn: payeeName,
      am: amount.toFixed(2),
      cu: 'INR'
    });
    return `upi://pay?${params.toString()}`;
  },

  appendUpiPaymentLink(message, balance, upiId, boutiqueName) {
    const upiUrl = this.buildUpiPaymentUrl(balance, upiId, boutiqueName);
    const text = String(message ?? '');
    return upiUrl ? `${text.trimEnd()}\n\nPay Now: ${upiUrl}` : text;
  },

  openWhatsApp(phone, message) {
    const cleanPhone = this.cleanPhoneForWhatsApp(phone);
    if (!cleanPhone) {
      this.toast('No valid 10-digit phone number is available for WhatsApp.', 'error');
      return null;
    }

    const url = this.buildWhatsAppUrl(cleanPhone, message);
    let whatsappWindow = null;
    try {
      whatsappWindow = window.open(url, '_blank');
      if (whatsappWindow) whatsappWindow.opener = null;
    } catch {
      whatsappWindow = null;
    }
    if (whatsappWindow) return whatsappWindow;

    this.copyWhatsAppFallback(cleanPhone, message);
    return null;
  },

  handleWhatsAppButton(button) {
    this.openWhatsApp(button.dataset.phone, button.dataset.message);
  },

  copyWhatsAppFallback(phone, message) {
    const text = `Phone: +${phone}\n\n${message}`;
    const notify = (copied) => {
      if (copied) {
        this.toast('WhatsApp did not open. The phone number and message were copied; paste them into WhatsApp.', 'info');
        return;
      }

      let promptOpened = false;
      try {
        promptOpened = typeof window.prompt === 'function'
          && window.prompt('WhatsApp could not open or copy automatically. Copy the phone number and message:', text) !== null;
      } catch {
        promptOpened = false;
      }
      this.toast(
        promptOpened
          ? 'WhatsApp did not open. Copy the phone number and message from the prompt into WhatsApp.'
          : 'WhatsApp did not open and automatic copying failed. Please retry or enter the phone number and message manually.',
        'error'
      );
    };
    const copyWithDocument = () => {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.left = '-9999px';
      document.body.appendChild(field);
      field.select();
      let copied = false;
      try {
        copied = Boolean(document.execCommand && document.execCommand('copy'));
      } catch {
        copied = false;
      } finally {
        field.remove();
      }
      return copied;
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        navigator.clipboard.writeText(text)
          .then(() => notify(true))
          .catch(() => notify(copyWithDocument()));
        return;
      } catch {
        notify(copyWithDocument());
        return;
      }
    }
    notify(copyWithDocument());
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