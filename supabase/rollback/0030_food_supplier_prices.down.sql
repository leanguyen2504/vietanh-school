-- Hoàn tác 0030: giá đang dùng (food_prices) giữ nguyên. Giá của các nhà cung cấp khác sẽ mất, xuất bảng ra trước khi chạy.
drop trigger if exists food_prices_to_supplier on public.food_prices;
drop function if exists app.food_price_to_supplier();
drop table if exists public.food_supplier_prices;
