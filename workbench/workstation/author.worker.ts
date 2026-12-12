import { PatchSDK } from './sdk'
import { serve } from '../os/service'
;(self as any).author = (fn) =>
  serve(() => {
    let bundle
    fn(PatchSDK, (x) => {
      if (bundle) throw Error('Publish once')
      bundle = x
    })
    if (!bundle) throw Error('Call publish with your bundle')
    return bundle
  })
