begin;

create extension if not exists pgtap with schema extensions;

select plan(3);

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at
) values (
  '33333333-3333-4333-8333-333333333333',
  'authenticated',
  'authenticated',
  'delete-user@example.test',
  'test-password',
  '{"provider":"email","providers":["email"]}',
  '{}',
  now(),
  now()
);

insert into public.products (
  id,
  user_id,
  name,
  price,
  estimated_uses_per_month,
  estimated_lifespan_months,
  status
) values (
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '33333333-3333-4333-8333-333333333333',
  'Delete test product',
  1000,
  4,
  12,
  'owned'
);

insert into public.usage_logs (
  id,
  product_id,
  user_id,
  used_at
) values (
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '33333333-3333-4333-8333-333333333333',
  '2026-12-20'
);

delete from auth.users
where id = '33333333-3333-4333-8333-333333333333';

select is(
  (select count(*)::int from public.profiles where id = '33333333-3333-4333-8333-333333333333'),
  0,
  'Deleting auth user removes profile'
);

select is(
  (select count(*)::int from public.products where id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'),
  0,
  'Deleting auth user removes products'
);

select is(
  (select count(*)::int from public.usage_logs where id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'),
  0,
  'Deleting auth user removes usage logs'
);

select * from finish();

rollback;
