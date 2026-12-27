# Stores the voice model's numbers in half precision and widens them again on load: half the download, same speech, same speed.
import sys, numpy as np, onnx
from onnx import numpy_helper as nh, helper, TensorProto as T
m = onnx.load(sys.argv[1]); g = m.graph; casts = []; n = 0
for t in g.initializer:
    if t.data_type != T.FLOAT: continue
    a = nh.to_array(t)
    if a.size < 1024 or np.abs(a).max() > 65000: continue
    name = t.name; t.CopyFrom(nh.from_array(a.astype(np.float16), name + '_half')); casts.append(helper.make_node('Cast', [name + '_half'], [name], name=name + '_widen', to=T.FLOAT)); n += 1
nodes = list(g.node); del g.node[:]; g.node.extend(casts + nodes); onnx.save(m, sys.argv[2]); print('shrunk', n, 'weights')
