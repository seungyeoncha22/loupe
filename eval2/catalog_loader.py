"""catalog.jsonl 로더.

catalog.jsonl: 한 줄 = 상품 하나 (수집기 DB에서 export)
  필수: brand, url
  권장: id, name, category(상의/하의/아우터), color, material, style_tags, price, image_url

실행:
  python catalog_loader.py            # 상품 수·브랜드 목록 확인
  python catalog_loader.py familiar   # 현재 브랜드 전체를 familiar_brands.json으로 저장
"""
import json
import re
import sys
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).parent
IMG_EXT = (".jpg", ".jpeg", ".png", ".webp", ".gif")
# 카페24(product_no), 아임웹(idx) 등 상품 번호가 쿼리에 들어가는 몰 대응
ID_PARAMS = ("product_no", "idx", "no", "goods_no", "branduid")


def product_key(url: str) -> str:
    """같은 상품이면 PC/모바일/추적 파라미터가 달라도 같은 키가 나오게 한다."""
    u = urlparse(url.strip())
    host = u.netloc.lower().removeprefix("www.").removeprefix("m.")
    qs = parse_qs(u.query)
    for p in ID_PARAMS:
        if p in qs:
            return f"{host}#{qs[p][0]}"
    m = re.search(r"/product/[^/]+/(\d+)", u.path)  # 카페24 경로형 URL
    if m:
        return f"{host}#{m.group(1)}"
    return host + u.path.rstrip("/")


def is_image_url(url: str) -> bool:
    return urlparse(url).path.lower().endswith(IMG_EXT)


def load_catalog(path=HERE / "catalog.jsonl"):
    by_key, brands = {}, set()
    with open(path, encoding="utf-8") as f:
        for i, line in enumerate(f, 1):
            line = line.strip()
            if not line:
                continue
            p = json.loads(line)
            if not p.get("brand") or not p.get("url"):
                raise ValueError(f"{path}:{i} brand 또는 url 누락")
            k = product_key(p["url"])
            if k in by_key:
                print(f"[경고] 키 중복 {k} ({p['url']})", file=sys.stderr)
            by_key[k] = p
            brands.add(p["brand"])
    return by_key, brands


if __name__ == "__main__":
    by_key, brands = load_catalog()
    print(f"상품 {len(by_key)}개, 브랜드 {len(brands)}개")
    for b in sorted(brands):
        print(" -", b)
    if len(sys.argv) > 1 and sys.argv[1] == "familiar":
        out = HERE / "familiar_brands.json"
        out.write_text(json.dumps(sorted(brands), ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"→ {out} 저장 (3번 확장 전 기준 브랜드)")
