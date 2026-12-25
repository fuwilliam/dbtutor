// The graph of project/, drawn on the home page. runtime/test_selectors.mjs compares it with real `dbt ls`.
import type { Dag, PlacedNode } from './select';
const source = (name: string, row: number): PlacedNode => ({ name, type: 'source', layer: 0, row, path: 'models/staging/_sources.yml' });
const model = (name: string, layer: number, row: number, folder: string, materialized: string): PlacedNode => ({ name, type: 'model', layer, row, materialized, path: `models/${folder}/${name}.sql` });
export const dag: Dag = {
  nodes: [
    source('shop.order_items', 0), source('shop.products', 1), source('shop.orders', 2), source('shop.customers', 3),
    model('stg_order_items', 1, 0, 'staging', 'view'), model('stg_products', 1, 1, 'staging', 'view'), model('stg_orders', 1, 2, 'staging', 'view'), model('stg_customers', 1, 3, 'staging', 'view'),
    model('int_order_totals', 2, 0.5, 'intermediate', 'ephemeral'), model('fct_orders', 3, 1.25, 'marts', 'table'), model('daily_revenue', 4, 0.75, 'marts', 'table'), model('dim_customers', 4, 2.25, 'marts', 'table'),
  ],
  edges: [
    ['shop.order_items', 'stg_order_items'], ['shop.products', 'stg_products'], ['shop.orders', 'stg_orders'], ['shop.customers', 'stg_customers'],
    ['stg_order_items', 'int_order_totals'], ['stg_products', 'int_order_totals'], ['int_order_totals', 'fct_orders'], ['stg_orders', 'fct_orders'],
    ['fct_orders', 'daily_revenue'], ['fct_orders', 'dim_customers'], ['stg_customers', 'dim_customers'],
  ],
};
