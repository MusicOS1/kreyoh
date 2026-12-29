'use client';
import { useState } from 'react';
import styles from './EcosystemFrame.module.css';

// The saved profile photo wins. A missing or failed image uses the local default.
export default function StudioPageBackground({photo}:{photo:string|null}){
  const [failedPhoto,setFailedPhoto]=useState<string|null>(null);
  const validPhoto=Boolean(photo && photo!==failedPhoto);
  return <div className={styles.creatorScene} data-photo={validPhoto} aria-hidden="true">
    {validPhoto && photo ? (
      <img key={photo} src={photo} alt="" decoding="async" onError={()=>setFailedPhoto(photo)} />
    ) : (
      <picture>
        <source media="(max-width: 760px)" srcSet="/images/creator-background-mobile.webp"/>
        <img src="/images/creator-background.webp" alt="" decoding="async" />
      </picture>
    )}
  </div>;
}
