/* Controllo dello zoom dell'interfaccia: su una riga (Home, barra del portale) o in colonna (barra stretta). */
import { useUiZoom, ZOOM_DEFAULT, ZOOM_MAX, ZOOM_MIN, ZOOM_STEP } from './uiZoom';

export function ZoomControl({ inline = false }: { inline?: boolean }) {
  const [zoom, setZoom] = useUiZoom();
  const minus = (
    <button type="button" className="hub-zoom-btn" onClick={() => setZoom(zoom - ZOOM_STEP)} disabled={zoom <= ZOOM_MIN} aria-label="Riduci lo zoom" title="Riduci lo zoom">−</button>
  );
  const plus = (
    <button type="button" className="hub-zoom-btn" onClick={() => setZoom(zoom + ZOOM_STEP)} disabled={zoom >= ZOOM_MAX} aria-label="Aumenta lo zoom" title="Aumenta lo zoom">+</button>
  );
  const reset = (
    <button type="button" className="hub-zoom-val" onClick={() => setZoom(ZOOM_DEFAULT)} title={`Ripristina ${ZOOM_DEFAULT}%`} aria-label={`Zoom ${zoom}%, clic per ripristinare ${ZOOM_DEFAULT}%`}>{zoom}%</button>
  );
  if (inline) {
    return (
      <div className="hub-zoom inline" role="group" aria-label="Zoom della pagina">
        {minus}
        {reset}
        {plus}
      </div>
    );
  }
  return (
    <div className="hub-zoom compact" role="group" aria-label="Zoom della pagina">
      {plus}
      {reset}
      {minus}
    </div>
  );
}
