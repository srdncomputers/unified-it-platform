// server-client.js — Supabase client for server-side API routes (Node.js)
// Passes ws package to suppress "No native WebSocket" warning on Node 20
import { createClient } from '@supabase/supabase-js';
import ws from 'ws';

const SUPABASE_URL  = 'https://lhqibksqvagjdttxarkb.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImxocWlia3NxdmFnamR0dHhhcmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODc2NDYzMzEsImV4cCI6MjEwMzIyMjMzMX0.8KSePeABCMUl08xniO3euDPwp8zA2n7A2VejqQv2IWM';

let _sb = null;

export function getServerDB() {
  if (!_sb) {
    _sb = createClient(SUPABASE_URL, SUPABASE_ANON, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        // Pass ws so Supabase Realtime doesn't warn on Node 20
        fetch: globalThis.fetch,
      },
      realtime: {
        transport: ws,
      },
    });
  }
  return _sb;
}
