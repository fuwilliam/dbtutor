select cast(ordered_at as date) as order_date, count(*) as orders, sum(order_total) as revenue
from {{ ref("fct_orders") }}
where status != 'cancelled'
group by 1
