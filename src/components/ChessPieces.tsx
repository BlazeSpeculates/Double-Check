import React from 'react';

interface PieceProps {
  color: 'w' | 'b';
  type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
  className?: string;
}

/**
 * Clean, crisp, original inline SVG chess pieces (Staunton-inspired silhouettes).
 * Zero external image URLs or CDNs. High legibility on both light cream and warm walnut squares.
 */
export const ChessPiece: React.FC<PieceProps> = ({ color, type, className = 'w-full h-full' }) => {
  const isWhite = color === 'w';
  const fill = isWhite ? '#F9F6EE' : '#22262B';
  const stroke = isWhite ? '#2D251E' : '#111316';
  const detail = isWhite ? '#3D3126' : '#C9CFD6';
  const highlight = isWhite ? '#FFFFFF' : '#404852';

  const renderShape = () => {
    switch (type) {
      case 'p':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <circle cx="22.5" cy="13.5" r="5" fill={fill} stroke={stroke} strokeWidth="1.9" />
            <path
              d="M17.2 21.5c0-2.6 2.3-4.6 5.3-4.6s5.3 2 5.3 4.6c0 1.4-.7 2.7-1.9 3.6 2.2 2.2 3.8 5.4 4.1 9H15c.3-3.6 1.9-6.8 4.1-9-1.2-.9-1.9-2.2-1.9-3.6z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path
              d="M12.5 38.5h20c.8 0 1.2-.6 1-1.4l-.8-3H12.3l-.8 3c-.2.8.2 1.4 1 1.4z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path d="M16.5 34.1h12" stroke={detail} strokeWidth="1.3" opacity="0.55" />
            <circle cx="21" cy="12" r="1.4" fill={highlight} opacity="0.55" stroke="none" />
          </g>
        );

      case 'r':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M11 10h4v4.5h4.5V10h6v4.5H30V10h4v8l-3 3v12l2.5 2.5H11.5L14 33V21l-3-3v-8z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path
              d="M10.5 38.5h24v-3h-24v3z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path d="M14 21h17M14 32.5h17" stroke={detail} strokeWidth="1.3" opacity="0.6" />
            <path d="M15.5 23v7" stroke={highlight} strokeWidth="1.5" opacity="0.45" />
          </g>
        );

      case 'n':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M13 38.5h21l-.8-3.4c-.6-2.3-1-5.2-1-8.5 0-6.8-3.2-12.7-8.7-15.4L21.5 9l-.6 2.7c-2.6.9-4.7 2.8-6.4 5.7l-3.3 5.5c-.7 1.2-.2 2.7 1.1 3.2l3.7 1.4 3.5-2.3c-.4 3.2-2.2 6.2-5 8.5l-1.5 4.8z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path
              d="M11 38.5h23.5v-2.6H11v2.6z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <circle cx="17.8" cy="17.2" r="1.2" fill={detail} stroke="none" />
            <path
              d="M23.5 13c3.8 2.2 6.2 7.2 6.2 13.5"
              fill="none"
              stroke={detail}
              strokeWidth="1.4"
              opacity="0.55"
            />
            <circle cx="13.2" cy="23.2" r="0.9" fill={detail} stroke="none" />
          </g>
        );

      case 'b':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <circle cx="22.5" cy="9.2" r="2.6" fill={fill} stroke={stroke} strokeWidth="1.8" />
            <path
              d="M22.5 12c-5.4 4.2-8.2 9.4-8.2 14.3 0 3.7 1.9 6.6 4.7 8.1h7c2.8-1.5 4.7-4.4 4.7-8.1 0-4.9-2.8-10.1-8.2-14.3z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path
              d="M11.5 38.5c2.7-1.6 6.2-2.5 11-2.5s8.3.9 11 2.5l-1-3.3c-3.1-1.2-6.5-1.7-10-1.7s-6.9.5-10 1.7l-1 3.3z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path d="M22.5 18.5v7.5M18.8 22.3h7.4" stroke={detail} strokeWidth="1.6" />
            <path d="M18.2 31h8.6" stroke={detail} strokeWidth="1.2" opacity="0.6" />
          </g>
        );

      case 'q':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path
              d="M11.5 32.5L8.2 17.5l6.8 6.5 3.6-10 3.9 9.5 3.9-9.5 3.6 10 6.8-6.5-3.3 15h-22z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <circle cx="8" cy="15.5" r="2.1" fill={fill} stroke={stroke} strokeWidth="1.7" />
            <circle cx="15" cy="13.2" r="2.1" fill={fill} stroke={stroke} strokeWidth="1.7" />
            <circle cx="22.5" cy="11.5" r="2.2" fill={fill} stroke={stroke} strokeWidth="1.7" />
            <circle cx="30" cy="13.2" r="2.1" fill={fill} stroke={stroke} strokeWidth="1.7" />
            <circle cx="37" cy="15.5" r="2.1" fill={fill} stroke={stroke} strokeWidth="1.7" />
            <path
              d="M11.5 35.8c3.6-1.4 7.3-2 11-2s7.4.6 11 2l-.8-3.3H12.3l-.8 3.3z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path
              d="M11.5 38.8c3.6-1.1 7.3-1.6 11-1.6s7.4.5 11 1.6l-.6-2.9c-3.4-1-6.9-1.5-10.4-1.5s-7 .5-10.4 1.5l-.6 2.9z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path d="M13 30.2h19" stroke={detail} strokeWidth="1.2" opacity="0.6" />
          </g>
        );

      case 'k':
        return (
          <g strokeLinecap="round" strokeLinejoin="round">
            <path d="M22.5 7v6.2M19.2 10.1h6.6" stroke={stroke} strokeWidth="2.4" />
            <path d="M22.5 7.4v5.4M19.6 10.1h5.8" stroke={isWhite ? '#F9F6EE' : '#D4DCE5'} strokeWidth="1.1" />
            <path
              d="M22.5 16c-2.6-3.8-8.2-4.8-11.2-1.8-3.1 3.1-2.5 8.8 1.5 12.6L14 33h17l1.2-6.2c4-3.8 4.6-9.5 1.5-12.6-3-3-8.6-2-11.2 1.8z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path
              d="M12.3 36.2c3.3-1.3 6.7-1.9 10.2-1.9s6.9.6 10.2 1.9l-1-3.3H13.3l-1 3.3z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path
              d="M12 39h21l-.5-2.8c-3.3-1.1-6.6-1.7-10-1.7s-6.7.6-10 1.7L12 39z"
              fill={fill}
              stroke={stroke}
              strokeWidth="1.9"
            />
            <path
              d="M22.5 16.5v13.2"
              stroke={detail}
              strokeWidth="1.4"
              opacity="0.55"
            />
            <path
              d="M14.2 30.2c2.7-1 5.5-1.5 8.3-1.5s5.6.5 8.3 1.5"
              fill="none"
              stroke={detail}
              strokeWidth="1.3"
              opacity="0.6"
            />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 45 45"
      className={className}
      aria-hidden="true"
      style={{ filter: 'drop-shadow(0 1.5px 1.2px rgba(0, 0, 0, 0.28))' }}
    >
      {renderShape()}
    </svg>
  );
};
