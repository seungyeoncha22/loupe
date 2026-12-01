#!/usr/bin/env bash
# loupe 한 번에 켜기: Dify → Ollama → 사진 서버 → 웹
set -u
echo "1) Dify"
(cd ~/dify/docker && docker compose up -d >/dev/null 2>&1) && echo "   켜짐" || echo "   ✗ docker compose 실패"

echo "2) Ollama (지식베이스 임베딩)"
if ollama list >/dev/null 2>&1; then echo "   켜짐"; else (ollama serve >/dev/null 2>&1 &); sleep 3; echo "   새로 켬"; fi

echo "3) 사진 분석 서버"
systemctl --user start photo-service
for i in $(seq 1 15); do curl -s localhost:8765/health >/dev/null && break; sleep 2; done
curl -s localhost:8765/health || echo "   ✗ 사진 서버 응답 없음 (systemctl --user status photo-service)"
echo

echo "4) 웹 (Ctrl+C로 끄기)"
cd ~/fashion-agent/web && npm run dev
