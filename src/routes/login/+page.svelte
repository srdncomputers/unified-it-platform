<script>
  import { signIn, signUp } from '$lib/supabase.js';
  import { goto } from '$app/navigation';

  let mode    = $state('login'); // 'login' | 'signup'
  let email   = $state('');
  let password = $state('');
  let name    = $state('');
  let loading = $state(false);
  let error   = $state('');
  let success = $state('');

  async function handleSubmit(e) {
    e.preventDefault();
    loading = true; error = ''; success = '';

    try {
      if (mode === 'login') {
        const { data, error: err } = await signIn(email, password);
        if (err) throw new Error(err.message);
        goto('/');
      } else {
        const { data, error: err } = await signUp(email, password, name);
        if (err) throw new Error(err.message);
        success = '✅ Account created! Check your email to confirm, then sign in.';
        mode = 'login';
      }
    } catch(err) {
      error = err.message;
    }
    loading = false;
  }
</script>

<div class="login-page">
  <!-- Animated background -->
  <div class="bg-grid"></div>
  <div class="bg-glow"></div>

  <div class="login-card">
    <!-- Logo -->
    <div class="logo">
      <div class="logo-icon">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="M12 2L2 7l10 5 10-5-10-5z"/>
          <path d="M2 17l10 5 10-5"/>
          <path d="M2 12l10 5 10-5"/>
        </svg>
      </div>
      <div>
        <div class="logo-name">SRDN Unified IT</div>
        <div class="logo-sub">Intelligence Platform</div>
      </div>
    </div>

    <!-- Tabs -->
    <div class="tabs">
      <button class="tab" class:active={mode==='login'} onclick={()=>{mode='login';error='';success='';}}>Sign In</button>
      <button class="tab" class:active={mode==='signup'} onclick={()=>{mode='signup';error='';success='';}}>Create Account</button>
    </div>

    <form onsubmit={handleSubmit}>
      {#if mode === 'signup'}
        <div class="fg">
          <label>Your Name</label>
          <input bind:value={name} placeholder="Rupesh Sinha" required/>
        </div>
      {/if}

      <div class="fg">
        <label>Email Address</label>
        <input type="email" bind:value={email} placeholder="you@company.com" required/>
      </div>

      <div class="fg">
        <label>Password</label>
        <input type="password" bind:value={password} placeholder="••••••••" required minlength="6"/>
      </div>

      {#if error}
        <div class="alert error">⚠️ {error}</div>
      {/if}
      {#if success}
        <div class="alert success">{success}</div>
      {/if}

      <button type="submit" class="submit-btn" disabled={loading}>
        {#if loading}
          <span class="spinner"></span> {mode === 'login' ? 'Signing in...' : 'Creating account...'}
        {:else}
          {mode === 'login' ? '→ Sign In' : '→ Create Account'}
        {/if}
      </button>
    </form>

    <div class="footer-note">
      {#if mode === 'login'}
        New user? <button class="link-btn" onclick={()=>{mode='signup';error='';}}>Create a free account</button>
      {:else}
        Already have an account? <button class="link-btn" onclick={()=>{mode='login';error='';}}>Sign in</button>
      {/if}
    </div>

    <div class="byok-note">
      🔑 Bring Your Own API Key — Claude, OpenAI or Gemini<br/>
      ☁️ Connect unlimited AWS, Azure & GCP accounts
    </div>
  </div>
</div>

<style>
  :global(*){box-sizing:border-box;margin:0;padding:0;}
  :global(body){font-family:'Segoe UI',system-ui,sans-serif;background:#060d1a;color:#e2eaf2;}

  .login-page{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;position:relative;overflow:hidden;}

  .bg-grid{position:fixed;inset:0;background-image:linear-gradient(rgba(0,180,216,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(0,180,216,0.04) 1px,transparent 1px);background-size:40px 40px;pointer-events:none;}
  .bg-glow{position:fixed;top:-200px;right:-200px;width:600px;height:600px;background:radial-gradient(circle,rgba(0,180,216,0.12),transparent 70%);pointer-events:none;animation:glow 8s ease-in-out infinite;}
  @keyframes glow{0%,100%{transform:scale(1);}50%{transform:scale(1.1);}}

  .login-card{
    background:rgba(8,16,32,0.9);
    border:1px solid rgba(0,180,216,0.2);
    border-radius:16px;
    padding:36px;
    width:100%;
    max-width:420px;
    backdrop-filter:blur(20px);
    position:relative;
    z-index:1;
    box-shadow:0 24px 64px rgba(0,0,0,0.5);
  }

  .logo{display:flex;align-items:center;gap:12px;margin-bottom:28px;}
  .logo-icon{width:48px;height:48px;background:linear-gradient(135deg,#0077b6,#00b4d8);border-radius:12px;display:flex;align-items:center;justify-content:center;color:#fff;flex-shrink:0;}
  .logo-name{font-size:18px;font-weight:700;color:#fff;}
  .logo-sub{font-size:11px;color:#00b4d8;text-transform:uppercase;letter-spacing:.1em;margin-top:2px;}

  .tabs{display:flex;background:rgba(255,255,255,0.04);border:1px solid rgba(0,180,216,0.12);border-radius:10px;padding:4px;margin-bottom:24px;gap:4px;}
  .tab{flex:1;padding:8px;border:none;background:transparent;color:rgba(255,255,255,0.5);font-size:13px;font-weight:500;cursor:pointer;border-radius:7px;transition:all .15s;}
  .tab.active{background:rgba(0,180,216,0.15);color:#00b4d8;border:1px solid rgba(0,180,216,0.25);}
  .tab:hover:not(.active){color:#fff;}

  form{display:flex;flex-direction:column;gap:16px;}
  .fg{display:flex;flex-direction:column;gap:6px;}
  label{font-size:12px;font-weight:500;color:rgba(255,255,255,0.6);}
  input{background:rgba(255,255,255,0.06);border:1.5px solid rgba(0,180,216,0.2);border-radius:8px;color:#e2eaf2;font-family:inherit;font-size:14px;padding:11px 14px;outline:none;transition:border-color .14s;}
  input:focus{border-color:#00b4d8;background:rgba(0,180,216,0.06);}
  input::placeholder{color:rgba(255,255,255,0.2);}

  .alert{padding:10px 14px;border-radius:8px;font-size:13px;}
  .alert.error{background:rgba(230,57,70,0.12);border:1px solid rgba(230,57,70,0.3);color:#ff8088;}
  .alert.success{background:rgba(45,198,83,0.1);border:1px solid rgba(45,198,83,0.3);color:#2dc653;}

  .submit-btn{padding:13px;border-radius:10px;background:linear-gradient(135deg,#00b4d8,#0077b6);color:#fff;font-family:inherit;font-size:14px;font-weight:600;border:none;cursor:pointer;transition:all .2s;display:flex;align-items:center;justify-content:center;gap:8px;margin-top:4px;}
  .submit-btn:hover:not(:disabled){transform:translateY(-1px);box-shadow:0 8px 24px rgba(0,180,216,0.35);}
  .submit-btn:disabled{opacity:.5;cursor:not-allowed;transform:none;}

  .spinner{width:16px;height:16px;border:2px solid rgba(255,255,255,0.3);border-top-color:#fff;border-radius:50%;animation:spin .7s linear infinite;}
  @keyframes spin{to{transform:rotate(360deg);}}

  .footer-note{text-align:center;font-size:13px;color:rgba(255,255,255,0.4);margin-top:20px;}
  .link-btn{background:none;border:none;color:#00b4d8;cursor:pointer;font-size:13px;text-decoration:underline;}

  .byok-note{margin-top:20px;padding:12px 14px;background:rgba(0,180,216,0.05);border:1px solid rgba(0,180,216,0.12);border-radius:8px;font-size:11.5px;color:rgba(255,255,255,0.4);text-align:center;line-height:1.8;}
</style>
