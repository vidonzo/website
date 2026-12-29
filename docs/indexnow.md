# IndexNow

IndexNow lets the site tell Bing, Yandex, Seznam, Naver and the other
participating engines that URLs changed, instead of waiting for a recrawl. One
submission to `https://api.indexnow.org/indexnow` is shared with all of them.

## The key

- File: `public/eb8fc09ac07303e0ed9e910cbe54f331.txt`, served at
  `https://vidonzo.com/eb8fc09ac07303e0ed9e910cbe54f331.txt`. Its content is the
  key itself.
- The key is **public by design**: it only proves that whoever submits URLs
  for `vidonzo.com` can publish files on it. It is not a secret.
- To rotate: delete the old file, add a new `<32 hex>.txt` containing its own
  name (`openssl rand -hex 16`), deploy, then submit. `tool/indexnow.mjs` refuses
  to run unless exactly one such file exists in `public/`.

## Running it — after every production deploy

The engines fetch the key file to verify a submission, so the deploy that
contains the key (and the changed pages) must already be live.

```bash
npm run build           # dist/ must match what was deployed
# ... deploy dist/ to Cloudflare Pages ...
curl -fsS https://vidonzo.com/eb8fc09ac07303e0ed9e910cbe54f331.txt   # sanity check
npm run indexnow -- --dry-run   # list the URLs, send nothing
npm run indexnow                # submit every URL in dist/sitemap-*.xml
```

Submit only a few changed pages instead of the whole sitemap:

```bash
npm run indexnow -- https://vidonzo.com/blog/what-is-iptv/ https://vidonzo.com/de/
```

Responses: `200` accepted, `202` accepted while the key is still being
verified (normal on the first submission). `403` means the key file is not
reachable or does not match, `422` means a URL is not on `vidonzo.com`, `429`
means too many requests — wait and retry. Submitting the full sitemap after a
deploy is fine; there is no need to do it more than once per deploy.
