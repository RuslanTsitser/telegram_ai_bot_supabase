-- Удаляет ссылки на фото: в них записан токен бота.
-- Сами фото остаются доступны через get-photo по image_file_id.

begin;

update public.food_analysis
set image_url = null
where image_url is not null and image_file_id is not null;

update public.physical_activities
set image_url = null
where image_url is not null and image_file_id is not null;

commit;
