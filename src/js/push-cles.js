// Clés publiques Web Push (VAPID) par projet Firebase (notifications, 8 déc. 2026) : pas des secrets. Les clés
// privées sont dans Secret Manager (secret « VAPID », JSON { publique, privee }) ; en essai local, dans
// functions/.secret.local (jamais dans Git). Une clé publique changée ici doit l'être aussi dans le secret.
export const CLES_PUSH = {
  'alfamous-essai': 'BC25jlB4lWkZ1sB6uu-w3XxQGIiCGC9qpcKurXGXZ443Q1wmD1s6xogy34SmJM928T1ivLhwCETL7kDcxbctGHM',
  'alfamous-atelier': 'BLJa7nGRUP_0OflElHsjLm53pBkNe-8Ae66RikZkEtruMOA7pNxdqoLt5Iqp0EYTiLsRrabrSfGSTsWe8TJSVxQ',
  'demo-alfamous1': 'BLdbUN2i4rsIq75HtJiAVJpIVHQQVaKseSWWV80v1TiVI_WuJkcDS_LdNo1-0SNkZnggh86uvc4jBOgqNBEARg4',
};
