import React, { useEffect, useState } from 'react';
import { DEFAULT_PIECE_SET, getPieceAssetUrl, type PieceSetId } from '../data/appearance';

interface PieceProps {
  color: 'w' | 'b';
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  pieceSet?: PieceSetId;
  className?: string;
}

/**
 * Renders crisp local FOSS vector SVG chess pieces from /public/pieces/{pieceSet}/.
 * Zero external CDN URLs at runtime, with an automatic fallback to `cburnett` if a file fails to load.
 */
export const ChessPiece: React.FC<PieceProps> = ({
  color,
  type,
  pieceSet = DEFAULT_PIECE_SET,
  className = 'w-full h-full',
}) => {
  const [failedSet, setFailedSet] = useState<PieceSetId | null>(null);

  useEffect(() => {
    setFailedSet(null);
  }, [pieceSet, color, type]);

  const activeSet: PieceSetId =
    failedSet === pieceSet && pieceSet !== DEFAULT_PIECE_SET ? DEFAULT_PIECE_SET : pieceSet;
  const src = getPieceAssetUrl(activeSet, color, type);

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      onError={() => {
        if (activeSet !== DEFAULT_PIECE_SET) {
          setFailedSet(pieceSet);
        }
      }}
      className={`${className} object-contain select-none pointer-events-none`}
      style={{ filter: 'drop-shadow(0 1px 1.2px rgba(0, 0, 0, 0.24))' }}
    />
  );
};
