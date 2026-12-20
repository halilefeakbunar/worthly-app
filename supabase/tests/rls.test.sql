begin;

create extension if not exists pgtap with schema extensions;

select plan(11);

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
) values
  (
    '11111111-1111-4111-8111-111111111111',
    'authenticated',
    'authenticated',
    'user-a@example.test',
    'test-password',
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'authenticated',
    'authenticated',
    'user-b@example.test',
    'test-password',
    '{"provider":"email","providers":["email"]}',
    '{}',
    now(),
    now()
  );

set local role authenticated;

set local "request.jwt.claim.sub" = '11111111-1111-4111-8111-111111111111';

insert into public.products (
  id,
  user_id,
  name,
  price,
  estimated_uses_per_month,
  estimated_lifespan_months,
  status
) values (
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  'User A product',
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
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111',
  '2026-12-20'
);

set local "request.jwt.claim.sub" = '22222222-2222-4222-8222-222222222222';

select is(
  (select count(*)::int from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  0,
  'User B cannot read User A profile'
);

select is(
  (select count(*)::int from public.products where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  0,
  'User B cannot read User A product'
);

select is(
  (select count(*)::int from public.usage_logs where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  0,
  'User B cannot read User A usage log'
);

select throws_ok(
  $$insert into public.products (
    user_id,
    name,
    price,
    estimated_uses_per_month,
    estimated_lifespan_months,
    status
  ) values (
    '11111111-1111-4111-8111-111111111111',
    'Forbidden product',
    100,
    1,
    12,
    'considering'
  )$$,
  '42501',
  'new row violates row-level security policy for table "products"',
  'User B cannot insert a product owned by User A'
);

select throws_ok(
  $$insert into public.usage_logs (
    product_id,
    user_id,
    used_at
  ) values (
    'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    '22222222-2222-4222-8222-222222222222',
    '2026-12-21'
  )$$,
  '42501',
  'new row violates row-level security policy for table "usage_logs"',
  'User B cannot create usage for User A product'
);

update public.products
set name = 'Changed by User B'
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

set local "request.jwt.claim.sub" = '11111111-1111-4111-8111-111111111111';

select is(
  (select name from public.products where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'User A product',
  'User B cannot update User A product'
);

set local "request.jwt.claim.sub" = '22222222-2222-4222-8222-222222222222';

delete from public.products
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

set local "request.jwt.claim.sub" = '11111111-1111-4111-8111-111111111111';

select is(
  (select count(*)::int from public.products where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1,
  'User B cannot delete User A product'
);

set local "request.jwt.claim.sub" = '22222222-2222-4222-8222-222222222222';

delete from public.usage_logs
where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

set local "request.jwt.claim.sub" = '11111111-1111-4111-8111-111111111111';

select is(
  (select count(*)::int from public.usage_logs where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  1,
  'User B cannot delete User A usage log'
);

select is(
  (select count(*)::int from public.products where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  1,
  'User A can read own product'
);

select is(
  (select count(*)::int from public.usage_logs where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
  1,
  'User A can read own usage log'
);

select is(
  (select count(*)::int from public.profiles where id = '11111111-1111-4111-8111-111111111111'),
  1,
  'User A can read own profile'
);

select * from finish();

rollback;
