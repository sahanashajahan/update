// ============================================================================
// STITCHORA V1 — DIGITAL LOOKBOOKS, SUBSCRIPTION & SUPER ADMIN PANEL
// ============================================================================

const LookbookAdmin = {
  lookbooks: [],
  lookbookItems: [],
  adminSubscriptions: [],
  paymentQrPreviewUrl: null,
  subscriptionPaymentQrPreviewUrl: null,
  subscriptionPaymentSettings: null,
  subscriptionPlanRequests: [],
  subscriptionPlans: [
    {
      id: 'starter',
      name: 'Starter Plan',
      price: '149',
      amount: 149,
      description: 'Everything you need to run your boutique day to day.',
      features: [
        'Unlimited Customers & Orders',
        '2 Active Lookbooks',
        'Up to 20 Items per Lookbook (40 Total)',
        'Show/Hide Product Prices',
        '40 WhatsApp Reminders/month',
        'Upcoming/Ready/Overdue Templates',
        'One-Click WhatsApp Share Link (Zero API Cost)',
        'Dedicated Lookbook Shareable Link',
        'Manual Admin Activation'
      ]
    },
    {
      id: 'growth',
      name: 'Growth Plan',
      price: '299',
      amount: 299,
      description: 'More room to grow, with priority support included.',
      featured: true,
      features: [
        'Unlimited Customers & Orders',
        '6 Active Lookbooks',
        'Up to 50 Items per Lookbook (300 Total)',
        'Show/Hide Product Prices',
        '200 WhatsApp Reminders/month',
        'Upcoming/Ready/Overdue Templates',
        'One-Click WhatsApp Share Link (Zero API Cost)',
        'Dedicated Lookbook Shareable Link',
        'Priority Customer Support',
        'Manual Admin Activation'
      ]
    },
    {
      id: 'lookbook_extension',
      name: 'Add-On Booster',
      subtitle: 'Lookbook Extension Pack',
      price: '49',
      amount: 49,
      description: 'Add more designs to any of your lookbooks.',
      features: [
        '+10 Extra Items inside any Lookbook',
        'Monthly extension pack',
        'Manual Admin Activation'
      ]
    }
  ],

  async loadLookbooks() {
    const bId = Auth.state.boutique?.id;
    if (!bId) return;

    const [lbRes, itemRes] = await Promise.all([
      sb.from('lookbooks').select('*').eq('boutique_id', bId).order('created_at', { ascending: false }),
      sb.from('lookbook_items').select('*').eq('boutique_id', bId).order('sort_order', { ascending: true })
    ]);

    this.lookbooks = lbRes.data || [];
    this.lookbookItems = itemRes.data || [];
  },

  // ==========================================================================
  // 1. DIGITAL LOOKBOOKS VIEW
  // ==========================================================================
  async renderLookbooksView() {
    await this.loadLookbooks();
    const sub = Auth.getSubscriptionSummary();
    const sym = Auth.state.boutique?.currency_symbol || '₹';
    const activeCount = this.lookbooks.filter(l => l.is_active).length;

    document.getElementById('topbar-actions').innerHTML = Auth.can('can_manage_lookbooks')
      ? `<button class="btn btn-primary btn-sm" onclick="LookbookAdmin.openCreateLookbookModal()">+ Create Lookbook</button>`
      : '';

    document.getElementById('content-area').innerHTML = `
      <div class="card" style="margin-bottom:20px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
          <div>
            <h3>Your Lookbook Quota</h3>
            <p class="text-muted text-sm">
              Active Lookbooks: <strong>${activeCount} / ${sub.lookbookLimit}</strong> •
              Max Items per Lookbook: <strong>${sub.itemCap}</strong>
              ${sub.bonusItems ? ` (includes +${sub.bonusItems} Extension Pack)` : ''}
            </p>
          </div>
          <button class="btn btn-secondary btn-sm" onclick="App.navigate('subscription')">Manage Plan &amp; Add-ons</button>
        </div>
      </div>

      <div class="grid-2">
        ${this.lookbooks.length === 0 ? `
          <div class="card"><p class="text-muted">No lookbooks created yet. Create your first digital lookbook to share designs with customers!</p></div>
        ` : this.lookbooks.map(lb => {
          const items = this.lookbookItems.filter(i => i.lookbook_id === lb.id);
          const shareUrl = `${window.location.origin}${window.location.pathname.replace(/[^/]*$/, '')}lookbook.html?slug=${encodeURIComponent(lb.slug)}`;
          return `
            <div class="card">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; margin-bottom:10px;">
                <div>
                  <h4>${App.esc(lb.title)}</h4>
                  <p class="text-muted text-sm">${App.esc(lb.description || 'Curated boutique collection')}</p>
                </div>
                <span class="badge ${lb.is_active ? 'badge-ready' : 'badge-completed'}">${lb.is_active ? 'Active' : 'Inactive'}</span>
              </div>

              <div class="text-xs text-muted" style="margin-bottom:14px;">
                Items: <strong>${items.length} / ${sub.itemCap}</strong> •
                Prices: <strong>${lb.show_prices ? 'Visible' : 'Hidden'}</strong>
              </div>

              <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:14px;">
                <button class="btn btn-primary btn-sm" onclick="LookbookAdmin.openAddItemModal('${lb.id}')">+ Add Design</button>
                <button class="btn btn-secondary btn-sm" onclick="LookbookAdmin.copyShareLink('${shareUrl}')">🔗 Copy Public Link</button>
                <button class="btn btn-secondary btn-sm" onclick="LookbookAdmin.togglePrices('${lb.id}', ${!lb.show_prices})">${lb.show_prices ? 'Hide Prices' : 'Show Prices'}</button>
              </div>

              ${items.length > 0 ? `
                <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(110px, 1fr)); gap:10px; padding-top:12px; border-top:1px solid var(--border);">
                  ${items.map(it => `
                    <div style="border:1px solid var(--border); border-radius:8px; padding:6px; background:var(--bg-subtle);">
                      <img src="${App.esc(it.image_url)}" alt="${App.esc(it.design_name)}" style="width:100%; height:84px; object-fit:cover; border-radius:6px; margin-bottom:4px;" />
                      <div class="text-xs" style="font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${App.esc(it.design_name)}</div>
                      ${lb.show_prices && it.price != null ? `<div class="text-xs text-muted">${Utils.formatCurrency(it.price, sym)}</div>` : ''}
                      <div style="display:flex; gap:4px; margin-top:6px;">
                        <button class="btn btn-secondary btn-sm" style="flex:1; padding:4px 6px;" onclick="LookbookAdmin.openEditItemModal('${it.id}')">Edit</button>
                        <button class="btn btn-danger btn-sm" style="flex:1; padding:4px 6px;" onclick="LookbookAdmin.deleteLookbookItem('${it.id}')">Delete</button>
                      </div>
                    </div>
                  `).join('')}
                </div>
              ` : '<p class="text-xs text-muted">No designs in this lookbook yet.</p>'}
            </div>
          `;
        }).join('')}
      </div>
    `;
  },

  async copyShareLink(url) {
    let copied = false;

    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch (error) {
        console.error('Clipboard API copy failed; trying fallback:', error);
      }
    }

    if (!copied) {
      const field = document.createElement('textarea');
      field.value = url;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.left = '-9999px';
      try {
        document.body.appendChild(field);
        field.select();
        copied = Boolean(document.execCommand && document.execCommand('copy'));
      } catch (error) {
        console.error('Fallback lookbook link copy failed:', error);
      } finally {
        field.remove();
      }
    }

    if (copied) {
      Utils.toast(`Public lookbook link copied: ${url}`, 'success');
    } else {
      Utils.toast('Could not copy the public lookbook link. Please copy it manually.', 'error');
    }
  },

  openCreateLookbookModal() {
    App.openModal('Create Digital Lookbook', `
      <form onsubmit="LookbookAdmin.createLookbook(event)">
        <div class="form-group">
          <label class="form-label">Lookbook Title *</label>
          <input type="text" id="lb-title" class="form-control" required placeholder="Festive Bridal Blouses 2026" />
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea id="lb-desc" class="form-control" rows="2" placeholder="Handcrafted embroidery & silk collections"></textarea>
        </div>
        <div class="form-group">
          <label style="display:flex; align-items:center; gap:8px; font-size:14px; cursor:pointer;">
            <input type="checkbox" id="lb-show-prices" checked />
            Show prices to customers on public lookbook link
          </label>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Create Lookbook</button>
      </form>
    `);
  },

  async createLookbook(e) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Creating lookbook...');
    try {
      const bId = Auth.state.boutique.id;
      const title = document.getElementById('lb-title').value.trim();
      const { error } = await sb.from('lookbooks').insert([{
        boutique_id: bId,
        title,
        description: document.getElementById('lb-desc').value.trim() || null,
        slug: Utils.generateSlug(title),
        show_prices: document.getElementById('lb-show-prices').checked,
        is_active: true,
        created_by: Auth.state.user.id
      }]);
      if (error) throw error;
      Utils.toast('Lookbook created!', 'success');
      App.closeModal();
      this.renderLookbooksView();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async togglePrices(lookbookId, showPrices) {
    try {
      const { error } = await sb.from('lookbooks').update({ show_prices: showPrices }).eq('id', lookbookId);
      if (error) throw error;
      Utils.toast(showPrices ? 'Prices visible on public link' : 'Prices hidden on public link', 'success');
      this.renderLookbooksView();
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  },

  openAddItemModal(lookbookId) {
    App.openModal('Add Design to Lookbook', `
      <form onsubmit="LookbookAdmin.addLookbookItem(event, '${lookbookId}')">
        <div class="form-group">
          <label class="form-label">Design Name *</label>
          <input type="text" id="lbi-name" class="form-control" required placeholder="Crimson Velvet Peplum" />
        </div>
        <div class="form-group">
          <label class="form-label">Price (₹)</label>
          <input type="number" step="0.01" min="0" id="lbi-price" class="form-control" placeholder="2400" />
        </div>
        <div class="form-group">
          <label class="form-label">Description</label>
          <textarea id="lbi-desc" class="form-control" rows="2" placeholder="Fabric details, work type, customization options"></textarea>
        </div>
        <div class="form-group">
          <label class="form-label">Design Photo * (auto-compressed)</label>
          <input type="file" id="lbi-image" class="form-control" accept="image/jpeg,image/png,image/webp" required />
        </div>
        <button type="submit" id="lbi-submit-btn" class="btn btn-primary" style="width:100%;">Add Design</button>
      </form>
    `);
  },

  async addLookbookItem(e, lookbookId) {
    e.preventDefault();
    const btn = document.getElementById('lbi-submit-btn');
    Utils.setButtonLoading(btn, true, 'Adding design...');
    try {
      const bId = Auth.state.boutique.id;
      const file = document.getElementById('lbi-image').files?.[0];
      if (!file) throw new Error('Please choose a design image.');

      const compressed = await Utils.compressImage(file);
      const path = `${bId}/${lookbookId}/${Date.now()}.webp`;
      const { error: upErr } = await sb.storage.from('lookbook-images').upload(path, compressed);
      if (upErr) throw upErr;

      const { data: pub } = sb.storage.from('lookbook-images').getPublicUrl(path);
      const priceVal = document.getElementById('lbi-price').value;

      const { error: insErr } = await sb.from('lookbook_items').insert([{
        boutique_id: bId,
        lookbook_id: lookbookId,
        design_name: document.getElementById('lbi-name').value.trim(),
        description: document.getElementById('lbi-desc').value.trim() || null,
        image_url: pub.publicUrl,
        price: priceVal === '' ? null : Number(priceVal)
      }]);
      if (insErr) throw insErr;

      Utils.toast('Design added to lookbook!', 'success');
      App.closeModal();
      this.renderLookbooksView();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  openEditItemModal(itemId) {
    const item = this.lookbookItems.find(i => i.id === itemId);
    if (!item) {
      Utils.toast('Design not found. Refresh the lookbook and try again.', 'error');
      return;
    }

    App.openModal('Edit Design', `
      <form onsubmit="LookbookAdmin.updateLookbookItem(event, '${item.id}')">
        <div class="form-group">
          <label class="form-label">Design Name *</label>
          <input type="text" id="lbi-edit-name" class="form-control" required value="${App.esc(item.design_name)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Price (₹)</label>
          <input type="number" step="0.01" min="0" id="lbi-edit-price" class="form-control" value="${item.price == null ? '' : App.esc(item.price)}" />
        </div>
        <div class="form-group">
          <label class="form-label">Current Design Photo</label>
          <img id="lbi-edit-preview" src="${App.esc(item.image_url)}" alt="${App.esc(item.design_name)}" style="display:block; width:100%; max-height:240px; object-fit:contain; border-radius:10px; background:var(--bg-subtle); margin-bottom:10px;" />
          <label class="form-label">Replace Photo (optional)</label>
          <input type="file" id="lbi-edit-image" class="form-control" accept="image/jpeg,image/png,image/webp" onchange="LookbookAdmin.previewEditImage(event)" />
        </div>
        <button type="submit" id="lbi-edit-submit-btn" class="btn btn-primary" style="width:100%;">Save Changes</button>
      </form>
    `);
  },

  previewEditImage(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    document.getElementById('lbi-edit-preview').src = URL.createObjectURL(file);
  },

  async updateLookbookItem(e, itemId) {
    e.preventDefault();
    const btn = document.getElementById('lbi-edit-submit-btn');
    Utils.setButtonLoading(btn, true, 'Saving design...');
    let uploadedPath = null;
    try {
      const bId = Auth.state.boutique.id;
      const item = this.lookbookItems.find(i => i.id === itemId);
      if (!item) throw new Error('Design not found. Refresh the lookbook and try again.');

      const file = document.getElementById('lbi-edit-image').files?.[0];
      const priceValue = document.getElementById('lbi-edit-price').value;
      const changes = {
        design_name: document.getElementById('lbi-edit-name').value.trim(),
        price: priceValue === '' ? null : Number(priceValue)
      };

      if (file) {
        const compressed = await Utils.compressImage(file);
        const path = `${bId}/${item.lookbook_id}/${Date.now()}.webp`;
        const { error: upErr } = await sb.storage.from('lookbook-images').upload(path, compressed);
        if (upErr) throw upErr;
        uploadedPath = path;

        const { data: pub } = sb.storage.from('lookbook-images').getPublicUrl(path);
        changes.image_url = pub.publicUrl;
      }

      const { data, error } = await sb
        .from('lookbook_items')
        .update(changes)
        .eq('id', itemId)
        .eq('boutique_id', bId)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Design not found or you do not have permission to edit it.');

      uploadedPath = null;
      Utils.toast('Design updated!', 'success');
      App.closeModal();
      await this.renderLookbooksView();
    } catch (err) {
      if (uploadedPath) {
        const { error: cleanupError } = await sb.storage.from('lookbook-images').remove([uploadedPath]);
        if (cleanupError) {
          Utils.toast(`${err.message} The uploaded replacement image could not be cleaned up: ${cleanupError.message}`, 'error');
          return;
        }
      }
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async deleteLookbookItem(itemId) {
    if (!window.confirm('Delete this design?')) return;
    try {
      const bId = Auth.state.boutique.id;
      const { data, error } = await sb
        .from('lookbook_items')
        .delete()
        .eq('id', itemId)
        .eq('boutique_id', bId)
        .select('id')
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Design not found or you do not have permission to delete it.');

      Utils.toast('Design deleted.', 'success');
      await this.renderLookbooksView();
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  },

  // ==========================================================================
  // 2. SUBSCRIPTION PLANS & BOUTIQUE PROFILE VIEW
  // ==========================================================================
  renderSubscriptionView() {
    const b = Auth.state.boutique;
    const sub = Auth.getSubscriptionSummary();
    const waUsed = Auth.state.usage?.whatsapp_reminders_sent || 0;
    const canRequestPlan = Auth.state.member?.role === 'owner';
    const canManagePaymentQr = canRequestPlan;

    document.getElementById('content-area').innerHTML = `
      <div class="subscription-view">
        <div class="subscription-overview-grid">
          <section class="card subscription-overview-card">
            <div class="subscription-overview-header">
              <div>
                <p class="text-xs subscription-eyebrow">YOUR BOUTIQUE</p>
                <h2 class="subscription-boutique-name">${App.esc(b.name || 'Boutique')}</h2>
                <p class="text-sm text-muted">${App.esc(b.city || 'Location not set')}</p>
              </div>
              <span class="badge ${sub.active ? 'badge-ready' : 'badge-cancelled'}">${App.esc(sub.label)}</span>
            </div>
            <div class="subscription-usage-grid">
              <div class="subscription-usage-stat">
                <span class="text-xs text-muted">WhatsApp Reminders This Month</span>
                <strong class="subscription-stat-value">${waUsed}<span> / ${sub.waLimit}</span></strong>
                <span class="text-xs text-muted">reminders used</span>
              </div>
              <div class="subscription-usage-stat">
                <span class="text-xs text-muted">Lookbook Capacity</span>
                <strong class="subscription-stat-value">${sub.lookbookLimit}<span> lookbooks</span></strong>
                <span class="text-xs text-muted">up to ${sub.itemCap} items per lookbook</span>
              </div>
            </div>
          </section>

          <section class="card subscription-profile-card">
            <div class="subscription-section-heading">
              <div>
                <p class="text-xs subscription-eyebrow">KEEP YOUR DETAILS CURRENT</p>
                <h3>Boutique Profile</h3>
              </div>
              <span class="subscription-profile-icon" aria-hidden="true">✦</span>
            </div>
            <form onsubmit="LookbookAdmin.updateBoutiqueProfile(event)">
              <div class="form-group">
                <label class="form-label">Boutique Name</label>
                <input type="text" id="bp-name" class="form-control" required value="${App.esc(b.name)}" />
              </div>
              <div class="grid-2">
                <div class="form-group">
                  <label class="form-label">Phone</label>
                  <input type="tel" id="bp-phone" class="form-control" required value="${App.esc(b.phone)}" />
                </div>
                <div class="form-group">
                  <label class="form-label">WhatsApp</label>
                  <input type="tel" id="bp-wa" class="form-control" required value="${App.esc(b.whatsapp_number)}" />
                </div>
              </div>
              <div class="form-group">
                <label class="form-label">City</label>
                <input type="text" id="bp-city" class="form-control" value="${App.esc(b.city || '')}" />
              </div>
              <div class="form-group">
                <label class="form-label">Address</label>
                <input type="text" id="bp-address" class="form-control" value="${App.esc(b.address || '')}" />
              </div>
              <button type="submit" class="btn btn-primary">Save Boutique Profile</button>
            </form>
            ${canManagePaymentQr ? `
            <section class="payment-qr-settings">
              <div class="payment-qr-heading">
                <div>
                  <h4>Payment QR Code</h4>
                  <p class="text-xs text-muted">Upload your GPay, PhonePe, or Paytm QR code for pending payments.</p>
                </div>
                <span class="payment-qr-mark" aria-hidden="true">▦</span>
              </div>
              <img
                id="bp-payment-qr-preview"
                class="payment-qr-preview ${b.payment_qr_url ? '' : 'hidden'}"
                ${b.payment_qr_url ? `src="${App.esc(b.payment_qr_url)}"` : ''}
                alt="Boutique payment QR code preview"
              />
              <p id="bp-payment-qr-empty" class="payment-qr-empty text-sm text-muted ${b.payment_qr_url ? 'hidden' : ''}">
                No payment QR code saved yet.
              </p>
              <form onsubmit="LookbookAdmin.savePaymentQr(event)">
                <div class="form-group">
                  <label class="form-label" for="bp-payment-qr-file">QR code image</label>
                  <input type="file" id="bp-payment-qr-file" class="form-control" accept="image/png,image/jpeg,image/webp" onchange="LookbookAdmin.previewPaymentQr(event)" />
                </div>
                <div class="payment-qr-buttons">
                  <button type="submit" id="bp-payment-qr-save" class="btn btn-primary">Save QR Code</button>
                  <button type="button" class="btn btn-secondary ${b.payment_qr_url ? '' : 'hidden'}" onclick="LookbookAdmin.removePaymentQr(this)">Remove QR Code</button>
                </div>
              </form>
            </section>
            ` : ''}
          </section>
        </div>

        <section class="subscription-plans-section">
          <div class="subscription-section-heading subscription-plans-heading">
            <div>
              <p class="text-xs subscription-eyebrow">SIMPLE, TRANSPARENT PRICING</p>
              <h2>Compare Subscription Plans</h2>
              <p class="text-sm text-muted">Choose the capacity and support that work for your boutique.</p>
            </div>
          </div>

          <div class="subscription-plan-grid">
            ${this.subscriptionPlans.map(plan => `
              <article class="card subscription-plan-card ${plan.featured ? 'subscription-plan-featured' : ''} ${plan.subtitle ? 'subscription-plan-addon' : ''}">
                ${plan.featured ? '<span class="subscription-popular-badge">Most Popular</span>' : ''}
                <div class="subscription-plan-heading">
                  <div>
                    <h3>${App.esc(plan.name)}</h3>
                    ${plan.subtitle ? `<p class="text-sm text-muted">${App.esc(plan.subtitle)}</p>` : ''}
                  </div>
                </div>
                <p class="subscription-plan-price"><span>₹</span>${App.esc(plan.price)}<small> / month</small></p>
                <p class="text-sm text-muted subscription-plan-description">${App.esc(plan.description)}</p>
                <ul class="subscription-feature-list">
                  ${plan.features.map(feature => `<li><span class="subscription-feature-check" aria-hidden="true">✓</span><span>${App.esc(feature)}</span></li>`).join('')}
                </ul>
                ${canRequestPlan ? `
                  <button type="button" class="btn ${plan.featured ? 'btn-primary' : 'btn-secondary'} subscription-plan-action" onclick="LookbookAdmin.openPlanPaymentModal('${plan.id}')">
                    Pay Now / Choose Plan
                  </button>
                ` : ''}
              </article>
            `).join('')}
          </div>
        </section>

        <aside class="subscription-how-it-works">
          <span class="subscription-how-icon" aria-hidden="true">↗</span>
          <div>
            <h3>How it works</h3>
            <p class="text-sm text-muted"><strong>14-day free trial</strong> → connect with us via <strong>WhatsApp / UPI</strong> for manual plan activation.</p>
          </div>
        </aside>
      </div>
    `;
  },

  previewPaymentQr(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      e.target.value = '';
      Utils.toast('Choose a PNG, JPEG, or WebP QR image up to 5 MB.', 'error');
      return;
    }

    this.clearPaymentQrPreview();
    this.paymentQrPreviewUrl = URL.createObjectURL(file);
    const preview = document.getElementById('bp-payment-qr-preview');
    preview.src = this.paymentQrPreviewUrl;
    preview.classList.remove('hidden');
    document.getElementById('bp-payment-qr-empty').classList.add('hidden');
  },

  clearPaymentQrPreview() {
    if (this.paymentQrPreviewUrl) URL.revokeObjectURL(this.paymentQrPreviewUrl);
    this.paymentQrPreviewUrl = null;
  },

  async savePaymentQr(e) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Saving QR Code...');
    let uploadedPath = null;

    try {
      const file = document.getElementById('bp-payment-qr-file').files?.[0];
      if (!file) throw new Error('Choose a QR code image before saving.');
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        throw new Error('Choose a PNG, JPEG, or WebP QR image up to 5 MB.');
      }

      const boutique = Auth.state.boutique;
      const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
      const path = `${boutique.id}/payment-qr-${Date.now()}.${extension}`;
      const { error: uploadError } = await sb.storage
        .from('boutique-payment-qr')
        .upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;
      uploadedPath = path;

      const { data: publicUrl } = sb.storage.from('boutique-payment-qr').getPublicUrl(path);
      const { error: profileError } = await sb.from('boutiques').update({
        payment_qr_url: publicUrl.publicUrl,
        payment_qr_path: path
      }).eq('id', boutique.id);
      if (profileError) throw profileError;

      uploadedPath = null;
      const previousPath = boutique.payment_qr_path;
      boutique.payment_qr_url = publicUrl.publicUrl;
      boutique.payment_qr_path = path;
      this.clearPaymentQrPreview();

      let cleanupError = null;
      if (previousPath && previousPath !== path) {
        const { error } = await sb.storage.from('boutique-payment-qr').remove([previousPath]);
        cleanupError = error;
      }

      this.renderSubscriptionView();
      if (cleanupError) {
        Utils.toast(`QR code saved, but the previous image could not be removed: ${cleanupError.message}`, 'error');
      } else {
        Utils.toast('Payment QR code saved!', 'success');
      }
    } catch (err) {
      if (uploadedPath) {
        const { error: cleanupError } = await sb.storage.from('boutique-payment-qr').remove([uploadedPath]);
        if (cleanupError) {
          Utils.toast(`${err.message} The uploaded QR image could not be cleaned up: ${cleanupError.message}`, 'error');
          return;
        }
      }
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async removePaymentQr(btn) {
    if (!window.confirm('Remove the saved payment QR code?')) return;
    Utils.setButtonLoading(btn, true, 'Removing QR Code...');

    try {
      const boutique = Auth.state.boutique;
      const oldPath = boutique.payment_qr_path;
      const { error } = await sb.from('boutiques').update({
        payment_qr_url: null,
        payment_qr_path: null
      }).eq('id', boutique.id);
      if (error) throw error;

      boutique.payment_qr_url = null;
      boutique.payment_qr_path = null;
      this.clearPaymentQrPreview();
      this.renderSubscriptionView();

      if (oldPath) {
        const { error: removeError } = await sb.storage.from('boutique-payment-qr').remove([oldPath]);
        if (removeError) {
          Utils.toast(`QR code removed from your profile, but its storage file could not be deleted: ${removeError.message}`, 'error');
          return;
        }
      }
      Utils.toast('Payment QR code removed.', 'success');
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async updateBoutiqueProfile(e) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Saving profile...');
    try {
      const { error } = await sb.from('boutiques').update({
        name: document.getElementById('bp-name').value.trim(),
        phone: document.getElementById('bp-phone').value.trim(),
        whatsapp_number: document.getElementById('bp-wa').value.trim(),
        city: document.getElementById('bp-city').value.trim() || null,
        address: document.getElementById('bp-address').value.trim() || null
      }).eq('id', Auth.state.boutique.id);
      if (error) throw error;
      Utils.toast('Boutique profile updated!', 'success');
      await Auth.loadWorkspaceContext();
      App.renderShellChrome();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async openPlanPaymentModal(planId) {
    if (Auth.state.member?.role !== 'owner') {
      Utils.toast('Only the boutique owner can request plan activation.', 'error');
      return;
    }

    const plan = this.subscriptionPlans.find(item => item.id === planId);
    if (!plan) {
      Utils.toast('Selected plan is not available.', 'error');
      return;
    }

    try {
      const boutiqueId = Auth.state.boutique?.id;
      if (!boutiqueId) throw new Error('Boutique profile is unavailable. Please refresh and try again.');

      const [settingsRes, requestRes] = await Promise.all([
        sb.from('app_settings').select('value').eq('key', 'super_admin_upi_qr').maybeSingle(),
        sb.from('subscription_plan_requests')
          .select('id, plan_code, plan_name, status')
          .eq('boutique_id', boutiqueId)
          .eq('status', 'pending_verification')
          .order('requested_at', { ascending: false })
          .limit(1)
          .maybeSingle()
      ]);
      if (settingsRes.error) throw settingsRes.error;
      if (requestRes.error) throw requestRes.error;

      this.subscriptionPaymentSettings = settingsRes.data;
      const qrUrl = settingsRes.data?.value || '';
      const pendingRequest = requestRes.data;

      App.openModal(`Pay Now — ${plan.name}`, `
        <div class="plan-payment-modal">
          <div class="plan-payment-summary">
            <div>
              <p class="text-xs subscription-eyebrow">SELECTED PLAN</p>
              <h3>${App.esc(plan.name)}${plan.subtitle ? ` — ${App.esc(plan.subtitle)}` : ''}</h3>
              <p class="text-sm text-muted">${App.esc(plan.description)}</p>
            </div>
            <strong class="plan-payment-amount">${Utils.formatCurrency(plan.amount)}<span> / month</span></strong>
          </div>
          ${qrUrl ? `
            <div class="plan-payment-qr">
              <img src="${App.esc(qrUrl)}" alt="Subscription UPI QR code" />
              <p class="text-sm text-muted">Scan with GPay, PhonePe, Paytm, or another UPI app.</p>
            </div>
          ` : `
            <p class="plan-payment-notice text-sm">The subscription payment QR code is not available yet. Please contact Stitchora support.</p>
          `}
          ${pendingRequest ? `
            <p class="plan-payment-notice text-sm">Your ${App.esc(pendingRequest.plan_name || this.subscriptionPlans.find(item => item.id === pendingRequest.plan_code)?.name || 'plan')} payment request is pending verification. Your current access remains unchanged until approval.</p>
          ` : `
            <p class="plan-payment-note text-sm text-muted">After paying, request activation below. Your current access will not change until an administrator verifies your payment.</p>
          `}
          ${pendingRequest ? '' : `
            <div class="plan-request-fields">
              <div class="form-group">
                <label class="form-label" for="plan-transaction-ref">UPI Transaction ID / UTR Number (optional)</label>
                <input type="text" id="plan-transaction-ref" class="form-control" maxlength="120" placeholder="UPI transaction ID / UTR" />
              </div>
              <div class="form-group">
                <label class="form-label" for="plan-payment-note">Payment Note (optional)</label>
                <textarea id="plan-payment-note" class="form-control" rows="2" maxlength="500" placeholder="Any details to help verify your payment"></textarea>
              </div>
            </div>
          `}
          <button
            type="button"
            id="plan-payment-request-btn"
            class="btn btn-primary"
            style="width:100%;"
            ${!qrUrl || pendingRequest ? 'disabled' : ''}
            onclick="LookbookAdmin.submitSubscriptionPlanRequest('${plan.id}', this)"
          >${pendingRequest ? 'Request Pending Verification' : 'I Have Paid (Request Activation)'}</button>
        </div>
      `);
    } catch (err) {
      Utils.toast(err.message || 'Could not load subscription payment details.', 'error');
    }
  },

  async submitSubscriptionPlanRequest(planId, btn) {
    if (Auth.state.member?.role !== 'owner') {
      Utils.toast('Only the boutique owner can request plan activation.', 'error');
      return;
    }

    const plan = this.subscriptionPlans.find(item => item.id === planId);
    if (!plan) {
      Utils.toast('Selected plan is not available.', 'error');
      return;
    }

    Utils.setButtonLoading(btn, true, 'Submitting request...');
    try {
      const { error } = await sb.from('subscription_plan_requests').insert({
        boutique_id: Auth.state.boutique.id,
        user_id: Auth.state.user.id,
        boutique_name: Auth.state.boutique.name,
        owner_email: Auth.state.user.email || Auth.state.profile?.email || '',
        plan_code: plan.id,
        plan_name: plan.subtitle ? `${plan.name} — ${plan.subtitle}` : plan.name,
        amount: plan.amount,
        status: 'pending_verification',
        payment_note: document.getElementById('plan-payment-note')?.value.trim() || null,
        transaction_ref: document.getElementById('plan-transaction-ref')?.value.trim() || null,
        requested_at: new Date().toISOString()
      });
      if (error) throw error;

      App.closeModal();
      Utils.toast('Payment request submitted. Your current plan stays unchanged until an administrator approves it.', 'success');
    } catch (err) {
      Utils.toast(err.message || 'Could not submit the payment request.', 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  // ==========================================================================
  // 3. SUPER ADMIN PANEL (Manual Plan & Add-on Activation)
  // ==========================================================================
  async renderSuperAdminView() {
    if (!Auth.state.profile?.is_super_admin) {
      document.getElementById('content-area').innerHTML = `<div class="card"><p class="text-muted">Super Admin access required.</p></div>`;
      return;
    }

    const [subscriptionRes, requestRes, settingsRes] = await Promise.all([
      sb.from('subscriptions')
        .select('*, boutiques(id, name, phone, whatsapp_number, profiles!boutiques_owner_id_fkey(full_name, email))')
        .order('created_at', { ascending: false }),
      sb.from('subscription_plan_requests')
        .select('id, boutique_id, user_id, boutique_name, owner_email, plan_code, plan_name, amount, status, payment_note, transaction_ref, requested_at, reviewed_at')
        .eq('status', 'pending_verification')
        .order('requested_at', { ascending: true }),
      sb.from('app_settings')
        .select('key, value')
        .eq('key', 'super_admin_upi_qr')
        .maybeSingle()
    ]);

    const loadError = subscriptionRes.error || requestRes.error || settingsRes.error;
    if (loadError) {
      Utils.toast(loadError.message, 'error');
      return;
    }

    this.adminSubscriptions = subscriptionRes.data || [];
    this.subscriptionPlanRequests = requestRes.data || [];
    this.subscriptionPaymentSettings = settingsRes.data;
    const planNames = Object.fromEntries(this.subscriptionPlans.map(plan => [plan.id, plan.name]));

    document.getElementById('content-area').innerHTML = `
      <div class="card super-admin-qr-card">
        <div class="admin-qr-heading">
          <div>
            <p class="text-xs subscription-eyebrow">PAYMENT SETUP</p>
            <h3>Subscription UPI QR Code</h3>
            <p class="text-sm text-muted">Boutique owners see this QR code when they choose a plan and pay.</p>
          </div>
        </div>
        <div class="admin-qr-layout">
          <div class="admin-qr-preview-wrap">
            <img
              id="admin-subscription-qr-preview"
              class="payment-qr-preview ${this.subscriptionPaymentSettings?.value ? '' : 'hidden'}"
              ${this.subscriptionPaymentSettings?.value ? `src="${App.esc(this.subscriptionPaymentSettings.value)}"` : ''}
              alt="Subscription UPI QR code preview"
            />
            <p id="admin-subscription-qr-empty" class="payment-qr-empty text-sm text-muted ${this.subscriptionPaymentSettings?.value ? 'hidden' : ''}">
              No subscription QR code uploaded.
            </p>
          </div>
          <form class="admin-qr-form" onsubmit="LookbookAdmin.saveSubscriptionPaymentQr(event)">
            <div class="form-group">
              <label class="form-label" for="admin-subscription-qr-file">UPI QR image</label>
              <input type="file" id="admin-subscription-qr-file" class="form-control" accept="image/png,image/jpeg,image/webp" onchange="LookbookAdmin.previewSubscriptionPaymentQr(event)" />
              <p class="text-xs text-muted" style="margin-top:6px;">PNG, JPEG, or WebP up to 5 MB. Saving a new image replaces the current QR.</p>
            </div>
            <div class="payment-qr-buttons">
              <button type="submit" class="btn btn-primary">Save QR Code</button>
              <button type="button" class="btn btn-secondary ${this.subscriptionPaymentSettings?.value ? '' : 'hidden'}" onclick="LookbookAdmin.removeSubscriptionPaymentQr(this)">Remove QR Code</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card admin-request-card">
        <div class="admin-section-heading">
          <div>
            <h3>Pending Payment Requests</h3>
            <p class="text-sm text-muted">Review payment before activating a plan or extension.</p>
          </div>
          <span class="badge ${this.subscriptionPlanRequests.length ? 'badge-pending' : 'badge-completed'}">${this.subscriptionPlanRequests.length} pending</span>
        </div>
        ${this.subscriptionPlanRequests.length ? `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Boutique</th>
                  <th>Owner</th>
                  <th>Requested Plan</th>
                  <th>Amount</th>
                  <th>Payment Details</th>
                  <th>Requested</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                ${this.subscriptionPlanRequests.map(request => `
                  <tr>
                    <td><strong>${App.esc(request.boutique_name || 'Boutique')}</strong></td>
                    <td>${App.esc(request.owner_email || '—')}</td>
                    <td>${App.esc(request.plan_name || planNames[request.plan_code] || request.plan_code)}</td>
                    <td><strong>${Utils.formatCurrency(request.amount)}</strong></td>
                    <td>
                      ${request.transaction_ref ? `<div><strong>UPI Transaction ID / UTR:</strong> ${App.esc(request.transaction_ref)}</div>` : ''}
                      ${request.payment_note ? `<div class="text-xs text-muted">${App.esc(request.payment_note)}</div>` : ''}
                      ${!request.transaction_ref && !request.payment_note ? '—' : ''}
                    </td>
                    <td>${Utils.formatDate(request.requested_at)}</td>
                    <td class="admin-request-actions">
                      <button class="btn btn-primary btn-sm" onclick="LookbookAdmin.reviewSubscriptionRequest('${request.id}', 'approve', this)">Approve &amp; Activate</button>
                      <button class="btn btn-danger btn-sm" onclick="LookbookAdmin.reviewSubscriptionRequest('${request.id}', 'reject', this)">Reject Request</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : '<p class="admin-empty-state text-sm text-muted">There are no payment requests waiting for review.</p>'}
      </div>

      <div class="card">
        <h3 style="margin-bottom:14px;">Pilot Boutiques &amp; Subscription Controls</h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Boutique</th>
                <th>Owner</th>
                <th>Plan</th>
                <th>Status</th>
                <th>Trial / Period End</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${this.adminSubscriptions.map(s => {
                const endDate = s.status === 'trialing' ? s.trial_ends_at : s.current_period_end;
                return `
                  <tr>
                    <td>
                      <strong>${App.esc(s.boutiques?.name || '')}</strong>
                      <div class="text-xs text-muted">${App.esc(s.boutiques?.phone || '')}</div>
                    </td>
                    <td>
                      <div>${App.esc(s.boutiques?.profiles?.full_name || '')}</div>
                      <div class="text-xs text-muted">${App.esc(s.boutiques?.profiles?.email || '')}</div>
                    </td>
                    <td><span class="badge badge-stitching">${App.esc(s.plan)}</span></td>
                    <td><span class="badge badge-ready">${App.esc(s.status)}</span></td>
                    <td class="text-sm">${Utils.formatDate(endDate)}</td>
                    <td style="display:flex; gap:6px;">
                      <button class="btn btn-primary btn-sm" onclick="LookbookAdmin.openManageSubModal('${s.boutique_id}')">Manage</button>
                      <button class="btn btn-secondary btn-sm" onclick="LookbookAdmin.openAddAddonModal('${s.boutique_id}')">+10 Pack</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  },

  async uploadSubscriptionQrFile(file, path) {
    const buckets = ['stitchora-assets', 'subscription-payment-qr'];
    let lastMissingBucketError = null;

    for (let index = 0; index < buckets.length; index += 1) {
      const bucket = buckets[index];
      const { error } = await sb.storage
        .from(bucket)
        .upload(path, file, { contentType: file.type });

      if (!error) {
        const { data } = sb.storage.from(bucket).getPublicUrl(path);
        return { bucket, path, url: data.publicUrl };
      }

      const missingBucket = /bucket.*not found|not found.*bucket/i.test(error.message || '');
      if (index === 0 && missingBucket) {
        lastMissingBucketError = error;
        continue;
      }
      if (missingBucket) {
        throw new Error('Neither stitchora-assets nor the subscription-payment-qr fallback bucket exists. Create a public Storage bucket and retry.');
      }
      throw error;
    }

    throw lastMissingBucketError || new Error('Could not upload the subscription QR code.');
  },

  getPublicStorageReference(url) {
    if (!url) return null;
    try {
      const marker = '/storage/v1/object/public/';
      const pathname = new URL(url).pathname;
      const markerIndex = pathname.indexOf(marker);
      if (markerIndex < 0) return null;

      const objectReference = decodeURIComponent(pathname.slice(markerIndex + marker.length));
      const separator = objectReference.indexOf('/');
      if (separator <= 0) return null;
      return {
        bucket: objectReference.slice(0, separator),
        path: objectReference.slice(separator + 1)
      };
    } catch (_err) {
      return null;
    }
  },

  async saveSuperAdminQrSetting(value) {
    const settingKey = 'super_admin_upi_qr';
    const { data, error } = await sb.from('app_settings')
      .update({ value })
      .eq('key', settingKey)
      .select('key')
      .maybeSingle();
    if (error) throw error;
    if (data) return;

    const { error: insertError } = await sb.from('app_settings').insert({
      key: settingKey,
      value
    });
    if (insertError) throw insertError;
  },

  async removeSubscriptionQrObject(url) {
    const reference = this.getPublicStorageReference(url);
    if (!reference) return null;
    try {
      const { error } = await sb.storage.from(reference.bucket).remove([reference.path]);
      return error;
    } catch (error) {
      return error;
    }
  },

  previewSubscriptionPaymentQr(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      e.target.value = '';
      Utils.toast('Choose a PNG, JPEG, or WebP QR image up to 5 MB.', 'error');
      return;
    }

    this.clearSubscriptionPaymentQrPreview();
    this.subscriptionPaymentQrPreviewUrl = URL.createObjectURL(file);
    const preview = document.getElementById('admin-subscription-qr-preview');
    preview.src = this.subscriptionPaymentQrPreviewUrl;
    preview.classList.remove('hidden');
    document.getElementById('admin-subscription-qr-empty').classList.add('hidden');
  },

  clearSubscriptionPaymentQrPreview() {
    if (this.subscriptionPaymentQrPreviewUrl) URL.revokeObjectURL(this.subscriptionPaymentQrPreviewUrl);
    this.subscriptionPaymentQrPreviewUrl = null;
  },

  async saveSubscriptionPaymentQr(e) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Saving QR Code...');
    let uploadedObject = null;

    try {
      if (!Auth.state.profile?.is_super_admin) throw new Error('Super Admin access required.');
      const file = document.getElementById('admin-subscription-qr-file').files?.[0];
      if (!file) throw new Error('Choose a subscription QR image before saving.');
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
        throw new Error('Choose a PNG, JPEG, or WebP QR image up to 5 MB.');
      }

      const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[file.type];
      const path = `admin/subscription-payment-${Date.now()}.${extension}`;
      uploadedObject = await this.uploadSubscriptionQrFile(file, path);
      await this.saveSuperAdminQrSetting(uploadedObject.url);

      const previousUrl = this.subscriptionPaymentSettings?.value;
      this.subscriptionPaymentSettings = { key: 'super_admin_upi_qr', value: uploadedObject.url };
      uploadedObject = null;
      this.clearSubscriptionPaymentQrPreview();

      let cleanupError = null;
      if (previousUrl && previousUrl !== this.subscriptionPaymentSettings.value) {
        cleanupError = await this.removeSubscriptionQrObject(previousUrl);
      }

      await this.renderSuperAdminView();
      if (cleanupError) {
        Utils.toast(`QR code saved, but the previous image could not be removed: ${cleanupError.message}`, 'error');
      } else {
        Utils.toast('Subscription UPI QR code saved!', 'success');
      }
    } catch (err) {
      if (uploadedObject) {
        const cleanupError = await this.removeSubscriptionQrObject(uploadedObject.url);
        if (cleanupError) {
          Utils.toast(`${err.message} The uploaded QR image could not be cleaned up: ${cleanupError.message}`, 'error');
          return;
        }
      }
      Utils.toast(err.message || 'Could not save subscription QR code.', 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async removeSubscriptionPaymentQr(btn) {
    if (!window.confirm('Remove the subscription UPI QR code?')) return;
    Utils.setButtonLoading(btn, true, 'Removing QR Code...');

    try {
      if (!Auth.state.profile?.is_super_admin) throw new Error('Super Admin access required.');
      const oldUrl = this.subscriptionPaymentSettings?.value;
      await this.saveSuperAdminQrSetting('');
      this.subscriptionPaymentSettings = { key: 'super_admin_upi_qr', value: '' };
      this.clearSubscriptionPaymentQrPreview();
      await this.renderSuperAdminView();

      if (oldUrl) {
        const removeError = await this.removeSubscriptionQrObject(oldUrl);
        if (removeError) {
          Utils.toast(`QR code removed from settings, but its storage file could not be deleted: ${removeError.message}`, 'error');
          return;
        }
      }
      Utils.toast('Subscription UPI QR code removed.', 'success');
    } catch (err) {
      Utils.toast(err.message || 'Could not remove subscription QR code.', 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  async reviewSubscriptionRequest(requestId, action, btn) {
    if (!Auth.state.profile?.is_super_admin) {
      Utils.toast('Super Admin access required.', 'error');
      return;
    }
    if (!['approve', 'reject'].includes(action)) {
      Utils.toast('Unsupported request action.', 'error');
      return;
    }

    Utils.setButtonLoading(btn, true, action === 'approve' ? 'Activating...' : 'Rejecting...');
    try {
      const { error } = await sb.rpc('review_subscription_plan_request', {
        p_request_id: requestId,
        p_action: action
      });
      if (error) throw error;

      Utils.toast(action === 'approve' ? 'Payment verified and plan activated.' : 'Payment request rejected.', 'success');
      await this.renderSuperAdminView();
    } catch (err) {
      Utils.toast(err.message || 'Could not update payment request.', 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  openManageSubModal(boutiqueId) {
    const rec = this.adminSubscriptions.find(s => s.boutique_id === boutiqueId);
    const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

    App.openModal(`Manage Subscription — ${rec?.boutiques?.name || ''}`, `
      <form onsubmit="LookbookAdmin.saveSubscriptionUpdate(event, '${boutiqueId}')">
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Plan Tier</label>
            <select id="adm-plan" class="form-control">
              <option value="trial" ${rec?.plan === 'trial' ? 'selected' : ''}>trial</option>
              <option value="starter" ${rec?.plan === 'starter' ? 'selected' : ''}>starter (₹149/mo)</option>
              <option value="growth" ${rec?.plan === 'growth' ? 'selected' : ''}>growth (₹299/mo)</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Status</label>
            <select id="adm-status" class="form-control">
              <option value="trialing" ${rec?.status === 'trialing' ? 'selected' : ''}>trialing</option>
              <option value="active" ${rec?.status === 'active' ? 'selected' : ''}>active</option>
              <option value="expired" ${rec?.status === 'expired' ? 'selected' : ''}>expired</option>
              <option value="cancelled" ${rec?.status === 'cancelled' ? 'selected' : ''}>cancelled</option>
            </select>
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label class="form-label">Period End Date</label>
            <input type="date" id="adm-end" class="form-control" value="${(rec?.current_period_end || nextMonth).slice(0, 10)}" />
          </div>
          <div class="form-group">
            <label class="form-label">Payment Ref (UTR / Mode)</label>
            <input type="text" id="adm-ref" class="form-control" value="${App.esc(rec?.payment_reference || '')}" placeholder="UPI UTR / Bank ref" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Admin Notes</label>
          <input type="text" id="adm-notes" class="form-control" value="${App.esc(rec?.admin_notes || '')}" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Update Subscription</button>
      </form>
    `);
  },

  async saveSubscriptionUpdate(e, boutiqueId) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Updating subscription...');
    try {
      const plan = document.getElementById('adm-plan').value;
      const status = document.getElementById('adm-status').value;
      const endDate = document.getElementById('adm-end').value;

      const { error } = await sb.from('subscriptions').update({
        plan,
        status,
        current_period_start: new Date().toISOString(),
        current_period_end: endDate ? new Date(endDate + 'T23:59:59Z').toISOString() : null,
        payment_reference: document.getElementById('adm-ref').value.trim() || null,
        admin_notes: document.getElementById('adm-notes').value.trim() || null,
        updated_by: Auth.state.user.id
      }).eq('boutique_id', boutiqueId);

      if (error) throw error;
      Utils.toast('Subscription updated!', 'success');
      App.closeModal();
      this.renderSuperAdminView();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  },

  openAddAddonModal(boutiqueId) {
    const nextMonth = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    App.openModal('Activate Lookbook Extension Pack (+10 Items)', `
      <form onsubmit="LookbookAdmin.saveAddon(event, '${boutiqueId}')">
        <div class="form-group">
          <label class="form-label">Expiry Date</label>
          <input type="date" id="addon-exp" class="form-control" value="${nextMonth}" required />
        </div>
        <div class="form-group">
          <label class="form-label">Payment Reference (₹49)</label>
          <input type="text" id="addon-ref" class="form-control" placeholder="UPI UTR / ref" />
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%;">Activate +10 Items Pack</button>
      </form>
    `);
  },

  async saveAddon(e, boutiqueId) {
    e.preventDefault();
    const btn = e.submitter || e.target.querySelector('button[type="submit"]');
    Utils.setButtonLoading(btn, true, 'Activating pack...');
    try {
      const exp = document.getElementById('addon-exp').value;
      const { error } = await sb.from('subscription_addons').insert([{
        boutique_id: boutiqueId,
        addon_name: 'Lookbook Extension Pack (+10 Items)',
        extra_lookbook_items: 10,
        is_active: true,
        expires_at: new Date(exp + 'T23:59:59Z').toISOString(),
        payment_reference: document.getElementById('addon-ref').value.trim() || null
      }]);
      if (error) throw error;
      Utils.toast('Lookbook Extension Pack (+10 items) activated!', 'success');
      App.closeModal();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      Utils.setButtonLoading(btn, false);
    }
  }
};