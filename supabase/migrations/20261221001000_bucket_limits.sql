-- Files upload straight from the browser to Storage, so enforce size and
-- type on the buckets themselves (the app checks too, but this is the guard).
update storage.buckets
   set file_size_limit = 10485760,  -- 10 MB
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
 where id in ('order-files', 'vendor-files');

update storage.buckets
   set file_size_limit = 8388608,   -- 8 MB
       allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
 where id = 'catalogue';

update storage.buckets
   set file_size_limit = 4194304,   -- 4 MB
       allowed_mime_types = array['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel']
 where id = 'recipient-files';
