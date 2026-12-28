"""Batracanto — empreintes BirdNET 2.4 (couche GLOBAL_AVG_POOL, 1024 valeurs) par fenêtres de 3 s.
Même code pour les sons locaux (Cerato, Atlas) et xeno-canto, pour que les empreintes soient comparables."""
import numpy as np, subprocess, zipfile, glob, os
SR, WIN, HOP = 48000, 3.0, 1.5
EMB, OUT = 545, 546

def model_path(cache):
    p = os.path.join(cache, 'BirdNET_GLOBAL_6K_V2.4_Model_FP32.tflite')
    if not os.path.exists(p):
        subprocess.run(['pip', 'download', 'birdnetlib==0.18.1', '--no-deps', '-d', cache, '-q'], check=True)
        w = glob.glob(os.path.join(cache, 'birdnetlib-0.18.1*.whl'))[0]
        with zipfile.ZipFile(w) as z, open(p, 'wb') as f:
            f.write(z.read('birdnetlib/models/analyzer/BirdNET_GLOBAL_6K_V2.4_Model_FP32.tflite'))
    return p

def load(path):
    """Décodage ffmpeg -> 48 kHz mono float32."""
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                       capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32)

def windows(y):
    n, h = int(WIN * SR), int(HOP * SR)
    if len(y) < n: y = np.pad(y, (0, n - len(y)))
    st = np.arange(0, len(y) - n + 1, h)
    return np.stack([y[s:s + n] for s in st]), st / SR

class Embedder:
    def __init__(self, cache, threads=2):
        from ai_edge_litert.interpreter import Interpreter
        self.it = Interpreter(model_path=model_path(cache), num_threads=threads, experimental_preserve_all_tensors=True)
        self.it.allocate_tensors(); self.inp = self.it.get_input_details()[0]['index']
    def __call__(self, X):
        E = np.zeros((len(X), 1024), np.float32)
        for i, c in enumerate(X):
            self.it.set_tensor(self.inp, c[None].astype(np.float32)); self.it.invoke()
            E[i] = self.it.get_tensor(EMB)[0]
        return E
