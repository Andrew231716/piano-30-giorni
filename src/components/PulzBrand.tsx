export const PULZ_TAGLINE = 'Il tuo ritmo tra allenamento, nutrizione e benessere'
export const PULZ_NAME_MEANING = 'PULZ nasce dalla parola inglese pulse, che significa battito o pulsazione. La Z dà al nome un’identità moderna e dinamica. Ogni giorno ha il suo ritmo: allenamento, nutrizione, sonno e recupero si incontrano in un unico percorso di benessere.'

export function PulzLogo({className=''}:{className?:string}){
  return <img className={'pulz-wordmark '+className} src="/pulz-logo.webp" alt="PULZ — Il tuo ritmo tra allenamento, nutrizione e benessere" width={960} height={320} decoding="async" />
}

export function PulzAbout(){
 return <section className="panel pulz-about" aria-labelledby="pulz-about-heading">
  <PulzLogo/>
  <div>
   <h2 id="pulz-about-heading">Perché PULZ?</h2>
   <p>{PULZ_NAME_MEANING}</p>
   <p className="pulz-tagline">{PULZ_TAGLINE}</p>
  </div>
 </section>
}
