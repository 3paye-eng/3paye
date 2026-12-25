export function Artwork({name}:{name:string}){
  return <svg className="service-art" viewBox="0 0 112 102" fill="none" stroke="currentColor" strokeWidth="2.05" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name==='engineering'?<>
      <path stroke="var(--art-gold, #b18439)" d="M9 24h91L71 12H46L30 24M20 24v6h77v-6M19 24h-7l-4 6h12M36 24l10-12 24 12m-24-12 1-5m-7 0h13M40 31v54m9-54v19m-9-15 9 8-9 8 9 8-9 8m49-36v14m-3 3 3-3 3 3v3a3 3 0 0 1-6 0M27 25v5m37-5v5M46 13l-2 10"/>
      <path fill="#fff" d="M14 89V55l20-9 12 6v37M45 89V40l22-8 15 9v48"/>
      <path d="M67 33v55M51 46l10-4m-10 12 10-4m-10 12 10-4m-10 12 10-4m-10 12 10-4M73 44l4 2m-4 6 4 2m-4 6 4 2M34 48v41M20 59l8-3m-8 11 8-3m-8 11 8-3m-8 11 8-3"/>
      <path fill="#fff" d="M71 88V68l15-7 12 6v21"/><path d="M86 62v26m-10-15 5-2m-5 9 5-2M6 89h100M23 95h68"/>
      <path stroke="var(--art-gold, #b18439)" d="M39 57v3m0 6v3m0 6v3m52-5v8"/>
    </>:name==='appraisal'?<>
      <path fill="#fcf6ea" stroke="var(--art-gold, #b18439)" d="M20 78 13 18l46-6 10 11 1 55z"/>
      <path fill="white" d="M25 89V18h39l16 16v55z"/>
      <path d="M64 18v16h16M34 59h16m-16 8h13m-13 9h18"/>
      <path stroke="var(--art-gold, #b18439)" d="m33 39 11-10 11 10m-19-1v11h16V38M42 49v-7h4v7"/>
      <circle cx="73" cy="61" r="20.5" fill="#fff"/><path d="m85 78 15 15c3 3 9-2 5-6L90 72m0 10 5-5"/>
      <circle cx="73" cy="61" r="15" stroke="var(--art-gold, #b18439)"/><path stroke="var(--art-gold, #b18439)" strokeWidth="2.8" d="m66 61 5 5 9-10"/>
      <path stroke="var(--art-gold, #b18439)" d="M91 30h8m-4-4v8M12 88H6m3-3v6"/>
    </>:<>
      <path d="M16 77V45L48 18l32 27v32H16Z" fill="white"/><path d="M7 46 48 10l41 36-5 5-36-31-36 31z" fill="white"/><path d="M66 26V14h9v20M21 80h64M27 87h28M6 80h10M32 49h13v27H32zM55 47h12v14H55zM61 47v14m-6-7h12M40 64v2"/>
      <circle cx="48" cy="34" r="4" stroke="var(--art-gold, #b18439)"/><path stroke="var(--art-gold, #b18439)" d="M10 63v11m-4-4 4-3 4 3M91 20h11m-5-5v10"/>
      <path d="M67 74a17 17 0 1 1 12 12l-10 10-6-6-5 1-2-5z" fill="#fff" stroke="var(--art-gold, #b18439)" strokeWidth="2.4"/><path d="M65 90l14-14m-10 2-3-3" stroke="var(--art-gold, #b18439)"/><circle cx="89" cy="63" r="5" stroke="var(--art-gold, #b18439)"/>
    </>}
  </svg>
}
