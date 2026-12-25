{# Simulates a day of new activity: 3 new orders arrive and order 30 becomes refunded #}
{% macro new_day() %}
  {% do run_query("update raw.orders set status = 'refunded', loaded_at = timestamp '2026-02-11 12:00:00' where id = 30") %}
  {% do run_query("insert into raw.orders values (31, 8, 'completed', timestamp '2026-02-11 09:00:00', timestamp '2026-02-11 12:00:00'), (32, 2, 'completed', timestamp '2026-02-11 10:00:00', timestamp '2026-02-11 12:00:00'), (33, 5, 'shipped', timestamp '2026-02-11 11:00:00', timestamp '2026-02-11 12:00:00')") %}
  {% do run_query("insert into raw.order_items values (901, 31, 1, 2), (902, 32, 4, 1), (903, 33, 6, 3)") %}
{% endmacro %}
