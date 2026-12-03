'use client';

import Image from 'next/image';
import { useState } from 'react';
import styles from './card-artwork.module.css';

interface CardArtworkProps {
  slug: string;
  cardName: string;
  size?: 'card' | 'thumbnail';
}

export function CardArtwork({
  slug,
  cardName,
  size = 'card',
}: CardArtworkProps) {
  return (
    <ArtworkImage key={slug} slug={slug} cardName={cardName} size={size} />
  );
}

function ArtworkImage({ slug, cardName, size }: CardArtworkProps) {
  const [failed, setFailed] = useState(false);

  return (
    <span
      className={`${styles.frame} ${size === 'thumbnail' ? styles.thumbnail : styles.card}`}
    >
      {failed ? (
        <span role="img" aria-label={`Artwork unavailable for ${cardName}`}>
          N/A
        </span>
      ) : (
        <Image
          src={`/images/cards/${encodeURIComponent(slug)}.png`}
          alt={`${cardName} card artwork`}
          fill
          sizes={
            size === 'thumbnail'
              ? '64px'
              : '(max-width: 360px) calc(100vw - 5rem), 280px'
          }
          className={styles.image}
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
