// ============================================================================
// STITCHORA V1 — AUTHENTICATION, ONBOARDING & SESSION STATE
// ============================================================================

const Auth = {
  state: {
    user: null,
    profile: null,
    boutique: null,
    member: null,
    permissions: null,
    subscription: null,
    addons: [],
    usage: null
  },

  async init() {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    this.state.user = data?.session?.user || null;

    if (this.state.user) {
      await this.loadWorkspaceContext();
    }

    sb.auth.onAuthStateChange((_event, session) => {
      const nextUser = session?.user || null;
      if (!nextUser) {
        this.resetState();
        App.clearCache();
        App.showAuthScreen();
        return;
      }

      const userChanged = this.state.user?.id !== nextUser.id;
      this.state.user = nextUser;
      if (userChanged) {
        this.clearWorkspaceContext();
        App.clearCache();
      }

      Promise.resolve()
        .then(() => this.loadWorkspaceContext())
        .then(() => App.routeAfterAuth())
        .catch(error => {
          console.error('Workspace load failed after auth state change:', error);
          this.clearWorkspaceContext();
          App.clearCache();
          App.showAuthScreen();
          Utils.toast('Could not load your workspace. Please refresh and try again.', 'error');
        });
    });

    return this.state;
  },

  resetState() {
    this.state = {
      user: null,
      profile: null,
      boutique: null,
      member: null,
      permissions: null,
      subscription: null,
      addons: [],
      usage: null
    };
  },

  clearWorkspaceContext() {
    this.state.profile = null;
    this.state.boutique = null;
    this.state.member = null;
    this.state.permissions = null;
    this.state.subscription = null;
    this.state.addons = [];
    this.state.usage = null;
  },

  async signUp(fullName, email, password, phone) {
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, phone }
      }
    });
    if (error) throw error;
    return data;
  },

  async signIn(email, password) {
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  },

  async signOut() {
    try {
      const { error } = await sb.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error('Sign-out failed:', error);
      Utils.toast('Could not sign out. Please try again.', 'error');
    }
  },

  async loadWorkspaceContext() {
    if (!this.state.user) return;
    this.clearWorkspaceContext();

    // 1. Load Profile
    const { data: profile, error: profErr } = await sb
      .from('profiles')
      .select('*')
      .eq('id', this.state.user.id)
      .single();

    if (profErr) throw profErr;

    // 2. Find Boutique Membership (Owner or Staff)
    const { data: members, error: memErr } = await sb
      .from('boutique_members')
      .select('*, boutiques(*)')
      .eq('user_id', this.state.user.id)
      .eq('is_active', true)
      .limit(1);

    if (memErr) throw memErr;

    const activeMember = members && members.length > 0 ? members[0] : null;
    this.state.profile = profile || null;
    this.state.member = activeMember;
    this.state.boutique = activeMember?.boutiques || null;

    // 3. Load Permissions, Subscription, Add-ons & Monthly Usage if Boutique exists
    if (this.state.boutique) {
      const bId = this.state.boutique.id;
      const currentMonth = new Date().toISOString().slice(0, 7); // YYYY-MM

      const [permRes, subRes, addonRes, usageRes] = await Promise.all([
        sb.from('staff_permissions').select('*').eq('member_id', activeMember.id).maybeSingle(),
        sb.from('subscriptions').select('plan, status, trial_ends_at, current_period_end').eq('boutique_id', bId).maybeSingle(),
        sb.from('subscription_addons').select('extra_lookbook_items, expires_at, is_active').eq('boutique_id', bId).eq('is_active', true),
        sb.from('monthly_usage_logs').select('*').eq('boutique_id', bId).eq('usage_month', currentMonth).maybeSingle()
      ]);

      const failedResult = [permRes, subRes, addonRes, usageRes].find(result => result.error);
      if (failedResult) throw failedResult.error;

      this.state.permissions = permRes.data || null;
      this.state.subscription = subRes.data || null;
      this.state.addons = addonRes.data || [];
      this.state.usage = usageRes.data || { whatsapp_reminders_sent: 0 };
    }
  },

  async createBoutique({ name, phone, whatsapp_number, address, city }) {
    const { data: { user }, error: sessionError } = await sb.auth.getUser();
    if (sessionError) {
      throw new Error(`Could not verify your session: ${sessionError.message}`);
    }
    if (!user) {
      throw new Error('Your session is no longer active. Please sign in again before creating a boutique.');
    }
    this.state.user = user;

    const { data, error } = await sb.rpc('create_boutique_workspace', {
      p_name: name,
      p_phone: phone,
      p_whatsapp: whatsapp_number || phone,
      p_city: city,
      p_address: address
    });

    if (error) throw error;
    await this.loadWorkspaceContext();
    return data;
  },

  getSubscriptionSummary() {
    const sub = this.state.subscription;
    if (!sub) {
      return { label: 'No Plan', active: false, daysLeft: 0, waLimit: 40, lookbookLimit: 2, itemCap: 20 };
    }

    const now = new Date();
    const plan = sub.plan || 'trial';
    const waLimit = plan === 'growth' ? 200 : 40;
    const lookbookLimit = plan === 'growth' ? 6 : 2;
    const baseItemCap = plan === 'growth' ? 50 : 20;

    const activeAddons = (this.state.addons || []).filter(a => new Date(a.expires_at) >= now);
    const bonusItems = activeAddons.reduce((sum, a) => sum + Number(a.extra_lookbook_items || 0), 0);

    if (sub.status === 'trialing') {
      const end = new Date(sub.trial_ends_at);
      const daysLeft = Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
      const active = now <= end;
      return {
        label: active ? `14-Day Trial (${daysLeft}d left)` : 'Trial Expired',
        active,
        daysLeft,
        plan,
        waLimit,
        lookbookLimit,
        itemCap: baseItemCap + bonusItems,
        bonusItems
      };
    }

    if (sub.status === 'active') {
      const end = sub.current_period_end ? new Date(sub.current_period_end) : null;
      const daysLeft = end ? Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24))) : 30;
      const active = !end || now <= end;
      const planTitle = plan === 'growth' ? 'Growth (₹299/mo)' : 'Starter (₹149/mo)';
      return {
        label: active ? `${planTitle} • ${daysLeft}d left` : 'Plan Expired',
        active,
        daysLeft,
        plan,
        waLimit,
        lookbookLimit,
        itemCap: baseItemCap + bonusItems,
        bonusItems
      };
    }

    return {
      label: 'Subscription Inactive',
      active: false,
      daysLeft: 0,
      plan,
      waLimit,
      lookbookLimit,
      itemCap: baseItemCap + bonusItems,
      bonusItems
    };
  },

  can(permissionKey) {
    if (this.state.profile?.is_super_admin) return true;
    if (this.state.member?.role === 'owner') return true;
    return Boolean(this.state.permissions?.[permissionKey]);
  }
};