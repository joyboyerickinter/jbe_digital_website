JBE Digital storefront — Next.js App Router, TypeScript, Tailwind CSS and Supabase.

Copy .env.example to .env.local and add your Supabase project URL and publishable key. Run npm install and npm run dev.

Never commit Supabase secret/service-role keys. RLS is enabled on all public tables. Admin authorization uses trusted app_metadata.role=admin, not user-editable metadata.
