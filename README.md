# loupe

A fashion recommendation agent that finds small, Instagram-native Korean clothing brands and builds outfits around your taste and body type.

![loupe home](shots/d-8-home.png)

## Why

In Korea, many interesting clothing brands live almost entirely on Instagram. They sell through their own small web stores instead of big platforms like Musinsa or 29CM, so finding them means following accounts, clicking through bios, and checking dozens of separate sites by hand. Even after finding something, you still have to work out whether it suits your body type and the season.

loupe does that digging for you. It checks these brands' stores every day, keeps a catalog of their products, and recommends items, outfits, and brands based on your taste and body type.

## What it does

**Style recommendations.** Describe a look in your own words ("vintage outerwear", "something warm for winter") and loupe returns products from the catalog, each with a photo, a one-line reason, and a link to the brand's own store.

**Body type fit.** Pick your body type (straight, wave, or natural). Products that suit it get a badge. If you mention your body type in the question, it is applied strongly; otherwise it is applied lightly.

**Outfits.** Tap "build an outfit" on any product and loupe fills the remaining slots (top, bottom, shoes, bag, accessory). Rules in code check the season, layering order, and duplicate items. You can ask for another combination or change a single slot ("make the skirt warmer") while keeping the rest.

**Photo search.** Upload a photo and loupe describes it as editable chips (item, color, material, fit, length) and finds similar products by image similarity. Other items in the photo appear as chips too, so you can search for the shorts instead of the coat.

**Honest when it has nothing.** If the catalog has nothing that matches (a wedding dress, for example), loupe says so instead of forcing a similar item.

**Taste map and brand digging.** Likes, saved brands, and saved outfits carry over between conversations. From any saved brand you can dig for similar brands in the catalog, and a separate workflow searches the web for brands that aren't in the catalog yet.

## Numbers

| | |
|---|---|
| Brands | 31 |
| Products | about 13,000 (tops, bottoms, outerwear, dresses, shoes, bags, hats, accessories) |
| Catalog refresh | daily: new products, sold-out items, price and link changes |
| Out-of-catalog requests refused | 8/8 |
| Normal requests wrongly refused | 0/33 |
| Constraint compliance | 87/87 |
| Reasons consistent with product data | 90% (up from 58%) |
| Poor body-type matches | 0/3 (down from 2/3) |

Evaluated on a held-out test set, averaged over three runs.

## How it works

```
brand web stores (31)
        │  daily at 04:00
        ▼
crawler ── new products, sold-out / price / link recheck
        │
        ▼
product DB ── text embeddings (bge-m3) + LLM-extracted attributes
           └─ image index (FashionCLIP)
        │
        ▼
Dify chatflow (gpt-5-mini via OpenRouter)
  ├─ recommendation  ├─ outfit  ├─ photo search  └─ brand digging
        │
        ▼
web app (Next.js) ──▶ brand's own store
```

The main design rule: **the LLM extracts, the code checks.** Asking the model in the prompt to refuse missing items, respect body types, or follow layering rules was unreliable. So the model only extracts keywords and attributes, and code decides whether a product passes. This is what made refusal, body-type fit, and outfit rules stable.

## Repository layout

| Path | Contents |
|---|---|
| `web/` | Next.js app, built on Dify's webapp-conversation template |
| `dify/` | Dify app exports. `brand-dig.yml` is the digging workflow; numbered files are versions of the recommendation chatflow |
| `dify_nodes_v5/` | Source for the Dify code nodes and the scripts that assemble and patch the app |
| `eval/` | Evaluation scripts and results |
| `shots/` | Screenshots, desktop (`d-`) and mobile (`m-`) |
| `loupe-up.sh` | Starts Dify, Ollama, the photo service, and the web app in order |

The crawler, attribute extraction, body-type scoring, and photo service live in a separate repository: **[loupe-crawler](https://github.com/seungyeoncha22/loupe-crawler)**. The product database itself is not included.

## Running locally

**1. Dify apps.** In Dify, open the app and use *Import DSL* to load the latest recommendation chatflow from `dify/` and `dify/brand-dig.yml`, then add your OpenRouter and Tavily API keys.

**2. Crawler and photo service.** See [loupe-crawler](https://github.com/seungyeoncha22/loupe-crawler).

**3. Web app.**

```bash
cd web
npm install
cp .env.example .env.local   # fill in your Dify app keys and API URL
cd ..
./loupe-up.sh                # or: cd web && npm run dev
```

Then open `http://localhost:3000`. `.env.local` contains API keys and is ignored by git.

## Business model

loupe doesn't sell products itself. It sends shoppers to each brand's own store, where the brand keeps the customer, and takes a 7% fee only when a purchase happens. Average platform fees for Korean online sellers are about 20.6%. A question costs about 3 KRW in LLM calls, and the service breaks even at about 460 monthly users.

## What's next

- Brand onboarding with consent, so brands approve product collection and photo use
- Stronger discovery of unfamiliar brands, with a user-controlled balance between familiar and new brands
- Replacing assumed user behavior with measured click and purchase data

## License

`web/` is based on [langgenius/webapp-conversation](https://github.com/langgenius/webapp-conversation). See `web/LICENSE` and `web/THIRD_PARTY_NOTICES.md` for the original license terms.
