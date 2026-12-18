import { Circle, Polyline, Tooltip } from 'react-leaflet';
import { LAYERS, colorFor } from './layers.js';

export default function HeatmapLayer({ points, layer, loadLbs, path, color }) {
  const l = LAYERS[layer];
  return (
    <>
      {points.map((p, i) => {
        const { fill, opacity, text } = colorFor(l, p, loadLbs);
        return (
          <Circle key={i} center={[p.lat, p.lon]} radius={62000} className="heat-blob" pathOptions={{ stroke: false, fillColor: fill, fillOpacity: opacity }}>
            <Tooltip sticky>{text}</Tooltip>
          </Circle>
        );
      })}
      {path?.length > 0 && <Polyline positions={path} pathOptions={{ color, weight: 3, opacity: 0.9, dashArray: '6 6' }} interactive={false} />}
    </>
  );
}
