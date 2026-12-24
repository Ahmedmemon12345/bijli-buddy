// Supabase ka address aur publishable key. Yeh key public hoti hai (browser mein sab ko
// nazar aati hai); data ki hifazat database ki RLS policies karti hain.
// Yahan service_role ya secret key KABHI na likhein.
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://wrzrwspohywtrkbftpqr.supabase.co';
export const SUPABASE_KEY =
  import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_K0-X7pqjqk1oE9OyRzmJvw_vP89d8Zn';
