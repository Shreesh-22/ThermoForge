#!/usr/bin/env bash
# Joins the filmed scenes without re-encoding the picture, then adds the narration.
set -euo pipefail
cd "$(dirname "$0")/.."
B=video/build; OUT=submission/video
for n in 1 2 3 4 5 6 7 8; do echo "file 's$n.mp4'"; done > $B/list.txt
ffmpeg -y -v error -f concat -safe 0 -i $B/list.txt -i $B/narration.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart -metadata title="ThermoForge" $B/final.mp4
mv $B/final.mp4 $OUT/ThermoForge_Demo.mp4
python3 - <<'P'
import json,subprocess
f='submission/video/ThermoForge_Demo.mp4'
d=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',f]))
v=next(s for s in d['streams'] if s['codec_type']=='video'); a=next(s for s in d['streams'] if s['codec_type']=='audio')
m=dict(file='ThermoForge_Demo.mp4',durationSeconds=round(float(d['format']['duration']),2),width=v['width'],height=v['height'],frameRate=v['r_frame_rate'],videoCodec=v['codec_name'],pixelFormat=v['pix_fmt'],audioCodec=a['codec_name'],audioChannels=a['channels'],sampleRate=a['sample_rate'],sizeBytes=int(d['format']['size']),captions=dict(burnedIn=True,file='ThermoForge_Captions.srt'),narration=dict(provider='ElevenLabs',voiceId='8fcyCHOzlKDlxh1InJSf',model='eleven_v4'),backgroundMusic=False,scenes=[{k:s[k] for k in('scene','start','length')} for s in json.load(open('video/timeline.json'))['scenes']])
json.dump(m,open('submission/video/video-metadata.json','w'),indent=2); print({k:m[k] for k in list(m)[1:11]})
assert m['durationSeconds']<=180
P
