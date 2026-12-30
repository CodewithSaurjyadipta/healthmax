INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users WHERE email = 'admin@healthmax.in'
ON CONFLICT DO NOTHING;