"""Generate alignment candidates and contextual distances offline."""
import json,re,csv
from pathlib import Path
import numpy as np
from tokenizers import Tokenizer
import onnxruntime as rt
tokenizer=Tokenizer.from_file('raw/tokenizer.json')
opt=rt.SessionOptions()
opt.intra_op_num_threads=2
model=rt.InferenceSession('raw/e5.onnx',sess_options=opt,providers=['CPUExecutionProvider'])
def encode(text):
    t=tokenizer.encode(text)
    assert len(t.ids)<=512
    h=model.run(None,{k:np.array([v],dtype=np.int64) for k,v in
        zip(('input_ids','attention_mask','token_type_ids'),(t.ids,t.attention_mask,t.type_ids))})[0][0]
    def span(a,b):
        idx=[i for i,(l,r) in enumerate(t.offsets) if l<b and r>a and r>l]
        vec=h[idx].mean(axis=0)
        return vec/np.linalg.norm(vec)
    center=h[1:-1].mean(axis=0)
    def centered(a,b):
        idx=[i for i,(l,r) in enumerate(t.offsets) if l<b and r>a and r>l]
        vec=h[idx].mean(axis=0)-center
        return vec/np.linalg.norm(vec)
    span.centered=centered
    return span
def spans(term,text):
    return [m.span() for m in re.finditer(r'(?<!\w)(?:'+'|'.join(map(re.escape,term.split('|')))+r')(?!\w)',text)]
targets={r['id']:r for r in csv.DictReader(open('data/alignments.tsv'),delimiter='\t')}
results={}
for row in json.load(open('data/passages.json')):
    key=row['id']
    aligned=targets[key]
    pred={}
    vecs={}
    controls={}
    src=row['verses']['source']
    base=encode(src).centered(*spans(aligned['source'],src)[0])
    for ed,text in row['verses'].items():
        if not text or ed=='source':continue
        emb=encode(text)
        ranked=sorted([(float(emb.centered(*m.span())@base),m.group(),m.start()) for m in re.finditer(r'[^\W\d_]+',text)],reverse=True)
        pred[ed]=[dict(word=w,offset=i,cos=round(s,5)) for s,w,i in ranked[:3]]
        if ed not in row['context']:continue
        before,after=row['context'][ed]
        prefix=('query: '+before+' ')
        context=prefix+text+' '+after
        pooled=encode(context)
        selected = spans(aligned[ed],text)
        indices = row.get("occurrences", {}).get(ed)
        if indices:
            selected = [selected[i - 1] for i in indices]
        v=np.mean([pooled(len(prefix)+a,len(prefix)+b) for a,b in selected],axis=0)
        vecs[ed]=v/np.linalg.norm(v)
        # Keep the context fixed, replace the selected expressions with a shared token.
        masked=text
        for a,b in reversed(selected):
            masked=masked[:a]+'X'+masked[b:]
        start=len(prefix)+masked.index('X')
        controls[ed]=encode(prefix+masked+' '+after)(start,start+1)
    def pairwise(vecs):
        # Distances compare editions within the same target language only.
        return {a:{b:round(max(0.,float(1-va@vb)),5) for b,vb in vecs.items() if a.startswith("Por") == b.startswith("Por")} for a,va in vecs.items()}
    results[key]=dict(candidates=pred,distances=pairwise(vecs),control=pairwise(controls))
    print(key,flush=True)
Path('data/analysis.json').write_text(json.dumps(results,indent=2,ensure_ascii=False,allow_nan=False)+'\n')
