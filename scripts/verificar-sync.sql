-- Solo lectura. Usa un SKU nuevo y exclusivo del negocio de prueba.
with producto as (
  select id, business_id from catalog.products
  where sku = 'SYNC-AB-001' and deleted_at is null
), ventas as (
  select s.business_id, s.id, s.sale_number, s.notes, s.status,
         s.total_minor, i.product_id, i.id as item_id, i.quantity
  from producto p
  join commerce.sale_items i on i.business_id=p.business_id and i.product_id=p.id
  join commerce.sales s on s.business_id=i.business_id and s.id=i.sale_id
)
select p.business_id, p.id as producto,
       b.quantity as stock,
       (select sum(m.quantity_delta) from commerce.inventory_movements m
        where m.business_id=p.business_id and m.product_id=p.id) as saldo_movimientos,
       (select count(*) from commerce.inventory_movements m
        where m.business_id=p.business_id and m.product_id=p.id and m.movement_type='sale') as descuentos,
       (select count(distinct v.id) from ventas v where v.business_id=p.business_id and v.product_id=p.id) as ventas,
       (select count(*) from commerce.mutation_receipts r
        where r.business_id=p.business_id and r.action='sale.create'
        and r.request_data->>'id' in (select v.id::text from ventas v where v.product_id=p.id)) as confirmaciones,
       (select coalesce(jsonb_agg(jsonb_build_object('nota',v.notes,'numero',v.sale_number,
          'estado',v.status,'cantidad',v.quantity,'importe_PEN',v.total_minor/100.0,
          'movimientos_correctos',(select count(*) from commerce.inventory_movements m
            where m.business_id=v.business_id and m.sale_item_id=v.item_id and m.product_id=v.product_id
              and m.movement_type='sale' and m.quantity_delta=-v.quantity)) order by v.notes),'[]'::jsonb)
        from ventas v where v.business_id=p.business_id and v.product_id=p.id) as detalle
from producto p left join commerce.inventory_balances b
  on b.business_id=p.business_id and b.product_id=p.id;
