-- Allow owners to delete their own uploaded photos and certificates.
-- Needed so deleting a cat can also clean up its stored files.

create policy "cat photos owner delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'cat-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "certs owner delete"
on storage.objects for delete to authenticated
using (
  bucket_id = 'vaccination-certs'
  and (storage.foldername(name))[1] = auth.uid()::text
);
