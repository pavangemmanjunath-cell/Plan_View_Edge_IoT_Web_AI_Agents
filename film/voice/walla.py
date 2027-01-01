# Background crowd: many short sentences in many voices, later mixed far away so that no word can be followed.
import sherpa_onnx as so,numpy as np,soundfile as sf,os
d='kokoro-multi-lang-v1_0/'; os.makedirs('crowd',exist_ok=True)
t=so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=d+'model.onnx',voices=d+'voices.bin',tokens=d+'tokens.txt',data_dir=d+'espeak-ng-data',lexicon=d+'lexicon-us-en.txt'),num_threads=2)))
L=["Come this way, stay together please, hold my hand.","How long have you been waiting here today?","Did you bring the water bottle and the food?","We came from the city last night by bus.","Look over there, the line is moving again now.","My feet hurt, can we sit down for a while?","Where is your brother, I cannot see him.","It is not far now, only a little more walking.","Excuse me, is this the right way to the gate?","The children are tired, let them rest in the shade."]
for i in range(22): a=t.generate(L[i%len(L)],sid=[31,32,33,34,3,5,12,16,20,1,33][i%11],speed=.88+.03*(i%7)); sf.write(f'crowd/{i:02d}.wav',np.array(a.samples,dtype=np.float32),24000)
print('ok')
