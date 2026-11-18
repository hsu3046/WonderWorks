"""Explicit offline conversion; source JSON is supplied as an argument. No network."""
import json
import pathlib
import sys

source = json.loads(pathlib.Path(sys.argv[1]).read_text())
meshes = {mesh['id']: mesh for mesh in source['geometry']['meshes']}
operations = []
for operation in source['geometry']['operations']:
    mesh = meshes[operation['mesh']]
    item = dict(operation)
    item['uv'] = [v['uvMm'] for v in mesh['vertices']]
    item['faces'] = [f['vertices'] for f in mesh['faces']]
    if 'movingFaces' in item:
        face_ids = [f['id'] for f in mesh['faces']]
        item['movingFaces'] = [face_ids.index(face_id) for face_id in item['movingFaces']]
    item.pop('creases', None)
    item.pop('layers', None)
    operations.append(item)
target = pathlib.Path(__file__).resolve().parents[1] / 'src/crane/lesson.json'
target.write_text(json.dumps(operations, separators=(',', ':')) + '\n')
