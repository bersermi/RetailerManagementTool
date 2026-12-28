import { useEffect, useRef, useState, type ReactNode } from 'react';

// ============================================================================
// A PHOTO DROPPED FROM THE COMPUTER'S FILES (card wera-mx/pendientes#56). ⚠️ A FILE DROPPED ANYWHERE
// ELSE WOULD OPEN IN PLACE OF THE APP, and what she had typed would go: while a photo's place is on
// the screen, the window lets no file fall outside it.
// ============================================================================

export function ZonaDeFoto({ children, onSoltar, disabled = false }: { children: (encima: boolean) => ReactNode; onSoltar?: (uri: string) => void; disabled?: boolean }) {
  const [encima, setEncima] = useState(false);
  const dentro = useRef(0);
  useEffect(() => {
    const nada = (event: DragEvent) => event.preventDefault();
    window.addEventListener('dragover', nada);
    window.addEventListener('drop', nada);
    return () => {
      window.removeEventListener('dragover', nada);
      window.removeEventListener('drop', nada);
    };
  }, []);
  return (
    <div
      style={{ display: 'flex', flexDirection: 'column' }}
      onDragEnter={() => {
        dentro.current += 1;
        setEncima(!disabled && onSoltar !== undefined);
      }}
      onDragLeave={() => {
        dentro.current -= 1;
        if (dentro.current <= 0) setEncima(false);
      }}
      onDrop={(event) => {
        dentro.current = 0;
        setEncima(false);
        const foto = [...event.dataTransfer.files].find((archivo) => archivo.type.startsWith('image/'));
        if (foto !== undefined && !disabled) onSoltar?.(URL.createObjectURL(foto));
      }}
    >
      {children(encima)}
    </div>
  );
}
