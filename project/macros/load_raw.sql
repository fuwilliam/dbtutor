{# Stands in for your ingestion tool: dbt run-operation load_raw #}
{% macro load_raw() %}
  {% do run_query("create schema if not exists raw") %}
  {% for t in ["customers", "products", "orders", "order_items"] %}
    {% do run_query("create or replace table raw." ~ t ~ " as select * from read_csv('raw/" ~ t ~ ".csv', header=true)") %}
  {% endfor %}
{% endmacro %}
