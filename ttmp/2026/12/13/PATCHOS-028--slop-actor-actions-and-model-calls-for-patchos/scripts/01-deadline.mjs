// From the repository root, run with Node 24. No Slop backend or keys.
import { Kernel, policy } from '../../../../../../workbench/os/kernel.ts'
import { setTimeout as delay } from 'node:timers/promises'
const kernel = new Kernel()
const owner = kernel.owner('local.probe')
let started, seen
const entered = new Promise(resolve => { started = resolve })
kernel.endpoint('probe', {
  wait: {
    check: () => true,
    async run({hold, revoke}, ctx) {
      const release = hold ? ctx.holdDeadline() : undefined
      try {
        if (revoke) {
          seen = ctx.signal
          started()
          await new Promise(resolve => ctx.signal.addEventListener('abort',resolve))
        } else {
          // Wait beyond the configured deadline even at timer granularity.
          await delay(policy.timeout + 100)
        }
        return 'reply'
      } finally { release?.() }
    }
  }
})
const grant = kernel.grant(owner, 'local.probe', 'probe', ['wait'])
const wait = args => kernel.send(grant, 'wait', args).catch(e => e.message)
console.log('timeout', policy.timeout, await Promise.all([wait({hold:false}),wait({hold:true})]))
const pending = wait({hold:true,revoke:true})
await entered
kernel.revoke(grant)
console.log(await pending, 'aborted',seen.aborted, 'outstanding',kernel.outstanding)
console.log('phases',kernel.events.map(e=>[e.request,e.phase]))
