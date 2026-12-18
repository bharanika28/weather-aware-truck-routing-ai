import { useEffect } from 'react';
import { MapContainer, TileLayer, ZoomControl, useMap } from 'react-leaflet';

/** Keeps Leaflet's size in sync with its container and fits the given points. */
function Autosize({ points, fitKey, rightInset }) {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  useEffect(() => {
    if (!points.length) return;
    map.invalidateSize();
    map.fitBounds(points, { paddingTopLeft: [36, 36], paddingBottomRight: [36 + (window.innerWidth > 700 ? rightInset : 0), 36], animate: false });
  }, [map, fitKey]); // eslint-disable-line
  return null;
}

export default function BaseMap({ points = [], fitKey, rightInset = 0, children }) {
  return (
    <MapContainer center={[39.5, -98.35]} zoom={4} zoomControl={false} zoomAnimation={false} className="leaflet-root">
      <TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <ZoomControl position="bottomright" />
      <Autosize points={points} fitKey={fitKey} rightInset={rightInset} />
      {children}
    </MapContainer>
  );
}
