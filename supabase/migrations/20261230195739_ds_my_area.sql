-- Private dashboard projection. No user-supplied identity or entitlement changes.
create function public.ds_my_area() returns jsonb
language sql stable security definer set search_path = '' as $$
with me as (
 select u.id,u.email,p.is_pro,p.consumes_seat,p.subscription_end as personal_end,
 o.id org,o.name,o.seats_limit seats,o.subscription_end ends,
 coalesce(o.seats_limit>1 and p.organization_role='owner',false) admin
 from auth.users u left join public.profiles p on p.id=u.id
 left join public.organizations o on o.id=p.organization_id and p.organization_role in ('owner','member') and o.seats_limit>1
 where u.id=auth.uid() and u.deleted_at is null and u.email_confirmed_at is not null and u.email<>''
 and coalesce(to_jsonb(u)->>'is_anonymous','false')='false'
), mine as (
 select l.* from public.cutsports_licenses l join me on lower(l.email)=lower(me.email)
 and (l.profile_id is null or l.profile_id=me.id)
 where l.billing_kind='paid' and l.status in ('active','trialing','past_due','canceled')
 and l.paddle_subscription_id<>'' and l.paddle_customer_id<>''
), products as (
 select c.expires_at,c.status,exists(
 select 1 from mine d join public.paddle_price_catalog k on k.paddle_price_id=c.paddle_price_id
 where d.product='drawsports' and d.paddle_subscription_id=c.paddle_subscription_id
 and d.paddle_customer_id=c.paddle_customer_id and k.product='cutsports-pro'
 and 'drawsports'=any(k.pack_products) and k.seats=1
 ) pack from mine c where c.product='cutsports-pro'
)
select jsonb_build_object('email',email,'org',org,'name',name,'seats',seats,'ends',ends,
 'admin',admin,'seat',consumes_seat,'pro',is_pro,'personalEnd',personal_end,
 'enabled',ds_club.enabled(org),'billing',admin and exists(select from mine l where l.organization_id=org and l.product='drawsports'
 and exists(select from public.paddle_price_catalog k where k.paddle_price_id=l.paddle_price_id and k.seats>1 and k.product='drawsports')),
 'products',coalesce((select jsonb_agg(to_jsonb(x) order by x.expires_at desc) from products x),'[]'),
 'staff',case when admin then (select jsonb_agg(jsonb_build_object('id',p.id,'email',p.email,'owner',p.id=me.id,'seat',(p.organization_role='member' or coalesce(p.consumes_seat,true))) order by p.id=me.id desc,p.email)
 from public.profiles p where p.organization_id=me.org and (p.id=me.id or p.organization_role='member')) end,
 'pending',case when admin then (select jsonb_agg(jsonb_build_object('id',i.id,'email',i.email,'until',i.expires_at) order by i.expires_at)
 from public.organization_invites i where i.organization_id=me.org and i.status='pending' and (i.expires_at is null or i.expires_at>now())) end)
from me
$$;
revoke all on function public.ds_my_area() from public,anon;
grant execute on function public.ds_my_area() to authenticated;
