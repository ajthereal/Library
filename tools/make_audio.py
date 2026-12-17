"""Makes the natural-voice audio for Library books (Kokoro, free, runs on GitHub's free runners).

The book text never goes into this public repository or its logs: the job is read from AJ's Apps Script
(which keeps it in his Google Drive), and the finished MP3s and timing maps go straight back to his Drive.
Logs show only chapter numbers and times.

Env: LIBRARY_AUDIO = "<Apps Script /exec link>|<audio key>" (one GitHub secret), SHARD, SHARDS.
"""
import base64, json, os, re, sys, time, urllib.parse, urllib.request
import numpy as np

SR = 24000
KBPS = 48
SEG_SECONDS = int(os.environ.get('SEG_SECONDS', '420'))         # one MP3 file per ~7 minutes, so each one downloads in a single 3 MB part
GAP = 0.22                 # silence between sentences, seconds
VOICES = {'am_puck', 'af_heart'}


def cfg():
    raw = re.sub(r'%7[Cc]', '|', os.environ.get('LIBRARY_AUDIO', '').strip())
    if '|' not in raw:
        sys.exit('The GitHub secret LIBRARY_AUDIO is missing or not in the form link|key. Copy it again from Library > Settings > Natural voice.')
    url, key = raw.rsplit('|', 1)
    return url.strip(), key.strip()


def call(url, key, op, body=None, params=None, tries=4):
    for t in range(tries):
        try:
            if body is None:
                q = {'name': '_libaudio', 'op': op, 'key': key}
                q.update(params or {})
                req = urllib.request.Request(url + '?' + urllib.parse.urlencode(q))
            else:
                b = dict(body, app='libaudio', op=op, key=key)
                req = urllib.request.Request(url, data=json.dumps(b).encode(), headers={'Content-Type': 'text/plain'})
            with urllib.request.urlopen(req, timeout=300) as r:
                j = json.loads(r.read().decode())
            if j.get('error') == 'token':
                sys.exit('Your Apps Script did not accept the audio key. In Library, open Settings > Natural voice, make a new key and paste it into the GitHub secret LIBRARY_AUDIO again.')
            if j.get('error'):
                raise RuntimeError('Apps Script said: ' + str(j.get('error')) + ' ' + str(j.get('message', ''))[:200])
            return j
        except Exception as e:  # network hiccups: wait and try again
            if t == tries - 1:
                raise
            print('retrying', op, 'after', type(e).__name__, flush=True)
            time.sleep(5 * (t + 1))


def frames(mp3):
    """Count MP3 frames, so each file's real length is known to the sample."""
    i, n, L = 0, 0, len(mp3)
    br_tab = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
    while i + 4 <= L:
        if mp3[i] == 0xFF and (mp3[i + 1] & 0xE0) == 0xE0:
            br = br_tab[(mp3[i + 2] >> 4) & 15]
            pad = (mp3[i + 2] >> 1) & 1
            size = 72 * br * 1000 // SR + pad
            if size <= 0:
                break
            n += 1
            i += size
        else:
            i += 1
    return n


def encode(pcm):
    import lameenc
    e = lameenc.Encoder()
    e.set_bit_rate(KBPS); e.set_in_sample_rate(SR); e.set_channels(1); e.set_quality(2)
    i16 = np.clip(pcm * 32767, -32768, 32767).astype(np.int16)
    return bytes(e.encode(i16.tobytes()) + e.flush())


def clean(t):
    return ' '.join(t.split())


def main():
    url, key = cfg()
    shard, shards = int(os.environ.get('SHARD', '0')), int(os.environ.get('SHARDS', '1'))
    job = call(url, key, 'next')
    if not job.get('job'):
        print('Nothing to make.'); return
    J = job['job']
    folder, voice = J['folder'], J['voice']
    if voice not in VOICES:
        call(url, key, 'error', {'folder': folder, 'message': 'Unknown voice ' + voice}); return
    lang = 'en-gb' if voice.startswith('b') else 'en-us'
    todo = [c for c in J['chapters'] if int(c['c']) % shards == shard]  # by chapter number, so runners never overlap
    print('job ready:', len(J['chapters']), 'chapters waiting,', len(todo), 'for this runner', flush=True)
    if not todo:
        return
    from kokoro_onnx import Kokoro
    tts = Kokoro(os.environ.get('KOKORO_MODEL', 'kokoro-v1.0.int8.onnx'), os.environ.get('KOKORO_VOICES', 'voices-v1.0.bin'))
    gap = np.zeros(int(GAP * SR), dtype=np.float32)
    failed = 0
    for ch in todo:
        c = ch['c']
        t0 = time.time()
        try:
            segs, times, buf, seg_start, done = [], [], [], 0.0, 0.0  # done = seconds already in finished segments
            pos = 0  # samples in the current segment
            def flush():
                nonlocal buf, pos, done
                if not buf:
                    return
                mp3 = encode(np.concatenate(buf))
                n = frames(mp3)
                dur = n * 576 / SR
                k = len(segs)
                call(url, key, 'put', {'folder': folder, 'file': 'c%d-s%d.mp3' % (c, k), 'data': base64.b64encode(mp3).decode()})
                segs.append({'k': k, 'd': round(dur, 3), 'b': len(mp3)})
                done += dur
                buf, pos = [], 0
            for s, e, text in ch['k']:
                text = clean(text)
                if not text:
                    continue
                if pos / SR >= SEG_SECONDS:
                    flush()
                try:
                    audio, _ = tts.create(text, voice=voice, speed=1.0, lang=lang)
                except Exception:
                    audio = np.zeros(int(0.3 * SR), dtype=np.float32)  # one odd sentence never stops the chapter
                audio = np.asarray(audio, dtype=np.float32)
                times.append([s, e, round(done + pos / SR, 3)])
                buf.append(audio); buf.append(gap)
                pos += len(audio) + len(gap)
            flush()
            call(url, key, 'map', {'folder': folder, 'c': c, 'map': {'c': c, 'v': voice, 'm': ch.get('m', 0), 'n': len(ch['k']), 'segs': segs, 't': times, 'dur': round(done, 3)}})
            print('chapter', c, 'done:', round(done / 60, 1), 'min of audio in', round((time.time() - t0) / 60, 1), 'min', flush=True)
        except Exception as e:  # the log is public, so it names only the chapter and the kind of error
            failed += 1
            print('chapter', c, 'failed:', type(e).__name__, flush=True)
            try:
                call(url, key, 'error', {'folder': folder, 'message': 'Chapter %d could not be made: %s' % (c + 1, str(e)[:300])})
            except Exception:
                pass
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
