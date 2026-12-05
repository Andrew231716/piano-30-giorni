import {expect,it} from 'vitest'
import {encryptBackup,decryptBackup} from './pulzCloudBackup'
it('cifra e decifra, rifiuta passphrase errate e genera salt e IV nuovi',async()=>{
 const phrase='test-only-phrase-long'
 const json='{"test":"dati sintetici"}'
 const a=await encryptBackup(json,phrase),b=await encryptBackup(json,phrase)
 expect(a.ciphertext).not.toContain('sintetici')
 expect(a.iv).not.toBe(b.iv)
 expect(await decryptBackup(a,phrase)).toBe(json)
 await expect(decryptBackup(a,'wrong-passphrase')).rejects.toThrow()
})
