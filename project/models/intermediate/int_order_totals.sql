select i.order_id, sum(i.quantity) as items, sum(i.quantity * p.price) as order_total
from {{ ref("stg_order_items") }} i
join {{ ref("stg_products") }} p using (product_id)
group by 1
