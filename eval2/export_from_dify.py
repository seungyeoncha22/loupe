"""Dify 지식베이스에 들어 있는 상품을 catalog.jsonl로 내보낸다.

준비: Dify 상단 Knowledge → (오른쪽 위) API → API Key 생성 (dataset-로 시작)
  export DIFY_BASE_URL=http://localhost/v1
  export DIFY_DATASET_KEY=dataset-xxxx

  python export_from_dify.py              # 지식베이스 목록 + 청크 샘플 출력
  python export_from_dify.py --dataset <ID>   # 해당 지식베이스를 catalog.jsonl로 저장
"""
import argparse
import json
import os
import sys
from pathlib import Path

import requests

BASE = os.environ.get("DIFY_BASE_URL", "http://localhost/v1").rstrip("/")
KEY = os.environ.get("DIFY_DATASET_KEY", "")
H = {"Authorization": f"Bearer {KEY}"}
OUT = Path(__file__).parent / "catalog.jsonl"

# 청크 본문 "키: 값" 줄 → catalog 필드. 샘플을 보고 왼쪽 이름을 맞출 것
FIELDS = {"브랜드": "brand", "brand": "brand", "상품명": "name", "name": "name", "title": "name",
          "카테고리": "category", "category": "category", "색상": "color", "색": "color", "color": "color",
          "소재": "material", "material": "material", "스타일": "style_tags", "style": "style_tags",
          "태그": "style_tags", "가격": "price", "price": "price",
          "링크": "url", "url": "url", "상품 링크": "url", "이미지": "image_url", "image": "image_url"}


def get_all(path):
    items, page = [], 1
    while True:
        r = requests.get(f"{BASE}{path}", headers=H, params={"page": page, "limit": 100}, timeout=60)
        r.raise_for_status()
        j = r.json()
        items += j.get("data", [])
        if not j.get("has_more"):
            return items
        page += 1


def parse(content: str, doc_meta: dict) -> dict:
    p = {}
    for line in content.splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            k = k.strip().strip("-* ").lower()
            if k in FIELDS and v.strip():
                p[FIELDS[k]] = v.strip()
    for k, v in (doc_meta or {}).items():  # 문서 메타데이터가 있으면 우선
        if k in FIELDS.values() and v:
            p[k] = v
    return p


def doc_meta_of(doc):
    m = doc.get("doc_metadata") or {}
    if isinstance(m, list):  # 버전에 따라 [{name, value}] 형식
        m = {x.get("name"): x.get("value") for x in m}
    return m


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dataset")
    args = ap.parse_args()
    if not KEY:
        sys.exit("DIFY_DATASET_KEY 환경변수를 설정하세요 (Knowledge → API에서 발급)")

    if not args.dataset:
        for d in get_all("/datasets"):
            print(f"{d['id']}  {d['name']}  (문서 {d.get('document_count')}개)")
            docs = get_all(f"/datasets/{d['id']}/documents")
            if docs:
                segs = get_all(f"/datasets/{d['id']}/documents/{docs[0]['id']}/segments")
                if segs:
                    print("  ── 청크 샘플 ──")
                    print("  " + segs[0]["content"][:400].replace("\n", "\n  "))
                print("  문서 메타데이터:", doc_meta_of(docs[0]))
            print()
        print("상품이 들어 있는 지식베이스 ID로: python export_from_dify.py --dataset <ID>")
        return

    docs = get_all(f"/datasets/{args.dataset}/documents")
    ok, bad = 0, []
    with open(OUT, "w", encoding="utf-8") as f:
        for i, doc in enumerate(docs, 1):
            meta = doc_meta_of(doc)
            for s in get_all(f"/datasets/{args.dataset}/documents/{doc['id']}/segments"):
                p = parse(s.get("content", ""), meta)
                if p.get("brand") and p.get("url"):
                    f.write(json.dumps(p, ensure_ascii=False) + "\n")
                    ok += 1
                else:
                    bad.append(s.get("content", "")[:120])
            print(f"\r문서 {i}/{len(docs)} 처리, 상품 {ok}개", end="")
    print(f"\n→ {OUT} 저장: {ok}개")
    if bad:
        print(f"[경고] brand/url을 못 읽은 청크 {len(bad)}개. 예시:")
        for b in bad[:3]:
            print("  ", b.replace("\n", " | "))
        print("→ FIELDS 표에 그 청크의 키 이름을 추가하고 다시 실행")


if __name__ == "__main__":
    main()
