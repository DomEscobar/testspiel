"""Erzeugt alle Sprachzeilen aus src/text.js. Stimmen sind frei erfunden (Qwen3-TTS VoiceDesign, Apache-2.0), niemand wurde nachgeahmt.
Aufruf: python stimmen.py <modellordner> <ausgabeordner> [ref|alle]"""
import sys, os, json, subprocess, torch, soundfile as sf, time
from qwen_tts import Qwen3TTSModel
M, OUT, WAS = sys.argv[1], sys.argv[2], sys.argv[3]
HIER = os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT, exist_ok=True); torch.set_num_threads(4)
REF = {
 'r': ('Ich bin Rademacher. Meine Räder rollen bis nach Hannover. Aber seit diesem Winter trage ich etwas in mir, das ich nicht verstehe, und nachts liege ich wach.', 'Deutscher Mann, Mitte dreißig, Handwerker. Tiefe, raue, müde Stimme, geschwächt von langer Krankheit. Spricht leise und nah am Mikrofon wie ein innerer Monolog, langsam, ernst, natürlich. Akzentfreies Hochdeutsch.'),
 'g': ('Sie müssen sich schonen, mein Lieber. Ich habe Ihnen eine Suppe gekocht. Kommen Sie, setzen Sie sich, ich bleibe bei Ihnen, bis es Ihnen besser geht.', 'Deutsche Frau, Anfang vierzig. Warme, weiche, mütterliche Stimme, sehr freundlich und ruhig, fast zu sanft, langsam und leise, mit einem Lächeln. Akzentfreies Hochdeutsch.'),
 'l': ('Ich habe Medizin studiert, um Menschen zu helfen. Und nun stehe ich hier und weiß nicht, was ich Ihnen sagen soll. Geben Sie mir einen Augenblick.', 'Deutscher Arzt, Anfang dreißig. Klare, gebildete, ernste Baritonstimme, besorgt und beherrscht, natürliches Tempo. Akzentfreies Hochdeutsch.'),
 'k': ('Alles hat seine Ordnung. Man wiegt, man misst, man schreibt auf. Wer rät, der irrt sich früher oder später, und in meinem Beruf kostet das Leben.', 'Alter deutscher Apotheker, über sechzig. Trockene, genaue, leicht knarrende Stimme, geduldig wie ein Lehrer, deutliche Aussprache. Akzentfreies Hochdeutsch.'),
 'd': ('Die Stadt Bremen verlangt Klarheit in dieser Sache. Ich werde jeden hören, und ich werde jedes Wort aufschreiben lassen. Sprechen Sie.', 'Deutscher Richter, um die fünfzig. Feste, tiefe, würdevolle Stimme, streng aber gerecht, ruhig und bestimmt. Akzentfreies Hochdeutsch.'),
}
def lade(p): return Qwen3TTSModel.from_pretrained(p, device_map='cpu', dtype=torch.bfloat16 if '--bf16' in sys.argv else torch.float32)
if WAS == 'ref':
    m = lade(M)
    for i, (k, (t, d)) in enumerate(REF.items()):
        torch.manual_seed(1828 + i); t0 = time.time()
        w, sr = m.generate_voice_design(text=t, language='German', instruct=d); sf.write(f'{OUT}/ref_{k}.wav', w[0], sr); print(k, f'{len(w[0])/sr:.1f}s Ton in {time.time()-t0:.0f}s', flush=True)
else:
    L = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import('{HIER}/../src/text.js').then(m=>console.log(JSON.stringify(m.L)))"]))
    nur = [a for a in sys.argv[4:] if not a.startswith('-')]; m = lade(M)
    for k in REF:
        ids = [i for i, (s, _) in L.items() if s == k and (i in nur if nur else not os.path.exists(f'{OUT}/{i}.wav'))]
        if not ids: continue
        p = m.create_voice_clone_prompt(ref_audio=f'{OUT}/ref_{k}.wav', ref_text=REF[k][0])
        for a in range(0, len(ids), 3):
            b = ids[a:a+3]; t0 = time.time(); torch.manual_seed(7 + a + (int(os.environ.get('SEED', 0))))
            w, sr = m.generate_voice_clone(text=[L[i][1] for i in b], language=['German'] * len(b), voice_clone_prompt=p)
            for i, x in zip(b, w): sf.write(f'{OUT}/{i}.wav', x, sr)
            print(k, b, f'{sum(map(len,w))/sr:.0f}s Ton in {time.time()-t0:.0f}s', flush=True)
