select id as customer_id, name as customer_name, email, city, created_at
from {{ source("shop", "customers") }}
