select o.order_id, o.customer_id, o.status, o.ordered_at, t.items, t.order_total
from {{ ref("stg_orders") }} o
join {{ ref("int_order_totals") }} t using (order_id)
