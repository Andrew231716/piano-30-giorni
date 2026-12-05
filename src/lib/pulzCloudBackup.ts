import {apiBase,publicKey} from './appleHealth/cloud'
export type EncryptedBackup={v:1;salt:string;iv:string;ciphertext:string}
export type RemoteBackup={payload:EncryptedBackup;version:string}
const encode=(bytes:Uint8Array)=>{let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary)}
const decode=(text:string)=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))
function validPayload(p:unknown):p is EncryptedBackup{
 if(!p||typeof p!=='object')return false
 const x=p as Partial<EncryptedBackup>
 return x.v===1&&typeof x.salt==='string'&&x.salt.length===24&&typeof x.iv==='string'&&x.iv.length===16&&typeof x.ciphertext==='string'&&x.ciphertext.length>=24&&x.ciphertext.length<4000000&&[x.salt,x.iv,x.ciphertext].every(s=>/^[A-Za-z0-9+/=]+$/.test(s))
}
async function keyFor(passphrase:string,salt:Uint8Array<ArrayBuffer>){
 if(passphrase.length<12)throw Error('Usa una passphrase di almeno 12 caratteri.')
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(passphrase),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:310000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
export async function encryptBackup(json:string,passphrase:string):Promise<EncryptedBackup>{
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
 const raw=new TextEncoder().encode(json)
 if(raw.length>2900000)throw Error('Backup troppo grande per il cloud gratuito. Usa l’esportazione su file.')
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await keyFor(passphrase,salt),raw)
 return {v:1,salt:encode(salt),iv:encode(iv),ciphertext:encode(new Uint8Array(cipher))}
}
export async function decryptBackup(p:EncryptedBackup,passphrase:string){
 if(!validPayload(p))throw Error('Backup cifrato non valido.')
 try{
  const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(p.iv)},await keyFor(passphrase,decode(p.salt)),decode(p.ciphertext))
  return new TextDecoder().decode(plain)
 }catch{throw Error('Passphrase errata o backup danneggiato. Nessun dato modificato.')}
}
async function request(name:string,key:string,body:object){
 if(!key.trim())throw Error('Inserisci la chiave privata.')
 const response=await fetch(apiBase+'/'+name,{method:'POST',headers:{apikey:publicKey,'x-pulz-key':key.trim(),'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'})
 if(!response.ok)throw Error(response.status===401||response.status===403?'Accesso negato: verifica la chiave.':'Operazione cloud non riuscita; verifica la connessione o aggiorna la versione del backup.')
 return response.json() as Promise<unknown>
}
export async function readEncryptedBackup(readKey:string):Promise<RemoteBackup|null>{
 const row=await request('pulz_backup_get',readKey,{})
 if(row===null)return null
 if(!row||typeof row!=='object')throw Error('Risposta cloud non valida.')
 const r=row as Partial<RemoteBackup>
 if(!validPayload(r.payload)||typeof r.version!=='string')throw Error('Risposta cloud non valida.')
 return {payload:r.payload,version:r.version}
}
export async function writeEncryptedBackup(writeKey:string,payload:EncryptedBackup,expectedVersion:string|null){
 const version=await request('pulz_backup_put',writeKey,{p_payload:payload,p_expected_version:expectedVersion})
 if(typeof version!=='string')throw Error('Versione cloud non valida.')
 return version
}
