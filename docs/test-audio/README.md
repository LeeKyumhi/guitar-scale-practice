# 테스트 음원

`click-120bpm-2s.wav`: 2초 무음 뒤 120 BPM 클릭(4박마다 높은 음), 60초.
싱크 확인용: 곡 등록에서 이 파일을 고르고 BPM 120, 첫 박 0:02.000이면 클릭과 코드 전환이 정확히 맞아야 한다.

생성 명령:

```bash
ffmpeg -y -f lavfi -i "aevalsrc=0.6*sin(2*PI*if(eq(mod(floor((t-2)/0.5)\,4)\,0)\,1500\,1000)*t)*gte(t\,2)*lt(mod(t-2\,0.5)\,0.03):s=44100:d=60" -ac 1 click-120bpm-2s.wav
```

## am-g-f-e7-100bpm-2s.wav

자동 분석 정답 확인용. `Am | G | F | E7` x4, 100 BPM, 4/4, 첫 다운비트 2.000초. `cd analyzer && uv run python make_test_track.py out.wav` 로 생성.
