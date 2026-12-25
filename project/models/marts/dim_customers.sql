select c.customer_id, c.customer_name, c.city, count(o.order_id) as orders, coalesce(sum(o.order_total), 0) as lifetime_value
from {{ ref("stg_customers") }} c
left join {{ ref("fct_orders") }} o using (customer_id)
group by 1, 2, 3
