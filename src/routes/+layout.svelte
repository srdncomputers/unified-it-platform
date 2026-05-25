<script>
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { page } from '$app/stores';
  import { supabase } from '$lib/supabase.js';

  let { children } = $props();

  onMount(() => {
    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const isLoginPage = $page.url.pathname === '/login';
      if (!session && !isLoginPage) {
        goto('/login');
      }
      if (session && isLoginPage) {
        goto('/');
      }
    });

    // Check initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      const isLoginPage = $page.url.pathname === '/login';
      if (!session && !isLoginPage) {
        goto('/login');
      }
    });

    return () => subscription.unsubscribe();
  });
</script>

{@render children()}
